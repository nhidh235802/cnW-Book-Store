import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map } from 'rxjs';
import { Paginated } from '../dto/page.dto';

/** Bọc mọi phản hồi thành công: `{ data }` hoặc `{ data: [...], meta }` khi phân trang. */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(
      map((result: unknown) =>
        result instanceof Paginated
          ? { data: result.items, meta: result.meta }
          : { data: result ?? null },
      ),
    );
  }
}
