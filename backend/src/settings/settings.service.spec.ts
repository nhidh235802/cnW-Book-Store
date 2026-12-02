import { describe, expect, it, vi } from 'vitest';
import type Redis from 'ioredis';
import type { Repository } from 'typeorm';
import type { SystemSetting } from '../entities';
import { SettingsService } from './settings.service';

function setup(saveImpl: () => Promise<unknown> = () => Promise.resolve([])) {
  const save = vi.fn(saveImpl);
  const del = vi.fn().mockResolvedValue(1);
  const service = new SettingsService({ save } as unknown as Repository<SystemSetting>, { del } as unknown as Redis);
  return { service, save, del };
}

describe('SettingsService.updateMany', () => {
  it('writes every key in a single save() call (one transaction) and then clears the cache', async () => {
    const { service, save, del } = setup();
    await service.updateMany({ shipping_fee: 35000, low_stock_threshold: 8 });
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith([
      { key: 'shipping_fee', value: 35000 },
      { key: 'low_stock_threshold', value: 8 },
    ]);
    expect(del).toHaveBeenCalledTimes(1);
  });

  it('leaves the cache untouched when the write fails, so no half-applied state is served', async () => {
    const { service, del } = setup(() => Promise.reject(new Error('db down')));
    await expect(service.updateMany({ shipping_fee: 1 })).rejects.toThrow('db down');
    expect(del).not.toHaveBeenCalled();
  });

  it('is a no-op for an empty change set', async () => {
    const { service, save, del } = setup();
    await service.updateMany({});
    expect(save).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it('update(key, value) delegates to updateMany', async () => {
    const { service, save } = setup();
    await service.update('shipping_fee', 1);
    expect(save).toHaveBeenCalledWith([{ key: 'shipping_fee', value: 1 }]);
  });
});
