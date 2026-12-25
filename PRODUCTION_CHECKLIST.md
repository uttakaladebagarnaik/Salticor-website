# SALTICOR — Production Release, Backup & QA Checklist

## 1. Deployment Configurations (Always Pass `--config` Explicitly)
- **Frontend (Cloudflare Workers Assets):** `wrangler.jsonc` (`name: "salticor-website"`, `assets.directory: "./dist"`)
  ```bash
  npm run build
  npx wrangler deploy --config wrangler.jsonc
  ```
- **Backend API Worker:** `worker/wrangler.worker.toml` (`name: "salticor-api"`)
  ```bash
  npx wrangler deploy --dry-run --config worker/wrangler.worker.toml
  npx wrangler deploy --config worker/wrangler.worker.toml
  ```
- **Legacy config note:** Root `wrangler.toml` is a legacy Pages config. Do not deploy without explicitly passing `--config`.

## 2. Environment Variables & Secrets (Never Commit Values)
### Frontend Build Variables (`VITE_*` — public client bundle only)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_SITE_URL` (`https://salticor-website.uttakaladeba-codes.workers.dev`)
- `VITE_API_URL` (`https://salticor-api.uttakaladeba-codes.workers.dev`)

### Cloudflare Worker Secrets (`wrangler secret put ... --config worker/wrangler.worker.toml`)
- `SUPABASE_URL` (required)
- `SUPABASE_SERVICE_ROLE_KEY` (required — server-only, NEVER expose in frontend)
- `SITE_URL` (required — production frontend origin)
- `FOUNDER_ALLOWED_EMAIL` (recommended — pins Founder API access to exact email)
- `EMAIL_PROVIDER` (`supabase` default for no-domain dev; `resend` for custom domain)
- `RESEND_API_KEY` (required only when `EMAIL_PROVIDER=resend`)
- `RESEND_FROM_EMAIL` (required only when `EMAIL_PROVIDER=resend`; verified non-Gmail domain)

## 3. Custom Domain & Email Reliability
- Configure a verified custom domain in **Resend** and add its SPF, DKIM, and DMARC DNS records.
- Switch Worker `EMAIL_PROVIDER=resend` and set `RESEND_FROM_EMAIL` to the verified domain sender (e.g., `noreply@yourdomain.org`).
- In **Supabase Auth → URL Configuration**, keep `Site URL` and `Redirect URLs` pinned to production `/invite` and `/reset-password` (never `localhost:3000`).

## 4. Cloudflare Edge Rate Limiting & Bot Protection
Because the Worker's in-memory `Map` rate limiter resets on cold starts and is per-isolate, layer these Cloudflare dashboard protections for international scale:
- **WAF Rate Limiting Rules** on `/api/auth/member-login`, `/api/auth/forgot-password`, `/api/auth/verify-otp`, `/api/auth/set-password`, and `/api/verify-id/*`.
- **Cloudflare Turnstile** on `/login` (Forgot Password) and `/join` (Public Membership Application).

## 5. Pending SQL Migrations (Awaiting Founder Approval)
Run **in order** via **Supabase SQL Editor** or **Supabase CLI** (as `postgres` owner) after taking a backup/snapshot:
1. Check/confirm `202612250004_id_card_templates.sql` is applied.
2. Check/confirm `202612250005_admin_set_member_avatar.sql` is applied.
3. Run the read-only duplicate email query at the top of `supabase/migrations/202612250006_security_hardening.sql`.
4. Review and apply `supabase/migrations/202612250006_security_hardening.sql` (fixes `admin_update_member` REVOKE/GRANT signature, fixes `projects_public_read` RLS, adds explicit least-privilege grants on all 10 ecosystem tables, tightens `admin_set_member_avatar` URL check to `member-avatars` bucket).
5. If Step 3 returns zero duplicate emails, uncomment and apply the `members_email_unique_idx` unique index.

## 6. Backup & Rollback Procedure
- **Before any migration:** Take a manual snapshot in **Supabase Dashboard → Database → Backups** (or `pg_dump` via Supabase CLI).
- **Frontend rollback:** Re-deploy the previous Git tag/commit or promote the previous version in **Cloudflare Dashboard → Workers & Pages → Deployments**.
- **Worker API rollback:** `npx wrangler rollback --config worker/wrangler.worker.toml`.
- **Migration rollback:** Follow the `-- ROLLBACK NOTES` section at the bottom of `202612250006_security_hardening.sql`.

## 7. Live QA Verification Checklist
- [ ] Founder login via email and via Member ID (`SLC-F001`) succeeds.
- [ ] `/forgot-password` opens directly in Password Recovery mode.
- [ ] Wrong password & unknown Member ID return generic error (`Invalid Member ID or password.`).
- [ ] Admin Console shows all 6 sections cleanly on desktop, tablet, and mobile (360px, 390px, 430px).
- [ ] `SLC-F001` status/delete controls remain locked (`FOUNDER PROTECTED` / `LOCKED`).
- [ ] Revoke Invitation confirmation modal closes on `Escape` and marks invitation `revoked`.
- [ ] Organization Settings save to `id_card_templates` and survive browser refresh.
- [ ] Logo, Founder signature, and member photo persist after refresh and logout/login.
- [ ] Digital PDF & 300 DPI PVC PDF export match the locked V3 DARK COMMAND CR80 preview.
- [ ] Rotating QR issues a new opaque token and immediately invalidates the previous token.
- [ ] Public `/verify/:token` displays only approved public fields (never email, phone, or Auth UUID).
- [ ] Regular member account cannot access `/admin` or modify organization settings/templates.
