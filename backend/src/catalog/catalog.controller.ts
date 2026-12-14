import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags, ApiSecurity } from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { validationError } from '../common/errors';
import { ParseIdPipe } from '../common/ids';
import { OptionalAuth } from '../common/decorators/optional-auth.decorator';
import { ApiData, ApiErrors, ApiPaged, E } from '../common/swagger/api-docs';
import { CatalogService } from './catalog.service';
import {
  BookQueryDto,
  DirectoryQueryDto,
  RelatedQueryDto,
  ReviewQueryDto,
  SuggestionQueryDto,
} from './dto/catalog-query.dto';
import {
  AuthorDetailDto,
  BookCardDto,
  BookDetailDto,
  BookFacetsDto,
  CatalogBriefDto,
  CatalogReviewDto,
  CatalogShopReviewDto,
  CategoryDto,
  HomeDto,
  SuggestionsDto,
} from './dto/catalog-response.dto';

const authorIdPipe = new ParseIdPipe({
  exceptionFactory: () => validationError('id', 'ID tác giả phải là UUID'),
});
const errors = () =>
  ApiErrors(E.unauthorized(), E.validation(), E.notFound('dữ liệu Catalog'));
const slugParam = () => ApiParam({ name: 'slug', description: 'Slug sách' });

@ApiTags('Catalog / Books')
@OptionalAuth()
@ApiSecurity('bearer')
@ApiSecurity({})
@Controller('books')
export class BooksController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách sách',
    description:
      'Giá lọc/sort = salePrice ?? price. Danh mục cha bao gồm con. Chỉ sách active chưa xóa; sort mặc định created_desc. Token tùy chọn; token sai trả 401.',
  })
  @ApiPaged(BookCardDto, 'Trang sách')
  @errors()
  list(@Query() q: BookQueryDto, @CurrentUser() user?: AuthUser) {
    return this.catalog.list(q, user?.id);
  }

  @Get('facets')
  @ApiOperation({
    summary: 'Bộ lọc sách',
    description:
      'Mỗi nhóm bỏ filter của chính nhóm đó. Danh mục cha đếm cả sách của con. Không áp dụng page/limit/sort.',
  })
  @ApiData(BookFacetsDto, { description: 'Số lượng và khoảng giá' })
  @errors()
  facets(@Query() q: BookQueryDto) {
    return this.catalog.facets(q);
  }

  @Get('best-sellers')
  @ApiOperation({
    summary: 'Sách bán chạy',
    description:
      'Theo soldCount toàn thời gian. Giữ các filter; ghi đè sort thành sold_desc.',
  })
  @ApiPaged(BookCardDto, 'Trang sách bán chạy')
  @errors()
  best(@Query() q: BookQueryDto, @CurrentUser() user?: AuthUser) {
    return this.catalog.list(Object.assign(q, { sort: 'sold_desc' }), user?.id);
  }

  @Get('new-arrivals')
  @ApiOperation({
    summary: 'Sách mới',
    description:
      'Theo thời điểm tạo sách. Giữ các filter; ghi đè sort thành created_desc.',
  })
  @ApiPaged(BookCardDto, 'Trang sách mới')
  @errors()
  latest(@Query() q: BookQueryDto, @CurrentUser() user?: AuthUser) {
    return this.catalog.list(
      Object.assign(q, { sort: 'created_desc' }),
      user?.id,
    );
  }

  @Get(':slug/related')
  @slugParam()
  @ApiOperation({
    summary: 'Sách liên quan',
    description:
      'Ưu tiên cùng danh mục, tiếp theo cùng tác giả, sau đó soldCount. Không có ứng viên thì trả mảng rỗng.',
  })
  @ApiData(BookCardDto, { description: 'Sách liên quan', isArray: true })
  @errors()
  related(
    @Param('slug') slug: string,
    @Query() q: RelatedQueryDto,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.catalog.related(slug, q.limit, user?.id);
  }

  @Get(':slug/reviews')
  @slugParam()
  @ApiOperation({ summary: 'Review công khai của sách' })
  @ApiPaged(CatalogReviewDto, 'Trang review')
  @errors()
  reviews(@Param('slug') slug: string, @Query() q: ReviewQueryDto) {
    return this.catalog.bookReviews(slug, q);
  }

  @Get(':slug')
  @slugParam()
  @ApiOperation({
    summary: 'Chi tiết sách',
    description:
      'Tăng viewCount nguyên tử mỗi lần đọc thành công; gồm tối đa 5 sách liên quan.',
  })
  @ApiData(BookDetailDto, { description: 'Chi tiết sách' })
  @errors()
  detail(@Param('slug') slug: string, @CurrentUser() user?: AuthUser) {
    return this.catalog.detail(slug, user?.id);
  }
}

@ApiTags('Catalog / Categories')
@OptionalAuth()
@ApiSecurity('bearer')
@ApiSecurity({})
@Controller('categories')
export class CategoriesController {
  constructor(private readonly catalog: CatalogService) {}
  @Get()
  @ApiOperation({ summary: 'Cây danh mục hai cấp' })
  @ApiData(CategoryDto, { description: 'Cây danh mục', isArray: true })
  @errors()
  tree() {
    return this.catalog.categoryTree();
  }

