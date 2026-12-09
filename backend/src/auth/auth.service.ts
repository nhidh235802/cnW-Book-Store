import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import Redis from 'ioredis';
import { ErrorCode, forbidden, unauthorized, validationError } from '../common/errors';
import { MailService } from '../mail/mail.service';
import { InjectRedis } from '../redis/redis.module';
import { OtpPurpose, RedisKeys } from '../redis/redis.keys';
import { User, UserRole, UserStatus } from '../entities';
import { UsersService } from '../users/users.service';
import { OTP_TTL_SECONDS, OtpService, OtpVerifyResult } from './otp.service';
import { TokenPair, TokenService } from './token.service';
import {
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyOtpDto,
} from './dto/auth.dto';

const MAX_LOGIN_FAILS = 5;
const LOGIN_LOCK_SECONDS = 15 * 60;
export type AuthScope = 'user' | 'admin';
const NEUTRAL = 'Nếu email hợp lệ, mã xác thực đã được gửi';

interface PendingRegistration {
  email: string;
  fullName: string;
  passwordHash: string;
}

/** Khớp `UserProfile` trong FE_BE_CONTRACT.md. */
export function toUserProfile(u: User) {
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    phone: u.phone,
    avatarUrl: u.avatarUrl,
    birthDate: u.birthDate,
    role: u.role,
    status: u.status,
    emailVerifiedAt: u.emailVerifiedAt,
    createdAt: u.createdAt,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly tokens: TokenService,
    private readonly otp: OtpService,
    private readonly mail: MailService,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  private async sendOtp(purpose: OtpPurpose, user: Pick<User, 'email' | 'fullName'>) {
    const code = await this.otp.issue(purpose, user.email);
    await this.mail.send('otp', user.email, {
      fullName: user.fullName,
      code,
      purpose,
      ttlMinutes: OTP_TTL_SECONDS / 60,
    });
  }

  private throwOtpError(result: Exclude<OtpVerifyResult, 'ok'>): never {
    const spec = {
      invalid: [ErrorCode.InvalidOtp, 'Mã OTP không đúng'],
      expired: [ErrorCode.OtpExpired, 'Mã OTP đã hết hạn hoặc không tồn tại'],
      locked: [
        ErrorCode.OtpAttemptsExceeded,
        'Nhập sai quá 5 lần, mã đã bị hủy. Vui lòng yêu cầu mã mới',
      ],
    }[result];
    throw new UnprocessableEntityException({ code: spec[0], message: spec[1] });
  }

  private async authResult(user: User, pair: TokenPair) {
    return {
      accessToken: pair.accessToken,
      refreshToken: pair.refreshToken,
      refreshExp: pair.refreshExp,
      user: toUserProfile(user),
    };
  }

  async register(dto: RegisterDto) {
    if (dto.password !== dto.confirmPassword) {
      throw validationError('confirmPassword', 'Mật khẩu nhập lại không khớp');
    }
    const existing = await this.users.findByEmail(dto.email);
    if (existing && existing.status !== UserStatus.Unverified) {
      throw new ConflictException('Email đã được đăng ký');
    }

    const passwordHash = await argon2.hash(dto.password);
    await this.sendOtp('verify_email', { email: dto.email, fullName: dto.fullName });
    const pending: PendingRegistration = {
      email: dto.email,
      fullName: dto.fullName,
      passwordHash,
    };
    await this.redis.set(
      RedisKeys.pendingRegistration(dto.email),
      JSON.stringify(pending),
      'EX',
      OTP_TTL_SECONDS,
    );
    return { message: 'Đã gửi mã OTP tới email, vui lòng xác thực' };
  }

  async verifyEmail(dto: VerifyOtpDto) {
    const [pendingRaw, existing] = await Promise.all([
      this.redis.get(RedisKeys.pendingRegistration(dto.email)),
      this.users.findByEmail(dto.email),
    ]);
    if (existing && existing.status !== UserStatus.Unverified) {
      throw new UnprocessableEntityException({
        code: ErrorCode.InvalidOtp,
        message: 'Mã OTP không đúng hoặc đã hết hạn',
      });
    }
    if (!pendingRaw && !existing) {
      throw new UnprocessableEntityException({
        code: ErrorCode.InvalidOtp,
        message: 'Mã OTP không đúng hoặc đã hết hạn',
      });
    }

    const result = await this.otp.verify('verify_email', dto.email, dto.otp);
    if (result !== 'ok') this.throwOtpError(result);

    const pending = pendingRaw
      ? (JSON.parse(pendingRaw) as PendingRegistration)
      : undefined;

    let user: User;
    if (existing) {
      if (pending) {
        await this.users.updateUnverified(existing.id, {
          passwordHash: pending.passwordHash,
          fullName: pending.fullName,
        });
        existing.fullName = pending.fullName;
      }
      await this.users.markVerified(existing.id);
      existing.status = UserStatus.Active;
      existing.emailVerifiedAt = new Date();
      user = existing;
    } else {
      user = await this.users.createVerified({
        email: pending!.email,
        passwordHash: pending!.passwordHash,
        fullName: pending!.fullName,
      });
    }

    await this.redis.del(RedisKeys.pendingRegistration(dto.email));
    return this.authResult(user, await this.tokens.issuePair(user));
  }

  async resendOtp(email: string) {
    const pendingRaw = await this.redis.get(RedisKeys.pendingRegistration(email));
    if (pendingRaw) {
      const pending = JSON.parse(pendingRaw) as PendingRegistration;
      await this.sendOtp('verify_email', {
        email: pending.email,
        fullName: pending.fullName,
      });
      await this.redis.expire(
        RedisKeys.pendingRegistration(email),
        OTP_TTL_SECONDS,
      );
      return { message: NEUTRAL };
    }

    const user = await this.users.findByEmail(email);
    if (user?.status === UserStatus.Unverified) {
      await this.sendOtp('verify_email', user);
    }
    return { message: NEUTRAL };
  }

  async login(dto: LoginDto, scope: AuthScope = 'user') {
    const lockTtl = await this.redis.ttl(RedisKeys.loginLock(dto.email));
    if (lockTtl > 0) {
      throw new HttpException(
        `Đăng nhập sai quá nhiều lần, thử lại sau ${Math.ceil(lockTtl / 60)} phút`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.users.findByEmailWithPassword(dto.email);
    const valid = user ? await argon2.verify(user.passwordHash, dto.password) : false;
    if (!user || !valid) {
      await this.registerLoginFailure(dto.email);
      throw unauthorized(ErrorCode.InvalidCredentials, 'Email hoặc mật khẩu không đúng');
    }
    await this.redis.del(RedisKeys.loginFail(dto.email));

    if (user.status === UserStatus.Unverified) {
      throw unauthorized(ErrorCode.InvalidCredentials, 'Email hoặc mật khẩu không đúng');
    }
    if (user.status === UserStatus.Locked || (user.lockedUntil && user.lockedUntil > new Date())) {
      throw forbidden(ErrorCode.AccountLocked, 'Tài khoản đã bị khóa');
    }

    // Cổng admin chỉ nhận tài khoản admin (mật khẩu đã đúng nên không lộ thêm thông tin về email).
    if (scope === 'admin' && user.role !== UserRole.Admin) {
      throw forbidden(ErrorCode.AdminOnly, 'Tài khoản không có quyền quản trị');
    }
    // Ngược lại, web khách không nhận admin: các route member chỉ cho role `user`.
    if (scope === 'user' && user.role === UserRole.Admin) {
      throw forbidden(ErrorCode.CustomerOnly, 'Tài khoản quản trị phải đăng nhập ở trang quản trị');
    }

    await this.users.touchLogin(user.id);
    return this.authResult(user, await this.tokens.issuePair(user));
  }

  private async registerLoginFailure(email: string) {
    const key = RedisKeys.loginFail(email);
    const fails = await this.redis.incr(key);
    if (fails === 1) await this.redis.expire(key, LOGIN_LOCK_SECONDS);
    if (fails >= MAX_LOGIN_FAILS) {
      await this.redis.set(RedisKeys.loginLock(email), '1', 'EX', LOGIN_LOCK_SECONDS);
      await this.redis.del(key);
    }
  }

  async refresh(refreshToken: string | undefined, scope: AuthScope = 'user') {
    if (!refreshToken) {
      throw unauthorized(ErrorCode.InvalidRefreshToken, 'Thiếu refresh token');
    }
    const payload = await this.tokens.consumeRefresh(refreshToken);
    const user = await this.users.findById(payload.sub);
    if (!user || user.status !== UserStatus.Active) {
      throw unauthorized(ErrorCode.InvalidRefreshToken, 'Tài khoản không khả dụng');
    }
    // Vai trò lấy từ DB: bị hạ quyền thì token mới không còn quyền admin.
    if (scope === 'admin' && user.role !== UserRole.Admin) {
      throw unauthorized(ErrorCode.InvalidRefreshToken, 'Tài khoản không có quyền quản trị');
    }
    // Được cấp quyền admin, hoặc đã đăng nhập web khách từ trước: phiên khách kết thúc.
    if (scope === 'user' && user.role === UserRole.Admin) {
      throw unauthorized(ErrorCode.InvalidRefreshToken, 'Tài khoản quản trị không dùng web khách');
    }
    return this.authResult(user, await this.tokens.issuePair(user));
  }

  async logout(access: { jti: string; exp: number }, refreshToken: string | undefined) {
    await this.tokens.blacklistAccess(access.jti, access.exp);
    await this.tokens.revokeRefresh(refreshToken);
    return { message: 'Đã đăng xuất' };
  }

  async logoutAll(userId: string) {
    await this.tokens.revokeAllForUser(userId);
    return { message: 'Đã đăng xuất khỏi mọi thiết bị' };
  }

  async forgotPassword(email: string) {
    const user = await this.users.findByEmail(email);
    if (user?.status === UserStatus.Active) {
      try {
        await this.sendOtp('reset_password', user);
      } catch (e) {
        // Bị giới hạn tốc độ vẫn trả thông báo trung tính để không lộ email tồn tại.
        if (!(e instanceof HttpException)) throw e;
      }
    }
    return { message: NEUTRAL };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.users.findByEmail(dto.email);
    const result = await this.otp.verify('reset_password', dto.email, dto.otp);
    if (!user || user.status !== UserStatus.Active) {
      throw new UnprocessableEntityException({
        code: ErrorCode.InvalidOtp,
        message: 'Mã OTP không đúng hoặc đã hết hạn',
      });
    }
    if (result !== 'ok') this.throwOtpError(result);

    await this.users.setPassword(user.id, await argon2.hash(dto.newPassword));
    await this.tokens.revokeAllForUser(user.id);
    await this.redis.del(RedisKeys.loginFail(dto.email), RedisKeys.loginLock(dto.email));
    return { message: 'Đặt lại mật khẩu thành công, vui lòng đăng nhập' };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.users.findByIdWithPassword(userId);
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản');
    if (!(await argon2.verify(user.passwordHash, dto.oldPassword))) {
      throw validationError('oldPassword', 'Mật khẩu cũ không đúng');
    }
    if (dto.oldPassword === dto.newPassword) {
      throw validationError('newPassword', 'Mật khẩu mới phải khác mật khẩu cũ');
    }
    await this.users.setPassword(userId, await argon2.hash(dto.newPassword));
    // Thu hồi mọi phiên (kể cả phiên hiện tại): người dùng đăng nhập lại.
    await this.tokens.revokeAllForUser(userId);
    return { message: 'Đổi mật khẩu thành công, vui lòng đăng nhập lại' };
  }

  async me(userId: string) {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản');
    return toUserProfile(user);
  }
}
