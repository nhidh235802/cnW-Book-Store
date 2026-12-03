import 'reflect-metadata';
import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { hasTestDb, openTestDb, resetDb, seed } from '../admin/testing/test-db';
import {
  BlogPost,
  BlogPostStatus,
  ContactMessage,
  ContactMessageStatus,
  NewsletterSubscriber,
  SavedArticle,
  StaticPage,
} from '../entities';
import { ContentService } from './content.service';
import {
  AdminBlogListQueryDto,
  AdminContactQueryDto,
  BlogListQueryDto,
  ReplyContactDto,
  SaveBlogPostDto,
  UpdateBlogPostDto,
} from './content.dto';

const invalidFields = async (dto: new () => object, body: object) =>
  (await validate(plainToInstance(dto, body))).map((error) => error.property);

const DIRTY =
  '<h2 onclick="steal()">Title</h2><script>steal()</script><p style="x">Body <a href="javascript:steal()">bad</a> ' +
  '<a href="https://example.com" target="_blank">good</a></p><img src="https://cdn.test/a.jpg" alt="A" onerror="steal()">' +
  '<iframe src="https://evil.test"></iframe>';

describe('Content DTOs', () => {
  const post = { title: 'T', slug: 't', content: '<p>x</p>' };

  it('refuses null for the fields a post cannot lose, and lets optional text be cleared', async () => {
    expect(
      await invalidFields(UpdateBlogPostDto, {
        title: null,
        slug: null,
        content: null,
        status: null,
        tags: null,
        isFeatured: null,
      }),
    ).toEqual(['title', 'slug', 'content', 'tags', 'status', 'isFeatured']);
    expect(
      await invalidFields(UpdateBlogPostDto, {
        excerpt: null,
        topic: null,
        coverImageUrl: null,
      }),
    ).toEqual([]);
    expect(await invalidFields(UpdateBlogPostDto, {})).toEqual([]);
  });

  it('refuses blank titles, slugs that shadow a route and covers that are not web links', async () => {
    expect(
      await invalidFields(SaveBlogPostDto, { ...post, title: '   ' }),
    ).toEqual(['title']);
    expect(
      await invalidFields(SaveBlogPostDto, { ...post, slug: 'popular' }),
    ).toEqual(['slug']);
    expect(
      await invalidFields(SaveBlogPostDto, { ...post, slug: 'featured' }),
    ).toEqual(['slug']);
    expect(
      await invalidFields(SaveBlogPostDto, {
        ...post,
        coverImageUrl: 'cover.jpg',
      }),
    ).toEqual(['coverImageUrl']);
    expect(
      await invalidFields(SaveBlogPostDto, {
        ...post,
        coverImageUrl: 'http://localhost:9/a.jpg',
      }),
    ).toEqual([]);
  });

  it('refuses a reply that is only spaces', async () => {
    expect(await invalidFields(ReplyContactDto, { reply: '   ' })).toEqual([
      'reply',
    ]);
  });
});

