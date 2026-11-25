import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { validationError } from '../common/errors';
import { ApiAuth, ApiData, ApiErrors, E } from '../common/swagger/api-docs';
import { UserRole } from '../entities';
import {
  SignedUrlDto,
  UploadAvatarResultDto,
  UploadEvidenceResultDto,
  UploadReviewResultDto,
  UploadImageResultDto,
  UploadTestResultDto,
} from './dto/upload.dto';
import { isBucketName, StorageService } from './storage.service';

const fileBody = {
  schema: {
    type: 'object',
    required: ['file'],
    properties: { file: { type: 'string', format: 'binary' } },
  },
};
const interceptor = () =>
  FileInterceptor('file', {
    storage: memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
  });

@ApiTags('Uploads')
@ApiAuth()
@Controller('uploads')
export class UploadsController {
  constructor(private readonly storage: StorageService) {}

  @Post('reviews')
  @ApiOperation({ summary: 'Upload ảnh review của chính mình (≤ 5MB)' })
  @ApiData(UploadReviewResultDto, {
    status: 201,
    description: 'URL ảnh công khai để gửi trong imageUrls',
  })
  @ApiErrors(E.unauthorized(), E.validation(), E.tooLarge())
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileBody)
  @UseInterceptors(interceptor())
  async review(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw validationError('file', 'Thiếu file');
    return {
      url: await this.storage.uploadImage(
        'reviews',
        `${user.id}/${this.storage.nanoid()}.webp`,
        file,
      ),
    };
  }

  @Post('support-evidence')
  @ApiOperation({
    summary: 'Upload minh chứng khiếu nại/trả hàng (private, ≤ 10MB)',
  })
  @ApiData(UploadEvidenceResultDto, {
    status: 201,
    description:
      'url là đường dẫn private; gửi nguyên giá trị này trong imageUrls, không phải URL công khai',
  })
  @ApiErrors(E.unauthorized(), E.validation(), E.tooLarge())
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileBody)
  @UseInterceptors(interceptor())
  async evidence(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw validationError('file', 'Thiếu file');
    return {
      url: await this.storage.uploadImage(
        'support-evidence',
        `${user.id}/${this.storage.nanoid()}.webp`,
        file,
      ),
    };
  }

  @Post('avatar')
  @ApiOperation({
    summary: 'Upload ảnh đại diện (≤ 2MB) của chính mình',
    description:
      'Field `file` (multipart): jpeg/png/webp, ≤ 2MB. Ảnh được xoay đúng chiều, thu nhỏ tối đa 1600px và chuyển sang webp. Chỉ trả URL; việc ghi vào `users.avatar_url` do API cập nhật hồ sơ đảm nhiệm.',
  })
  @ApiData(UploadAvatarResultDto, {
    status: 201,
    description: 'Đã upload, trả URL công khai',
  })
  @ApiErrors(E.unauthorized(), E.validation({}), E.tooLarge())
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileBody)
  @UseInterceptors(interceptor())
  async avatar(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw validationError('file', 'Thiếu file');
    const url = await this.storage.uploadImage(
      'avatars',
      `${user.id}/${Date.now()}.webp`,
      file,
    );
    return { url };
  }
}

/** Công cụ thử Storage cho admin (không dùng trong luồng nghiệp vụ). */
@ApiTags('Admin / Uploads')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/uploads')
export class AdminUploadsController {
  constructor(private readonly storage: StorageService) {}

  @Post('images')
  @ApiOperation({
    summary: 'Upload ảnh sách (bìa / gallery)',
    description:
      'Field `file` (multipart): jpeg/png/webp, ≤ 5MB (giới hạn bucket `books`). Ảnh được thu nhỏ tối đa 1600px và chuyển sang webp. Trả URL trực tiếp (không có imageId — DB lưu URL trong `books.cover_url`/gallery); gửi lại URL này trong `coverUrl`/`imageUrls` khi tạo/sửa sách.',
  })
  @ApiData(UploadImageResultDto, {
    status: 201,
    description: 'Đã upload, trả URL công khai',
  })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}), E.tooLarge())
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileBody)
  @UseInterceptors(interceptor())
  async uploadImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw validationError('file', 'Thiếu file');
    const yyyymm = new Date().toISOString().slice(0, 7).replace('-', '');
    const url = await this.storage.uploadImage(
      'books',
      `covers/${yyyymm}/${this.storage.nanoid()}.webp`,
      file,
    );
    return { url };
  }

  @Post('test/:bucket')
  @ApiOperation({
    summary:
      'Upload thử vào bucket bất kỳ (books, avatars, reviews, support-evidence)',
    description:
      'Công cụ kiểm tra Storage. Bucket public trả URL đầy đủ; `support-evidence` (private) trả đường dẫn tương đối. Giới hạn dung lượng theo từng bucket (books/reviews 5MB, avatars 2MB, support-evidence 10MB). File lưu trong thư mục `test/` — xóa tay sau khi thử.',
  })
  @ApiData(UploadTestResultDto, { status: 201, description: 'Đã upload' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}), E.tooLarge())
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileBody)
  @UseInterceptors(interceptor())
  async test(
    @Param('bucket') bucket: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!isBucketName(bucket))
      throw validationError('bucket', 'Bucket không tồn tại');
    if (!file) throw validationError('file', 'Thiếu file');
    const value = await this.storage.uploadImage(
      bucket,
      `test/${this.storage.nanoid()}.webp`,
      file,
    );
    return { bucket, value };
  }

  @Get('test/signed-url')
  @ApiOperation({
    summary: 'Sinh Signed URL (30 phút) cho ảnh trong support-evidence',
  })
  @ApiQuery({ name: 'path', required: true, example: 'test/a1b2c3d4.webp' })
  @ApiData(SignedUrlDto, { description: 'URL tạm thời xem ảnh private' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  async signedUrl(@Query('path') path: string) {
    if (!path) throw validationError('path', 'Thiếu path');
    return { url: await this.storage.signedUrl('support-evidence', path) };
  }
}
