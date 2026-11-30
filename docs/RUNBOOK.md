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
| R2 media key | R2 → Manage R2 API Tokens → Object Read & Write, buckets `media-public` and `media-private` only | App runtime |
| R2 backup key | Object Read & Write limited to bucket `backups` (the app never calls delete) | Backup job |

## 3. Cloudflare setup

```bash
SITE_URL=https://<domain> CF_ZONE_ID=... CF_ACCOUNT_ID=... CF_SETUP_TOKEN=... CF_PLAN=free \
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
5. **Domain:** attach the domain to the application (Traefik), port 3000.
6. **Schedules:** publish cron every minute (`POST /api/cron/publish` with `CRON_SECRET`).
7. **Backups (set once, automatic):** in the Dokploy PostgreSQL service, add an S3 destination (R2 bucket `backups`, backup key) and one daily backup schedule with unlimited retention. No manual step afterwards.
8. **Deploy (approval gate):** click Deploy. The container refuses destructive migrations without an approval marker, migrates under a lock, then starts. Check `/api/ready`. Migrations marked `-- manual-apply` are held and logged as "held"; the site stays ready without them. To apply one (for example the owner-approved `0005_drop_newsletter_subscriber`), set `MIGRATE_ALLOW=<tag>` in the environment for that deploy, deploy, check the log says "migrated <tag>", then remove the variable.
   - **First deploy only:** in the application container's terminal (Dokploy), create the Owner account with `node scripts/owner.mjs create --username <name> --name "Dr. Hoda Hatem"`. It prints a one-time password once; sign in at `/admin/sign-in` and choose a new password. The same command refuses if an Owner already exists.
   - **Origin lock (security, Phase 7):** set `TRUSTED_IP_HEADER=cf-connecting-ip` and allow inbound 80/443 on the server ONLY from Cloudflare's published IP ranges (https://www.cloudflare.com/ips/), so visitors cannot bypass Cloudflare or forge their IP. See docs/SECURITY.md.
   - **Owner locked out:** `node scripts/owner.mjs reset --username <name>` in the same terminal prints a new one-time password and signs the Owner out everywhere.
   - **Staff accounts** are created only in the dashboard (Staff accounts); there is no email. Hand the one-time password over in person or by phone. Dashboard sessions end after 24 hours without use and at the latest 7 days after sign-in.
   - **After every deploy (Phase 8):** once `/api/ready` answers, in the application container's terminal run `node scripts/cloudflare/purge.mjs` (clears the Cloudflare cache so no page from the previous version is served), then `node scripts/warmup.mjs` (requests every sitemap URL once so visitors get cached pages). Admin saves purge only the pages they change, automatically, when `CF_ZONE_ID` and `CF_PURGE_TOKEN` are set.
9. **Rollback:** redeploy the previous commit from Dokploy. Migrations are backward compatible.

## 5. Data preservation (plan 10.1)

- The app role `app_rw` cannot DELETE or TRUNCATE any table.
- Migrations with `DROP`, `TRUNCATE`, `DELETE FROM` or lossy `ALTER ... TYPE` fail unless the file contains `-- approved-destructive: <owner> <date> <reason>`, added only after written approval.
- The seed only inserts missing rows (`npm run db:seed -- --report` shows what it would insert).
- Backups are never deleted automatically.
