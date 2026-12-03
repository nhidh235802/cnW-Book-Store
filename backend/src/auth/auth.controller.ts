import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuditService } from '../audit/audit.service';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ApiAuth, ApiData, ApiErrors, E } from '../common/swagger/api-docs';
import { MessageDto } from '../common/swagger/message.dto';
import { UserRole } from '../entities';
import { UserProfileDto } from '../users/dto/user-profile.dto';
import { ADMIN_COOKIE, AuthCookies, USER_COOKIE } from './auth-cookie';
import { AuthService } from './auth.service';
import { AuthResultDto } from './dto/auth-response.dto';
import {
  ChangePasswordDto,
  EmailOnlyDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyOtpDto,
} from './dto/auth.dto';

interface AuthResult {
  accessToken: string;
  refreshToken: string;
  refreshExp: number;
  user: unknown;
}

/** Refresh token vào cookie HttpOnly; body chỉ có access token + user. */
function respond(cookies: AuthCookies, res: Response, result: AuthResult) {
  cookies.set(res, result.refreshToken, result.refreshExp);
  return { accessToken: result.accessToken, user: result.user };
}

const OTP_ERRORS = {
  INVALID_OTP: 'Mã OTP sai, hoặc tài khoản không ở trạng thái cần OTP',
  OTP_EXPIRED: 'Mã OTP hết hạn (10 phút) hoặc chưa từng được gửi',
  OTP_ATTEMPTS_EXCEEDED: 'Nhập sai quá 5 lần, mã đã bị hủy — yêu cầu mã mới',
};

