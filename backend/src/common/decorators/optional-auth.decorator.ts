import { SetMetadata } from '@nestjs/common';

export const OPTIONAL_AUTH_KEY = 'optionalAuth';
/** Guest được phép truy cập; nếu gửi token thì token phải hợp lệ. */
export const OptionalAuth = () => SetMetadata(OPTIONAL_AUTH_KEY, true);
