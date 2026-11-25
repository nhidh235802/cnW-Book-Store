import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { UserRole } from '../../entities';

/** Gắn vào request bởi JwtAuthGuard: hợp đồng chung cho mọi module. */
export interface AuthUser {
  id: string;
  role: UserRole;
  /** jti của access token hiện tại (dùng cho logout/blacklist). */
  jti: string;
  /** Hết hạn access token (giây epoch). */
  exp: number;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest<Request & { user: AuthUser }>();
    return request.user;
  },
);
