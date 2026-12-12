import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsObject,
  IsString,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/**
 * Trần cứng ở đây chỉ để không nhận body khổng lồ. Giới hạn thật (CHAT_MAX_INPUT_CHARS, câu rỗng,
 * CHAT_HISTORY_TURNS) do pipeline áp dụng và trả câu trả lời mẫu thân thiện thay vì lỗi 422.
 */
const HARD_MAX_CHARS = 5000;

/** Một lượt hội thoại trước đó, do trình duyệt giữ và gửi lại (server không lưu lịch sử). */
export class ChatTurnDto {
  @ApiProperty({ enum: ['user', 'assistant'] })
  @IsIn(['user', 'assistant'])
  role: 'user' | 'assistant';

  @ApiProperty({ maxLength: HARD_MAX_CHARS })
  @IsString()
  @MaxLength(HARD_MAX_CHARS)
  text: string;
}

export class ChatRequestDto {
  @ApiProperty({ example: 'Có sách nào về lịch sử Việt Nam không?', description: 'Tối đa CHAT_MAX_INPUT_CHARS ký tự (mặc định 500)' })
  @IsString()
  @MaxLength(HARD_MAX_CHARS)
  message: string;

  @ApiPropertyOptional({ type: [ChatTurnDto], maxItems: 20 })
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(20)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ChatTurnDto)
  history?: ChatTurnDto[];
}

export class ChatBookDto {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty({ nullable: true, type: String }) coverUrl: string | null;
  @ApiProperty() price: number;
  @ApiProperty({ nullable: true, type: Number }) salePrice: number | null;
  @ApiProperty() inStock: boolean;
}

export class ChatResponseDto {
  @ApiProperty({ description: 'Câu trả lời của trợ lý (văn bản thuần)' })
  answer: string;

  @ApiProperty({
    type: [ChatBookDto],
    description: 'Sách lấy từ cơ sở dữ liệu mà câu trả lời nhắc tới, để FE hiện link',
  })
  books: ChatBookDto[];
}
