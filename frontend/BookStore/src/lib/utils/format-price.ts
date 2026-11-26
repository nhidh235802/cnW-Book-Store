// Backend prices are whole VND (FE_BE_CONTRACT.md §1), e.g. 125000 -> "125.000 ₫".
const formatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

export function formatPrice(value: number): string {
  return formatter.format(value);
}
