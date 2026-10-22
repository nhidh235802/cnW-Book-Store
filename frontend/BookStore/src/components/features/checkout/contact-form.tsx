import { Field } from "@/components/common/input";
import type { Address } from "@/types/order";

/** Contact + shipping fields of the checkout form. Pre-filled from the default address. */
export function ContactForm({ defaultAddress }: { defaultAddress?: Address }) {
  return (
    <div className="space-y-8">
      <fieldset className="space-y-4">
        <legend className="mb-4 font-serif text-xl">Contact</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" name="fullName" autoComplete="name" defaultValue={defaultAddress?.fullName} required />
          <Field label="Phone" name="phone" type="tel" autoComplete="tel" defaultValue={defaultAddress?.phone} required />
        </div>
        <Field label="Email" name="email" type="email" autoComplete="email" required />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-4 font-serif text-xl">Shipping address</legend>
        <Field label="Street address" name="line1" autoComplete="address-line1" defaultValue={defaultAddress?.line1} required />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="City" name="city" autoComplete="address-level2" defaultValue={defaultAddress?.city} required />
          <Field label="Postal code" name="postalCode" autoComplete="postal-code" defaultValue={defaultAddress?.postalCode} />
          <Field label="Country" name="country" autoComplete="country-name" defaultValue={defaultAddress?.country} required />
        </div>
      </fieldset>
    </div>
  );
}
