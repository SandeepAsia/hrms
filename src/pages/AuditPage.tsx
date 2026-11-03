import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import type { Profile } from '@/types/database';

type AuditLog = {
  id: string;
  actor_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

type Row = AuditLog & { actor?: Pick<Profile, 'full_name' | 'email'> };

export function AuditPage() {
  const { canReview } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('audit_logs')
      .select('*, actor:profiles!audit_logs_actor_id_fkey(full_name, email)')
      .order('created_at', { ascending: false })
      .limit(100);
    setRows((data ?? []) as Row[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canReview) return <Navigate to="/" replace />;

  return (
    <div>
      <PageHeader
        title="Audit log"
        description="History of approval and publishing actions across the organization."
      />

      <Card className="overflow-hidden">
        <CardHeader>
          <h2 className="font-semibold text-slate-900">Recent events</h2>
        </CardHeader>
        <CardBody className="p-0">
          <DataTable
            loading={loading}
            empty="No audit events recorded yet."
            rows={rows}
            columns={[
              {
                key: 'time',
                header: 'When',
                render: (r) => new Date(r.created_at).toLocaleString(),
              },
              {
                key: 'actor',
                header: 'Actor',
                render: (r) => r.actor?.full_name ?? r.actor?.email ?? '—',
              },
              { key: 'action', header: 'Action', render: (r) => <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">{r.action}</code> },
              { key: 'entity', header: 'Entity', render: (r) => `${r.entity_type}` },
            ]}
          />
        </CardBody>
      </Card>
    </div>
  );
}
