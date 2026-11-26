import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { StorageService } from './storage.service';

describe('Member image ownership', () => {
  const user = 'ae06664f-53ec-436f-bb31-53f9490bc5e1';
  function service() {
    const s = new StorageService(
      new ConfigService({
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'test',
      }),
    );
    const list = vi.fn(async () => ({
      data: [{ name: 'abc.webp' }],
      error: null,
    }));
    const from = vi.fn((bucket: string) => ({
      list,
      getPublicUrl: (path: string) => ({
        data: {
          publicUrl: `https://example.supabase.co/storage/v1/object/public/${bucket}/${path}`,
        },
      }),
    }));
    Object.assign(s, { client: { storage: { from } } });
    return { s, list };
  }
  it('accepts only own existing uploads in the intended bucket', async () => {
    const { s, list } = service();
    await s.assertOwnedImages('reviews', user, [
      `https://example.supabase.co/storage/v1/object/public/reviews/${user}/abc.webp`,
    ]);
    await s.assertOwnedImages('support-evidence', user, [`${user}/abc.webp`]);
    expect(list).toHaveBeenCalledTimes(2);
    await expect(
      s.assertOwnedImages('support-evidence', user, [`${user}/missing.webp`]),
    ).rejects.toMatchObject({ status: 422 });
  });
  it('rejects other owners, URLs, traversal and signed URLs before touching Storage', async () => {
    const { s, list } = service();
    for (const path of [
      'other/abc.webp',
      `${user}/../other/abc.webp`,
      `${user}/%2e%2e.webp`,
      `${user}/abc.webp?token=bad`,
      'https://other.example/image.webp',
    ]) {
      await expect(
        s.assertOwnedImages('support-evidence', user, [path]),
      ).rejects.toMatchObject({ status: 422 });
    }
    await expect(
      s.assertOwnedImages('reviews', user, [
        `https://example.supabase.co/storage/v1/object/public/avatars/${user}/abc.webp`,
      ]),
    ).rejects.toMatchObject({ status: 422 });
    expect(list).not.toHaveBeenCalled();
  });
});
