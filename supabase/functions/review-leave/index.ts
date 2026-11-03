import { isReviewer, requireUser, userClient } from '../_shared/auth.ts';
import { jsonResponse, optionsResponse } from '../_shared/http.ts';

type Body = { leaveId?: string; decision?: 'approved' | 'rejected' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return optionsResponse();

  try {
    const supabase = userClient(req);
    const auth = await requireUser(supabase);
    if (auth.error) return jsonResponse({ error: auth.error }, 401);
    if (!isReviewer(auth.profile!.role)) return jsonResponse({ error: 'Forbidden: reviewer role required' }, 403);

    const { leaveId, decision } = (await req.json()) as Body;
    if (!leaveId || !decision || !['approved', 'rejected'].includes(decision)) {
      return jsonResponse({ error: 'Invalid leaveId or decision' }, 400);
    }

    const { data: leave, error: fetchErr } = await supabase
      .from('leave_requests')
      .select('id, status, user_id')
      .eq('id', leaveId)
      .single();
    if (fetchErr || !leave) return jsonResponse({ error: 'Leave request not found' }, 404);
    if (leave.status !== 'pending') return jsonResponse({ error: 'Only pending requests can be reviewed' }, 409);

    const { data: updated, error: updateErr } = await supabase
      .from('leave_requests')
      .update({ status: decision })
      .eq('id', leaveId)
      .select('*')
      .single();
    if (updateErr) return jsonResponse({ error: updateErr.message }, 400);

    await supabase.from('audit_logs').insert({
      actor_id: auth.user!.id,
      action: `leave.${decision}`,
      entity_type: 'leave_requests',
      entity_id: leaveId,
      metadata: { previous_status: leave.status, user_id: leave.user_id },
    });

    return jsonResponse({ ok: true, leave: updated });
  } catch (e) {
    return jsonResponse({ error: e instanceof Error ? e.message : 'Server error' }, 500);
  }
});
