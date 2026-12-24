# Security overview

How the website and dashboard protect patient data and the site itself. Plan references: Section 10 (data preservation and security controls), 9.3 (accounts and permissions).

## Data that matters most

| Data | Where | Protection |
|---|---|---|
| Booking requests (name, phone, age, health conditions, staff notes) | `booking_request`, `booking_status_event`, `booking_note` | Encrypted in the application (AES-256-GCM) before it reaches the database; keys only in the server environment (`PII_ENC_KEYS`, `PII_BIDX_KEY`); phone search through a keyed hash; decrypted only for staff with the "see personal data" permission for that clinic |
| Phone leads | `phone_lead`, `phone_lead_status_event`, `phone_lead_note` | Same encryption; separate permissions from bookings |
| Patient photos | Cloudinary, delivery type `authenticated` (local: `media-private` bucket) | Never public; served only through `/admin/media/private/<id>` to staff with `media.view_private`; consent date required to upload |
| Staff passwords | `user.password_hash` | Argon2id (19 MiB, 2 passes); temporary passwords shown once, never stored in clear |
| Sessions | `admin_session` | Only the SHA-256 of a random token is stored; 24 hours without activity or 7 days at most; revoked on sign-out, password reset, deactivation and permission changes |

**Nothing is deleted by the application.** The database role the app uses has no DELETE or TRUNCATE on any table; history tables are append-only even for the table owner (triggers). "Delete" in the dashboard means archive. Destructive migrations need a written owner-approval marker, and owner-approved ones can be held until a deploy releases them (`-- manual-apply`, `MIGRATE_ALLOW`).

## Access control

- Staff accounts are created in the dashboard; there is no email. Permissions are per admin page and action (view, create, edit, archive, publish, personal data, export), optionally limited to one clinic, given through roles or directly. New accounts have no access.
- Every admin page, server action and admin route checks permissions on the server. Anything not permitted answers **404**, also to visitors without a session (except the sign-in page). Database queries are filtered by the same rules, so changing a URL or calling an action directly reveals nothing.
- Nobody can grant more than they hold; only the Owner grants all-clinic scope and user or role management; there is always at least one active Owner.
- Sign-in: lockout after 5 wrong passwords for 15 minutes per account, plus a per-IP limit. No 2FA (owner decision).
- All account, permission and content changes are written to the append-only activity log.

## Web protections

| Concern | Measure |
|---|---|
| Headers | `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone, location, payment, USB off), `Cross-Origin-Opener-Policy: same-origin`, `Strict-Transport-Security` (1 year) |
| Content Security Policy | Public pages: scripts from the site itself plus inline (cached pages cannot carry a per-request nonce; documented trade-off), no plugins, images only from the site and the media host; may be embedded only by pages of this origin. Admin: a fresh nonce per request with `strict-dynamic`, so no inline or foreign script can run; may embed frames of this origin only |
| Clickjacking | `X-Frame-Options: SAMEORIGIN` and `frame-ancestors 'self'`; foreign origins cannot embed site pages and were not the attack vector to defend against |
| Cross-site requests | Next.js Server Actions refuse requests whose Origin does not match the site; sessions use `SameSite=Lax` HttpOnly cookies |
| XSS | React escapes all text; article and page bodies are plain paragraphs; JSON-LD is serialized with `<` escaped; admin-entered markup is shown as text |
| SQL injection | Parameterized Drizzle queries only (`sql.raw` is banned by lint); malformed filter values are ignored |
| Abuse | Booking: 5 per hour per IP, 3 per day per phone; phone leads: 5 per hour per IP, 3 per day per number; availability API: 60 per minute per IP; honeypot fields and a minimum fill time on public forms |
| Uploads | File type from content (JPEG, PNG, WebP), 15 MB maximum, re-encoded (metadata such as GPS removed), content-hash names |
| CSV exports | Permission-gated, audited, spreadsheet-formula cells neutralized |
| Secrets | Runtime environment only; constant-time comparison for the revalidation secret; gitleaks scan clean |

## Visitor IP addresses

Only ONE header is trusted for the visitor's IP (`TRUSTED_IP_HEADER`). In production behind Cloudflare, set `TRUSTED_IP_HEADER=cf-connecting-ip` **and** lock the server firewall so that only Cloudflare's IP ranges can reach the site (runbook, "Origin lock"); otherwise anyone could forge the header. Without Cloudflare the default is `x-real-ip`, which the reverse proxy sets. IPs are used only for rate limits and stored only as keyed hashes.

## Checks that run

- Unit and integration tests: permissions (static check that every admin page, action and route authorizes; a role matrix), grants on every table, encryption, rate limits, CSP rules, headers, client IP rules.
- Browser checks: `scripts/qa/admin-matrix.ts` (every role against every admin URL: allowed = 200, otherwise 404), `scripts/qa/security.ts` (headers, zero CSP violations, cross-site action refused, XSS inert, SQL-injection probes harmless, rate limits, framing refused, private photos).
- Scans: `npm audit` (production dependencies: 0 known vulnerabilities), gitleaks (no secrets), Trivy on the production image (see the Phase 7 report for the latest result).

## Known limits

- Public pages allow inline scripts (see above).
- Dev-only tools have advisories (`eslint-config-next` via `braces`, `drizzle-kit` via an old `esbuild`); they are not in the production image.
- Rate limits are in memory per app instance (one instance by design); a restart resets them.
