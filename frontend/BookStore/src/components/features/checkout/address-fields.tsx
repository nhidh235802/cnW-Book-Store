import { Field } from "@/components/common/input";

/** Fields of a new shipping address, saved with POST /me/addresses before the order is placed. */
export function AddressFields() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" name="fullName" autoComplete="name" required />
        <Field label="Phone" name="phone" type="tel" autoComplete="tel" required />
      </div>
      <Field label="Street address" name="line1" autoComplete="address-line1" required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ward" name="ward" />
        <Field label="District" name="district" autoComplete="address-level3" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="City" name="city" autoComplete="address-level2" required />
        <Field label="Postal code" name="postalCode" autoComplete="postal-code" required />
        <Field label="Country" name="country" autoComplete="country-name" required />
      </div>
      <label className="flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" name="saveAsDefault" className="accent-foreground" /> Save as my default address
      </label>
    </div>
  );
}
