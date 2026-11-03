import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const REVIEWER_ROLES = ['manager', 'hr', 'admin'] as const;
const HR_ROLES = ['hr', 'admin'] as const;

export function userClient(req: Request): SupabaseClient {
  const authHeader = req.headers.get('Authorization') ?? '';
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
}

export async function requireUser(supabase: SupabaseClient) {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return { error: 'Unauthorized' as const, user: null, profile: null };
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, role, full_name, email')
    .eq('id', user.id)
    .single();
  if (profileError || !profile) return { error: 'Profile not found' as const, user: null, profile: null };
  return { error: null, user, profile };
}

export function isReviewer(role: string): boolean {
  return (REVIEWER_ROLES as readonly string[]).includes(role);
}

export function isHr(role: string): boolean {
  return (HR_ROLES as readonly string[]).includes(role);
}
