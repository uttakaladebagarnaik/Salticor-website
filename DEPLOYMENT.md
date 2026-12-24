# SALTICOR Digital Organization & Membership Ecosystem — Deployment Guide

This guide covers deploying the complete SALTICOR platform using **free-tier** friendly infrastructure:
- **Frontend**: Cloudflare Pages (`dist/`)
- **Edge Backend API**: Cloudflare Workers (`worker/index.ts`)
- **Auth & PostgreSQL Database**: Supabase
- **Transactional Emails**: Resend

> Never commit secrets, `SUPABASE_SERVICE_ROLE_KEY`, or `RESEND_API_KEY` to Git or any `VITE_` variable.

---

## 1. Supabase Database & Auth Setup

1. Create a new Supabase project and **disable public email signups** under *Authentication → Providers → Email*.
2. Apply both database migrations in order (SQL Editor or `supabase db push`):
   - `supabase/migrations/202603030001_initial_schema.sql`
   - `supabase/migrations/202612240001_digital_ecosystem.sql`
3. Create the **Founder & Team Leader** account via *Authentication → Users → Invite User*.
4. Promote ONLY that exact Founder UUID in the Supabase SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where id = '<FOUNDER_AUTH_UUID>';
   ```
5. Create a storage bucket `member-avatars` (public read, admin write — handled by the initial migration).

---

## 2. Resend Transactional Email Setup

1. Create a free account at [resend.com](https://resend.com).
2. Add and verify your sender domain (SPF & DKIM DNS records).
3. Generate an API key (`re_...`).
4. Set `RESEND_FROM_EMAIL` to your verified sender (e.g. `SALTICOR <noreply@yourdomain.com>`).

---

## 3. Cloudflare Workers Edge API Deployment

From the `worker/` directory using Wrangler CLI:

```powershell
npx wrangler deploy --config worker/wrangler.worker.toml
npx wrangler secret put SUPABASE_URL --config worker/wrangler.worker.toml
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY --config worker/wrangler.worker.toml
npx wrangler secret put RESEND_API_KEY --config worker/wrangler.worker.toml
npx wrangler secret put RESEND_FROM_EMAIL --config worker/wrangler.worker.toml
npx wrangler secret put SITE_URL --config worker/wrangler.worker.toml
npx wrangler secret put FOUNDER_ALLOWED_EMAIL --config worker/wrangler.worker.toml
```

Copy the deployed Worker URL (e.g. `https://salticor-api.<subdomain>.workers.dev`).

---

## 4. Cloudflare Pages Frontend Deployment

Connect your GitHub repository to **Cloudflare Pages**:
- Build command: `npm run build`
- Output directory: `dist`
- Environment variables (Preview & Production):
  - `VITE_SUPABASE_URL` = your Supabase project URL
  - `VITE_SUPABASE_ANON_KEY` = your Supabase public anon key
  - `VITE_SITE_URL` = your production domain (e.g. `https://salticor.org`)
  - `VITE_API_URL` = your deployed Cloudflare Worker URL

`public/_redirects` handles SPA client routing for `/members/:id`, `/verify/:token`, `/invite`, `/portal`, and `/admin`.
