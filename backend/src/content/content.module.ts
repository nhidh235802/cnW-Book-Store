import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  BlogPost,
  ContactMessage,
  NewsletterSubscriber,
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

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BlogPost,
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
    AdminContentController,
  ],
  providers: [ContentService],
})
export class ContentModule {}