const cookieHeader = (name: string, path: string) => ({
  'Set-Cookie': {
    description: `Refresh token trong cookie HttpOnly \`${name}\` (path \`${path}\`, sống 7 ngày). FE không đọc được bằng JS; trình duyệt tự gửi lại ở \`refresh\`/\`logout\`.`,
    schema: { type: 'string' },
  },
});

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  private readonly cookies: AuthCookies;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService,
  ) {
    this.cookies = new AuthCookies(USER_COOKIE, config.get('COOKIE_SECURE') === 'true');
  }

  @Public()
  @Post('register')
  @ApiOperation({
    summary: 'Đăng ký tài khoản',
    description:
      'Tạo tài khoản `unverified` và gửi OTP 6 số qua email (hết hạn sau 10 phút). Đăng ký lại một email chưa xác thực sẽ cập nhật thông tin và gửi OTP mới. Bước tiếp theo: `POST /auth/verify-otp`.',
  })
  @ApiData(MessageDto, { status: 201, description: 'Đã gửi OTP tới email' })
  @ApiErrors(
    E.validation({}),
    E.conflict('Email đã được đăng ký (tài khoản đã xác thực)'),
    E.tooMany('Gửi OTP quá nhanh (cách nhau 60 giây) hoặc quá 5 lần/giờ'),
  )
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @Post('verify-otp')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Xác thực email bằng OTP',
    description: 'OTP đúng → kích hoạt tài khoản và đăng nhập luôn (cấp access token + cookie refresh token).',
  })
  @ApiData(AuthResultDto, {
    description: 'Xác thực thành công, đã đăng nhập',
    headers: cookieHeader(USER_COOKIE.name, USER_COOKIE.path),
  })
  @ApiErrors(E.validation(OTP_ERRORS))
  async verifyOtp(@Body() dto: VerifyOtpDto, @Res({ passthrough: true }) res: Response) {
    return respond(this.cookies, res, await this.auth.verifyEmail(dto));
  }

  @Public()
  @Post('resend-otp')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Gửi lại OTP xác thực email',
    description: 'Luôn trả thông báo trung tính, kể cả khi email không tồn tại hoặc đã xác thực.',
  })
  @ApiData(MessageDto, { description: 'Thông báo trung tính' })
  @ApiErrors(
    E.validation({}),
    E.tooMany('Gửi lại quá nhanh (cách nhau 60 giây) hoặc quá 5 lần/giờ'),
  )
  resendOtp(@Body() dto: EmailOnlyDto) {
    return this.auth.resendOtp(dto.email);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Đăng nhập (web khách)',
    description:
      'Không nhận tài khoản `role = admin` (dùng `/admin/auth/login`). Trả access token (15 phút) trong body, refresh token trong cookie HttpOnly. Tài khoản chưa xác thực: server gửi OTP và trả 403 `EMAIL_NOT_VERIFIED` để FE chuyển sang bước nhập OTP. Sai mật khẩu 5 lần liên tiếp khóa đăng nhập email đó 15 phút (429).',
  })
  @ApiData(AuthResultDto, {
    description: 'Đăng nhập thành công',
    headers: cookieHeader(USER_COOKIE.name, USER_COOKIE.path),
  })
  @ApiErrors(
    E.validation({}),
    {
      status: 401,
      codes: { INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng' },
    },
    E.forbidden({
      EMAIL_NOT_VERIFIED: 'Chưa xác thực email — đã gửi OTP, gọi `POST /auth/verify-otp`',
      ACCOUNT_LOCKED: 'Tài khoản bị admin khóa',
      CUSTOMER_ONLY: 'Đúng mật khẩu nhưng là tài khoản admin',
    }, false),
    E.tooMany('Sai mật khẩu 5 lần liên tiếp — khóa 15 phút'),
  )
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    return respond(this.cookies, res, await this.auth.login(dto, 'user'));
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiCookieAuth(USER_COOKIE.name)
  @ApiOperation({
    summary: 'Làm mới token',
    description:
      'Đọc refresh token từ cookie `refresh_token` (trình duyệt tự gửi, không cần body). Xoay vòng: mỗi refresh token chỉ dùng được một lần, dùng lại sẽ bị từ chối.',
  })
  @ApiData(AuthResultDto, {
    description: 'Cặp token mới',
    headers: cookieHeader(USER_COOKIE.name, USER_COOKIE.path),
  })
  @ApiErrors({
    status: 401,
    codes: {
      INVALID_REFRESH_TOKEN:
        'Thiếu cookie, token sai/hết hạn/đã dùng, bị thu hồi (đăng xuất, đổi mật khẩu…) hoặc tài khoản không còn hoạt động, hoặc là tài khoản admin',
    },
  })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return respond(this.cookies, res, await this.auth.refresh(this.cookies.read(req), 'user'));
  }

  @Post('logout')
  @HttpCode(200)
  @ApiAuth()
  @ApiOperation({
    summary: 'Đăng xuất',
    description: 'Đưa access token hiện tại vào danh sách đen (vô hiệu ngay), xóa refresh token và cookie.',
  })
  @ApiData(MessageDto, { description: 'Đã đăng xuất' })
  @ApiErrors(E.unauthorized())
  logout(
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = this.cookies.read(req);
    this.cookies.clear(res);
    return this.auth.logout(user, token);
  }

  @Post('logout-all')
  @HttpCode(200)
  @ApiAuth()
  @ApiOperation({
    summary: 'Đăng xuất mọi thiết bị',
    description: 'Thu hồi mọi phiên của tài khoản (cả web khách lẫn trang admin).',
  })
  @ApiData(MessageDto, { description: 'Đã đăng xuất khỏi mọi thiết bị' })
  @ApiErrors(E.unauthorized())
  logoutAll(@CurrentUser() user: AuthUser, @Res({ passthrough: true }) res: Response) {
    this.cookies.clear(res);
    return this.auth.logoutAll(user.id);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Quên mật khẩu — gửi OTP',
    description:
      'Luôn trả thông báo trung tính (không lộ email có tồn tại hay không). Chỉ tài khoản `active` mới nhận OTP. Bước tiếp theo: `POST /auth/reset-password`.',
  })
  @ApiData(MessageDto, { description: 'Thông báo trung tính' })
  @ApiErrors(E.validation({}))
  forgotPassword(@Body() dto: EmailOnlyDto) {
    return this.auth.forgotPassword(dto.email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Đặt lại mật khẩu bằng OTP',
    description: 'Thành công thu hồi mọi phiên và xóa khóa đăng nhập; FE chuyển về màn hình đăng nhập.',
  })
  @ApiData(MessageDto, { description: 'Đặt lại mật khẩu thành công' })
  @ApiErrors(E.validation(OTP_ERRORS))
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }

  @Post('change-password')
  @HttpCode(200)
  @ApiAuth()
  @ApiOperation({
    summary: 'M13 Đổi mật khẩu',
    description: 'Thành công thu hồi mọi phiên (kể cả phiên hiện tại) — FE yêu cầu đăng nhập lại.',
  })
  @ApiData(MessageDto, { description: 'Đổi mật khẩu thành công' })
  @ApiErrors(
    E.unauthorized(),
    E.validation({}),
  )
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.cookies.clear(res);
    return this.auth.changePassword(user.id, dto);
  }

  @Get('me')
  @ApiAuth()
  @ApiOperation({ summary: 'Thông tin tài khoản đang đăng nhập' })
  @ApiData(UserProfileDto, { description: 'Hồ sơ tài khoản' })
  @ApiErrors(E.unauthorized(), E.notFound('tài khoản (đã bị xóa)'))
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }
}

