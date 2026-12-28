# Runbook

Operational steps for the owner. Every step marked **(approval gate)** is only done after explicit owner approval (plan 15.4).

## 1. Local development

```bash
npm ci
docker compose up -d            # PostgreSQL 17 on :5433, MinIO on :9000
cp .env.example .env
npm run dev                     # http://localhost:3100
npm run check                   # typecheck, lint, unit tests, production build
npm run test:integration        # needs docker compose running
```

### Elite catalogue and consultation quiz

After the reference seed or an earlier three-question or two-question Elite update, run `npm run content:elite` to preview the bilingual content update
against `DATABASE_URL`. The preview rolls back after checking all quiz combinations. The update
replaces the original catalogue copy, FAQ entries and quiz, so review any existing CMS edits first.
Run `npm run content:elite -- --apply` to save it once. Previous quizzes are archived. The active Elite Less entry keeps the original Elite Shot URL for existing links.
Refresh the Next.js data cache after applying the update. For local development, stop the server,
clear `.next/dev/cache/fetch-cache` and restart it.

### Clinic contacts, addresses and social links

`npm run content:contacts` previews the real numbers, addresses and profiles in `reference/clinic-contacts.json`;
add `-- --apply` to save them. It also corrects the mall name to CMC. It overwrites contact edits made in the
dashboard, so run it once per database, before `content:seo`. Later changes belong in the dashboard.

### Dr. Hoda's title, qualifications and technique copy

`npm run content:profile` previews `scripts/seed/profile-content.ts`; add `-- --apply` to save it. Production order:
`content:elite`, `content:contacts`, `content:profile`, `content:seo`, `content:launch`. Qualifications have no dashboard screen yet.
Outcome figures, age ranges, safety and disease-treatment claims are left out on purpose until the clinic supplies
product names and clinical evidence.

### Launch content

The seed leaves out the placeholder reviews and articles unless `--samples` is passed (development and CI only).
On a database that already has them, `npm run content:launch -- --apply` archives them and saves the privacy policy
(`scripts/seed/privacy-content.ts`) if the page still holds the placeholder. Nothing is deleted. The Results and
Journal sections, menu links and sitemap entries stay hidden until the first review or article is published in the
dashboard. Then run `npm run launch:check`.

### Search titles and descriptions (SEO and GEO)

Run `npm run content:seo` after `content:elite` to preview the search titles and meta descriptions in
`scripts/seed/seo-content.ts` (pages and clinics). Only `metaTitle` and `metaDescription` change; visible
headings stay the same. `npm run content:seo -- --apply` saves them and, when `SITE_URL` and
`REVALIDATE_SECRET` are set, refreshes the running site's cache. Running it again changes nothing.

Local production check (the real image against a local database):

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build app   # http://localhost:3200
```

## 2. Cloudflare tokens (created by the owner in the Cloudflare dashboard)

Create these under **My Profile → API Tokens → Create Custom Token**, each restricted to the site's zone and account.

| Token | Permissions | Where it is used |
|---|---|---|
| Setup token (`CF_SETUP_TOKEN`) | Zone → Zone Settings: Edit; Zone → Cache Rules: Edit; Zone → Zone WAF: Edit; Zone → Bot Management: Edit; Zone → DNS: Edit; Account → Workers R2 Storage: Edit | Only on your machine for `scripts/cloudflare/setup.mjs`. **Revoke after setup.** |
| Purge token (`CF_PURGE_TOKEN`) | Zone → Cache Purge: Purge | App runtime (Dokploy env) |
| R2 backup key | Object Read & Write limited to bucket `backups` (the app never calls delete) | Backup job |

### Cloudinary (images)

All images are stored in the owner's Cloudinary account and resized there. In the Cloudinary dashboard copy the
API environment variable and set it in Dokploy as `CLOUDINARY_URL` (`cloudinary://<api key>:<api secret>@<cloud name>`).
It is a secret: never put it in the repository. `MEDIA_URL`, `S3_*` and `IMAGE_TRANSFORMS` are not needed in production.
Keep "Strict transformations" off, or resized images are refused. Patient photos are stored as `authenticated`
images, which Cloudinary does not serve without a signature. To upload the site's own images, run the seed with
`CLOUDINARY_URL` and the production `DATABASE_URL` set; images already there are skipped.

## 3. Cloudflare setup

```bash
SITE_URL=https://drhodahatem.com CF_ZONE_ID=... CF_ACCOUNT_ID=... CF_SETUP_TOKEN=... CF_PLAN=free \
  node scripts/cloudflare/setup.mjs            # dry run: prints the plan, changes nothing
# (approval gate) after reviewing the plan:
  node scripts/cloudflare/setup.mjs --apply
```

The script is idempotent, never deletes anything and leaves rules it does not own untouched (its rules are tagged `[drhoda]`).

**Origin lock** (on the VPS, done by the owner): allow ports 80/443 only from Cloudflare's IP ranges (https://www.cloudflare.com/ips/), SSH by key only. SSL mode is Full (strict); install a Cloudflare Origin CA certificate in Dokploy/Traefik.

## 4. Dokploy application

