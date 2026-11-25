import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../entities';

export const ROLES_KEY = 'roles';
/** Chỉ cho phép các vai trò được liệt kê, ví dụ @Roles(UserRole.Admin). */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
