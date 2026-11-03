import { supabase } from '@/lib/supabase';

export const EDGE_FUNCTION_NAMES = {
  reviewLeave: import.meta.env.VITE_FN_REVIEW_LEAVE ?? 'review-leave',
  reviewApproval: import.meta.env.VITE_FN_REVIEW_APPROVAL ?? 'review-approval',
  publishAnnouncement: import.meta.env.VITE_FN_PUBLISH_ANNOUNCEMENT ?? 'publish-announcement',
} as const;

type EdgeResult = { ok?: boolean; error?: string };

const edgeOnly = import.meta.env.VITE_EDGE_ONLY === 'true';

function isEdgeUnavailable(error: Error | null): boolean {
  if (!error) return false;
  const m = error.message.toLowerCase();
  return (
    m.includes('edge function') ||
    m.includes('functionsfetcherror') ||
    m.includes('not found') ||
    m.includes('failed to send a request')
  );
}

async function actorId(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user.id) throw new Error('Not signed in');
  return session.user.id;
}

async function writeAudit(action: string, entityType: string, entityId: string | null, metadata: Record<string, unknown>) {
  const id = await actorId();
  await supabase.from('audit_logs').insert({
    actor_id: id,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata,
  });
}

async function invokeEdge<T>(name: string, body: Record<string, unknown>): Promise<T | null> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (!error && !(data as EdgeResult)?.error) return data as T;
  if (edgeOnly || !isEdgeUnavailable(error)) {
    const msg = error?.message ?? (data as EdgeResult)?.error ?? 'Request could not be completed';
    throw new Error(msg);
  }
  return null;
}

async function fallbackReviewLeave(leaveId: string, decision: 'approved' | 'rejected') {
  const { error } = await supabase.from('leave_requests').update({ status: decision }).eq('id', leaveId);
  if (error) throw new Error(error.message);
  await writeAudit(`leave.${decision}`, 'leave_requests', leaveId, {});
}

async function fallbackReviewApproval(requestId: string, decision: 'approved' | 'rejected', comment?: string) {
  const uid = await actorId();
  const { error } = await supabase
    .from('approval_requests')
    .update({ status: decision, approver_id: uid, comment: comment?.trim() || null })
    .eq('id', requestId);
  if (error) throw new Error(error.message);
  await writeAudit(`approval.${decision}`, 'approval_requests', requestId, { comment: comment ?? null });
}

async function fallbackPublishAnnouncement(payload: {
  announcementId?: string;
  topic?: string;
  body?: string;
  publish?: boolean;
}) {
  const uid = await actorId();
  const publish = payload.publish !== false;

  if (payload.announcementId) {
    const patch: Record<string, unknown> = {};
    if (payload.topic) patch.topic = payload.topic;
    if (payload.body) patch.body = payload.body;
    if (publish) {
      patch.status = 'published';
      patch.published_at = new Date().toISOString();
    }
    const { error } = await supabase.from('announcements').update(patch).eq('id', payload.announcementId);
    if (error) throw new Error(error.message);
    await writeAudit(publish ? 'announcement.published' : 'announcement.updated', 'announcements', payload.announcementId, {
      topic: payload.topic,
    });
    return;
  }

  if (!payload.topic?.trim() || !payload.body?.trim()) throw new Error('Topic and message required');
  const { data, error } = await supabase
    .from('announcements')
    .insert({
      topic: payload.topic.trim(),
      body: payload.body.trim(),
      status: publish ? 'published' : 'draft',
      created_by: uid,
      published_at: publish ? new Date().toISOString() : null,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  await writeAudit(
    publish ? 'announcement.created_published' : 'announcement.created_draft',
    'announcements',
    data.id,
    { topic: payload.topic },
  );
}

export async function reviewLeaveViaEdge(leaveId: string, decision: 'approved' | 'rejected') {
  const data = await invokeEdge(EDGE_FUNCTION_NAMES.reviewLeave, { leaveId, decision });
  if (data === null) await fallbackReviewLeave(leaveId, decision);
  return data;
}

export async function reviewApprovalViaEdge(
  requestId: string,
  decision: 'approved' | 'rejected',
  comment?: string,
) {
  const data = await invokeEdge(EDGE_FUNCTION_NAMES.reviewApproval, { requestId, decision, comment });
  if (data === null) await fallbackReviewApproval(requestId, decision, comment);
  return data;
}

export async function publishAnnouncementViaEdge(payload: {
  announcementId?: string;
  topic?: string;
  body?: string;
  publish?: boolean;
}) {
  const data = await invokeEdge(EDGE_FUNCTION_NAMES.publishAnnouncement, { ...payload });
  if (data === null) await fallbackPublishAnnouncement(payload);
  return data;
}