1. **Database:** create a PostgreSQL 17 service (internal network only, no published port). Note its internal hostname.
2. **Application:** source = GitHub `winkadv/DemoDrHoda`, branch `main`, build type **Dockerfile**. **Disable auto-deploy.**
3. **Swarm settings** (zero-downtime): update config `parallelism: 1`, `order: start-first`, `failure_action: rollback`; `stop_grace_period: 30s`.
4. **Environment:** the variables from `.env.example` with production values (`SITE_URL`, `DATABASE_URL` with role `app_rw`, `MIGRATOR_DATABASE_URL`, secrets). Never put them in the repository. **Encryption keys:** set the same `PII_ENC_KEYS` and `PII_BIDX_KEY` at every deploy (never generate new ones on a running site), and keep copies of both outside the server: without them stored booking requests and phone leads cannot be read. Also set `REVALIDATE_SECRET`. Contact numbers and social links are NOT environment variables: the owner enters them in the dashboard (Settings, Global contacts); until then the WhatsApp button, call links and social links stay hidden.
5. **Domain:** attach `drhodahatem.com` to the application (Traefik), port 3000, and set `SITE_URL=https://drhodahatem.com` (no trailing slash). Canonicals, hreflang, the sitemap, JSON-LD ids, robots.txt and llms.txt all derive from it.
6. **Search and AI engines (after the first deploy):**
   - Check `https://drhodahatem.com/robots.txt`, `/sitemap.xml`, `/llms.txt` and `/llms-full.txt` return 200 and use the real domain.
   - In Cloudflare, keep "Block AI bots" and "Managed robots.txt" **off** (D-9), otherwise AI answer engines cannot read or cite the site.
   - Verify the domain in Google Search Console and Bing Webmaster Tools (Bing also feeds ChatGPT search and Copilot), submit `/sitemap.xml` to both.
   - Create a Google Business Profile for each clinic (Cairo, Tanta, Zagazig), then enter its URL, map link, phone and coordinates in the admin so they reach the clinic JSON-LD.
   - Validate a homepage, a technique, a clinic and the FAQ page in the Rich Results Test and the Schema.org validator.
   - Monthly (plan 5.9): ask ChatGPT, Perplexity, Gemini and Google AI Overviews 20 target questions in Arabic and English (for example "حقن تخسيس في طنطا", "Elite Tide Pro", "د. هدى حاتم") and record whether the site is cited.
7. **Schedules:** publish cron every minute (`POST /api/cron/publish` with `CRON_SECRET`).
8. **Backups (set once, automatic):** in the Dokploy PostgreSQL service, add an S3 destination (R2 bucket `backups`, backup key) and one daily backup schedule with unlimited retention. No manual step afterwards.
9. **Deploy (approval gate):** click Deploy. The container refuses destructive migrations without an approval marker, migrates under a lock, then starts. Check `/api/ready`. Migrations marked `-- manual-apply` are held and logged as "held"; the site stays ready without them. To apply one (for example the owner-approved `0005_drop_newsletter_subscriber`), set `MIGRATE_ALLOW=<tag>` in the environment for that deploy, deploy, check the log says "migrated <tag>", then remove the variable.
   - **First deploy only:** in the application container's terminal (Dokploy), create the Owner account with `node scripts/owner.mjs create --username <name> --name "Dr. Hoda Hatem"`. It prints a one-time password once; sign in at `/admin/sign-in` and choose a new password. The same command refuses if an Owner already exists.
   - **Origin lock (security, Phase 7):** set `TRUSTED_IP_HEADER=cf-connecting-ip` and allow inbound 80/443 on the server ONLY from Cloudflare's published IP ranges (https://www.cloudflare.com/ips/), so visitors cannot bypass Cloudflare or forge their IP. See docs/SECURITY.md.
   - **Owner locked out:** `node scripts/owner.mjs reset --username <name>` in the same terminal prints a new one-time password and signs the Owner out everywhere.
   - **Staff accounts** are created only in the dashboard (Staff accounts); there is no email. Hand the one-time password over in person or by phone. Dashboard sessions end after 24 hours without use and at the latest 7 days after sign-in.
   - **After every deploy (Phase 8):** once `/api/ready` answers, in the application container's terminal run `node scripts/cloudflare/purge.mjs` (clears the Cloudflare cache so no page from the previous version is served), then `node scripts/warmup.mjs` (requests every sitemap URL once so visitors get cached pages). Admin saves purge only the pages they change, automatically, when `CF_ZONE_ID` and `CF_PURGE_TOKEN` are set.
10. **Rollback:** redeploy the previous commit from Dokploy. Migrations are backward compatible.

### Before & after images

Add them in the dashboard under "قبل وبعد" (`/admin/results`): up to 10 finished images at a time with the date the patients
signed the photo consent. They are published at once, newest first. The homepage slider shows all of them; `/results` shows
12 per page. An empty `CLOUDINARY_URL` turns Cloudinary off, so local uploads stay in the local S3 mock.

### First content

When the container starts on a completely empty database it loads `scripts/content.sql` (texts, clinics, techniques,
FAQs, menus; no reviews, articles, users or patient data). If any page, setting or clinic exists it does nothing.
To regenerate the file: migrate an empty local database, run the seed with `--no-media` (no `--samples`), then
`content:elite`, `content:contacts`, `content:profile`, `content:seo` and `content:launch` with `--apply`, then
`pg_dump --data-only --inserts --schema=public`, without comment lines and lines starting with a backslash.
Photos are uploaded separately to Cloudinary.

## 5. Data preservation (plan 10.1)

- The app role `app_rw` cannot DELETE or TRUNCATE any table.
- Migrations with `DROP`, `TRUNCATE`, `DELETE FROM` or lossy `ALTER ... TYPE` fail unless the file contains `-- approved-destructive: <owner> <date> <reason>`, added only after written approval.
- The seed only inserts missing rows (`npm run db:seed -- --report` shows what it would insert).
- Backups are never deleted automatically.
