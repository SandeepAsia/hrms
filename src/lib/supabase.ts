import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (import.meta.env.DEV && (!url || !anonKey)) {
  console.warn('Missing Supabase environment variables. See .env.example');
}

export const supabase = createClient(url ?? '', anonKey ?? '');
