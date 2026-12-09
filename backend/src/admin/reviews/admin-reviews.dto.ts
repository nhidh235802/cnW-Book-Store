import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';
import { PageQueryDto } from '../../common/dto/page.dto';

export class AdminReviewQueryDto extends PageQueryDto {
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
  @Matches(/^[a-z_]+_(asc|desc)$/)
  sort?: string;
}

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
  @ApiProperty({ type: ReviewBookBriefDto }) book: ReviewBookBriefDto;
  @ApiProperty({ type: ReviewUserBriefDto }) user: ReviewUserBriefDto;
  @ApiProperty() createdAt: Date;
}

export class ReviewStatsDto {
  @ApiProperty() total: number;
}