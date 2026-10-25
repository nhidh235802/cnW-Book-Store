import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ErrorDetailDto {
  @ApiProperty({ example: 'email', description: 'Tên field bị lỗi (lồng nhau dùng dấu chấm)' })
  field: string;

  @ApiProperty({ example: 'email must be an email' })
  message: string;
}

export class ErrorBodyDto {
  @ApiProperty({ example: 'VALIDATION_ERROR', description: 'Mã lỗi, xem docs/API.md mục 6' })
  code: string;

  @ApiProperty({ example: 'Dữ liệu không hợp lệ' })
  message: string;

  @ApiPropertyOptional({ type: [ErrorDetailDto], description: 'Chỉ có ở lỗi validate (422)' })
  details?: ErrorDetailDto[];
}

/** Mọi phản hồi lỗi: `{ error: { code, message, details? } }`. */
export class ErrorResponseDto {
  @ApiProperty({ type: ErrorBodyDto })
  error: ErrorBodyDto;
}
