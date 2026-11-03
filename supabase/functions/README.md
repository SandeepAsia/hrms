# Edge Functions

Deno handlers deployed on Supabase for server-validated workflows and audit logging.

| Function | Purpose |
|----------|---------|
| `review-leave` | Approve or reject leave (role check + audit) |
| `review-approval` | Approve or reject approval requests |
| `publish-announcement` | Create or publish announcements (HR/admin) |

## Deploy

1. [Supabase CLI](https://supabase.com/docs/guides/cli)
2. Link project and deploy:

   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase functions deploy review-leave
   supabase functions deploy review-approval
   supabase functions deploy publish-announcement
   ```

Ensure `audit_logs` exists (`schema.sql` or `add-audit-logs.sql`).

The web app invokes these via `src/lib/edgeFunctions.ts`.
