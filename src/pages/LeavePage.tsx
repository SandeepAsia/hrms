import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { StatusBadge } from '@/components/StatusBadge';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { TabBar } from '@/components/ui/TabBar';
import { btnDanger, btnPrimary, btnSecondary, btnSuccess, inputClass, labelClass } from '@/components/ui/formStyles';
import { reviewLeaveViaEdge } from '@/lib/edgeFunctions';
import type { LeaveRequest, Profile } from '@/types/database';

type Row = LeaveRequest & { profiles?: Pick<Profile, 'full_name' | 'email'> };
type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected';

const emptyForm = { leaveType: 'Annual', startDate: '', endDate: '', reason: '' };

export function LeavePage() {
  const { profile, canReview } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('leave_requests')
      .select('*, profiles!leave_requests_user_id_fkey(full_name, email)')
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setRows((data ?? []) as Row[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (filter === 'all') return rows;
    return rows.filter((r) => r.status === filter);
  }, [rows, filter]);

  const counts = useMemo(
    () => ({
      all: rows.length,
      pending: rows.filter((r) => r.status === 'pending').length,
      approved: rows.filter((r) => r.status === 'approved').length,
      rejected: rows.filter((r) => r.status === 'rejected').length,
    }),
    [rows],
  );

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(row: Row) {
    setEditing(row);
    setForm({
      leaveType: row.leave_type,
      startDate: row.start_date,
      endDate: row.end_date,
      reason: row.reason ?? '',
    });
    setModalOpen(true);
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!profile?.id) return;
    setError(null);
    const payload = {
      leave_type: form.leaveType,
      start_date: form.startDate,
      end_date: form.endDate,
      reason: form.reason || null,
    };
    if (editing) {
      const { error: err } = await supabase.from('leave_requests').update(payload).eq('id', editing.id);
      if (err) setError(err.message);
    } else {
      const { error: err } = await supabase.from('leave_requests').insert({ ...payload, user_id: profile.id });
      if (err) setError(err.message);
    }
    setModalOpen(false);
    await load();
  }

  async function remove(id: string) {
    if (!confirm('Cancel this leave request?')) return;
    const { error: err } = await supabase.from('leave_requests').delete().eq('id', id);
    if (err) setError(err.message);
    else await load();
  }

  async function decide(id: string, status: 'approved' | 'rejected') {
    try {
      await reviewLeaveViaEdge(id, status);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Review failed');
    }
  }

  const canEditRow = (r: Row) => r.user_id === profile?.id && r.status === 'pending';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave management"
        description="Submit requests, track status, and review team leave (manager / HR)."
        action={
          <button type="button" onClick={openCreate} className={`${btnPrimary} inline-flex items-center gap-2`}>
            <Plus className="size-4" /> New request
          </button>
        }
      />

      {error && <p className="text-sm text-rose-600">{error}</p>}

      <TabBar
        active={filter}
        onChange={setFilter}
        tabs={[
          { id: 'all', label: 'All', count: counts.all },
          { id: 'pending', label: 'Pending', count: counts.pending },
          { id: 'approved', label: 'Approved', count: counts.approved },
          { id: 'rejected', label: 'Rejected', count: counts.rejected },
        ]}
      />

      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between">
          <h2 className="font-semibold text-slate-900">{canReview ? 'Team leave requests' : 'My leave requests'}</h2>
          <span className="text-xs text-slate-500">{filtered.length} records</span>
        </CardHeader>
        <CardBody className="p-0">
          <DataTable
            loading={loading}
            empty="No leave requests in this filter."
            rows={filtered}
            columns={[
              ...(canReview
                ? [
                    {
                      key: 'employee',
                      header: 'Employee',
                      render: (r: Row) => (
                        <div>
                          <p className="font-medium text-slate-900">{r.profiles?.full_name ?? '—'}</p>
                          <p className="text-xs text-slate-500">{r.profiles?.email}</p>
                        </div>
                      ),
                    },
                  ]
                : []),
              { key: 'type', header: 'Type', render: (r) => r.leave_type },
              {
                key: 'dates',
                header: 'Dates',
                render: (r) => (
                  <span>
                    {r.start_date} → {r.end_date}
                  </span>
                ),
              },
              { key: 'reason', header: 'Reason', render: (r) => r.reason || '—' },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              {
                key: 'actions',
                header: 'Actions',
                className: 'text-right',
                render: (r) => (
                  <div className="flex justify-end gap-1 flex-wrap">
                    {canEditRow(r) && (
                      <>
                        <button type="button" className={btnSecondary} onClick={() => openEdit(r)} title="Edit">
                          <Pencil className="size-4" />
                        </button>
                        <button type="button" className={btnDanger} onClick={() => void remove(r.id)} title="Delete">
                          <Trash2 className="size-4" />
                        </button>
                      </>
                    )}
                    {canReview && r.status === 'pending' && (
                      <>
                        <button type="button" className={btnSuccess} onClick={() => void decide(r.id, 'approved')}>
                          Approve
                        </button>
                        <button type="button" className={btnDanger} onClick={() => void decide(r.id, 'rejected')}>
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </CardBody>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit leave request' : 'New leave request'} wide>
        <form onSubmit={onSave} className="space-y-4">
          <label className={labelClass}>
            Leave type
            <select className={inputClass} value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })}>
              <option>Annual</option>
              <option>Sick</option>
              <option>Unpaid</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className={labelClass}>
              Start
              <input type="date" required className={inputClass} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </label>
            <label className={labelClass}>
              End
              <input type="date" required className={inputClass} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </label>
          </div>
          <label className={labelClass}>
            Reason
            <input className={inputClass} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Optional" />
          </label>
          <div className="flex gap-2 pt-2">
            <button type="submit" className={btnPrimary}>
              {editing ? 'Save changes' : 'Submit request'}
            </button>
            <button type="button" className={btnSecondary} onClick={() => setModalOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