/** Chạy trên Postgres cục bộ (xem admin/testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Content on local Postgres', () => {
  let ds: DataSource;
  let service: ContentService;
  let adminId: string;
  let memberId: string;

  beforeAll(async () => {
    ds = await openTestDb();
    service = new ContentService(
      ds.getRepository(BlogPost),
      ds.getRepository(SavedArticle),
      ds.getRepository(StaticPage),
      ds.getRepository(ContactMessage),
      ds.getRepository(NewsletterSubscriber),
    );
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    adminId = await seed.user(ds, 'Biên Tập', 'editor@test.local');
    memberId = await seed.user(ds, 'Độc Giả', 'reader@test.local');
  });

  const create = (extra: Partial<SaveBlogPostDto> = {}) =>
    service.createPost(
      {
        title: 'A post',
        slug: 'a-post',
        content: '<p>Hello</p>',
        status: BlogPostStatus.Published,
        ...extra,
      },
      adminId,
    );
  const stored = async (id: string) =>
    (
      await ds.query(
        'select content, view_count::int as views, excerpt, title from blog_posts where id = $1',
        [id],
      )
    )[0] as {
      content: string;
      views: number;
      excerpt: string | null;
      title: string;
    };

  describe('blog HTML', () => {
    function expectClean(html: string) {
      expect(html).not.toMatch(
        /script|onclick|onerror|javascript:|iframe|style=|steal/i,
      );
      expect(html).toContain('<h2>Title</h2>');
      expect(html).toContain('href="https://example.com"');
      expect(html).toContain('rel="noopener noreferrer"');
      expect(html).toContain('src="https://cdn.test/a.jpg"');
    }

    it('is cleaned when a post is created and when it is updated', async () => {
      const post = await create({ content: DIRTY });
      expectClean((await stored(post.id)).content);
      await ds.query(
        `update blog_posts set content = '<p>old</p>' where id = $1`,
        [post.id],
      );
      await service.updatePost(post.id, { content: DIRTY });
      expectClean((await stored(post.id)).content);
    });

    it('is refused when nothing is left after cleaning', async () => {
      await expect(
        create({ content: '<script>steal()</script><p> </p>' }),
      ).rejects.toThrow(UnprocessableEntityException);
      expect(await ds.getRepository(BlogPost).count()).toBe(0);
    });

    it('is cleaned again on every public read, for posts stored before the cleaning', async () => {
      const post = await create({ isFeatured: true });
      await service.saveArticle(memberId, post.id);
      await ds.query('update blog_posts set content = $1 where id = $2', [
        DIRTY,
        post.id,
      ]);
      const query = new BlogListQueryDto();
      expectClean((await service.publicPost('a-post')).content);
      expectClean((await service.listPublished(query)).items[0].content);
      expectClean((await service.listFeatured(query)).items[0].content);
      expectClean((await service.listPopular(query)).items[0].content);
      expectClean(
        (await service.savedArticles(memberId, 1, 10)).items[0].post.content,
      );
    });
  });

  describe('updating a post', () => {
    it('keeps the views counted while it was being saved', async () => {
      const post = await create();
      await Promise.all(
        Array.from({ length: 30 }, (_, i) =>
          i % 3 === 0
            ? service.updatePost(post.id, { title: 'Renamed' })
            : service.recordView('a-post'),
        ),
      );
      expect(await stored(post.id)).toMatchObject({
        title: 'Renamed',
        views: 20,
      });
    });

    it('changes only what was sent, and clears a field sent as null', async () => {
      const post = await create({
        excerpt: 'Short',
        topic: 'Craft',
        tags: ['a'],
      });
      const updated = await service.updatePost(
        post.id,
        plainToInstance(UpdateBlogPostDto, { title: 'Renamed' }),
      );
      expect(updated).toMatchObject({
        title: 'Renamed',
        excerpt: 'Short',
        topic: 'Craft',
        tags: ['a'],
      });
      expect(updated.publishedAt).toEqual(post.publishedAt);
      expect(
        await service.updatePost(post.id, { excerpt: null }),
      ).toMatchObject({ excerpt: null, topic: 'Craft' });
    });

    it('answers 409 for a slug another post has', async () => {
      await create();
      const other = await create({ slug: 'other' });
      await expect(
        service.updatePost(other.id, { slug: 'a-post' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('views and saved articles', () => {
    it('counts a view only when one is reported, and only for a published post', async () => {
      const post = await create();
      await service.publicPost('a-post');
      expect((await stored(post.id)).views).toBe(0);
      expect(await service.recordView('a-post')).toEqual({
        slug: 'a-post',
        viewCount: 1,
      });
      await create({ slug: 'draft', status: BlogPostStatus.Draft });
      await expect(service.recordView('draft')).rejects.toThrow(
        'Không tìm thấy bài viết',
      );
    });

    it('saves once however often asked, reports the state and names the author', async () => {
      const post = await create();
      expect(await service.savedState(memberId, post.id)).toEqual({
        postId: post.id,
        saved: false,
      });
      await service.saveArticle(memberId, post.id);
      await service.saveArticle(memberId, post.id);
      expect(await service.savedState(memberId, post.id)).toEqual({
        postId: post.id,
        saved: true,
      });
      const list = await service.savedArticles(memberId, 1, 10);
      expect(list.meta.total).toBe(1);
      expect(list.items[0].post.author?.fullName).toBe('Biên Tập');
    });

    it('lists drafts and published posts for the admin, newest first, with counts', async () => {
      await create({ slug: 'first' });
      await create({ slug: 'second', status: BlogPostStatus.Draft });
      const page = await service.adminPosts(
        Object.assign(new AdminBlogListQueryDto(), {}),
      );
      expect(page.items.map((p) => p.slug)).toEqual(['second', 'first']);
      expect(await service.postStats()).toEqual({
        total: 2,
        draft: 1,
        published: 1,
        archived: 0,
      });
    });
  });

  describe('contact messages', () => {
    const send = (userId?: string) =>
      service.createContact(
        {
          name: 'An',
          email: 'an@test.local',
          subject: 'Hi',
          message: 'Question',
        },
        userId,
      );
    const move = (id: string, status: ContactMessageStatus) =>
      service.updateContactStatus(id, { status });

    it('answers 409 when replying to a closed message', async () => {
      const { id } = await send(memberId);
      await move(id, ContactMessageStatus.Closed);
      await expect(
        service.replyContact(id, { reply: 'Late' }, adminId),
      ).rejects.toThrow(ConflictException);
    });

    it('cannot be marked replied without a reply', async () => {
      const { id } = await send(memberId);
      await expect(move(id, ContactMessageStatus.Replied)).rejects.toThrow(
        UnprocessableEntityException,
      );
    });

    it('cannot go back to new or in progress once answered', async () => {
      const { id } = await send(memberId);
      await service.replyContact(id, { reply: 'Answer' }, adminId);
      await expect(move(id, ContactMessageStatus.New)).rejects.toThrow(
        UnprocessableEntityException,
      );
      await expect(move(id, ContactMessageStatus.InProgress)).rejects.toThrow(
        UnprocessableEntityException,
      );
    });

    it('reopens a closed message to match whether it was answered', async () => {
      const silent = await send(memberId);
      await move(silent.id, ContactMessageStatus.Closed);
      await expect(
        move(silent.id, ContactMessageStatus.Replied),
      ).rejects.toThrow(UnprocessableEntityException);
      expect(
        (await move(silent.id, ContactMessageStatus.InProgress)).contact.status,
      ).toBe('in_progress');

      const answered = await send(memberId);
      await service.replyContact(answered.id, { reply: 'Answer' }, adminId);
      await move(answered.id, ContactMessageStatus.Closed);
      await expect(move(answered.id, ContactMessageStatus.New)).rejects.toThrow(
        UnprocessableEntityException,
      );
      const reopened = await move(answered.id, ContactMessageStatus.Replied);
      expect(reopened).toMatchObject({
        previousStatus: 'closed',
        contact: { status: 'replied' },
      });
    });

    it('shows the member the reply, and counts by status for the admin', async () => {
      const { id } = await send(memberId);
      await send();
      await service.replyContact(id, { reply: '  Answer  ' }, adminId);
      expect((await service.myContacts(memberId, 1, 10)).items).toMatchObject([
        { id, adminReply: 'Answer', status: 'replied' },
      ]);
      expect(await service.contactStats()).toEqual({
        total: 2,
        new: 1,
        inProgress: 0,
        replied: 1,
        closed: 0,
      });
      const page = await service.adminContacts(
        Object.assign(new AdminContactQueryDto(), { sort: 'created_asc' }),
      );
      expect(page.items[0].id).toBe(id);
    });
  });
});
