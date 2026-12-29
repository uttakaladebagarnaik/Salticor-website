# SALTICOR — The Cyber Spider | Complete Project Handoff Document

**Last Updated:** 2026-12-29  
**Workspace Path:** `c:\Users\UTTAKALA\Desktop\Salticor website`  
**Organization:** SALTICOR — The Cyber Spider  
**Official Motto:** *Five Minds. One Web. Zero Limits.*  
**Secondary Phrase:** *We Learn Together. We Build Together. We Win Together.*  
**Location:** Bhubaneswar, Odisha, India  
**Official Email:** `salticor.official@gmail.com`  
**Official Instagram:** `https://www.instagram.com/salticor.official/`

---

## 1. Tech Stack & Deployment Architecture

| Layer | Technology | Config / URL |
| --- | --- | --- |
| **Frontend** | React 19 + TypeScript + Vite 7 + Framer Motion + Lucide Icons + `jspdf` 4.2.1 + `qrcode` | `wrangler.jsonc` → `https://salticor-website.uttakaladeba-codes.workers.dev` |
| **Backend API** | Cloudflare Worker (TypeScript) | `worker/wrangler.worker.toml` → `https://salticor-api.uttakaladeba-codes.workers.dev` |
| **Database / Auth / Storage** | Supabase PostgreSQL (RLS) + Supabase Auth + Supabase Storage (`member-avatars` bucket) | Migrations in `supabase/migrations/` |
| **Email Provider** | Supabase Auth built-in email (active dev setup) + optional Resend (production custom domain) | Worker secret `EMAIL_PROVIDER` |

### Key Security Rules (Non-Negotiable)
1. **Never** commit or expose `SUPABASE_SERVICE_ROLE_KEY`, Resend keys, passwords, Auth UUIDs, or private emails in frontend code.
2. **Core Team max 5 members** (including Founder). Public applicants joining through `/join` become **Learners (`SLC-LRN-XXXX`)** only after Founder approval — never core members.
3. **Never** delete/suspend/revoke Founder account or reuse retired Member/Learner IDs.
4. **Never** weaken Supabase RLS or run destructive production SQL without explicit Founder review & approval.
5. **Never** deploy to production without explicit Founder approval.

---

## 2. All Application Routes

### Public & Indexable Routes (in `public/sitemap.xml`)
- `/` — Homepage (Hero with `HangingSpider`, About, Vision/Mission, Team, Departments, Projects, Achievements)
- `/about` — Organization overview
- `/leadership` — Leadership overview
- `/leadership/uttakaladeba-garnaik` — Founder Portfolio (`FounderProfilePage.tsx`)
- `/members` — Public Team Directory (reads ONLY non-private fields from `public_member_directory`)
- `/team/ashirbada-barik` — Ashirbada Barik Portfolio (`AI & Innovation Associate`)
- `/team/pratyush-swain` — Pratyush Swain Portfolio (`Software Development Associate`)
- `/team/tejasmita` — Tejasmita Das Portfolio (`Cybersecurity Associate`)
- `/departments`, `/projects`, `/achievements`, `/events`, `/join`, `/contact`, `/verify`

### Dynamic Public Profile Routes
- `/members/:id`, `/portfolio/:id`

### Private / No-Index Routes (`noindex, nofollow` + `X-Robots-Tag`)
- `/admin` — Founder-only Command Console (`AdminConsole.tsx`)
- `/portal`, `/dashboard` — Member Portal (`MemberPortal.tsx`)
- `/login`, `/forgot-password`, `/reset-password`, `/invite`
- `/verify/:token` — Tokenized member QR verification (`VerifyPage.tsx` + `SpiderAwakening.tsx`)
- `/verify-learner/:learnerId` — Opaque-token learner credential verification (`VerifyLearnerPage.tsx`, also sends `Referrer-Policy: no-referrer`)

---

## 3. Core Features Already Built

### A. Founder Admin Console (`src/pages/AdminConsole.tsx`)
Clean **7-tab sidebar** (plus Logout):
1. **Dashboard** — Live DB stats (total/active/pending/suspended members) + recent audit activity.
2. **Members** — Search/filter, Edit modal (`Professional Designation` + `Skills Display Text`), Approve/Reject/Suspend/Revoke/Delete (with confirmation), Profile Correction Requests, and `PortfolioManager` (loads only live `public.members`, zero obsolete IDs).
3. **Learners** (`src/components/LearnerManager.tsx`) — Dedicated Learner Management system for `/join` applications:
   - Shows all submitted applications (name, email, contact, college, course, year, interests, skills, GitHub, LinkedIn, motivation, status, history).
   - Search & status filter (`all` / `pending` / `approved` / `rejected`).
   - Approve → allocates unique `SLC-LRN-XXXX` learner ID + `SLC-CERT-LRN-XXXX` welcome certificate ID + `~244-bit` CSPRNG opaque verification token (SHA-256 hashed at rest).
   - Reject, Rotate QR Token, and Revoke Credential actions.
   - Downloadable **Learner ID Card PDF** (`SALTICOR_LEARNER_ID_SLC-LRN-XXXX.pdf`, CR80 `85.6 × 54.0 mm`).
   - Downloadable **Welcome Certificate PDF** (`SALTICOR_LEARNER_CERT_SLC-LRN-XXXX.pdf`, A4 landscape with organizer-issued disclaimer & non-overlapping QR).
