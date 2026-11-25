import { ApiProperty } from '@nestjs/swagger';

export class UploadAvatarResultDto {
  @ApiProperty({
    example:
      'https://xxxx.supabase.co/storage/v1/object/public/avatars/<userId>/1729814400000.webp',
    description:
      'URL công khai (đã chuyển sang webp). Lưu vào users.avatar_url bằng API cập nhật hồ sơ',
  })
  url: string;
}

export class UploadTestResultDto {
  @ApiProperty({ example: 'books' })
  bucket: string;

  @ApiProperty({
    example:
      'https://xxxx.supabase.co/storage/v1/object/public/books/test/a1b2c3d4.webp',
    description:
      'Bucket public: URL đầy đủ. Bucket private (`support-evidence`): đường dẫn tương đối',
  })
  value: string;
}

export class SignedUrlDto {
  @ApiProperty({ description: 'URL tạm thời, hết hạn sau 30 phút' })
  url: string;
}

export class UploadEvidenceResultDto {
  @ApiProperty({
    example: '<userId>/a1b2c3d4.webp',
    description:
      'Đường dẫn private; gửi nguyên giá trị trong imageUrls khi tạo khiếu nại/trả hàng. GET chi tiết sẽ cấp signed URL.',
  })
  url: string;
}

export class UploadReviewResultDto {
  @ApiProperty({
    example:
      'https://xxxx.supabase.co/storage/v1/object/public/reviews/<userId>/a1b2c3d4.webp',
    description: 'URL công khai của ảnh review do chính người dùng upload',
  })
  url: string;
}

export class UploadImageResultDto {
  @ApiProperty({
    example:
      'https://xxxx.supabase.co/storage/v1/object/public/books/covers/202611/a1b2c3d4.webp',
    description:
      'URL công khai (đã chuyển sang webp). Gửi lại trong coverUrl/imageUrls khi tạo/sửa sách',
  })
  url: string;
}
