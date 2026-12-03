import 'reflect-metadata';
import type { ConfigService } from '@nestjs/config';
import type { Queue } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';
import { OrderJobsProcessor } from './order-jobs.processor';
import type { OrderJobsService } from './order-jobs.service';

function setup(enabled: string | undefined) {
  const queue = { upsertJobScheduler: vi.fn(async () => {}) };
  const jobs = { enabledAt: vi.fn(async () => new Date()) };
  const processor = new OrderJobsProcessor(
    queue as unknown as Queue,
    jobs as unknown as OrderJobsService,
    { get: () => enabled } as unknown as ConfigService,
  );
  const run = vi.fn(async () => {});
  Object.defineProperty(processor, 'worker', { value: { run } });
  return { processor, queue, jobs, run };
}

describe('OrderJobsProcessor switch', () => {
  it.each([undefined, 'false', '1', 'TRUE'])(
    'does nothing when ORDER_JOBS_ENABLED=%s',
    async (value) => {
      const { processor, queue, jobs, run } = setup(value);
      processor.onApplicationBootstrap();
      await new Promise((resolve) => setImmediate(resolve));
      expect(queue.upsertJobScheduler).not.toHaveBeenCalled();
      expect(jobs.enabledAt).not.toHaveBeenCalled();
      expect(run).not.toHaveBeenCalled();
    },
  );

  it('records the start, schedules a 30 s sweep and starts the worker when true', async () => {
    const { processor, queue, jobs, run } = setup('true');
    processor.onApplicationBootstrap();
    await new Promise((resolve) => setImmediate(resolve));
    expect(jobs.enabledAt).toHaveBeenCalledTimes(1);
    expect(queue.upsertJobScheduler).toHaveBeenCalledWith(
      'order-sweep',
      { every: 30_000 },
      expect.objectContaining({ name: 'sweep' }),
    );
    expect(run).toHaveBeenCalledTimes(1);
  });
});