4. **Invitations** — Create member invite, resend, reconcile existing Auth users, and non-reusable Revoke confirmation.
5. **ID Card Studio** (`IdCardStudio.tsx` + `CertificateStudio.tsx`):
   - **CR80 ID Card Studio**: Fixed V3 `DARK COMMAND` design (`85.6 × 54.0 mm`), permanent Storage upload for logo/signature/member photo, **back-side dynamic Portfolio QR**, **front-side verification QR**.
   - **Readable 2-Line Skills Fix**: Expands Skills width to `294px` (`x = 432 → 726`), wraps naturally up to 2 lines (`17px` target, `14.5px` minimum), deduplicates/cleans entries, removes horizontal canvas squishing, shows intentional `+N more` if overflowing.
   - **Fixed PDF Downloads**: Dedicated offscreen canvases (no live preview race), CORS-safe blob image loading, `try/catch/finally` with visible error banners for both Admin & Member Portal, spinning `.spin` loader, `Blob` + `<a download>` trigger:
     - Digital PDF: `SALTICOR_ID_<MEMBER_ID>.pdf` (2 pages, exact CR80 `85.6 × 54.0 mm`).
     - Print-Ready PVC PDF: `SALTICOR_ID_<MEMBER_ID>_PVC_PRINT.pdf` (A4 portrait, 100% scale, crop marks, dashed cutting guide, 50mm calibration ruler).
   - **Certificate Design Studio**: Exact-composition artwork (`/assets/visuals/certificate-template-bg.jpg`), editable fields, signature upload, and **fixed non-overlapping bottom-right flex-row layout** for metadata + `82×82` QR code.
6. **Organization Settings** — Persisted inside existing `id_card_templates.config`.
7. **Security & Activity** — Audit logs, Verification logs, Email delivery logs.

### B. Cinematic QR Verification (`VerifyPage.tsx`, `SpiderAwakening.tsx`, `verifyAudio.ts`)
- Replaced legacy MP4 with original 5-stage 3D CSS/SVG/Canvas **Project Spider Awakening** animation (`100vw × 100dvh`).
- Synchronized 8-stage Web Audio score (`offsetMs` first-scan unlock, clean stop on reveal).

### C. Universal Portfolio System (`src/data/portfolios.ts`, `FounderProfilePage.tsx`, `MemberPortfolioPage.tsx`, `PortfolioManager.tsx`)
- Dynamic member profiles with `project_updates`, PDF export (`portfolioPdf.ts`), and separated `department` / `tagline` / `designation` / `skills` fields (`usePublicDirectory()` bug fixed so generic `'Member'` never overwrites approved designations).
- Official portraits in `public/assets/members/`: `uttakaladeba-garnaik.png`, `tejasmita.jpg`, `ashirbada-barik.jpeg`, `pratyush-swain.jpeg`.

