import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { PageQueryDto } from '../../common/dto/page.dto';

const DATE_RULE = /^\d{4}-\d{2}-\d{2}$/;

export class AdminAuditLogQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: 'Tìm theo tên/email admin, hành động hoặc id đối tượng' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  adminId?: string;

  @ApiPropertyOptional({ description: 'Khớp tiền tố, ví dụ `coupon.`', example: 'coupon.create' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  action?: string;

  @ApiPropertyOptional({ example: 'coupon' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  entityType?: string;

  @ApiPropertyOptional({ example: '2026-11-01', description: 'Từ ngày (giờ VN), YYYY-MM-DD' })
  @IsOptional()
  @Matches(DATE_RULE, { message: 'from phải dạng YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-11-12', description: 'Đến hết ngày (giờ VN), YYYY-MM-DD' })
  @IsOptional()
  @Matches(DATE_RULE, { message: 'to phải dạng YYYY-MM-DD' })
  to?: string;

  @ApiPropertyOptional({ example: 'created_desc', description: 'Chỉ hỗ trợ `created`' })
  @IsOptional()
  @Matches(/^[a-z_]+_(asc|desc)$/, { message: 'sort phải dạng <tên>_<asc|desc>' })
  sort?: string;
}

export class AuditLogRowDto {
  @ApiProperty({ description: 'bigint dạng chuỗi' }) id: string;
  @ApiProperty({ format: 'uuid', nullable: true }) adminId: string | null;
  @ApiProperty({ nullable: true }) adminName: string | null;
  @ApiProperty({ nullable: true }) adminEmail: string | null;
  @ApiProperty() action: string;
  @ApiProperty() entityType: string;
  @ApiProperty({ format: 'uuid', nullable: true }) entityId: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true }) oldValues: unknown;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true }) newValues: unknown;
  @ApiProperty({ nullable: true }) ip: string | null;
  @ApiProperty({ nullable: true }) userAgent: string | null;
  @ApiProperty() createdAt: Date;
}
