import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { PageQueryDto } from '../../common/dto/page.dto';
import { UserRole, UserStatus } from '../../entities';

export class AdminUserQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: 'Tìm theo email hoặc họ tên' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  keyword?: string;

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiPropertyOptional({
    example: 'created_desc',
    description: 'Dạng <tên>_<asc|desc>; tên: created, last_login, email, full_name',
  })
  @IsOptional()
  @Matches(/^[a-z_]+_(asc|desc)$/, { message: 'sort phải dạng <tên>_<asc|desc>' })
  sort?: string;
}

export class UpdateUserStatusDto {
  @ApiProperty({ enum: ['active', 'locked'] })
  @IsIn([UserStatus.Active, UserStatus.Locked])
  status: UserStatus.Active | UserStatus.Locked;

  @ApiPropertyOptional({ description: 'Lý do, ghi vào nhật ký (cắt khoảng trắng; để trống coi như không có)' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() || undefined : value))
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class UpdateUserRoleDto {
  @ApiProperty({ enum: UserRole })
  @IsEnum(UserRole)
  role: UserRole;
}
