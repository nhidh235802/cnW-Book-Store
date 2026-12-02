import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { PageQueryDto } from '../../common/dto/page.dto';
import { ContentStatus } from '../../entities';

export class AdminReviewQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: ContentStatus })
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;

  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  bookId?: string;

  @ApiPropertyOptional({ description: 'Tìm theo tên sách, tiêu đề review, tên người viết (không phân biệt dấu) hoặc email' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ example: 'created_desc', description: 'Tên: created, rating' })
  @IsOptional()
  @Matches(/^[a-z_]+_(asc|desc)$/, { message: 'sort phải dạng <tên>_<asc|desc>' })
  sort?: string;
}

export class UpdateReviewStatusDto {
  @ApiProperty({ enum: [ContentStatus.Approved, ContentStatus.Rejected] })
  @IsIn([ContentStatus.Approved, ContentStatus.Rejected])
  status: ContentStatus.Approved | ContentStatus.Rejected;

  @ApiPropertyOptional({ description: 'Bắt buộc khi status = rejected' })
  @ValidateIf((o) => o.status === ContentStatus.Rejected)
  @IsString()
  @MaxLength(500)
  rejectReason?: string;
}

export class BulkReviewActionDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  action: 'approve' | 'reject';

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  ids: string[];

  @ApiPropertyOptional({ description: 'Bắt buộc khi action = reject' })
  @ValidateIf((o) => o.action === 'reject')
  @IsString()
  @MaxLength(500)
  rejectReason?: string;
}

// ---------- Response DTOs ----------

class ReviewBookBriefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
  @ApiProperty() slug: string;
  @ApiProperty({ nullable: true }) coverUrl: string | null;
}

class ReviewUserBriefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() fullName: string;
  @ApiProperty() email: string;
}

export class AdminReviewRowDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ minimum: 1, maximum: 5 }) rating: number;
  @ApiProperty({ nullable: true }) title: string | null;
  @ApiProperty({ nullable: true }) content: string | null;
  @ApiProperty({ type: [String], nullable: true }) imageUrls: string[] | null;
  @ApiProperty() isVerifiedPurchase: boolean;
  @ApiProperty({ enum: ContentStatus }) status: ContentStatus;
  @ApiProperty({ nullable: true }) rejectReason: string | null;
  @ApiProperty({ type: ReviewBookBriefDto }) book: ReviewBookBriefDto;
  @ApiProperty({ type: ReviewUserBriefDto }) user: ReviewUserBriefDto;
  @ApiProperty({ nullable: true }) reviewedAt: Date | null;
  @ApiProperty({ nullable: true, description: 'Họ tên admin đã duyệt/từ chối' })
  reviewedByName: string | null;

  @ApiProperty() createdAt: Date;
}

export class ReviewStatsDto {
  @ApiProperty() total: number;
  @ApiProperty() pending: number;
  @ApiProperty() approved: number;
  @ApiProperty() rejected: number;
}

export class BulkActionResultDto {
  @ApiProperty({ description: 'Số bản ghi xử lý thành công' }) succeeded: number;
  @ApiProperty({
    type: 'array',
    items: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        reason: { type: 'string', example: 'Không tìm thấy đánh giá' },
      },
    },
  })
  failed: { id: string; reason: string }[];
}
