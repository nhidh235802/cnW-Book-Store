import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class AdminSearchQueryDto {
  @ApiProperty({ minLength: 2, maxLength: 100 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  q: string;
}

class SearchBookDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
  @ApiProperty() slug: string;
  @ApiProperty({ nullable: true }) coverUrl: string | null;
  @ApiProperty() stock: number;
  @ApiProperty({ type: [String] }) authors: string[];
}

class SearchOrderDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() code: string;
  @ApiProperty() status: string;
  @ApiProperty() totalAmount: number;
  @ApiProperty() recipientName: string;
}

class SearchUserDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() fullName: string;
  @ApiProperty() email: string;
  @ApiProperty() status: string;
}

export class AdminSearchResultDto {
  @ApiProperty({ type: [SearchBookDto] }) books: SearchBookDto[];
  @ApiProperty({ type: [SearchOrderDto] }) orders: SearchOrderDto[];
  @ApiProperty({ type: [SearchUserDto] }) users: SearchUserDto[];
}
