import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsNotIn,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PageQueryDto } from '../common/dto/page.dto';
import { BlogPostStatus, ContactMessageStatus } from '../entities';

/** Cắt khoảng trắng hai đầu trước khi kiểm tra: chuỗi toàn dấu cách bị coi là rỗng. */
const Trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

/** Không gửi thì bỏ qua; gửi `null` vẫn bị kiểm tra (khác `@IsOptional`). */
const IfSent = () => ValidateIf((_, value) => value !== undefined);

export const BLOG_SORTS = ['created', 'published', 'title', 'views'] as const;
/** `GET /blog/posts/featured|popular` đã chiếm hai slug này. */
const RESERVED_SLUGS = ['featured', 'popular'];

export class BlogListQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  topic?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  tag?: string;
}

export class AdminBlogListQueryDto extends BlogListQueryDto {
  @ApiPropertyOptional({ enum: BlogPostStatus })
  @IsOptional()
  @IsEnum(BlogPostStatus)
  status?: BlogPostStatus;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({
    description: `\`<tên>_<asc|desc>\`, tên: ${BLOG_SORTS.join(', ')}. Mặc định \`created_desc\`.`,
  })
  @IsOptional()
  @IsString()
  sort?: string;
}

export class SaveBlogPostDto {
  @ApiProperty({ maxLength: 200 })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @ApiProperty({ maxLength: 220, pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' })
  @IsString()
  @MinLength(1)
  @MaxLength(220)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @IsNotIn(RESERVED_SLUGS)
  slug: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  excerpt?: string | null;

  @ApiProperty({ maxLength: 50000, description: 'HTML; được làm sạch khi lưu' })
  @IsString()
  @MinLength(1)
  @MaxLength(50000)
  content: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({
    require_tld: false,
    require_protocol: true,
    protocols: ['http', 'https'],
  })
  @MaxLength(2048)
  coverImageUrl?: string | null;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  topic?: string | null;

  @ApiPropertyOptional({ type: [String], maxItems: 20 })
  @IfSent()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  tags?: string[];

  @ApiPropertyOptional({ enum: BlogPostStatus })
  @IfSent()
  @IsEnum(BlogPostStatus)
  status?: BlogPostStatus;

  @ApiPropertyOptional()
  @IfSent()
  @IsBoolean()
  isFeatured?: boolean;
}

// skipNullProperties: false → `title: null` bị từ chối thay vì đi xuống DB thành lỗi 500.
export class UpdateBlogPostDto extends PartialType(SaveBlogPostDto, {
  skipNullProperties: false,
}) {}

export class BlogStatsDto {
  @ApiProperty() total: number;
  @ApiProperty() draft: number;
  @ApiProperty() published: number;
  @ApiProperty() archived: number;
}

export class BlogViewResponseDto {
  @ApiProperty() slug: string;
  @ApiProperty() viewCount: number;
}

export class BlogPostResponseDto {
  @ApiProperty() id: string;
  @ApiPropertyOptional({ type: Object })
  author?: { id: string; fullName: string };
  @ApiProperty() title: string;
  @ApiProperty() slug: string;
  @ApiPropertyOptional({ nullable: true }) excerpt: string | null;
  @ApiProperty() content: string;
  @ApiPropertyOptional({ nullable: true }) coverImageUrl: string | null;
  @ApiPropertyOptional({ nullable: true }) topic: string | null;
  @ApiProperty({ type: [String] }) tags: string[];
  @ApiProperty({ enum: BlogPostStatus }) status: BlogPostStatus;
  @ApiProperty() isFeatured: boolean;
  @ApiProperty() viewCount: number;
  @ApiPropertyOptional({ nullable: true }) publishedAt: Date | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class ContactMessageDto {
  @ApiProperty({ maxLength: 100 })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiProperty()
  @IsEmail()
  @MaxLength(320)
  email: string;

  @ApiPropertyOptional({ maxLength: 15 })
  @IsOptional()
  @IsString()
  @MaxLength(15)
  phone?: string;

  @ApiProperty({ maxLength: 200 })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  subject: string;

  @ApiProperty({ maxLength: 5000 })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  message: string;
}

export class ContactTrackDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id: string;

  @ApiProperty({ minLength: 32 })
  @IsString()
  @MinLength(32)
  accessToken: string;
}

export class ContactMessageResponseDto {
  @ApiProperty() id: string;
  @ApiPropertyOptional({ nullable: true }) userId: string | null;
  @ApiProperty() name: string;
  @ApiProperty() email: string;
  @ApiPropertyOptional({ nullable: true }) phone: string | null;
  @ApiProperty() subject: string;
  @ApiProperty() message: string;
  @ApiProperty({ enum: ContactMessageStatus }) status: ContactMessageStatus;
  @ApiPropertyOptional({ nullable: true }) adminReply: string | null;
  @ApiPropertyOptional({ nullable: true }) repliedAt: Date | null;
  @ApiProperty() createdAt: Date;
}

export class SavedArticleResponseDto {
  @ApiProperty() savedAt: Date;
  @ApiProperty({ type: BlogPostResponseDto }) post: BlogPostResponseDto;
}

export class SavedActionResponseDto {
  @ApiProperty() postId: string;
  @ApiProperty() saved: boolean;
}

export class DeleteResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() deleted: boolean;
}

export class ContactCreatedResponseDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: ContactMessageStatus }) status: ContactMessageStatus;
  @ApiPropertyOptional({
    description: 'Khách dùng token này để xem phản hồi trong hệ thống',
  })
  accessToken?: string;
  @ApiProperty() message: string;
}

export class AdminContactQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: ContactMessageStatus })
  @IsOptional()
  @IsEnum(ContactMessageStatus)
  status?: ContactMessageStatus;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: ['created_desc', 'created_asc'] })
  @IsOptional()
  @IsIn(['created_desc', 'created_asc'])
  sort?: 'created_desc' | 'created_asc';
}

export class ContactStatsDto {
  @ApiProperty() total: number;
  @ApiProperty() new: number;
  @ApiProperty() inProgress: number;
  @ApiProperty() replied: number;
  @ApiProperty() closed: number;
}

export class UpdateContactStatusDto {
  @ApiProperty({ enum: ContactMessageStatus })
  @IsEnum(ContactMessageStatus)
  status: ContactMessageStatus;
}

export class ReplyContactDto {
  @ApiProperty({ maxLength: 5000 })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  reply: string;
}

export class SubscribeNewsletterDto {
  @ApiProperty()
  @IsEmail()
  @MaxLength(320)
  email: string;
}

export class UnsubscribeNewsletterDto {
  @ApiProperty({ minLength: 32 })
  @IsString()
  @MinLength(32)
  token: string;
}

export class NewsletterResponseDto {
  @ApiProperty() email: string;
  @ApiProperty() status: string;
  @ApiPropertyOptional({
    description: 'Token dùng cho POST /newsletter/unsubscribe',
  })
  unsubscribeToken?: string;
}

export class SaveStaticPageDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  slug: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  content: string;
}

export class UpdateStaticPageDto extends PartialType(SaveStaticPageDto) {}

export class StaticPageResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty() content: string;
  @ApiPropertyOptional({ nullable: true }) updatedById: string | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