### D. SEO & Google Indexing Readiness
- **`public/robots.txt`** — Allows public routes, blocks `/admin`, `/portal`, `/dashboard`, `/login`, `/forgot-password`, `/reset-password`, `/invite`, `/verify/`.
- **`public/sitemap.xml`** — 15 valid public canonical URLs (`0` private leaks).
- **`src/components/RouteSeo.tsx`** — Unique dynamic `<title>`, `<meta name="description">`, canonical URL, Open Graph, Twitter Card, and `robots` directives per route.
- **`index.html`** — Default meta tags, **Organization JSON-LD** structured data (verified official details only), and a commented-out **Google Search Console HTML verification tag** ready for the real GSC token.
- **`public/_headers`** — Strict HSTS, CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Permissions-Policy`, `X-Robots-Tag: noindex, nofollow` on private routes, and `Referrer-Policy: no-referrer` on `/verify-learner/*`.

### E. Join SALTICOR Bug Fix (`src/app.tsx` + `worker/index.ts`)
- Added `https://` URL normalization, email trim/lowercase, trimmed motivation ≥ 20 chars, blank phone → `null`, double-click guard, and friendly `23505` duplicate-pending error.
- Added rate-limited `POST /api/public/join-application` endpoint in `worker/index.ts` (sends admin email alert **only** when `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `ADMIN_NOTIFY_EMAIL` are configured; otherwise returns `notification_status: 'not_configured'` without faking delivery).

---

## 4. Database Migrations Inventory (`supabase/migrations/`)

| Migration | Purpose | Status |
| --- | --- | --- |
| `202603030001_initial_schema.sql` | Core tables (`profiles`, `members`, `membership_applications`, `audit_logs`, `projects`, etc.) + `is_admin()` + RLS | Baseline |
| `202612240001_digital_ecosystem.sql` | Invitations, `member_profiles`, `verification_tokens`, `id_cards`, `certificates`, logs | Baseline |
| `202612250001` – `202612250005` | Member ID constraints, demo cleanup, `id_card_templates`, `admin_set_member_avatar` | Earlier migrations |
| `202612250006_security_hardening.sql` | Tightened `admin_update_member` grants, RLS fixes, avatar bucket regex | Pending verification in Supabase |
| `202612250007` / `0008` / **`0011_team_portfolios_final.sql`** | `team_portfolios` table (`0011` is idempotent final version) | Local — verify/apply in Supabase |
| `202612250009` / **`0010_reapply_alphanumeric_member_ids.sql`** | Alphanumeric Member IDs (`SLC-FOU-XXXX` / `SLC-MBR-XXXX`, ≥1 uppercase letter) | Local — review before running |
| **`202612280001_learner_management.sql`** | **Audited & hardened** Learner tables (`learners`, `learner_application_history`), sequence `learner_number_seq` (no `lpad` truncation ≥10,000), `entity_type`/`entity_id` audit log fix, `set search_path = ''` on all 4 RPCs, `~244-bit` CSPRNG SHA-256 hashed verification token, `learners_touch_updated` trigger, deferred unique pending email index | Local — **NOT yet executed** |

### Read-Only Duplicate Pending Email Preflight SQL (Run BEFORE uncommenting unique index in `202612280001`)
```sql
select
  lower(trim(email)) as normalized_email,
  count(*) as pending_count,
  array_agg(id order by created_at asc) as application_ids,
  min(created_at) as first_submitted_at,
  max(created_at) as last_submitted_at
from public.membership_applications
where status = 'pending'
group by lower(trim(email))
having count(*) > 1
order by pending_count desc, normalized_email asc;
```

---

## 5. Current Uncommitted Local Changes (`git status`)

**Modified (11):**
- `index.html`, `public/_headers`, `src/app.tsx`, `src/styles.css`, `worker/index.ts`
- `src/components/IdCardStudio.tsx`, `src/components/PortfolioManager.tsx`
- `src/data/members.ts`, `src/data/portfolios.ts`
- `src/pages/AdminConsole.tsx`, `src/pages/VerifyPage.tsx`

**New / Untracked (13):**
- `public/assets/visuals/certificate-template-bg.jpg`, `public/robots.txt`, `public/sitemap.xml`
- `src/components/CertificateStudio.tsx`, `src/components/LearnerManager.tsx`, `src/components/RouteSeo.tsx`, `src/components/SpiderAwakening.tsx`
- `src/lib/learnerCredentials.ts`, `src/lib/verifyAudio.ts`, `src/pages/VerifyLearnerPage.tsx`
- `supabase/migrations/202612250010_reapply_alphanumeric_member_ids.sql`
- `supabase/migrations/202612250011_team_portfolios_final.sql`
- `supabase/migrations/202612280001_learner_management.sql`

---

## 6. Build & Verification Status
- **Frontend Build (`npm run build` / `tsc -b && vite build`):** **PASS** (exit code `0`, latest build `6.77s`).
- **Worker API Dry-Run (`npx wrangler deploy --dry-run --config worker/wrangler.worker.toml`):** **PASS** (`65.99 KiB / gzip: 12.86 KiB`, exit code `0`).
- **Static SQL checks (`202612280001_learner_management.sql`):** **PASS** (`0` `target_type`/`target_id`, `0` invalid `pg_catalog.coalesce`/`nullif`, `4/4` RPCs use `set search_path = ''`, `0` `verification_token_hash` leaks in `LearnerManager.tsx`).
- **XML & JSON-LD checks (`sitemap.xml`, `index.html`):** **PASS** (15 public URLs, 0 private leaks, valid Organization schema).
- **NOT yet tested live:** Production DB execution of `202612280001`, live admin PDF downloads across all 4 core members, live Google Search Console verification, and live email alerts (requires verified custom domain + Resend secrets).

---

## 7. Next Steps (In Recommended Order)
1. **Commit & push** the local changes to GitHub.
2. **Run preflight SQL** in Supabase SQL Editor, then apply `202612280001_learner_management.sql` (and confirm `202612250006` + `202612250011` status).
3. **Deploy API Worker** (`npx wrangler deploy --config worker/wrangler.worker.toml`) and **Frontend** (`npx wrangler deploy --config wrangler.jsonc`).
4. **Live QA**: Test `/join` submission → Admin **Learners** approval (`SLC-LRN-0001`) → Learner ID & Certificate PDFs → QR verification (`/verify-learner/<token>`); test Core ID Card PDF downloads (`DIGITAL PDF` & `PRINT-READY PVC PDF`) and Skills readability; verify Certificate QR layout.
5. **Google Search Console**: Add property, insert real HTML verification token into `index.html`, redeploy, verify, and submit `sitemap.xml`.
6. *(Optional)* Set `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `ADMIN_NOTIFY_EMAIL` Worker secrets once SALTICOR has a verified custom domain.
