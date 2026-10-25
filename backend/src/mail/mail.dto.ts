import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class TestMailDto {
  @ApiProperty({ example: 'you@example.com', description: 'Email nhận thư thử' })
  @IsEmail()
  to: string;
}

export class MailJobDto {
  @ApiProperty({ example: '12', description: 'Id job trong hàng đợi BullMQ `mail`' })
  jobId: string;
}
