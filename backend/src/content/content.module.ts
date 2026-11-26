import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  BlogPost,
  Book,
  ContactMessage,
  NewsletterSubscriber,
  Review,
  SavedArticle,
  StaticPage,
} from '../entities';
import { AdminContentController } from './admin-content.controller';
import {
  ContentController,
  ContactController,
  NewsletterController,
} from './content.controller';
import { ContentService } from './content.service';
import { MemberContentController } from './member-content.controller';
import { MemberReviewsController } from './member-reviews.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BlogPost,
      Book,
      Review,
      SavedArticle,
      StaticPage,
      ContactMessage,
      NewsletterSubscriber,
    ]),
  ],
  controllers: [
    ContentController,
    ContactController,
    NewsletterController,
    MemberContentController,
    MemberReviewsController,
    AdminContentController,
  ],
  providers: [ContentService],
})
export class ContentModule {}
