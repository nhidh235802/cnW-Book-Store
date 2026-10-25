import { Controller, Get } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { DataSource } from 'typeorm';
import { Public } from '../common/decorators/public.decorator';
import { ApiData } from '../common/swagger/api-docs';
import { MAIL_QUEUE } from '../queue/queue.constants';
import { InjectRedis } from '../redis/redis.module';
import { HealthDto } from './health.dto';

type State = 'up' | { down: string };

async function check(fn: () => Promise<unknown>): Promise<State> {
  try {
    await fn();
    return 'up';
  } catch (e) {
    return { down: (e as Error).message };
  }
}

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    @InjectRedis() private readonly redis: Redis,
    @InjectQueue(MAIL_QUEUE) private readonly mailQueue: Queue,
  ) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Kiểm tra Postgres, Redis và hàng đợi mail',
    description: 'Luôn trả HTTP 200; `status = degraded` khi có thành phần down (xem từng field).',
  })
  @ApiData(HealthDto, { description: 'Trạng thái từng thành phần' })
  async health() {
    const [database, redis, mailQueue] = await Promise.all([
      check(() => this.ds.query('select 1')),
      check(() => this.redis.ping()),
      check(() => this.mailQueue.getJobCounts()),
    ]);
    const ok = [database, redis, mailQueue].every((s) => s === 'up');
    return { status: ok ? 'ok' : 'degraded', database, redis, mailQueue };
  }
}
