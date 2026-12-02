# Bakwena Group website + GEYFSP 2027 programme

One site, two experiences, served at **https://bakwenagroup.co.za**. Built by Tech2Buddy for Bakwena Group,
Bakwena Poultry and Livestock Farming and the Ekurhuleni Youth Farmers Association.

| Route | What it is |
|---|---|
| `/` | Bakwena Group homepage (light, gold): static page `public/index.html` |
| `/capital-projects`, `/media-events`, `/farming` | Bakwena division pages: `public/*.html` |
| `/geyfsp` | GEYFSP programme page (dark, green; content from the *1st Call for Applications 2027* PDF) |
| `/geyfsp/apply` | Seven-step online application (sections 1–7 of the PDF) |
| `/geyfsp/admin` | Admin dashboard (sign-in required) |
| `/api/upload` | Receives one supporting document at a time (PDF/JPG/PNG, max 5 MB, file type checked from its bytes) |
| `/GEYFSP-2027-Call-for-Applications.pdf` | The original call, for download |

Old programme addresses (`/apply`, `/admin/...`) redirect to their `/geyfsp/...` versions.

**Bakwena pages** are plain HTML/CSS/JS in `public/` (`public/assets/bakwena.css`, `division.css`, `site.js`),
deliberately kept outside React so their design stays exactly as approved. Clean URLs come from Cloudflare's
asset server (and `rewrites` in `next.config.ts` for `next start`). After editing `bakwena.css`, `division.css` or
`site.js`, bump the `?v=` number in the four HTML files so visitors don't get an old cached copy.
Photo credits: `PHOTO-CREDITS-bakwena.md`.

Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, Zod, Supabase, Resend.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
```

Without Supabase keys, submissions and uploads are saved to `.data/` in this folder (development only,
git-ignored — it contains test applicant data; delete it when done). In production the app refuses to
run without Supabase configured.

## Go-live checklist

1. **Supabase** (account in the client's name): create a project (choose an EU region and note it in
   the privacy policy — there is no South African region), then run
   `supabase/migrations/0001_geyfsp_applications.sql` in the SQL editor.
2. **Environment variables**: copy `.env.example` and fill in `SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY` (secret, server-only), `RESEND_API_KEY`, `EMAIL_FROM`, `NOTIFY_EMAIL`.
3. **Email**: verify `bakwenagroup.co.za` as a sending domain in Resend (adds a few DNS TXT records —
   do not change the existing MX records).
4. **Hosting**: deploy to Cloudflare (see "Deploying to Cloudflare" below) and add the custom domains
   `bakwenagroup.co.za` and `www.bakwenagroup.co.za`.
5. **DNS**: a Cloudflare **Worker** can only use `bakwenagroup.co.za` as a Custom Domain if
   `bakwenagroup.co.za` is a zone on Cloudflare (nameservers pointed to Cloudflare). A CNAME at the
   current DNS host (Afrihost) is **not** enough for Workers. With the client's OK:
   add the domain to Cloudflare (free plan), check that every existing record was imported, above all
   MX, SPF and other TXT, `mail`/`webmail`/autodiscover, then change the nameservers in Afrihost ClientZone.
   Email stays hosted at Afrihost. Then add `bakwenagroup.co.za` and `www.bakwenagroup.co.za` under the Worker → Settings →
   Domains & Routes → Custom Domain. Check mail still flows right after the switch.
6. Submit a test application end to end, then delete it.

## Programme settings

Edit `lib/config.ts` (or set `GEYFSP_CLOSES_AT` / `GEYFSP_OPENS_AT`). The form closes automatically
after the closing time, and the upload endpoint and submit action both refuse late submissions.

## Assumptions to confirm with the client

These gaps in the PDF were filled with sensible defaults — confirm before launch:

- **Phone and email** are required (the PDF form has no contact fields).
- **Business applicants** give the owner/representative's ID number, so age and citizenship can be checked.
- **Age** is measured on the closing date (≤ 35 on 15 January 2027); applicants must also be 18+.
- **Answering "No" to a declaration** is allowed but warned about; the PDF does not say it disqualifies.
- **Proof of education** is required for individuals and optional for businesses (businesses skip Section 2).
- **One application per ID number** per programme year.
- Chick age (the PDF says both "30-day-old" and "day-old") is not stated on the site.

## Deploying to Cloudflare

The site runs on Cloudflare Workers (free plan) through the OpenNext adapter (`@opennextjs/cloudflare`).
Settings: `wrangler.jsonc` (Worker) and `open-next.config.ts` (adapter).

```bash
npm run cf:build     # next build + convert for Cloudflare, output in .open-next/
npm run cf:dev       # run that build locally in Cloudflare's own runtime: http://localhost:8787
npm run cf:preview   # build + run, in one step
npm run cf:deploy    # build + upload (needs `npx wrangler login` to the client's Cloudflare account)
```

- **Local runtime secrets**: `wrangler dev` reads `.dev.vars` (same format as `.env.local`, git-ignored).
  Cloudflare's runtime has no disk, so the `.data/` sample store does not work there: test data flows
  against a real (test) Supabase project.
- **Production secrets**: set them once in Cloudflare, never in `wrangler.jsonc`:
  `npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY` (and the same for `SUPABASE_URL`, `RESEND_API_KEY`,
  `ADMIN_SESSION_SECRET`, `EMAIL_FROM`, `NOTIFY_EMAIL`). Do **not** set `GEYFSP_LOCAL_STORE` or `DEV_ADMIN_*`.
- **No R2 bucket and no card needed**: pre-built pages are served from the deployed files
  (`static-assets-incremental-cache`). Nothing on the site revalidates on a timer, so this is enough.
- **Size**: about 1.7 MB compressed, under the free plan's 3 MB Worker limit. Check after big changes with
  `npx wrangler deploy --dry-run --outdir .wrangler/dry`.
- **Windows**: OpenNext warns that Windows builds are not officially supported. The Windows build was
  tested in `wrangler dev` and works; if an odd runtime error ever appears only on Cloudflare, rebuild
  from WSL (Ubuntu) before investigating anything else.

Known limits of the adapter (checked December 2026, Next 16.4.6, adapter 1.20.19):

- **`cacheComponents` must stay off.** With it on, pages hang in Cloudflare's runtime and return 500.
  The admin and apply pages are rendered per request instead, which is fast on Workers.
- **`proxy.ts` is "experimental" on Cloudflare.** It works (signed-out redirect, security headers,
  401 on forged cookies were all tested in `wrangler dev`), and every admin page and route checks the
  session again on its own, so the site stays protected even if the proxy were skipped.

## Still to build

- Clean-up job for uploads never attached to an application.
- Rate limiting on `/api/upload` (e.g. Cloudflare WAF rule).

## Admin dashboard (`/geyfsp/admin`)

One role: every admin can see and manage every application.

- **Overview**: key numbers, applications per day, selection pipeline, who is applying, and a "Review next" queue.
- **Applications**: search, filter by status and type, sort, and export to Excel (CSV). ID numbers are left out of the export.
- **Application page**: every answer, the screening score, contact shortcuts, document viewer with Verify/Reject (the PDF's "office use only" column), status changes with a reason, and notes. Every change is written to the audit log.

The **screening score** (out of 100) is only a sorting aid: housing and equipment 40, can fund running costs 20, declarations 20, required documents 20.

### Security

- Admins sign in with Supabase Auth (email and password). The email must also be active in `geyfsp_admins` (see `supabase/migrations/0002_geyfsp_admins.sql`). Removing someone there ends their access immediately.
- In Supabase, switch off **Allow new users to sign up**.
- Sessions are an 8-hour signed, HTTP-only cookie (`ADMIN_SESSION_SECRET`). Every page, action, document and export checks the session on the server.
- Documents are streamed to signed-in admins only. The storage bucket stays private.
- `/geyfsp/admin` pages are `noindex` and `no-store`.

### Demo on a hosted preview (Vercel)

For showing the client before Supabase exists. In the Vercel project → Settings → Environment Variables, add
`GEYFSP_DEMO=1`, `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PASSWORD` (8+ characters) and optionally `DEMO_ADMIN_NAME`, then redeploy.
`/geyfsp/admin` then runs on the 58 fictional applications in `demo-data/` (regenerate with
`node scripts/seed-demo.mjs demo-data`). Notes and status changes work but reset when the server restarts.
The public application form stays closed with a "preview" message. Never set `GEYFSP_DEMO` on the live site.

### Previewing locally

1. Run `node scripts/seed-demo.mjs` to create 58 fictional applications in `.data/`.
2. Run `npm run build && npm start`. `.env.local` holds the local admin login (`DEV_ADMIN_EMAIL` / `DEV_ADMIN_PASSWORD`) and `GEYFSP_LOCAL_STORE=1`.
3. Open `/geyfsp/admin`.

`.data/` and `.env.local` are for this computer only. Never deploy them.
