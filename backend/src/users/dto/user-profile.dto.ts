import { ApiProperty } from '@nestjs/swagger';
import { UserRole, UserStatus } from '../../entities';

/** Khớp `UserProfile` trong FE_BE_CONTRACT.md. */
export class UserProfileDto {
  @ApiProperty({ format: 'uuid', example: '3f2b9c1e-7a41-4d8e-9b6a-0c5d2e8f1a37' })
  id: string;

  @ApiProperty({ example: 'user@example.com' })
  email: string;

  @ApiProperty({ example: 'Nguyễn Văn A', maxLength: 100 })
  fullName: string;

  @ApiProperty({ type: String, nullable: true, example: '0901234567', maxLength: 15 })
  phone: string | null;

  @ApiProperty({ type: String, nullable: true, example: null })
  avatarUrl: string | null;

  @ApiProperty({ type: String, nullable: true, example: '1999-05-20', description: 'YYYY-MM-DD' })
  birthDate: string | null;

  @ApiProperty({ enum: UserRole, example: UserRole.User })
  role: UserRole;

  @ApiProperty({ enum: UserStatus, example: UserStatus.Active })
  status: UserStatus;

  @ApiProperty({ type: String, format: 'date-time', nullable: true, example: '2026-10-25T03:00:00.000Z' })
  emailVerifiedAt: Date | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-10-25T03:00:00.000Z' })
  createdAt: Date;
}

export class AdminUserRowDto extends UserProfileDto {
  @ApiProperty({ type: String, format: 'date-time', nullable: true, example: null })
  lastLoginAt: Date | null;
}
