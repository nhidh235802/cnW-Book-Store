import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CatalogBriefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
}
export class AuthorDetailDto extends CatalogBriefDto {
  @ApiProperty({ type: String, nullable: true }) bio: string | null;
  @ApiProperty({ type: String, nullable: true }) avatarUrl: string | null;
}
export class CategoryDto extends CatalogBriefDto {
  @ApiProperty({ type: String, nullable: true, format: 'uuid' }) parentId:
    string | null;
  @ApiProperty() sortOrder: number;
  @ApiPropertyOptional({ type: () => [CategoryDto] }) children?: CategoryDto[];
}
export class BookCardDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: String, nullable: true }) coverUrl: string | null;
  @ApiProperty({ type: [CatalogBriefDto] }) authors: CatalogBriefDto[];
  @ApiProperty({ description: 'Giá niêm yết, VND nguyên' }) price: number;
  @ApiProperty({ type: Number, nullable: true }) salePrice: number | null;
  @ApiProperty() ratingAvg: number;
  @ApiProperty() ratingCount: number;
  @ApiProperty() favoriteCount: number;
  @ApiProperty() stock: number;
  @ApiProperty() inStock: boolean;
  @ApiPropertyOptional() isFavorited?: boolean;
}
export class BookImageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() url: string;
  @ApiProperty() sortOrder: number;
}
export class BookDetailDto extends BookCardDto {
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ type: [BookImageDto] }) images: BookImageDto[];
  @ApiProperty({ type: [CatalogBriefDto] }) categories: CatalogBriefDto[];
  @ApiProperty({ type: CatalogBriefDto, nullable: true })
  publisher: CatalogBriefDto | null;
  @ApiProperty({ type: Number, nullable: true }) pageCount: number | null;
  @ApiProperty({ type: Number, nullable: true }) publishYear: number | null;
  @ApiProperty() language: string;
  @ApiProperty({ enum: ['active'] }) status: string;
  @ApiProperty() viewCount: number;
  @ApiProperty() soldCount: number;
  @ApiProperty({ type: [BookCardDto] }) related: BookCardDto[];
}
export class ReviewWriterDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() fullName: string;
  @ApiProperty({ type: String, nullable: true }) avatarUrl: string | null;
}
export class CatalogReviewDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ type: ReviewWriterDto }) author: ReviewWriterDto;
  @ApiProperty({ format: 'uuid' }) bookId: string;
  @ApiProperty() rating: number;
  @ApiProperty({ type: String, nullable: true }) title: string | null;
  @ApiProperty({ type: String, nullable: true }) content: string | null;
  @ApiProperty({ type: [String] }) imageUrls: string[];
  @ApiProperty() isVerifiedPurchase: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
}
export class ReviewedBookDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: String, nullable: true }) coverUrl: string | null;
}
export class CatalogShopReviewDto extends CatalogReviewDto {
  @ApiProperty({ type: ReviewedBookDto }) book: ReviewedBookDto;
}
export class HomeDto {
  @ApiProperty({ type: [CategoryDto] }) categories: CategoryDto[];
  @ApiProperty({ type: [BookCardDto] }) bestSellers: BookCardDto[];
  @ApiProperty({ type: [BookCardDto] }) newArrivals: BookCardDto[];
}
export class SuggestedBookDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
}
export class SuggestionsDto {
  @ApiProperty({ type: [SuggestedBookDto] }) books: SuggestedBookDto[];
  @ApiProperty({ type: [CatalogBriefDto] }) authors: CatalogBriefDto[];
  @ApiProperty({ type: [CatalogBriefDto] }) publishers: CatalogBriefDto[];
}
export class FacetValueDto extends CatalogBriefDto {
  @ApiProperty() count: number;
}
export class AvailabilityFacetDto {
  @ApiProperty({ enum: ['in_stock', 'out_of_stock'] }) value: string;
  @ApiProperty() count: number;
}
export class PriceRangeDto {
  @ApiProperty({ type: Number, nullable: true }) min: number | null;
  @ApiProperty({ type: Number, nullable: true }) max: number | null;
}
export class BookFacetsDto {
  @ApiProperty({ type: [FacetValueDto] }) categories: FacetValueDto[];
  @ApiProperty({ type: [FacetValueDto] }) authors: FacetValueDto[];
  @ApiProperty({ type: [FacetValueDto] }) publishers: FacetValueDto[];
  @ApiProperty({ type: [AvailabilityFacetDto] })
  availability: AvailabilityFacetDto[];
  @ApiProperty({ type: PriceRangeDto }) priceRange: PriceRangeDto;
}
