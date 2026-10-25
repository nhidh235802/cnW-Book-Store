import { ValueTransformer } from 'typeorm';

// pg trả bigint/numeric dưới dạng string; tiền VND và bộ đếm nhỏ hơn 2^53 nên đổi sang number.
export const numberTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) =>
    value === null || value === undefined ? value : Number(value),
};
