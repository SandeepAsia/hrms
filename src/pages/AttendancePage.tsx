import { useCallback, useEffect, useState } from 'react';
import { Clock, LogIn, LogOut } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { TabBar } from '@/components/ui/TabBar';
import { formatDate, formatTime, todayLocalDate } from '@/lib/dates';
import type { AttendanceRecord, Profile } from '@/types/database';

type Row = AttendanceRecord & { profiles?: Pick<Profile, 'full_name' | 'email'> };
type AttTab = 'my' | 'team';

export function AttendancePage() {
  const { profile, canReview } = useAuth();
  const [tab, setTab] = useState<AttTab>('my');
  const [today, setToday] = useState<AttendanceRecord | null>(null);
  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [teamRows, setTeamRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const workDate = todayLocalDate();

  const load = useCallback(async () => {
    if (!profile?.id) return;
    setLoading(true);
    setError(null);

    const { data: todayRow } = await supabase
      .from('attendance_records')
      .select('*')
      .eq('user_id', profile.id)
      .eq('work_date', workDate)
      .maybeSingle();
    setToday(todayRow as AttendanceRecord | null);

    const { data: hist } = await supabase
      .from('attendance_records')
      .select('*')
      .eq('user_id', profile.id)
      .order('work_date', { ascending: false })
      .limit(30);
    setHistory((hist ?? []) as AttendanceRecord[]);

    if (canReview) {
      const { data: team } = await supabase
        .from('attendance_records')
        .select('*, profiles!attendance_records_user_id_fkey(full_name, email)')
        .order('work_date', { ascending: false })
        .limit(50);
      setTeamRows((team ?? []) as Row[]);
    }
    setLoading(false);
  }, [profile?.id, workDate, canReview]);

  useEffect(() => {
    void load();
  }, [load]);

  async function checkIn() {
    if (!profile?.id) return;
    setBusy(true);
    setError(null);
    const now = new Date().toISOString();
    if (today?.id) {
      const { error: err } = await supabase.from('attendance_records').update({ check_in: now }).eq('id', today.id);
      if (err) setError(err.message);
    } else {
      const { error: err } = await supabase.from('attendance_records').insert({
        user_id: profile.id,
        work_date: workDate,
        check_in: now,
      });
      if (err) setError(err.message);
    }
    setBusy(false);
    await load();
  }

  async function checkOut() {
    if (!today?.id) return;
    setBusy(true);
    const { error: err } = await supabase
      .from('attendance_records')
      .update({ check_out: new Date().toISOString() })
      .eq('id', today.id);
    if (err) setError(err.message);
    setBusy(false);
    await load();
  }

  const checkedIn = Boolean(today?.check_in);
  const checkedOut = Boolean(today?.check_out);

  return (
    <div className="space-y-6">
      <PageHeader title="Attendance" description="Daily check-in/out and attendance history." />

      <Card className="overflow-hidden">
        <div className="bg-gradient-to-r from-brand to-brand-dark px-5 py-6 text-white">
          <div className="flex items-center gap-2 text-white/80 text-sm">
            <Clock className="size-4" />
            Today · {formatDate(workDate)}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 max-w-sm">
            <div>
              <p className="text-xs uppercase tracking-wide text-white/70">Check in</p>
              <p className="text-2xl font-semibold">{formatTime(today?.check_in)}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-white/70">Check out</p>
              <p className="text-2xl font-semibold">{formatTime(today?.check_out)}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || checkedIn}
              onClick={() => void checkIn()}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-brand disabled:opacity-50"
            >
              <LogIn className="size-4" /> Check in
            </button>
            <button
              type="button"
              disabled={busy || !checkedIn || checkedOut}
              onClick={() => void checkOut()}
              className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 disabled:opacity-50"
            >
              <LogOut className="size-4" /> Check out
            </button>
          </div>
        </div>
        {error && <p className="px-5 py-3 text-sm text-rose-600 bg-rose-50">{error}</p>}
      </Card>

      {canReview && (
        <TabBar
          active={tab}
          onChange={setTab}
          tabs={[
            { id: 'my', label: 'My history' },
            { id: 'team', label: 'Team log' },
          ]}
        />
      )}

      <Card className="overflow-hidden">
        <CardHeader>
          <h2 className="font-semibold text-slate-900">{tab === 'team' && canReview ? 'Team attendance log' : 'My attendance'}</h2>
        </CardHeader>
        <CardBody className="p-0">
          {tab === 'team' && canReview ? (
            <DataTable
              loading={loading}
              empty="No team attendance records."
              rows={teamRows}
              columns={[
                {
                  key: 'employee',
                  header: 'Employee',
                  render: (r) => r.profiles?.full_name ?? r.profiles?.email ?? '—',
                },
                { key: 'date', header: 'Date', render: (r) => formatDate(r.work_date) },
                { key: 'in', header: 'Check in', render: (r) => formatTime(r.check_in) },
                { key: 'out', header: 'Check out', render: (r) => formatTime(r.check_out) },
              ]}
            />
          ) : (
            <DataTable
              loading={loading}
              empty="No attendance history yet."
              rows={history}
              columns={[
                { key: 'date', header: 'Date', render: (r) => formatDate(r.work_date) },
                { key: 'in', header: 'Check in', render: (r) => formatTime(r.check_in) },
                { key: 'out', header: 'Check out', render: (r) => formatTime(r.check_out) },
                {
                  key: 'hours',
                  header: 'Duration',
                  render: (r) => {
                    if (!r.check_in || !r.check_out) return '—';
                    const h = (new Date(r.check_out).getTime() - new Date(r.check_in).getTime()) / 3600000;
                    return `${h.toFixed(1)}h`;
                  },
                },
              ]}
            />
          )}
        </CardBody>
      </Card>
    </div>
  );
}
