import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { validationError } from '../common/errors';

/** 4 bucket đã tạo sẵn trên Supabase (xem DATABASE_STORAGE_GUIDE.md). */
export const BUCKETS = {
  books: { public: true, maxBytes: 5 * 1024 * 1024 },
  avatars: { public: true, maxBytes: 2 * 1024 * 1024 },
  reviews: { public: true, maxBytes: 5 * 1024 * 1024 },
  'support-evidence': { public: false, maxBytes: 10 * 1024 * 1024 },
} as const;
export type BucketName = keyof typeof BUCKETS;

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

export function isBucketName(name: string): name is BucketName {
  return name in BUCKETS;
}

/** Dùng service role key nên bỏ qua RLS; chỉ chạy ở backend. */
@Injectable()
export class StorageService {
  private readonly client: SupabaseClient;

  constructor(config: ConfigService) {
    this.client = createClient(
      config.getOrThrow<string>('SUPABASE_URL'),
      config.getOrThrow<string>('SUPABASE_SERVICE_ROLE_KEY'),
      { auth: { persistSession: false } },
    );
  }

  /** Mã ngắn để chống trùng tên; không bao giờ dùng tên file gốc của người dùng. */
  nanoid() {
    return randomUUID().replace(/-/g, '').slice(0, 8);
  }

  /**
   * Kiểm tra loại/dung lượng, đổi sang webp rồi upload tại `path`.
   * Bucket public: trả URL đầy đủ. Bucket private: trả đường dẫn tương đối (lưu vào DB).
   */
  async uploadImage(
    bucket: BucketName,
    path: string,
    file: Express.Multer.File,
  ): Promise<string> {
    if (!ALLOWED_MIME.includes(file.mimetype)) {
      throw validationError('file', 'Chỉ chấp nhận ảnh jpeg, png hoặc webp');
    }
    if (file.size > BUCKETS[bucket].maxBytes) {
      throw validationError(
        'file',
        `Ảnh vượt quá ${BUCKETS[bucket].maxBytes / 1024 / 1024}MB`,
      );
    }

    let body: Buffer;
    try {
      body = await sharp(file.buffer)
        .rotate()
        .resize({
          width: 1600,
          height: 1600,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw validationError('file', 'Tệp không phải ảnh hợp lệ');
    }

    const { error } = await this.client.storage
      .from(bucket)
      .upload(path, body, { contentType: 'image/webp', upsert: false });
    if (error) throw new Error(`Upload Supabase thất bại: ${error.message}`);

    return BUCKETS[bucket].public ? this.publicUrl(bucket, path) : path;
  }

  publicUrl(bucket: BucketName, path: string) {
    return this.client.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  }

  /** Only accept files uploaded into this member's namespace, never arbitrary URLs. */
  async assertOwnedImages(
    bucket: 'avatars' | 'reviews' | 'support-evidence',
    userId: string,
    values: string[],
    field = 'imageUrls',
  ) {
    const prefix = `${userId}/`;
    const publicPrefix = this.publicUrl(bucket, prefix);
    for (const value of values) {
      const path = BUCKETS[bucket].public
        ? value.startsWith(publicPrefix)
          ? prefix + value.slice(publicPrefix.length)
          : ''
        : value;
      if (
        !path.startsWith(prefix) ||
        !/^[a-zA-Z0-9-]+\.webp$/.test(path.slice(prefix.length))
      ) {
        throw validationError(
          field,
          'Ảnh phải được upload bằng tài khoản hiện tại vào đúng loại ảnh',
        );
      }
      const filename = path.slice(prefix.length);
      const { data, error } = await this.client.storage
        .from(bucket)
        .list(userId, { search: filename, limit: 100 });
      if (error) throw new Error('Không kiểm tra được ảnh trên Storage');
      if (!data?.some((item) => item.name === filename))
        throw validationError(field, 'Ảnh upload không tồn tại');
    }
  }

  /**
   * Chỉ gọi sau khi đã kiểm tra quyền xem khiếu nại / yêu cầu trả hàng chứa ảnh.
   * Một ảnh mất / không ký được không làm hỏng cả trang: trả các URL ký được và số ảnh thiếu.
   */
  async availableEvidenceUrls(paths: string[] | null) {
    const results = await Promise.allSettled(
      (paths ?? []).map((path) => this.signedUrl('support-evidence', path)),
    );
    const urls = results.flatMap((r) =>
      r.status === 'fulfilled' ? [r.value] : [],
    );
    return { urls, missing: results.length - urls.length };
  }

  /** Cho bucket private: sinh Signed URL ngắn hạn (mặc định 30 phút). */
  async signedUrl(bucket: BucketName, path: string, expiresInSeconds = 1800) {
    const { data, error } = await this.client.storage
      .from(bucket)
      .createSignedUrl(path, expiresInSeconds);
    if (error)
      throw validationError(
        'path',
        'Không tạo được signed URL: đường dẫn không tồn tại',
      );
    return data.signedUrl;
  }

  async remove(bucket: BucketName, paths: string[]) {
    const { error } = await this.client.storage.from(bucket).remove(paths);
    if (error) throw new Error(`Xóa file thất bại: ${error.message}`);
  }
}
