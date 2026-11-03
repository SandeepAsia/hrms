import { NavLink, Outlet } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  CheckSquare,
  Clock,
  LayoutDashboard,
  LogOut,
  User,
  Users,
  ScrollText,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { RoleBadge } from '@/components/ui/RoleBadge';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
    isActive ? 'bg-brand text-white shadow-sm shadow-brand/25' : 'text-slate-600 hover:bg-slate-100'
  }`;

const nav = [
  { to: '/', end: true, icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/attendance', icon: Clock, label: 'Attendance' },
  { to: '/leave', icon: CalendarDays, label: 'Leave' },
  { to: '/approvals', icon: CheckSquare, label: 'Approvals' },
  { to: '/announcements', icon: Bell, label: 'Announcements' },
  { to: '/team', icon: Users, label: 'Team' },
  { to: '/profile', icon: User, label: 'Profile' },
  { to: '/audit', icon: ScrollText, label: 'Audit log' },
] as const;

export function Layout() {
  const { profile, signOut, canReview } = useAuth();

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-100/80">
      <aside className="lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white lg:min-h-screen p-4 flex flex-col gap-5">
        <div className="flex items-center gap-3 px-1">
          <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-brand-dark text-white font-bold text-sm">
            HR
          </div>
          <div>
            <p className="font-bold text-slate-900 leading-tight">WorkHub HRMS</p>
            <p className="text-[11px] text-slate-400">Human resources</p>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-3">
          <p className="font-semibold text-slate-900 text-sm truncate">{profile?.full_name ?? 'User'}</p>
          <p className="text-xs text-slate-500 truncate mt-0.5">{profile?.email}</p>
          {profile && <div className="mt-2"><RoleBadge role={profile.role} /></div>}
        </div>

        <nav className="flex lg:flex-col gap-1 flex-wrap">
          {nav.map(({ to, icon: Icon, label, ...rest }) => {
            if (to === '/audit' && !canReview) return null;
            return (
              <NavLink key={to} to={to} end={'end' in rest ? rest.end : undefined} className={linkClass}>
                <Icon className="size-4 shrink-0" /> {label}
              </NavLink>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => void signOut()}
          className="lg:mt-auto flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
        >
          <LogOut className="size-4" /> Sign out
        </button>
      </aside>

      <main className="flex-1 p-6 lg:p-8 max-w-5xl w-full">
        <Outlet />
      </main>
    </div>
  );
}
