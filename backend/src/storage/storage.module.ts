import { Global, Module } from '@nestjs/common';
import { StorageService } from './storage.service';
import { AdminUploadsController, UploadsController } from './uploads.controller';

@Global()
@Module({
  controllers: [UploadsController, AdminUploadsController],
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
