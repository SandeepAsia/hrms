import { isHr, requireUser, userClient } from '../_shared/auth.ts';
import { jsonResponse, optionsResponse } from '../_shared/http.ts';

type Body = {
  announcementId?: string;
  topic?: string;
  body?: string;
  publish?: boolean;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return optionsResponse();

  try {
    const supabase = userClient(req);
    const auth = await requireUser(supabase);
    if (auth.error) return jsonResponse({ error: auth.error }, 401);
    if (!isHr(auth.profile!.role)) return jsonResponse({ error: 'Forbidden: HR or admin required' }, 403);

    const payload = (await req.json()) as Body;
    const topic = payload.topic?.trim();
    const body = payload.body?.trim();
    const publish = payload.publish !== false;

    if (payload.announcementId) {
      const patch: Record<string, unknown> = {};
      if (topic) patch.topic = topic;
      if (body) patch.body = body;
      if (publish) {
        patch.status = 'published';
        patch.published_at = new Date().toISOString();
      }
      const { data: updated, error } = await supabase
        .from('announcements')
        .update(patch)
        .eq('id', payload.announcementId)
        .select('*')
        .single();
      if (error) return jsonResponse({ error: error.message }, 400);

      await supabase.from('audit_logs').insert({
        actor_id: auth.user!.id,
        action: publish ? 'announcement.published' : 'announcement.updated',
        entity_type: 'announcements',
        entity_id: payload.announcementId,
        metadata: { topic: updated.topic },
      });

      return jsonResponse({ ok: true, announcement: updated });
    }

    if (!topic || !body) return jsonResponse({ error: 'topic and body required for new announcement' }, 400);

    const { data: created, error: insertErr } = await supabase
      .from('announcements')
      .insert({
        topic,
        body,
        status: publish ? 'published' : 'draft',
        created_by: auth.user!.id,
        published_at: publish ? new Date().toISOString() : null,
      })
      .select('*')
      .single();
    if (insertErr) return jsonResponse({ error: insertErr.message }, 400);

    await supabase.from('audit_logs').insert({
      actor_id: auth.user!.id,
      action: publish ? 'announcement.created_published' : 'announcement.created_draft',
      entity_type: 'announcements',
      entity_id: created.id,
      metadata: { topic },
    });

    return jsonResponse({ ok: true, announcement: created });
  } catch (e) {
    return jsonResponse({ error: e instanceof Error ? e.message : 'Server error' }, 500);
  }
});
