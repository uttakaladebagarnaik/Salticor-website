# SALTICOR — The Cyber Spider

A responsive React, TypeScript and Vite platform for SALTICOR’s public organization site, member applications, directory and identity verification. Supabase provides authentication, PostgreSQL, row level security and avatar storage. The browser uses only the Supabase URL and public anon key; privileged workflows are PostgreSQL functions that enforce administrator roles.

## Local development

Requirements: Node.js 20.19+ or 22.12+, npm, and a Supabase project for live data.

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

The public pages render without Supabase. Data forms, login, member profiles and admin tools show a configuration state until Supabase is connected. Set these browser-safe values in `.env.local`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_ANON_KEY
VITE_SITE_URL=http://localhost:5173
```

Do not put a Supabase service role key in a `VITE_` variable or in browser code.

## Supabase setup

1. Create a Supabase project and keep public signups disabled. The site has no public account registration.
2. Apply `supabase/migrations/202603030001_initial_schema.sql` in the Supabase SQL editor or link the project with the Supabase CLI and run `supabase db push`.
3. Add the project URL and anon key to local and deployment environment variables.
4. Invite the first administrator through Supabase Authentication. After the Auth user is created, promote that exact user in the SQL editor:

   ```sql
   update public.profiles set role = 'admin' where id = 'AUTH_USER_UUID';
   ```

   Role changes are unavailable from the browser. Do not enable public admin registration.
5. In the admin page, review an application to create its member identity. Set its status to **active** only after the details are confirmed. Only active members marked public appear in the directory and verify successfully.
6. The migration reserves `SLC-F001` through `SLC-F005`. Names and private details are blank or explicitly marked pending except the founder name given in the project brief. Founding records remain pending and hidden until an administrator confirms and activates them.
7. To let a member sign in, invite that person in Supabase Auth, then link the new Auth user UUID to their member record in the SQL editor:

   ```sql
   update public.members set user_id = 'AUTH_USER_UUID' where member_id = 'SLC-F001';
   ```

   The member dashboard will then show that person’s ID, QR link, permitted profile fields, project assignments and announcements.

The schema enables RLS on all application tables. Public member pages use a restricted projection that omits contact details and database UUIDs. Verification tokens are random UUIDs, separate from member IDs. Approval creates a pending identity; the status RPC controls activation and writes an audit row. Private application records and contact fields are administrator-only.

## Cloudflare Pages

The repository is prepared for a static Pages build with SPA fallback:

- Build command: `npm run build`
- Output directory: `dist`
- Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_URL`
- `public/_redirects` routes client-side paths, including `/members/:id` and `/verify/:token`, back to the app.

Connect the GitHub repository in Cloudflare Pages and add the environment variables for both Preview and Production. Set `VITE_SITE_URL` to the deployed URL, then configure `salticor.pages.dev` as the Pages project name. QR links use `VITE_SITE_URL` (or the current browser origin when it is blank), so production ID cards point to the deployed verification route. HTTPS is provided by Cloudflare Pages.

No remote services are connected and no deployment is claimed as complete. The project needs a Supabase project, an administrator account and a GitHub/Cloudflare Pages connection before the live platform can be used.

## Project layout

```text
src/
  app.tsx          Pages, navigation, public flows and dashboards
  auth.tsx         Supabase session and role state
  brand.tsx        SALTICOR spider emblem and wordmark
  styles.css       Responsive design system
  supabase.ts      Optional Supabase client and app types
supabase/
  migrations/      PostgreSQL schema, RLS, functions and seed placeholders
public/
  _redirects       Cloudflare Pages SPA routing
```

## Included flows

- Home, About, Leadership, member directory and profiles, Departments, Projects, Achievements, Events and Contact pages.
- Application submission with privacy consent and pending-by-default review.
- Secure sign-in, role-gated member and admin dashboards, member editable profile fields and downloadable QR codes.
- Random-token membership verification, admin status changes, application review, member profile/photo editing, content publishing and audit history.
- Supabase RLS, column-limited member self-service, public-safe member projection and protected administrator RPCs.

