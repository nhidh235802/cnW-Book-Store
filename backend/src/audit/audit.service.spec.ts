import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import type { AuditLog } from '../entities';
import { AuditService } from './audit.service';

const entry = { adminId: 'a1', action: 'book.update', entityType: 'book', entityId: 'b1' };

describe('AuditService.log', () => {
  it('inserts the entry with old/new values', async () => {
    const insert = vi.fn().mockResolvedValue(undefined);
    const service = new AuditService({ insert } as unknown as Repository<AuditLog>);
    await service.log({ ...entry, oldValues: { price: 1 }, newValues: { price: 2 } });
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'book.update', oldValues: { price: 1 }, newValues: { price: 2 } }),
    );
  });

  it('never throws: a failed audit insert must not turn a committed action into a 500', async () => {
    const insert = vi.fn().mockRejectedValue(new Error('db down'));
    const service = new AuditService({ insert } as unknown as Repository<AuditLog>);
    await expect(service.log(entry)).resolves.toBeUndefined();
  });
});
