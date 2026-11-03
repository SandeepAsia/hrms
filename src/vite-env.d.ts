/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_FN_REVIEW_LEAVE?: string;
  readonly VITE_FN_REVIEW_APPROVAL?: string;
  readonly VITE_FN_PUBLISH_ANNOUNCEMENT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
