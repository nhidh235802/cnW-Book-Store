import { Field } from "@/components/common/input";

/** Same rule as the API, once spaces and punctuation are removed. */
const PHONE_PATTERN = /^\+?[0-9]{8,15}$/;

export function readPhone(data: FormData) {
  return String(data.get("phone") ?? "").replace(/[\s.()-]/g, "");
}

export function phoneProblem(phone: string) {
  return PHONE_PATTERN.test(phone) ? undefined : "Vui lòng nhập số điện thoại hợp lệ (từ 8 đến 15 chữ số).";
}

/** Recipient and address, shared by the address book and the checkout. */
export function AddressFields() {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tên người nhận" name="recipientName" autoComplete="name" maxLength={100} required />
        <Field label="Số điện thoại" name="phone" type="tel" autoComplete="tel" required />
      </div>
      <Field
        label="Địa chỉ"
        name="addressLine"
        autoComplete="street-address"
        placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
        maxLength={500}
        required
      />
    </>
  );
}

/** Values of the fields above plus the optional label and default flag. */
export function readAddress(data: FormData) {
  const text = (key: string) => String(data.get(key) ?? "").trim();
  return {
    label: text("label") || null,
    recipientName: text("recipientName"),
    phone: readPhone(data),
    addressLine: text("addressLine"),
    isDefault: data.get("isDefault") === "on",
  };
}
