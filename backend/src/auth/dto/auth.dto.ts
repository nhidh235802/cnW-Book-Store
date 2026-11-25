import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';

const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
const PASSWORD_MESSAGE = 'Mật khẩu từ 8 ký tự, gồm cả chữ và số';
const PASSWORD_DESC = 'Từ 8 đến 72 ký tự, gồm cả chữ và số';
const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

class EmailDto {
  @ApiProperty({ example: 'user@example.com', description: 'Tự chuyển về chữ thường' })
  @Transform(normalizeEmail)
  @IsEmail()
  email: string;
}

export class RegisterDto extends EmailDto {
  @ApiProperty({ example: 'Nguyễn Văn A', minLength: 1, maxLength: 100 })
  @IsString()
  @Length(1, 100)
  fullName: string;

  @ApiProperty({ example: 'Matkhau123', description: PASSWORD_DESC })
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  password: string;

  @ApiProperty({ example: 'Matkhau123', description: 'Phải trùng `password`' })
  @IsString()
  confirmPassword: string;
}

export class VerifyOtpDto extends EmailDto {
  @ApiProperty({ example: '123456', description: 'Mã 6 chữ số gửi qua email, hiệu lực 10 phút' })
  @Matches(/^\d{6}$/, { message: 'OTP gồm 6 chữ số' })
  otp: string;
}

export class EmailOnlyDto extends EmailDto {}

export class LoginDto extends EmailDto {
  @ApiProperty({ example: 'Matkhau123' })
  @IsString()
  @MaxLength(72)
  password: string;
}

export class ResetPasswordDto extends VerifyOtpDto {
  @ApiProperty({ example: 'Matkhau456', description: PASSWORD_DESC })
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  newPassword: string;
}

export class ChangePasswordDto {
  @ApiProperty({ example: 'Matkhau123' })
  @IsString()
  @MaxLength(72)
  oldPassword: string;

  @ApiProperty({ example: 'Matkhau456', description: `${PASSWORD_DESC}; phải khác mật khẩu cũ` })
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  newPassword: string;
}
