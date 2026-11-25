import { ApiProperty } from '@nestjs/swagger';

export class HealthDto {
  @ApiProperty({ enum: ['ok', 'degraded'], example: 'ok', description: '`degraded` khi có thành phần down (vẫn HTTP 200)' })
  status: 'ok' | 'degraded';

  @ApiProperty({ example: 'up', description: '`up` hoặc `{ down: "<lý do>" }`' })
  database: unknown;

  @ApiProperty({ example: 'up' })
  redis: unknown;

  @ApiProperty({ example: 'up' })
  mailQueue: unknown;
}
