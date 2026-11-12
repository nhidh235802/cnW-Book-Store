import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PageQueryDto } from '../../common/dto/page.dto';
import { ComplaintStatus, ComplaintType } from '../../entities';

export class AdminComplaintQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: ComplaintStatus })
  @IsOptional()
  @IsEnum(ComplaintStatus)
  status?: ComplaintStatus;

  @ApiPropertyOptional({ enum: ComplaintType })
  @IsOptional()
  @IsEnum(ComplaintType)
  type?: ComplaintType;

  @ApiPropertyOptional({ description: 'Tìm theo mã khiếu nại / chủ đề / email khách' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ example: 'created_desc', description: 'Tên: created' })
  @IsOptional()
  @Matches(/^[a-z_]+_(asc|desc)$/, { message: 'sort phải dạng <tên>_<asc|desc>' })
  sort?: string;
}

export const COMPLAINT_TARGET_STATUSES = [
  ComplaintStatus.InProgress,
  ComplaintStatus.Resolved,
  ComplaintStatus.Rejected,
] as const;

export class UpdateComplaintStatusDto {
  @ApiProperty({ enum: COMPLAINT_TARGET_STATUSES })
  @IsIn(COMPLAINT_TARGET_STATUSES)
  status: (typeof COMPLAINT_TARGET_STATUSES)[number];

  @ApiPropertyOptional({ description: 'Bắt buộc khi status = resolved hoặc rejected' })
  @ValidateIf((o) => o.status !== ComplaintStatus.InProgress)
  @IsString()
  @MaxLength(2000)
  resolutionNote?: string;
}

// ---------- Response DTOs ----------

class ComplaintUserBriefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() fullName: string;
  @ApiProperty() email: string;
}

export class AdminComplaintRowDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() code: string;
  @ApiProperty({ enum: ComplaintType }) type: ComplaintType;
  @ApiProperty() subject: string;
  @ApiProperty({ enum: ComplaintStatus }) status: ComplaintStatus;
  @ApiProperty({ type: ComplaintUserBriefDto }) user: ComplaintUserBriefDto;
  @ApiProperty({ nullable: true }) orderCode: string | null;
  @ApiProperty() createdAt: Date;
}

export class AdminComplaintDetailDto extends AdminComplaintRowDto {
  @ApiProperty() content: string;
  @ApiProperty({ type: [String], nullable: true }) imageUrls: string[] | null;
  @ApiProperty({ nullable: true }) resolutionNote: string | null;
  @ApiProperty({ nullable: true }) resolvedAt: Date | null;
  @ApiProperty({
    type: 'object',
    nullable: true,
    additionalProperties: true,
    description: '{ id, code, status } của đơn liên quan, null nếu không gắn đơn',
  })
  order: Record<string, unknown> | null;
}

export class ComplaintStatsDto {
  @ApiProperty() total: number;
  @ApiProperty() new: number;
  @ApiProperty() inProgress: number;
  @ApiProperty() resolved: number;
  @ApiProperty() rejected: number;
}
