-- Migration 7/7: cấu hình hệ thống (không phải dữ liệu mẫu, app cần đọc các key này)

insert into public.system_settings (key, value) values
  ('return_window_days',  '7'),
  ('shipping_fee',        '30000'),
  ('low_stock_threshold', '5')
on conflict (key) do nothing;
