import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { PageQueryDto } from '../../common/dto/page.dto';
import { UserStatus } from '../../entities';
import { AdminUserRowDto } from './user-profile.dto';

export class AdminCustomerQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: 'Tìm theo họ tên (không phân biệt dấu), email hoặc số điện thoại' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  keyword?: string;

  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiPropertyOptional({
    example: 'spent_desc',
    description: 'Dạng <tên>_<asc|desc>; tên: created, name, spent, orders, email, full_name, last_login',
  })
  @IsOptional()
  @Matches(/^[a-z_]+_(asc|desc)$/, { message: 'sort phải dạng <tên>_<asc|desc>' })
  sort?: string;
}

export class CustomerProfileUpdateDto {
  @ApiProperty({ maxLength: 100 })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 100)
  fullName: string;

  /** Cột `users.phone` dài 15 ký tự, tính cả dấu `+`. */
  @ApiProperty({ type: String, nullable: true, maxLength: 15, example: '+84901234567' })
  @IsOptional()
  @Matches(/^\+?[0-9]{8,15}$/, { message: 'phone gồm 8–15 chữ số, có thể bắt đầu bằng +' })
  @MaxLength(15)
  phone: string | null;
}

// ---------- Response DTOs ----------

export class AdminCustomerRowDto extends AdminUserRowDto {
  @ApiProperty({ description: 'Tổng số đơn đã đặt (mọi trạng thái)' }) orderCount: number;
  @ApiProperty({ description: 'Số đơn đã hoàn tất' }) completedCount: number;
  @ApiProperty({ description: 'Tổng chi tiêu — chỉ tính đơn `completed`' }) totalSpent: number;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) lastOrderAt: Date | null;
}

export class CustomerStatusStatsDto {
  @ApiProperty() total: number;
  @ApiProperty() active: number;
  @ApiProperty() unverified: number;
  @ApiProperty() locked: number;
}
