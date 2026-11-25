import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import type { Request, Response } from 'express';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { createValidationPipe } from './common/pipes/validation.pipe';
import { setupSwagger } from './common/swagger/setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api/v1');
  app.use(cookieParser());
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableCors({
    origin: (process.env.CORS_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean),
    credentials: true,
  });
  app.enableShutdownHooks();

  setupSwagger(app);

  // Route không tồn tại cũng trả lỗi đúng định dạng (Express mặc định trả HTML).
  await app.init();
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: `Không tìm thấy ${req.method} ${req.path}` },
    });
  });

  const port = process.env.PORT ?? 5000;
  await app.listen(port);
  console.log(`API: http://localhost:${port}/api/v1  |  Swagger: http://localhost:${port}/docs`);
}
bootstrap();
