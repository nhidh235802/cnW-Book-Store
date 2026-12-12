import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Author,
  Book,
  Category,
  Favorite,
  Publisher,
  Review,
} from '../entities';
import {
  AuthorsController,
  BooksController,
  CatalogController,
  CategoriesController,
  PublishersController,
} from './catalog.controller';
import { CatalogService } from './catalog.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Book,
      Category,
      Author,
      Publisher,
      Favorite,
      Review,
    ]),
  ],
  controllers: [
    BooksController,
    CategoriesController,
    AuthorsController,
    PublishersController,
    CatalogController,
  ],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
