import { ApiProperty } from '@nestjs/swagger';
import { UserProfileDto } from '../../users/dto/user-profile.dto';

/**
 * Đăng nhập / xác thực OTP / làm mới token. Refresh token KHÔNG nằm trong body:
 * nó được đặt trong cookie HttpOnly (`Set-Cookie`) và FE không đọc được bằng JS.
 */
export class AuthResultDto {
  @ApiProperty({
    description: 'JWT, sống 15 phút. Gửi trong header `Authorization: Bearer <accessToken>`',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken: string;

  @ApiProperty({ type: UserProfileDto })
  user: UserProfileDto;
}