  @Get(':slug/books')
  @ApiParam({ name: 'slug', description: 'Slug danh mục' })
  @ApiOperation({
    summary: 'Sách theo danh mục',
    description:
      'Bao gồm danh mục con; categoryId được thay bằng danh mục trên path.',
  })
  @ApiPaged(BookCardDto, 'Trang sách')
  @errors()
  async books(
    @Param('slug') slug: string,
    @Query() q: BookQueryDto,
    @CurrentUser() user?: AuthUser,
  ) {
    const c = await this.catalog.category(slug);
    return this.catalog.list(Object.assign(q, { categoryId: [c.id] }), user?.id);
  }

  @Get(':slug')
  @ApiParam({ name: 'slug', description: 'Slug danh mục' })
  @ApiOperation({ summary: 'Chi tiết danh mục' })
  @ApiData(CategoryDto, { description: 'Danh mục và con trực tiếp' })
  @errors()
  detail(@Param('slug') slug: string) {
    return this.catalog.category(slug);
  }
}

@ApiTags('Catalog / Authors')
@OptionalAuth()
@ApiSecurity('bearer')
@ApiSecurity({})
@Controller('authors')
export class AuthorsController {
  constructor(private readonly catalog: CatalogService) {}
  @Get()
  @ApiOperation({ summary: 'Danh sách tác giả' })
  @ApiPaged(AuthorDetailDto, 'Trang tác giả')
  @errors()
  list(@Query() q: DirectoryQueryDto) {
    return this.catalog.directory('authors', q);
  }

  @Get(':id/books')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary: 'Sách của tác giả',
    description: 'authorId được thay bằng tác giả trên path.',
  })
  @ApiPaged(BookCardDto, 'Trang sách')
  @errors()
  async books(
    @Param('id', authorIdPipe) id: string,
    @Query() q: BookQueryDto,
    @CurrentUser() user?: AuthUser,
  ) {
    await this.catalog.author(id);
    return this.catalog.list(Object.assign(q, { authorId: [id] }), user?.id);
  }

  @Get(':id')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Chi tiết tác giả' })
  @ApiData(AuthorDetailDto, { description: 'Tác giả' })
  @errors()
  detail(@Param('id', authorIdPipe) id: string) {
    return this.catalog.author(id);
  }
}

@ApiTags('Catalog / Publishers')
@OptionalAuth()
@ApiSecurity('bearer')
@ApiSecurity({})
@Controller('publishers')
export class PublishersController {
  constructor(private readonly catalog: CatalogService) {}
  @Get()
  @ApiOperation({ summary: 'Danh sách NXB cho bộ lọc' })
  @ApiPaged(CatalogBriefDto, 'Trang NXB')
  @ApiErrors(E.unauthorized(), E.validation())
  list(@Query() q: DirectoryQueryDto) {
    return this.catalog.directory('publishers', q);
  }
}

@ApiTags('Catalog')
@OptionalAuth()
@ApiSecurity('bearer')
@ApiSecurity({})
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}
  @Get('home')
  @ApiOperation({
    summary: 'Trang chủ',
    description:
      'Danh mục, tối đa 8 sách bán chạy và 8 sách mới. Không có nội dung hero tĩnh.',
  })
  @ApiData(HomeDto, { description: 'Dữ liệu trang chủ' })
  @ApiErrors(E.unauthorized())
  home(@CurrentUser() user?: AuthUser) {
    return this.catalog.home(user?.id);
  }

  @Get('recommendations')
  @ApiOperation({
    summary: 'Gợi ý sách',
    description:
      'Khi đăng nhập: ưu tiên sách chung tác giả (2 điểm) và danh mục (1 điểm) với sách đã đặt mua hoặc yêu thích, cộng độ phổ biến 30 ngày; loại sách đã đặt mua hoặc yêu thích. Khách và người chưa có lịch sử: theo độ phổ biến, rồi soldCount. Chỉ sách đang bán; token tùy chọn, token sai trả 401.',
  })
  @ApiData(BookCardDto, { description: 'Sách gợi ý', isArray: true })
  @ApiErrors(E.unauthorized(), E.validation())
  recommendations(@Query() q: RelatedQueryDto, @CurrentUser() user?: AuthUser) {
    return this.catalog.recommendations(q.limit, user?.id);
  }

  @Get('reviews')
  @ApiOperation({
    summary: 'Review mới nhất toàn shop',
    description:
      'Review công khai của sách còn bán. Lọc `rating`, `hasImage`, `verifiedOnly`; sort theo ngày viết.',
  })
  @ApiPaged(CatalogShopReviewDto, 'Trang review')
  @ApiErrors(E.unauthorized(), E.validation())
  latestReviews(@Query() q: ReviewQueryDto) {
    return this.catalog.latestReviews(q);
  }

  @Get('search/suggestions')
  @ApiOperation({
    summary: 'Gợi ý khi tìm kiếm',
    description: 'limit áp dụng riêng cho từng nhóm sách, tác giả, NXB.',
  })
  @ApiData(SuggestionsDto, { description: 'Gợi ý tìm kiếm' })
  @ApiErrors(E.unauthorized(), E.validation())
  suggestions(@Query() q: SuggestionQueryDto) {
    return this.catalog.suggestions(q.q, q.limit);
  }
}
