import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Plus } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { StatusBadge } from '@/components/StatusBadge';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { TabBar } from '@/components/ui/TabBar';
import { btnPrimary, btnSecondary, inputClass, labelClass } from '@/components/ui/formStyles';
import { publishAnnouncementViaEdge } from '@/lib/edgeFunctions';
import type { Announcement } from '@/types/database';

type AnnFilter = 'all' | 'published' | 'draft' | 'archived';

export function AnnouncementsPage() {
  const { profile, canManageAnnouncements } = useAuth();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<AnnFilter>(canManageAnnouncements ? 'all' : 'published');
  const [modalOpen, setModalOpen] = useState(false);
  const [viewItem, setViewItem] = useState<Announcement | null>(null);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [topic, setTopic] = useState('');
  const [body, setBody] = useState('');
  const [publishNow, setPublishNow] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase.from('announcements').select('*').order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setItems((data ?? []) as Announcement[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    let list = canManageAnnouncements ? items : items.filter((a) => a.status === 'published');
    if (filter === 'all') return list;
    return list.filter((a) => a.status === filter);
  }, [items, filter, canManageAnnouncements]);

  const counts = useMemo(
    () => ({
      all: items.length,
      published: items.filter((a) => a.status === 'published').length,
      draft: items.filter((a) => a.status === 'draft').length,
      archived: items.filter((a) => a.status === 'archived').length,
    }),
    [items],
  );

  function openCreate() {
    setEditing(null);
    setTopic('');
    setBody('');
    setPublishNow(true);
    setModalOpen(true);
  }

  function openEdit(a: Announcement) {
    setEditing(a);
    setTopic(a.topic);
    setBody(a.body);
    setPublishNow(a.status === 'published');
    setModalOpen(true);
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!profile?.id) return;
    try {
      if (canManageAnnouncements) {
        await publishAnnouncementViaEdge({
          announcementId: editing?.id,
          topic: topic.trim(),
          body: body.trim(),
          publish: publishNow,
        });
      } else {
        return;
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  }

  async function setStatus(id: string, status: Announcement['status']) {
    if (status === 'published') {
      try {
        await publishAnnouncementViaEdge({ announcementId: id, publish: true });
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Publish failed');
      }
      return;
    }
    const { error: err } = await supabase.from('announcements').update({ status }).eq('id', id);
    if (err) setError(err.message);
    else await load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements"
        description="Company-wide updates. HR publishes; employees see live posts."
        action={
          canManageAnnouncements ? (
            <button type="button" onClick={openCreate} className={`${btnPrimary} inline-flex items-center gap-2`}>
              <Plus className="size-4" /> Create
            </button>
          ) : undefined
        }
      />

      {canManageAnnouncements && (
        <TabBar
          active={filter}
          onChange={setFilter}
          tabs={[
            { id: 'all', label: 'All', count: counts.all },
            { id: 'published', label: 'Published', count: counts.published },
            { id: 'draft', label: 'Drafts', count: counts.draft },
            { id: 'archived', label: 'Archived', count: counts.archived },
          ]}
        />
      )}

      {error && <p className="text-sm text-rose-600">{error}</p>}

      <Card className="overflow-hidden">
        <CardHeader>
          <h2 className="font-semibold text-slate-900">Announcements list</h2>
        </CardHeader>
        <CardBody className="p-0">
          <DataTable
            loading={loading}
            empty="No announcements in this view."
            rows={visible}
            columns={[
              { key: 'topic', header: 'Topic', render: (a) => <span className="font-medium">{a.topic}</span> },
              {
                key: 'date',
                header: 'Published',
                render: (a) => (a.published_at ? new Date(a.published_at).toLocaleString() : '—'),
              },
              { key: 'status', header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
              {
                key: 'actions',
                header: 'Actions',
                className: 'text-right',
                render: (a) => (
                  <div className="flex justify-end gap-1 flex-wrap">
                    <button type="button" className={btnSecondary} onClick={() => setViewItem(a)}>
                      <Eye className="size-4" />
                    </button>
                    {canManageAnnouncements && (
                      <>
                        <button type="button" className={btnSecondary} onClick={() => openEdit(a)}>
                          <Pencil className="size-4" />
                        </button>
                        {a.status === 'draft' && (
                          <button type="button" className={btnPrimary} onClick={() => void setStatus(a.id, 'published')}>
                            Publish
                          </button>
                        )}
                        {a.status === 'published' && (
                          <button type="button" className={btnSecondary} onClick={() => void setStatus(a.id, 'archived')}>
                            Archive
                          </button>
                        )}
                      </>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </CardBody>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit announcement' : 'New announcement'} wide>
        <form onSubmit={onSave} className="space-y-4">
          <label className={labelClass}>
            Topic
            <input required className={inputClass} value={topic} onChange={(e) => setTopic(e.target.value)} />
          </label>
          <label className={labelClass}>
            Message
            <textarea required rows={4} className={inputClass} value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
          {canManageAnnouncements && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={publishNow} onChange={(e) => setPublishNow(e.target.checked)} />
              Publish immediately
            </label>
          )}
          <div className="flex gap-2">
            <button type="submit" className={btnPrimary}>
              Save
            </button>
            <button type="button" className={btnSecondary} onClick={() => setModalOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!viewItem} onClose={() => setViewItem(null)} title={viewItem?.topic ?? ''} wide>
        {viewItem && (
          <>
            <div className="flex items-center gap-2 mb-3">
              <StatusBadge status={viewItem.status} />
              {viewItem.published_at && (
                <span className="text-xs text-slate-500">{new Date(viewItem.published_at).toLocaleString()}</span>
              )}
            </div>
            <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{viewItem.body}</p>
          </>
        )}
      </Modal>
    </div>
  );
}
