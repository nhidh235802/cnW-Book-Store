import { Icon, type IconName } from "@/components/common/icon";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: IconName;
}

export function StatCard({ label, value, icon }: StatCardProps) {
  return (
    <div className="rounded-sm border border-line bg-surface p-5">
      <div className="flex items-center justify-between text-muted">
        <span className="eyebrow">{label}</span>
        <Icon name={icon} size={16} />
      </div>
      <p className="mt-3 font-serif text-3xl">{value}</p>
    </div>
  );
}
