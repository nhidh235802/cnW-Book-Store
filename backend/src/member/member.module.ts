import { Module } from '@nestjs/common';
import {
  MemberAccountController,
  MemberContentController,
  MemberOrdersController,
  MemberReturnsController,
  MemberReviewsController,
} from './member.controller';
import { MemberAccountService } from './member-account.service';
import { MemberContentService } from './member-content.service';
import { MemberOrdersService } from './member-orders.service';
import { MemberReturnsService } from './member-returns.service';

@Module({
  controllers: [
    MemberAccountController,
    MemberContentController,
    MemberOrdersController,
    MemberReturnsController,
    MemberReviewsController,
  ],
  providers: [
    MemberAccountService,
    MemberContentService,
    MemberOrdersService,
    MemberReturnsService,
  ],
})
export class MemberModule {}
