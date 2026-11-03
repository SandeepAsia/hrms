# WorkHub HRMS

Cloud HRMS front end built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, and **Supabase** (Auth, Postgres, Row Level Security, Edge Functions).

## Architecture

| Layer | Location | Responsibility |
|--------|----------|----------------|
| Web app | `src/` | UI, CRUD via Supabase client under RLS |
| Edge Functions | `supabase/functions/` | Leave/approval review, HR publishing, audit trail |
| Integration | `src/lib/edgeFunctions.ts` | `supabase.functions.invoke()` for governed actions |

## Features

Dashboard, attendance, leave management, approvals, announcements, team directory, employee profile, audit log (reviewers).

## Getting started

1. Create a Supabase project.
2. Execute [`supabase/schema.sql`](./supabase/schema.sql) in the SQL Editor.  
   For incremental upgrades, apply scripts in `supabase/` as needed.
3. Enable email authentication under Authentication → Providers.
4. Deploy Edge Functions — [`supabase/functions/README.md`](./supabase/functions/README.md).
5. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
6. `npm install` then `npm run dev`.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript check |

## Environment

Do not commit `.env`. Use the publishable (anon) key in the web app only; keep service role keys off the client.
