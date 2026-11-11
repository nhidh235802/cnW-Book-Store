import {
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import Redis from 'ioredis';
import { DataSource, EntityManager, In, IsNull } from 'typeorm';
import {
  Book,
  BookStatus,
  Cart,
  CartItem,
  Coupon,
  CouponUsage,
} from '../entities';
import { validationError } from '../common/errors';
import { InjectRedis } from '../redis/redis.module';
import { RedisKeys } from '../redis/redis.keys';
import { SettingsService } from '../settings/settings.service';
import {
  AddItemDto,
  AdjustmentDto,
  CartViewDto,
  MergeDto,
  PromoDto,
  UpdateItemDto,
} from './cart.dto';

interface Line {
  id: string;
  bookId: string;
  quantity: number;
  selected: boolean;
  observedPrice: number | null;
}
type Action =
  | { kind: 'read' | 'clear' }
  | { kind: 'add'; dto: AddItemDto }
  | { kind: 'update'; id: string; dto: UpdateItemDto }
  | { kind: 'remove'; id: string };
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const ttl = 7 * 24 * 3600;
const price = (b: Book) => b.salePrice ?? b.price;
const sellable = (b: Book | undefined): b is Book =>
  !!b && !b.deletedAt && b.status === BookStatus.Active;

@Injectable()
export class CartService {
  constructor(
    private readonly db: DataSource,
    @InjectRedis() private readonly redis: Redis,
    private readonly settings: SettingsService,
  ) {}
  private digest(token: string) {
    if (!/^[a-f0-9]{64}$/.test(token))
      throw validationError('X-Cart-Token', 'Token giỏ không hợp lệ');
    return hash(token);
  }
  // Cùng thứ tự khóa cho mọi writer, kể cả merge qua hai kho lưu trữ.
  private async lock(em: EntityManager, key: string) {
    await em.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [
      key,
    ]);
  }
  private async guest(em: EntityManager, digest: string): Promise<Line[]> {
    await this.reconcileGuestCheckout(em, digest);
    if (
      (
        await em.query('select 1 from cart_merges where guest_hash=$1', [
          digest,
        ])
      ).length
    )
      throw new GoneException('Giỏ khách đã được gộp');
    const json = await this.redis.get(RedisKeys.guestCart(digest));
    if (!json) throw new GoneException('Giỏ khách đã hết hạn');
    return JSON.parse(json);
  }
  private async member(em: EntityManager, userId: string, create: boolean) {
    let cart = await em.findOneBy(Cart, { userId });
    if (!cart && create)
      cart = await em.save(Cart, em.create(Cart, { userId }));
    const lines: Line[] = cart
      ? await em.find(CartItem, {
          where: { cartId: cart.id },
          order: { createdAt: 'ASC', id: 'ASC' },
        })
      : [];
    return { cart, lines };
  }
  private async books(em: EntityManager, ids: string[]) {
    const keys = [...new Set(ids)];
    const rows = keys.length
      ? await em.find(Book, { where: { id: In(keys) }, withDeleted: true })
      : [];
    return new Map(rows.map((b) => [b.id, b]));
  }
  private view(lines: Line[], books: Map<string, Book>): CartViewDto {
    const items = lines.flatMap((l) => {
      const b = books.get(l.bookId);
      if (!b) return []; // Sách xóa cứng: DB cascade; giỏ Redis có thể còn ID cũ.
      const warning =
        b.deletedAt || b.status !== BookStatus.Active
          ? 'unavailable'
          : b.stock === 0
            ? 'out_of_stock'
            : b.stock < l.quantity
              ? 'insufficient_stock'
              : l.observedPrice !== null && l.observedPrice !== price(b)
                ? 'price_changed'
                : undefined;
      return [
        {
          id: l.id,
          quantity: l.quantity,
          selected: l.selected,
          book: {
            id: b.id,
            title: b.title,
            slug: b.slug,
            coverUrl: b.coverUrl,
            stock: b.stock,
            price: b.price,
            salePrice: b.salePrice,
          },
          warning,
        },
      ];
    });
    return {
      items,
      selectedSubtotal: items.reduce(
        (sum, l) =>
          sum +
          (l.selected ? (l.book.salePrice ?? l.book.price) * l.quantity : 0),
        0,
      ),
    };
  }
  private apply(lines: Line[], action: Action, books: Map<string, Book>) {
    if (action.kind === 'read') return;
    if (action.kind === 'clear') {
      lines.length = 0;
      return;
    }
    if (action.kind === 'add') {
      const b = books.get(action.dto.bookId);
      if (!sellable(b))
        throw new NotFoundException('Không tìm thấy sách đang bán');
      const old = lines.find((l) => l.bookId === b.id);
      const quantity = (old?.quantity ?? 0) + action.dto.quantity;
      if (quantity > b.stock)
        throw new ConflictException('Số lượng vượt tồn kho');
      if (old) {
        old.quantity = quantity;
        old.selected = action.dto.selected ?? old.selected;
        old.observedPrice = price(b);
      } else
        lines.push({
          id: randomUUID(),
          bookId: b.id,
          quantity,
          selected: action.dto.selected ?? true,
          observedPrice: price(b),
        });
      return;
    }
    if (action.kind !== 'update' && action.kind !== 'remove') return;
    const index = lines.findIndex((l) => l.id === action.id.toLowerCase());
    if (index < 0) throw new NotFoundException('Không tìm thấy dòng giỏ hàng');
    if (action.kind === 'remove') {
      lines.splice(index, 1);
      return;
    }
    const l = lines[index],
      b = books.get(l.bookId),
      d = action.dto;
    if (d.quantity === undefined && d.selected === undefined)
      throw validationError('quantity', 'Cần quantity hoặc selected');
    if (d.quantity !== undefined || d.selected === true) {
      if (!sellable(b) || (d.quantity ?? l.quantity) > b.stock)
        throw new ConflictException('Sách không khả dụng hoặc không đủ tồn');
      l.observedPrice = price(b);
    }
    l.quantity = d.quantity ?? l.quantity;
    l.selected = d.selected ?? l.selected;
  }
  private async persist(
    em: EntityManager,
    cartId: string,
    before: Line[],
    after: Line[],
  ) {
    const keep = new Set(after.map((l) => l.id));
    const removed = before.filter((l) => !keep.has(l.id)).map((l) => l.id);
    if (removed.length) await em.delete(CartItem, { cartId, id: In(removed) });
    const previous = new Map(before.map((l) => [l.id, l]));
    const changed = after.filter((l) => {
      const old = previous.get(l.id);
      return (
        !old ||
        l.quantity !== old.quantity ||
        l.selected !== old.selected ||
        l.observedPrice !== old.observedPrice
      );
    });
    if (changed.length)
      await em.save(
        CartItem,
        changed.map((l) => em.create(CartItem, { ...l, cartId })),
      );
  }
  async access(
    user: string | undefined,
    token: string | undefined,
    action: Action,
  ): Promise<CartViewDto> {
    const issued =
      !user && token === undefined && action.kind === 'add'
        ? randomBytes(32).toString('hex')
        : undefined;
    const source = issued ?? token;
    const digest =
      !user && source !== undefined ? this.digest(source) : undefined;
    return this.db.transaction(async (em) => {
      if (user || digest)
        await this.lock(
          em,
          user ? 'cart:user:' + user : 'cart:guest:' + digest,
        );
      const member = user
        ? await this.member(em, user, action.kind === 'add')
        : undefined;
      const lines =
        member?.lines ??
        (digest && !issued ? await this.guest(em, digest) : []);
      const before = lines.map((l) => ({ ...l }));
      const ids = lines.map((l) => l.bookId);
      if (action.kind === 'add') ids.push(action.dto.bookId);
      const books = await this.books(em, ids);
      this.apply(lines, action, books);
      if (action.kind !== 'read') {
        if (member?.cart) await this.persist(em, member.cart.id, before, lines);
        else if (digest)
          await this.redis.set(
            RedisKeys.guestCart(digest),
            JSON.stringify(lines),
            'EX',
            ttl,
          );
      }
      return {
        ...this.view(lines, books),
        ...(issued ? { cartToken: issued } : {}),
      };
    });
  }
  async merge(
    user: string,
    key: string | undefined,
    token: string | undefined,
    dto: MergeDto,
  ) {
    if (!key || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key))
      throw validationError(
        'Idempotency-Key',
        'Cần UUID cố định cho mỗi lần gộp',
      );
    if ((token !== undefined) === (dto.items !== undefined))
      throw validationError('items', 'Chọn một nguồn: items hoặc X-Cart-Token');
    const digest = token === undefined ? undefined : this.digest(token);
    const fingerprint =
      digest ??
      hash(
        JSON.stringify(
          dto.items!.map((i) => [i.bookId, i.quantity, i.selected ?? true]),
        ),
      );
    const result = await this.db.transaction(async (em) => {
      await this.lock(em, 'cart:user:' + user);
      if (digest) await this.lock(em, 'cart:guest:' + digest);
      const [receipt] = await em.query(
        'select fingerprint, adjustments from cart_merges where user_id=$1 and request_key=$2',
        [user, key],
      );
      if (receipt && receipt.fingerprint !== fingerprint)
        throw new ConflictException('Idempotency-Key đã dùng cho giỏ khác');
      const { cart, lines } = await this.member(em, user, true);
      const incoming = receipt
        ? []
        : digest
          ? await this.guest(em, digest)
          : dto.items!;
      const books = await this.books(
        em,
        [...lines, ...incoming].map((l) => l.bookId),
      );
      if (receipt)
        return {
          ...this.view(lines, books),
          adjustments: receipt.adjustments as AdjustmentDto[],
        };
      const before = lines.map((l) => ({ ...l }));
      const adjustments: AdjustmentDto[] = [];
      for (const item of incoming) {
        const old = lines.find((l) => l.bookId === item.bookId),
          b = books.get(item.bookId);
        const requested = item.quantity;
        if (old && sellable(b) && b.stock > 0 && old.quantity > b.stock)
          old.quantity = b.stock;
        const accepted = sellable(b)
          ? Math.min(requested, Math.max(0, b.stock - (old?.quantity ?? 0)))
          : 0;
        if (accepted !== requested)
          adjustments.push({ bookId: item.bookId, requested, accepted });
        if (accepted)
          this.apply(
            lines,
            {
              kind: 'add',
              dto: {
                bookId: item.bookId,
                quantity: accepted,
                selected: old?.selected ?? item.selected,
              },
            },
            books,
          );
      }
      await this.persist(em, cart!.id, before, lines);
      await em.query(
        'insert into cart_merges(user_id,request_key,fingerprint,guest_hash,adjustments) values ($1,$2,$3,$4,$5)',
        [user, key, fingerprint, digest ?? null, JSON.stringify(adjustments)],
      );
      return { ...this.view(lines, books), adjustments };
    });
    if (digest) await this.redis.del(RedisKeys.guestCart(digest));
    return result;
  }
  async promo(user: string, dto: PromoDto) {
    const cart = await this.access(user, undefined, { kind: 'read' });
    const selected = cart.items.filter((l) => l.selected);
    if (!selected.length)
      throw validationError('items', 'Chọn ít nhất một sách');
    if (selected.some((l) => l.warning && l.warning !== 'price_changed'))
      throw new ConflictException('Kiểm tra lại các dòng đã chọn');
    const { coupon, discountAmount } = await this.discount(
      this.db.manager,
      user,
      dto,
      cart.selectedSubtotal,
      false,
    );
    return {
      code: coupon.code,
      discountAmount,
      newTotal:
        cart.selectedSubtotal -
        discountAmount +
        (await this.settings.shippingFee()),
    };
  }
  async discount(
    em: EntityManager,
    user: string,
    dto: PromoDto,
    subtotal: number,
    lock: boolean,
  ) {
    const c = await em.findOne(Coupon, {
      where: {
        code: dto.code.trim().toUpperCase(),
      },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    const now = new Date();
    if (
      !c ||
      !c.isActive ||
      now < c.startsAt ||
      now >= c.endsAt ||
      (c.paymentMethod && c.paymentMethod !== dto.paymentMethod) ||
      subtotal < c.minOrderAmount ||
      (c.usageLimit !== null && c.usedCount >= c.usageLimit)
    )
      throw validationError(
        'code',
        'Mã không hợp lệ hoặc không đủ điều kiện áp dụng',
      );
    const used = await em.countBy(CouponUsage, {
      userId: user,
      couponId: c.id,
      releasedAt: IsNull(),
    });
    if (used >= c.perUserLimit)
      throw validationError('code', 'Đã hết lượt dùng cho tài khoản');
    const discountAmount = Math.min(
      subtotal,
      c.discountType === 'percent'
        ? Math.min(
            Math.floor((subtotal * c.discountValue) / 100),
            c.maxDiscount ?? Infinity,
          )
        : c.discountValue,
    );
    return { coupon: c, discountAmount };
  }
  async checkoutLines(em: EntityManager, user?: string, token?: string) {
    if (user) {
      await this.lock(em, 'cart:user:' + user);
      const { lines } = await this.member(em, user, false);
      return { lines: lines.filter((l) => l.selected) };
    }
    const digest = this.digest(token!);
    await this.lock(em, 'cart:guest:' + digest);
    const all = await this.guest(em, digest);
    return {
      lines: all.filter((l) => l.selected),
      guest: {
        digest,
        snapshot: JSON.stringify(all),
        remaining: JSON.stringify(all.filter((l) => !l.selected)),
      },
    };
  }
  async stageGuestCheckout(
    orderId: string,
    g: {
      digest: string;
      snapshot: string;
      remaining: string;
    },
  ) {
    await this.redis.set(
      RedisKeys.guestCheckout(g.digest),
      JSON.stringify({ orderId, snapshot: g.snapshot, remaining: g.remaining }),
      'EX',
      ttl,
    );
  }
  // Dưới cùng khóa giỏ: sau crash, tra đơn để phân biệt commit và rollback.
  private async reconcileGuestCheckout(em: EntityManager, digest: string) {
    const marker = RedisKeys.guestCheckout(digest),
      json = await this.redis.get(marker);
    if (!json) return;
    const { orderId, snapshot, remaining } = JSON.parse(json);
    const key = RedisKeys.guestCart(digest);
    if (
      (await em.query('select 1 from orders where id=$1', [orderId])).length &&
      (await this.redis.get(key)) === snapshot
    )
      await this.redis.set(key, remaining, 'KEEPTTL');
    await this.redis.del(marker);
  }
  async finishGuestCheckout(digest: string) {
    await this.db.transaction(async (em) => {
      await this.lock(em, 'cart:guest:' + digest);
      await this.reconcileGuestCheckout(em, digest);
    });
  }
}