/** Cổng đăng nhập riêng cho trang quản trị: chỉ nhận admin, cookie riêng, ghi nhật ký. */
@ApiTags('Admin / Auth')
@Controller('admin/auth')
export class AdminAuthController {
  private readonly cookies: AuthCookies;

  constructor(
    private readonly auth: AuthService,
    private readonly audit: AuditService,
    config: ConfigService,
  ) {
    this.cookies = new AuthCookies(ADMIN_COOKIE, config.get('COOKIE_SECURE') === 'true');
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Đăng nhập trang quản trị',
    description:
      'Chỉ nhận tài khoản `role = admin`. Refresh token nằm trong cookie riêng `admin_refresh_token` nên không đè phiên đăng nhập của web khách. Đăng nhập thành công được ghi vào `audit_logs` (`admin.login`).',
  })
  @ApiData(AuthResultDto, {
    description: 'Đăng nhập admin thành công',
    headers: cookieHeader(ADMIN_COOKIE.name, ADMIN_COOKIE.path),
  })
  @ApiErrors(
    E.validation({}),
    { status: 401, codes: { INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng' } },
    E.forbidden({
      ADMIN_ONLY: 'Đúng mật khẩu nhưng tài khoản không phải admin',
      ACCOUNT_LOCKED: 'Tài khoản bị khóa',
      EMAIL_NOT_VERIFIED: 'Tài khoản chưa xác thực email',
    }, false),
    E.tooMany('Sai mật khẩu 5 lần liên tiếp — khóa 15 phút'),
  )
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.login(dto, 'admin');
    const user = result.user as { id: string };
    await this.audit.log({
      adminId: user.id,
      action: 'admin.login',
      entityType: 'user',
      entityId: user.id,
      req,
    });
    return respond(this.cookies, res, result);
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiCookieAuth(ADMIN_COOKIE.name)
  @ApiOperation({
    summary: 'Làm mới token admin',
    description:
      'Đọc cookie `admin_refresh_token`. Vai trò được đọc lại từ DB nên admin bị hạ quyền thì bị từ chối.',
  })
  @ApiData(AuthResultDto, {
    description: 'Cặp token mới',
    headers: cookieHeader(ADMIN_COOKIE.name, ADMIN_COOKIE.path),
  })
  @ApiErrors({
    status: 401,
    codes: {
      INVALID_REFRESH_TOKEN:
        'Thiếu cookie, token sai/hết hạn/đã dùng, bị thu hồi, hoặc tài khoản không còn là admin',
    },
  })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return respond(this.cookies, res, await this.auth.refresh(this.cookies.read(req), 'admin'));
  }

  @Post('logout')
  @HttpCode(200)
  @Roles(UserRole.Admin)
  @ApiAuth()
  @ApiOperation({ summary: 'Đăng xuất trang quản trị' })
  @ApiData(MessageDto, { description: 'Đã đăng xuất' })
  @ApiErrors(E.unauthorized(), E.forbidden())
  logout(
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = this.cookies.read(req);
    this.cookies.clear(res);
    return this.auth.logout(user, token);
  }

  @Get('me')
  @Roles(UserRole.Admin)
  @ApiAuth()
  @ApiOperation({ summary: 'Thông tin admin đang đăng nhập (hiển thị ở header/sidebar)' })
  @ApiData(UserProfileDto, { description: 'Hồ sơ admin' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('tài khoản (đã bị xóa)'))
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }
}
