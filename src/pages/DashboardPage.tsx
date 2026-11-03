import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  CheckSquare,
  Clock,
  Users,
  ChevronRight,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Card, CardBody } from '@/components/ui/Card';
import { formatTime, todayLocalDate } from '@/lib/dates';
import type { Announcement } from '@/types/database';

const modules = [
  { to: '/attendance', icon: Clock, title: 'Attendance', desc: 'Check in & track your day' },
  { to: '/leave', icon: CalendarDays, title: 'Leave', desc: 'Apply and track requests' },
  { to: '/approvals', icon: CheckSquare, title: 'Approvals', desc: 'Expenses & travel' },
  { to: '/announcements', icon: Bell, title: 'Announcements', desc: 'Company updates' },
  { to: '/team', icon: Users, title: 'Team', desc: 'Employee directory' },
];

export function DashboardPage() {
  const { profile, canReview } = useAuth();
  const [banner, setBanner] = useState<Announcement | null>(null);
  const [stats, setStats] = useState({
    leavePending: 0,
    approvalsPending: 0,
    teamSize: 0,
    checkedIn: false,
    checkInTime: null as string | null,
  });

  useEffect(() => {
    void (async () => {
      const { data: ann } = await supabase
        .from('announcements')
        .select('*')
        .eq('status', 'published')
        .order('published_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      setBanner(ann as Announcement | null);

      const { count: teamSize } = await supabase.from('profiles').select('*', { count: 'exact', head: true });

      const uid = profile?.id;
      if (!uid) return;

      const { count: myLeave } = await supabase
        .from('leave_requests')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', uid)
        .eq('status', 'pending');

      let approvalsPending = 0;
      if (canReview) {
        const { count } = await supabase
          .from('approval_requests')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'pending');
        approvalsPending = count ?? 0;
      }

      const { data: att } = await supabase
        .from('attendance_records')
        .select('check_in, check_out')
        .eq('user_id', uid)
        .eq('work_date', todayLocalDate())
        .maybeSingle();

      setStats({
        leavePending: myLeave ?? 0,
        approvalsPending,
        teamSize: teamSize ?? 0,
        checkedIn: Boolean(att?.check_in && !att?.check_out),
        checkInTime: att?.check_in ?? null,
      });
    })();
  }, [profile?.id, canReview]);

  const first = profile?.full_name?.split(' ')[0] ?? 'there';

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-medium text-brand">Dashboard</p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 mt-1">Good day, {first}</h1>
        <p className="text-slate-500 text-sm mt-2">Your HR workspace — leave, time, approvals, and people.</p>
      </header>

      {banner && (
        <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-r from-rose-50 via-white to-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-rose-600">Latest announcement</p>
          <p className="font-semibold text-slate-900 mt-2 text-lg">{banner.topic}</p>
          <p className="text-sm text-slate-600 mt-1 line-clamp-2">{banner.body}</p>
          <Link
            to="/announcements"
            className="inline-flex items-center gap-1 text-sm font-medium text-brand mt-3 hover:underline"
          >
            Read more <ChevronRight className="size-4" />
          </Link>
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/leave" className="block">
          <Card className="h-full hover:border-brand/30 transition">
            <CardBody>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Pending leave</p>
              <p className="text-3xl font-bold text-slate-900 mt-1">{stats.leavePending}</p>
            </CardBody>
          </Card>
        </Link>
        {canReview && (
          <Link to="/approvals" className="block">
            <Card className="h-full hover:border-brand/30 transition">
              <CardBody>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Team approvals</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">{stats.approvalsPending}</p>
              </CardBody>
            </Card>
          </Link>
        )}
        <Link to="/team" className="block">
          <Card className="h-full hover:border-brand/30 transition">
            <CardBody>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Team size</p>
              <p className="text-3xl font-bold text-slate-900 mt-1">{stats.teamSize}</p>
            </CardBody>
          </Card>
        </Link>
        <Link to="/attendance" className="block">
          <Card className="h-full hover:border-brand/30 transition">
            <CardBody>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Today</p>
              <p className="text-lg font-bold text-slate-900 mt-1">
                {stats.checkedIn ? `In · ${formatTime(stats.checkInTime)}` : stats.checkInTime ? 'Done' : 'Not checked in'}
              </p>
            </CardBody>
          </Card>
        </Link>
      </div>

      <section>
        <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Quick access</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {modules.map(({ to, icon: Icon, title, desc }) => (
            <Link
              key={to}
              to={to}
              className="group flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm hover:border-brand/40 hover:shadow-md transition"
            >
              <div className="rounded-xl bg-brand/10 p-2.5 text-brand group-hover:bg-brand group-hover:text-white transition">
                <Icon className="size-5" />
              </div>
              <div>
                <p className="font-semibold text-slate-900">{title}</p>
                <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
