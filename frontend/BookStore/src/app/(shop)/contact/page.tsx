import type { Metadata } from "next";
import { Icon, type IconName } from "@/components/common/icon";
import { PageHeader } from "@/components/common/section-header";
import { ContactMessageForm } from "@/components/features/contact/contact-message-form";

export const metadata: Metadata = { title: "Contact" };

const channels: { icon: IconName; label: string; value: string }[] = [
  { icon: "mail", label: "Email", value: "hello@cnwbooks.com" },
  { icon: "phone", label: "Phone", value: "+84 24 3869 2222" },
  { icon: "map-pin", label: "Reading room", value: "1 Dai Co Viet, Hai Ba Trung, Hanoi" },
  { icon: "clock", label: "Hours", value: "Mon – Sat, 9:00 – 19:00" },
];

export default function ContactPage() {
  return (
    <>
      <PageHeader
        eyebrow="Correspondence"
        title="Contact Us"
        description="Questions about an order, a rare edition, or a gift? Write to our librarians."
      />
      <div className="container-page grid gap-10 py-12 lg:grid-cols-[1fr_1.4fr]">
        <ul className="space-y-6">
          {channels.map((channel) => (
            <li key={channel.label} className="flex gap-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft">
                <Icon name={channel.icon} size={16} />
              </span>
              <div>
                <p className="eyebrow">{channel.label}</p>
                <p className="mt-1 text-sm">{channel.value}</p>
              </div>
            </li>
          ))}
        </ul>
        <ContactMessageForm />
      </div>
    </>
  );
}
