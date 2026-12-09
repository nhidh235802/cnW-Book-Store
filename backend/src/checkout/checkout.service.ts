import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { DataSource, EntityManager, In } from 'typeorm';
import {
  Address,
  Book,
  BookStatus,
  PaymentMethod,
  SystemSetting,
  User,
} from '../entities';
import { CartService } from '../cart/cart.service';
import { MailService } from '../mail/mail.service';
import { validationError } from '../common/errors';
import {
  paymentSimulatorEnabled,
  PLACEHOLDER_QR_URL,
} from '../payments/payments.config';
import { PlaceDto, QuoteDto, TrackDto } from './checkout.dto';

type GuestSnapshot = { digest: string; snapshot: string; remaining: string };
export function paymentWindow(
  expiresAt: Date | null,
  status: string,
  now = Date.now(),
) {
  return (
    expiresAt !== null &&
    ['pending', 'failed'].includes(status) &&
    now >= expiresAt.getTime()
  );
}
@Injectable()
export class CheckoutService {
  private readonly log = new Logger(CheckoutService.name);
  constructor(
    private readonly db: DataSource,
    private readonly carts: CartService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
  ) {}
  methods(user?: string) {
    return (
      user
        ? [PaymentMethod.Cod, PaymentMethod.Banking]
        : [PaymentMethod.Banking]
    ).map((code) => ({
      code,
      name: code === 'cod' ? 'Thanh toán khi nhận hàng' : 'Chuyển khoản QR',
    }));
  }
  private source(
    user: string | undefined,
    token: string | undefined,
    d: QuoteDto,
  ) {
    if (user) {
      if (d.items !== undefined)
        throw validationError(
          'items',
          'Member sử dụng các dòng đã chọn trong giỏ',
        );
      return;
    }
    if (d.payment.method !== PaymentMethod.Banking)
      throw validationError('payment.method', 'Guest chỉ thanh toán banking');
    if (d.couponCode !== undefined)
      throw validationError('couponCode', 'Guest không dùng mã giảm giá');
    if ((d.items !== undefined) === (token !== undefined))
      throw validationError(
        'items',
        'Chọn đúng một nguồn: items hoặc X-Cart-Token',
      );
  }
  private async prepare(
    em: EntityManager,
    user: string | undefined,
    token: string | undefined,
    d: QuoteDto,
    lock: boolean,
  ) {
    const source = d.items
      ? { lines: d.items, guest: undefined }
      : await this.carts.checkoutLines(em, user, token);
    if (!source.lines.length)
      throw validationError('items', 'Giỏ không có dòng nào được chọn');
    const qty = new Map<string, number>();
    for (const l of source.lines) {
      const id = l.bookId.toLowerCase();
      qty.set(id, (qty.get(id) ?? 0) + l.quantity);
    }
    const books = em
      .createQueryBuilder(Book, 'b')
      .where('b.id IN (:...ids)', { ids: [...qty.keys()] })
      .orderBy('b.id', 'ASC');
    if (lock) books.setLock('pessimistic_write');
    const rows = await books.getMany();
    if (rows.length !== qty.size)
      throw new ConflictException('Sách trong giỏ không còn khả dụng');
    const items = rows.map((b) => {
      const quantity = qty.get(b.id)!;
      if (b.status !== BookStatus.Active || b.stock < quantity)
        throw new ConflictException(
          'Sách không còn bán hoặc không đủ tồn: ' + b.title,
        );
      const unitPrice = b.salePrice ?? b.price;
      return {
        bookId: b.id,
        title: b.title,
        coverUrl: b.coverUrl,
        quantity,
        unitPrice,
        lineTotal: unitPrice * quantity,
      };
    });
    const subtotal = items.reduce((a, l) => a + l.lineTotal, 0);
    if (!Number.isSafeInteger(subtotal))
      throw validationError('items', 'Tạm tính vượt giới hạn');
    const promo =
      d.couponCode && user
        ? await this.carts.discount(
            em,
            user,
            { code: d.couponCode, paymentMethod: d.payment.method },
            subtotal,
            lock,
          )
        : undefined;
    const settings = await em.find(SystemSetting, {
      where: { key: In(['shipping_fee', 'banking_qr_ttl_minutes']) },
    });
    const values = new Map(settings.map((v) => [v.key, Number(v.value)]));
    const shippingFee = values.get('shipping_fee')!,
      ttl = values.get('banking_qr_ttl_minutes')!;
    if (
      !Number.isSafeInteger(shippingFee) ||
      shippingFee < 0 ||
      !Number.isSafeInteger(ttl) ||
      ttl <= 0
    )
      throw new ServiceUnavailableException(
        'Thiếu cấu hình phí ship hoặc thời hạn QR',
      );
    const discountAmount = promo?.discountAmount ?? 0,
      totalAmount = subtotal + shippingFee - discountAmount;
    if (!Number.isSafeInteger(totalAmount) || totalAmount <= 0)
      throw validationError('items', 'Tổng thanh toán phải là số nguyên dương');
    return {
      quote: {
        items,
        subtotal,
        shippingFee,
        discountAmount,
        totalAmount,
        currency: 'VND',
      },
      coupon: promo?.coupon,
      guest: source.guest,
      ttl,
    };
  }
  async quote(
    user: string | undefined,
    token: string | undefined,
    d: QuoteDto,
  ) {
    this.source(user, token, d);
    return this.db.transaction(
      async (em) => (await this.prepare(em, user, token, d, false)).quote,
    );
  }
  private qr(code: string, amount: number) {
    const bank = this.config.get<string>('SEPAY_BANK'),
      acc = this.config.get<string>('SEPAY_ACCOUNT');
    if (!bank?.trim() || !acc?.trim()) {
      if (paymentSimulatorEnabled(this.config)) return PLACEHOLDER_QR_URL;
      throw new ServiceUnavailableException('Chưa cấu hình tài khoản nhận QR');
    }
    const normalizedBank = bank.trim().toUpperCase();
    const vietinBank = ['ICB', '970415', 'VIETINBANK'].includes(normalizedBank);
    const url = new URL('https://vietqr.app/img');
    url.search = new URLSearchParams({
      bank: bank.trim(),
      acc: acc.trim(),
      amount: String(amount),
      des: vietinBank ? `SEVQR ${code}` : code,
    }).toString();
    return url.href;
  }
  private tracking(code: string, expiry: number) {
    const mac = createHmac(
      'sha256',
      this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
    )
      .update('guest-confirmation:' + code + ':' + expiry)
      .digest('hex');
    return expiry + '.' + mac;
  }
  private validateToken(code: string, token?: string) {
    if (!token || !/^\d{10,13}\.[0-9a-f]{64}$/.test(token)) return false;
    const expiry = Number(token.split('.')[0]);
    const expected = Buffer.from(this.tracking(code, expiry));
    const actual = Buffer.from(token);
    return (
      expiry > Date.now() &&
      expected.length === actual.length &&
      timingSafeEqual(expected, actual)
    );
  }
  private async detail(em: EntityManager, code: string) {
    const [row] = await em.query(
      `select o.id as "orderId",o.code as "orderNumber",o.status,o.recipient_name as "recipientName",o.recipient_phone as "recipientPhone",o.ship_address_line as "shippingAddress",o.total_amount as "totalAmount",o.subtotal,o.shipping_fee as "shippingFee",o.discount_amount as "discountAmount",p.method,p.status as "paymentStatus",p.transfer_ref as "transferRef",p.qr_code_url as "qrCodeUrl",p.expires_at as "expiresAt" from orders o join payments p on p.order_id=o.id where o.code=$1`,
      [code],
    );
    if (!row) throw new NotFoundException('Không tìm thấy đơn');
    const items = await em.query(
      `select book_id as "bookId",title_snapshot as title,cover_snapshot as "coverUrl",quantity,unit_price as "unitPrice",line_total as "lineTotal" from order_items where order_id=$1 order by book_id`,
      [row.orderId],
    );
    const qrExpired = paymentWindow(row.expiresAt, row.paymentStatus);
    return {
      ...row,
      totalAmount: Number(row.totalAmount),
      subtotal: Number(row.subtotal),
      shippingFee: Number(row.shippingFee),
      discountAmount: Number(row.discountAmount),
      qrExpired,
      qrCodeUrl: qrExpired ? null : row.qrCodeUrl,
      paymentSimulator: paymentSimulatorEnabled(this.config),
      items: items.map((i: { unitPrice: string; lineTotal: string }) => ({
        ...i,
        unitPrice: Number(i.unitPrice),
        lineTotal: Number(i.lineTotal),
      })),
    };
  }
  async place(
    user: string | undefined,
    token: string | undefined,
    d: PlaceDto,
  ) {
    this.source(user, token, d);
    if (user && (!d.addressId || d.contact || d.shippingAddress))
      throw validationError('addressId', 'Member chọn địa chỉ của mình');
    if (!user && (d.addressId || !d.contact || !d.shippingAddress))
      throw validationError('contact', 'Guest cần contact và shippingAddress');
    const key = d.idempotencyKey.toLowerCase();
    const signature = createHash('sha256')
      .update(
        JSON.stringify([
          d.payment.method,
          d.expectedTotal,
          d.addressId ?? null,
          d.contact?.email.toLowerCase(),
          d.contact?.phone,
          d.shippingAddress?.recipientName,
          d.shippingAddress?.addressLine,
          d.note ?? '',
          d.couponCode?.toUpperCase(),
          user ? null : token,
          d.items?.map((l) => [l.bookId.toLowerCase(), l.quantity]).sort(),
        ]),
      )
      .digest('hex')
      .slice(0, 27);
    const storedKey = key + ':' + signature;
    let guest: GuestSnapshot | undefined, email: string | undefined;
    const result = await this.db.transaction(async (em) => {
      await em.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [
        'order:' + (user ?? 'guest') + ':' + key,
      ]);
      const [old] = await em.query(
        'select code,idempotency_key from orders where user_id is not distinct from $1::uuid and left(idempotency_key,36)=$2',
        [user ?? null, key],
      );
      if (old) {
        if (old.idempotency_key !== storedKey)
          throw new ConflictException('Key đã dùng cho yêu cầu khác');
        return this.detail(em, old.code);
      }
      const addr = user
        ? await em.findOneBy(Address, { id: d.addressId, userId: user })
        : null;
      if (user && !addr) throw new NotFoundException('Không tìm thấy địa chỉ');
      const {
        quote: q,
        coupon,
        ttl,
        guest: snapshot,
      } = await this.prepare(em, user, token, d, true);
      if (q.totalAmount !== d.expectedTotal)
        throw new ConflictException(
          'Tổng tiền đã thay đổi, vui lòng lấy quote mới',
        );
      const [o] = await em.query(
        `insert into orders(user_id,guest_email,payment_method,idempotency_key,recipient_name,recipient_phone,ship_address_line,note,subtotal,discount_amount,shipping_fee,total_amount,coupon_id,coupon_code) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning id,code,status`,
        [
          user ?? null,
          d.contact?.email.toLowerCase() ?? null,
          d.payment.method,
          storedKey,
          addr?.recipientName ?? d.shippingAddress!.recipientName,
          addr?.phone ?? d.contact!.phone,
          addr?.addressLine ?? d.shippingAddress!.addressLine,
          d.note ?? null,
          q.subtotal,
          q.discountAmount,
          q.shippingFee,
          q.totalAmount,
          coupon?.id ?? null,
          coupon?.code ?? null,
        ],
      );
      for (const l of q.items) {
        const stock = await em.query(
          'update books set stock=stock-$1 where id=$2 and stock >= $1 returning stock',
          [l.quantity, l.bookId],
        );
        if (!stock[0].length) throw new ConflictException('Không đủ tồn');
        await em.query(
          "insert into stock_movements(book_id,type,quantity,stock_after,ref_type,ref_id,created_by) values($1,'sale',$2,$3,'order',$4,$5)",
          [l.bookId, -l.quantity, stock[0][0].stock, o.id, user ?? null],
        );
        await em.query(
          'insert into order_items(order_id,book_id,title_snapshot,cover_snapshot,unit_price,quantity,line_total) values($1,$2,$3,$4,$5,$6,$7)',
          [
            o.id,
            l.bookId,
            l.title,
            l.coverUrl,
            l.unitPrice,
            l.quantity,
            l.lineTotal,
          ],
        );
      }
      if (coupon) {
        await em.query(
          'update coupons set used_count=used_count+1 where id=$1',
          [coupon.id],
        );
        await em.query(
          'insert into coupon_usages(coupon_id,user_id,order_id,discount_amount) values($1,$2,$3,$4)',
          [coupon.id, user, o.id, q.discountAmount],
        );
      }
      const bank = d.payment.method === PaymentMethod.Banking;
      await em.query(
        `insert into payments(order_id,method,amount,transfer_ref,qr_code_url,expires_at) values($1,$2,$3,$4,$5,case when $6::boolean then now()+$7::int * interval '1 minute' end)`,
        [
          o.id,
          d.payment.method,
          q.totalAmount,
          bank ? o.code : null,
          bank ? this.qr(o.code, q.totalAmount) : null,
          bank,
          ttl,
        ],
      );
      await em.query(
        "insert into order_status_history(order_id,to_status,actor_type,actor_id) values($1,$2,'user',$3)",
        [o.id, o.status, user ?? null],
      );
      if (user)
        await em.query(
          'delete from cart_items i using carts c where c.id=i.cart_id and c.user_id=$1 and i.selected',
          [user],
        );
      if (snapshot) await this.carts.stageGuestCheckout(o.id, snapshot);
      guest = snapshot;
      email = user
        ? (await em.findOneByOrFail(User, { id: user })).email
        : d.contact!.email;
      return this.detail(em, o.code);
    });
    if (guest)
      await this.carts
        .finishGuestCheckout(guest.digest)
        .catch(() => this.log.warn('Đơn đã tạo, chưa dọn được giỏ Guest'));
    if (email)
      await this.mail
        .send('order-status', email, {
          orderCode: result.orderNumber,
          statusLabel:
            result.status === 'pending_payment'
              ? 'Chờ thanh toán'
              : 'Chờ xác nhận',
        })
        .catch(() =>
          this.log.warn('Chưa đưa được email xác nhận đơn vào hàng đợi'),
        );
    return {
      ...result,
      ...(!user
        ? {
            trackingToken: this.tracking(
              result.orderNumber,
              Date.now() + 86400000,
            ),
          }
        : {}),
    };
  }
  /** Chủ đơn (Member) hoặc người giữ trackingToken (Guest); sai thì 404 như đơn không tồn tại. */
  async assertAccess(user: string | undefined, code: string, token?: string) {
    const [o] = await this.db.query(
      'select user_id from orders where code=$1',
      [code],
    );
    if (
      !o ||
      (o.user_id ? o.user_id !== user : !this.validateToken(code, token))
    )
      throw new NotFoundException('Không tìm thấy đơn');
  }
  async confirmation(user: string | undefined, code: string, token?: string) {
    await this.assertAccess(user, code, token);
    return this.detail(this.db.manager, code);
  }
  async track(d: TrackDto) {
    const [o] = await this.db.query(
      'select id,code,status from orders where user_id is null and code=$1 and guest_email=$2',
      [d.orderNumber, d.email.toLowerCase()],
    );
    if (!o) throw new NotFoundException('Không tìm thấy đơn');
    const timeline = await this.db.query(
      'select to_status as status,created_at as at from order_status_history where order_id=$1 order by created_at,id',
      [o.id],
    );
    return { orderNumber: o.code, status: o.status, timeline };
  }
}
