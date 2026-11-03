import { isReviewer, requireUser, userClient } from '../_shared/auth.ts';
import { jsonResponse, optionsResponse } from '../_shared/http.ts';

type Body = { requestId?: string; decision?: 'approved' | 'rejected'; comment?: string };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return optionsResponse();

  try {
    const supabase = userClient(req);
    const auth = await requireUser(supabase);
    if (auth.error) return jsonResponse({ error: auth.error }, 401);
    if (!isReviewer(auth.profile!.role)) return jsonResponse({ error: 'Forbidden: reviewer role required' }, 403);

    const { requestId, decision, comment } = (await req.json()) as Body;
    if (!requestId || !decision || !['approved', 'rejected'].includes(decision)) {
      return jsonResponse({ error: 'Invalid requestId or decision' }, 400);
    }

    const { data: row, error: fetchErr } = await supabase
      .from('approval_requests')
      .select('id, status, requester_id')
      .eq('id', requestId)
      .single();
    if (fetchErr || !row) return jsonResponse({ error: 'Approval request not found' }, 404);
    if (row.status !== 'pending') return jsonResponse({ error: 'Only pending requests can be reviewed' }, 409);

    const { data: updated, error: updateErr } = await supabase
      .from('approval_requests')
      .update({
        status: decision,
        approver_id: auth.user!.id,
        comment: comment?.trim() || null,
      })
      .eq('id', requestId)
      .select('*')
      .single();
    if (updateErr) return jsonResponse({ error: updateErr.message }, 400);

    await supabase.from('audit_logs').insert({
      actor_id: auth.user!.id,
      action: `approval.${decision}`,
      entity_type: 'approval_requests',
      entity_id: requestId,
      metadata: { requester_id: row.requester_id, comment: comment ?? null },
    });

    return jsonResponse({ ok: true, request: updated });
  } catch (e) {
    return jsonResponse({ error: e instanceof Error ? e.message : 'Server error' }, 500);
  }
});
