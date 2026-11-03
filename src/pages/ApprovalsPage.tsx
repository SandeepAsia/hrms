import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { StatusBadge } from '@/components/StatusBadge';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { TabBar } from '@/components/ui/TabBar';
import { btnDanger, btnPrimary, btnSecondary, btnSuccess, inputClass, labelClass } from '@/components/ui/formStyles';
import { reviewApprovalViaEdge } from '@/lib/edgeFunctions';
import type { ApprovalRequest, Profile } from '@/types/database';

type Row = ApprovalRequest & { requester?: Pick<Profile, 'full_name' | 'email'> };
type ViewTab = 'inbox' | 'mine';

export function ApprovalsPage() {
  const { profile, canReview } = useAuth();
  const [tab, setTab] = useState<ViewTab>(canReview ? 'inbox' : 'mine');
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState<Row | null>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const [title, setTitle] = useState('');
  const [requestType, setRequestType] = useState('expense');

  const load = useCallback(async () => {
    if (!profile?.id) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('approval_requests')
      .select('*, requester:profiles!approval_requests_requester_id_fkey(full_name, email)')
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setRows((data ?? []) as Row[]);
    setLoading(false);
  }, [profile?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const displayed = useMemo(() => {
    if (!profile?.id) return [];
    if (tab === 'mine') return rows.filter((r) => r.requester_id === profile.id);
    if (canReview) return rows.filter((r) => r.status === 'pending' && r.requester_id !== profile.id);
    return rows.filter((r) => r.requester_id === profile.id);
  }, [rows, tab, profile?.id, canReview]);

  const inboxCount = useMemo(
    () => rows.filter((r) => r.status === 'pending' && r.requester_id !== profile?.id).length,
    [rows, profile?.id],
  );

  function openCreate() {
    setEditing(null);
    setTitle('');
    setRequestType('expense');
    setFormOpen(true);
  }

  function openEdit(row: Row) {
    setEditing(row);
    setTitle(row.title);
    setRequestType(row.request_type);
    setFormOpen(true);
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!profile?.id) return;
    if (editing) {
      const { error: err } = await supabase
        .from('approval_requests')
        .update({ title: title.trim(), request_type: requestType })
        .eq('id', editing.id);
      if (err) setError(err.message);
    } else {
      const { error: err } = await supabase.from('approval_requests').insert({
        requester_id: profile.id,
        title: title.trim(),
        request_type: requestType,
      });
      if (err) setError(err.message);
    }
    setFormOpen(false);
    await load();
  }

  async function remove(id: string) {
    if (!confirm('Delete this approval request?')) return;
    const { error: err } = await supabase.from('approval_requests').delete().eq('id', id);
    if (err) setError(err.message);
    else await load();
  }

  async function decide(id: string, status: 'approved' | 'rejected') {
    try {
      await reviewApprovalViaEdge(id, status);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Review failed');
    }
  }

  const canEdit = (r: Row) => r.requester_id === profile?.id && r.status === 'pending';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approvals"
        description="Submit expense, travel, or general requests. Managers review the inbox."
        action={
          <button type="button" onClick={openCreate} className={`${btnPrimary} inline-flex items-center gap-2`}>
            <Plus className="size-4" /> New request
          </button>
        }
      />

      {canReview && (
        <TabBar
          active={tab}
          onChange={setTab}
          tabs={[
            { id: 'inbox', label: 'Inbox', count: inboxCount },
            { id: 'mine', label: 'My requests', count: rows.filter((r) => r.requester_id === profile?.id).length },
          ]}
        />
      )}

      {error && <p className="text-sm text-rose-600">{error}</p>}

      <Card className="overflow-hidden">
        <CardHeader>
          <h2 className="font-semibold text-slate-900">{tab === 'inbox' ? 'Pending review' : 'My submissions'}</h2>
        </CardHeader>
        <CardBody className="p-0">
          <DataTable
            loading={loading}
            empty="No approval requests here."
            rows={displayed}
            columns={[
              {
                key: 'title',
                header: 'Title',
                render: (r) => <span className="font-medium text-slate-900">{r.title}</span>,
              },
              { key: 'type', header: 'Type', render: (r) => <span className="capitalize">{r.request_type}</span> },
              {
                key: 'requester',
                header: 'Requester',
                render: (r) => r.requester?.full_name ?? '—',
              },
              {
                key: 'submitted',
                header: 'Submitted',
                render: (r) => new Date(r.created_at).toLocaleDateString(),
              },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              {
                key: 'actions',
                header: 'Actions',
                className: 'text-right min-w-[140px]',
                render: (r) => (
                  <div className="flex justify-end gap-1 flex-wrap">
                    <button type="button" className={btnSecondary} onClick={() => setDetail(r)} title="View">
                      <Eye className="size-4" />
                    </button>
                    {canEdit(r) && (
                      <>
                        <button type="button" className={btnSecondary} onClick={() => openEdit(r)}>
                          <Pencil className="size-4" />
                        </button>
                        <button type="button" className={btnDanger} onClick={() => void remove(r.id)}>
                          <Trash2 className="size-4" />
                        </button>
                      </>
                    )}
                    {canReview && tab === 'inbox' && r.status === 'pending' && (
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

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit request' : 'New approval request'} wide>
        <form onSubmit={onSave} className="space-y-4">
          <label className={labelClass}>
            Title
            <input required className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Brief description" />
          </label>
          <label className={labelClass}>
            Type
            <select className={inputClass} value={requestType} onChange={(e) => setRequestType(e.target.value)}>
              <option value="expense">Expense</option>
              <option value="travel">Travel</option>
              <option value="general">General</option>
            </select>
          </label>
          <div className="flex gap-2">
            <button type="submit" className={btnPrimary}>
              {editing ? 'Save' : 'Submit'}
            </button>
            <button type="button" className={btnSecondary} onClick={() => setFormOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!detail} onClose={() => setDetail(null)} title="Request details" wide>
        {detail && (
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-slate-500">Title</dt>
              <dd className="font-medium">{detail.title}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Type</dt>
              <dd className="capitalize">{detail.request_type}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Requester</dt>
              <dd>{detail.requester?.full_name}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Status</dt>
              <dd>
                <StatusBadge status={detail.status} />
              </dd>
            </div>
            {detail.comment && (
              <div>
                <dt className="text-slate-500">Comment</dt>
                <dd>{detail.comment}</dd>
              </div>
            )}
          </dl>
        )}
      </Modal>
    </div>
  );
}
