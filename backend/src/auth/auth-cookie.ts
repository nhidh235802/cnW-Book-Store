import type { CookieOptions, Request, Response } from 'express';

/**
 * Cookie refresh token. Admin site (Vite :5173) và web khách (Next :3000) cùng host `localhost`
 * nên cookie dùng chung giữa các cổng; tách tên + path để hai phiên không đè lên nhau.
 */
export interface RefreshCookie {
  name: string;
  path: string;
}

export const USER_COOKIE: RefreshCookie = { name: 'refresh_token', path: '/api/v1/auth' };
export const ADMIN_COOKIE: RefreshCookie = {
  name: 'admin_refresh_token',
  path: '/api/v1/admin/auth',
};

export class AuthCookies {
  constructor(
    private readonly cookie: RefreshCookie,
    private readonly secure: boolean,
  ) {}

  private options(): CookieOptions {
    return { httpOnly: true, secure: this.secure, sameSite: 'lax', path: this.cookie.path };
  }

  set(res: Response, token: string, expSeconds: number) {
    res.cookie(this.cookie.name, token, {
      ...this.options(),
      maxAge: Math.max(expSeconds * 1000 - Date.now(), 0),
    });
  }

  clear(res: Response) {
    res.clearCookie(this.cookie.name, this.options());
  }

  read(req: Request): string | undefined {
    return (req.cookies as Record<string, string> | undefined)?.[this.cookie.name];
  }
}
