import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../entities';
import { AdminUsersController } from './admin-users.controller';
import { AdminCustomersAliasController } from './admin-customers.controller';
import { AdminCustomersService } from './admin-customers.service';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [AdminUsersController, AdminCustomersAliasController],
  providers: [UsersService, AdminCustomersService],
  exports: [UsersService],
})
export class UsersModule {}
