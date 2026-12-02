import { Body, Controller, Get, Put, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuditService } from '../../audit/audit.service';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ApiAuth, ApiData, ApiErrors, E } from '../../common/swagger/api-docs';
import { UserRole } from '../../entities';
import { SettingsService } from '../../settings/settings.service';
import { StoreSettingsDto, UpdateStoreSettingsDto } from './admin-settings.dto';

const KEY_MAP: Record<keyof UpdateStoreSettingsDto, string> = {
  returnWindowDays: 'return_window_days',
  shippingFee: 'shipping_fee',
  lowStockThreshold: 'low_stock_threshold',
  bankingQrTtlMinutes: 'banking_qr_ttl_minutes',
  refusedRestockDays: 'refused_restock_days',
};
const KEYS = Object.values(KEY_MAP);

/** Cấu hình cửa hàng (5 key `system_settings`). Hồ sơ admin dùng `/admin/auth/me` + `/auth/change-password`. */
@ApiTags('Admin / Settings')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/settings/store')
export class AdminStoreSettingsController {
  constructor(
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
  ) {}

  private async current() {
    const all = await this.settings.all();
    return Object.fromEntries(KEYS.map((k) => [k, all[k]])) as unknown as StoreSettingsDto;
  }

  @Get()
  @ApiOperation({ summary: 'Xem cấu hình cửa hàng' })
  @ApiData(StoreSettingsDto, { description: 'Cấu hình hiện tại' })
  @ApiErrors(E.unauthorized(), E.forbidden())
  get() {
    return this.current();
  }

  @Put()
  @ApiOperation({
    summary: 'Cập nhật cấu hình cửa hàng',
    description: 'Gửi field nào cập nhật field đó; các field khác giữ nguyên. Ghi `audit_logs` (`settings.update`).',
  })
  @ApiData(StoreSettingsDto, { description: 'Cấu hình sau khi sửa' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  async update(@CurrentUser() admin: AuthUser, @Body() dto: UpdateStoreSettingsDto, @Req() req: Request) {
    const before = await this.current();
    const changes = Object.fromEntries(
      (Object.entries(KEY_MAP) as [keyof UpdateStoreSettingsDto, string][])
        .filter(([field]) => dto[field] !== undefined)
        .map(([field, key]) => [key, dto[field]]),
    );
    // Một transaction: hoặc cập nhật hết các field gửi lên, hoặc không field nào.
    await this.settings.updateMany(changes);
    const after = await this.current();
    await this.audit.log({
      adminId: admin.id,
      action: 'settings.update',
      entityType: 'system_setting',
      oldValues: { ...before },
      newValues: { ...after },
      req,
    });
    return after;
  }
}
