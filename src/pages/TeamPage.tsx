import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RoleBadge } from '@/components/ui/RoleBadge';
import { btnPrimary, btnSecondary, inputClass, labelClass } from '@/components/ui/formStyles';
import type { AppRole, Profile } from '@/types/database';

export function TeamPage() {
  const { canManageAnnouncements } = useAuth();
  const canEditTeam = canManageAnnouncements;
  const [people, setPeople] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<AppRole>('employee');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: err } = await supabase.from('profiles').select('*').order('full_name');
    if (!err) setPeople((data ?? []) as Profile[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return people;
    return people.filter(
      (p) => p.full_name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q) || p.role.includes(q),
    );
  }, [people, query]);

  function openEdit(p: Profile) {
    setEditing(p);
    setFullName(p.full_name);
    setRole(p.role);
    setEditOpen(true);
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError(null);
    const { error: err } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim(), role })
      .eq('id', editing.id);
    if (err) setError(err.message);
    else {
      setEditOpen(false);
      await load();
    }
  }

  return (
    <div>
      <PageHeader
        title="Team directory"
        description="Employee roster. HR can update names and roles."
      />

      <div className="relative mb-4 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
        <input
          type="search"
          placeholder="Search name, email, role…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={inputClass + ' pl-10'}
        />
      </div>

      {error && <p className="text-sm text-rose-600 mb-4">{error}</p>}

      <Card className="overflow-hidden">
        <CardHeader className="flex justify-between">
          <h2 className="font-semibold text-slate-900">Employees</h2>
          <span className="text-xs text-slate-500">{filtered.length} people</span>
        </CardHeader>
        <CardBody className="p-0">
          <DataTable
            loading={loading}
            empty="No employees match your search."
            rows={filtered}
            columns={[
              {
                key: 'name',
                header: 'Name',
                render: (p) => (
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-bold text-brand">
                      {(p.full_name || p.email).slice(0, 2).toUpperCase()}
                    </div>
                    <span className="font-medium">{p.full_name || '—'}</span>
                  </div>
                ),
              },
              { key: 'email', header: 'Email', render: (p) => p.email },
              { key: 'role', header: 'Role', render: (p) => <RoleBadge role={p.role} /> },
              {
                key: 'joined',
                header: 'Joined',
                render: (p) => new Date(p.created_at).toLocaleDateString(),
              },
              {
                key: 'actions',
                header: 'Actions',
                className: 'text-right',
                render: (p) =>
                  canEditTeam ? (
                    <button type="button" className={btnSecondary} onClick={() => openEdit(p)}>
                      <Pencil className="size-4 inline" /> Edit
                    </button>
                  ) : (
                    <span className="text-slate-400 text-xs">View only</span>
                  ),
              },
            ]}
          />
        </CardBody>
      </Card>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit employee" wide>
        <form onSubmit={onSave} className="space-y-4">
          <label className={labelClass}>
            Full name
            <input required className={inputClass} value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </label>
          <label className={labelClass}>
            Email
            <input readOnly className={inputClass + ' bg-slate-50 text-slate-500'} value={editing?.email ?? ''} />
          </label>
          <label className={labelClass}>
            Role
            <select className={inputClass} value={role} onChange={(e) => setRole(e.target.value as AppRole)}>
              <option value="employee">Employee</option>
              <option value="manager">Manager</option>
              <option value="hr">HR</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <div className="flex gap-2">
            <button type="submit" className={btnPrimary}>
              Save
            </button>
            <button type="button" className={btnSecondary} onClick={() => setEditOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
