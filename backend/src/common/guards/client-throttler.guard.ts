import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

type IncomingRequest = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
};

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Đúng là server frontend gửi (biết INTERNAL_API_KEY). Chưa đặt key thì không tin ai. */
export function fromFrontend(req: IncomingRequest) {
  const expected = process.env.INTERNAL_API_KEY?.trim();
  const given = req.headers['x-internal-key'];
  return !!expected && typeof given === 'string' && timingSafeEqual(digest(given), digest(expected));
}

/** IP thật của khách: header `x-client-ip` nếu do frontend gửi (đúng key), ngược lại IP kết nối. */
export function clientIp(req: IncomingRequest & { ip?: string }) {
  const ip = req.headers['x-client-ip'];
  return fromFrontend(req) && typeof ip === 'string' && isIP(ip) ? ip : (req.ip ?? 'unknown');
}

/**
 * Giới hạn request theo từng khách. Mọi khách đều đi qua server frontend nên IP nối tới backend là
 * của server đó; frontend gửi kèm IP thật trong `x-client-ip`.
 */
@Injectable()
export class ClientThrottlerGuard extends ThrottlerGuard {
  /** Frontend tự đọc dữ liệu để dựng trang: không thuộc về khách nào nên không đếm. */
  protected async shouldSkip(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<IncomingRequest>();
    return req.method === 'GET' && fromFrontend(req) && !req.headers['x-client-ip'];
  }

  protected getTracker(req: Record<string, any>) {
    const ip = (req as IncomingRequest).headers['x-client-ip'];
    const trusted = fromFrontend(req as IncomingRequest) && typeof ip === 'string' && isIP(ip);
    return super.getTracker(trusted ? { ip } : req);
  }
}
