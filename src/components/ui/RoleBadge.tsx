import type { AppRole } from '@/types/database';

const styles: Record<AppRole, string> = {
  employee: 'bg-slate-100 text-slate-700',
  manager: 'bg-violet-100 text-violet-800',
  hr: 'bg-sky-100 text-sky-800',
  admin: 'bg-amber-100 text-amber-900',
};

export function RoleBadge({ role }: { role: AppRole }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${styles[role]}`}>
      {role}
    </span>
  );
}
