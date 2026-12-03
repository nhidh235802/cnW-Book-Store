import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';
import { PageQueryDto } from '../../common/dto/page.dto';
import { ReturnStatus } from '../../entities';

export class AdminReturnQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: ReturnStatus })
  @IsOptional()
  @IsEnum(ReturnStatus)
  status?: ReturnStatus;

  @ApiPropertyOptional({ description: 'Tìm theo mã đơn hàng' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ example: 'created_desc', description: 'Tên: created' })
  @IsOptional()
  @Matches(/^[a-z_]+_(asc|desc)$/, { message: 'sort phải dạng <tên>_<asc|desc>' })
  sort?: string;
}

export class ReturnDecisionDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  decision: 'approve' | 'reject';

  @ApiPropertyOptional({ description: 'Bắt buộc khi decision = reject' })
  @ValidateIf((o) => o.decision === 'reject')
  @IsString()
  @MaxLength(1000)
  adminNote?: string;
}

// ---------- Response DTOs ----------

class ReturnOrderBriefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() code: string;
  @ApiProperty() totalAmount: number;
  @ApiProperty() subtotal: number;
  @ApiProperty() discountAmount: number;
}

class ReturnUserBriefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() fullName: string;
  @ApiProperty() email: string;
}

export class AdminReturnRowDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: ReturnStatus }) status: ReturnStatus;
  @ApiProperty() reason: string;
  @ApiProperty({ nullable: true }) refundAmount: number | null;
  @ApiProperty() sealConfirmed: boolean;
  @ApiProperty() createdAt: Date;
  @ApiProperty({ nullable: true }) reviewedAt: Date | null;
  @ApiProperty({ type: ReturnOrderBriefDto }) order: ReturnOrderBriefDto;
  @ApiProperty({ type: ReturnUserBriefDto }) user: ReturnUserBriefDto;
}

class OrderItemViewDto {
  @ApiProperty({ format: 'uuid' }) bookId: string;
  @ApiProperty() title: string;
  @ApiProperty({ nullable: true }) coverUrl: string | null;
  @ApiProperty() unitPrice: number;
  @ApiProperty() quantity: number;
  @ApiProperty() lineTotal: number;
}

export class AdminReturnStatsDto {
  @ApiProperty() requested: number;
  @ApiProperty() approved: number;
  @ApiProperty() rejected: number;
  @ApiProperty() completed: number;
  @ApiProperty() total: number;
}

export class AdminReturnDetailDto extends AdminReturnRowDto {
  @ApiProperty({ type: [String], description: 'Signed URLs, hạn 30 phút' }) imageUrls: string[];
  @ApiProperty({ description: 'Số ảnh minh chứng không còn lấy được trên Storage' }) missingImages: number;
  @ApiProperty({ nullable: true }) adminNote: string | null;
  @ApiProperty({ nullable: true }) bankName: string | null;
  @ApiProperty({ nullable: true }) bankAccountNumber: string | null;
  @ApiProperty({ nullable: true }) bankAccountName: string | null;
  @ApiProperty({ nullable: true }) refundTransferredAt: Date | null;
  @ApiProperty({ nullable: true }) refundTransferNote: string | null;
  @ApiProperty({ type: [OrderItemViewDto] }) items: OrderItemViewDto[];
}
