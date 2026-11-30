# Dr. Hoda Hatem: Implementation Plan

**Status:** v0.10. Phases 0 to 4, 6a to 6d and 7 complete (local, verified; the Phase 7 image scan now runs in CI). Phase 8 implemented locally; its JS budget and Lighthouse lab gate are not met yet and need an owner decision (Section 17.4). Phase 5 paused until the final content and the domain exist (Section 17). Production deployment and any destructive database operation still need explicit owner approval (Section 15.4).
**Date:** 2026-10-13
**Reference UI:** `D:/drhoda/atelier.html` (1,543 lines, 143,889 bytes; byte-identical to `index.html` in the repo root)
**Repository:** `github.com/winkadv/DemoDrHoda`

## Changelog

### v0.10 (2026-10-15)
1. **Phase 8 implemented (local).** Hero entrance as CSS keyframes from first paint (T4; the hero no longer waits for JavaScript); responsive images (`srcset`/`sizes` per measured slot, Cloudflare Image Transformations URLs; the technique hero image loads eagerly with high priority); Norsal split into latin, arabic and ext WOFF2 subsets by `unicode-range` (88 KB to 74 KB: each page needs both scripts because of the language switcher); GSAP served from `public/vendor/gsap/3.13.0` and loaded after hydration (the bundler put even dynamically imported chunks into the initial HTML); one ScrollTrigger refresh instead of three; one-year cache headers for `/fonts` and `/vendor`; Cloudflare purge by URL after every admin save and publish (`src/server/cdn/purge.ts`, no-op without credentials), whole-zone purge plus warm-up after each deploy (runbook).
2. **Cloudflare rules changed (8.8):** RSC navigation requests (`?_rsc=`) now bypass the edge, because their URLs cannot be listed for a purge by URL and would serve old content after a save; the page cache key ignores the query string (no public page renders from it), so links with tracking parameters share the purgeable entry; `/vendor/*` joins the one-year static rule; the bypass rule checks the real admin cookie `hh_admin` (was Better Auth's).
3. **Measured (Lighthouse mobile, simulated slow 4G, 4x CPU, median of 3, local origin):** homepage LCP 5.1 to 5.6 s → 4.1 to 4.3 s, TBT 400 to 800 ms → 190 to 330 ms; inner pages LCP 3.6 to 7.5 s → 2.3 to 3.3 s, TBT 100 to 400 ms → 95 to 225 ms; CLS 0 to 0.006 everywhere. Downloads per page 1.5 to 2.0 MB → 0.32 to 0.43 MB (images 1.2 MB → 112 KB on the homepage). Load test (k6, 20 visitors): p95 43 ms, 0 errors. Parity 20/20 unchanged.
4. **Not met, owner decision (17.4):** initial JS is 156 to 163 KB against the 140 KB budget, of which 132 KB is the Next.js and React framework itself; the lab LCP gate (2.2 s) is met by no page yet on this machine's simulated profile.
5. **Trivy image scan** added to CI (`docker` job), since the image cannot be built locally.

### v0.9 (2026-10-14)
1. **Order changed (owner decision):** Phase 5 (SEO and GEO) is paused until the final content is entered and the domain is decided: its audits only mean something with real content, and Search Console, Bing, IndexNow and share previews need the real domain. Phases 6d (remaining admin screens) and 7 (security hardening) are approved and run now; neither depends on content or domain.
2. **Phase 6d complete:** homepage section texts, techniques, process steps, quiz editor (draft, test panel, publish with revision), navigation, redirects, SEO health, booking and lead assignment, private patient photos.
3. **Phase 7 complete except the image scan:** fixed security headers, Content Security Policy (public pages allow inline scripts because cached pages cannot carry a per-request nonce; admin uses a nonce with `strict-dynamic`), one trusted IP header (`TRUSTED_IP_HEADER`, `cf-connecting-ip` behind Cloudflare with the origin lock in the runbook), constant-time secret comparison, availability API rate limit, `docs/SECURITY.md`. Scans: `npm audit` production 0, gitleaks clean. The Trivy scan of the production image did not run: building the image crashed the local Docker engine (out of memory), so it moves to the deploy machine or CI.

### v0.8.1 (2026-10-14)
1. **Session policy (owner decision):** a dashboard session ends after **24 hours without activity** and at the latest **7 days after sign-in**, even when used daily (previously 1 hour and 12 hours). Normal dashboard use refreshes the 24-hour window; the 7-day limit is fixed at sign-in. Sign-out, password reset, deactivation and role or permission changes still end sessions immediately. Reason for 7 days: long enough that staff are not signed out during a working week, short enough that a forgotten session on a shared clinic computer does not stay open indefinitely.

### v0.8 (2026-10-14)
1. **No two-factor authentication (owner decision):** 2FA is removed for every account, including the Owner. Kept: username and password, one-time temporary passwords, forced change at first sign-in, lockout after repeated failures, server-side permissions with 404, session revocation, audit log.
2. **Phases 6a, 6b and 6c approved** and run back to back without further approval stops; each keeps its testing gate.
3. **Newsletter migration:** there is no production environment yet. `0005_drop_newsletter_subscriber` stays on hold (`-- manual-apply`) and can be released with `MIGRATE_ALLOW` as part of the initial deployment; the hold mechanism is unchanged.
4. **D-12 removed:** the legal and medical review of technique wording is no longer an open decision or a blocker.
5. **Authentication library (implementation decision for 6a):** instead of Better Auth, a small first-party module (`src/server/auth`) on the existing `user` table: Argon2id password hashes (`@node-rs/argon2`, m=19 MiB, t=2, p=1 as in 10.2), opaque session tokens stored only as SHA-256 hashes in a new `admin_session` table, HttpOnly SameSite=Lax cookies (Secure on https). Reason: every flow the owner asked for (username sign-in, one-time passwords, forced change, admin-driven reset, no email, no 2FA) would be custom code on top of Better Auth anyway, and its email-centred tables would sit unused. Fewer moving parts, the same security controls.
6. **Admin URL:** the dashboard lives at `/admin` (not `/{locale}/admin`); its language is a per-user preference (Arabic default, `dir="rtl"`), switched in the top bar. This keeps admin URLs out of the public locale routing and the public sitemap.
7. **Migration hold refined (needed by 0006):** a held `-- manual-apply` migration used to stop every later migration too, so 0006 could never run while 0005 waits. `scripts/migrate.mjs` now tracks each migration by its own journal timestamp: a held one is skipped and stays pending, later ones apply, and the held one can be released afterwards with `MIGRATE_ALLOW`. `/api/ready` expects every migration except held ones. Rule: a later migration must never depend on a held one.
8. **Schema added (all new migrations, nothing dropped):** 0006 `user` columns (username, password hash, forced change, lockout, created_by; email made optional), `admin_session`, `user_permission`, archive columns on `role_permission` (removing a permission from a role archives it, since the app role cannot DELETE); 0007 `phone_lead_note` (append-only).
9. **Implementation choices in 6a to 6c:** article bodies are plain paragraphs (empty line between paragraphs) instead of Tiptap; homepage section texts, techniques, quiz, navigation and redirects screens stay in 6d; patient photos in the private bucket stay in 6d (only public images are uploaded in 6c); booking assignment to a staff member is not built yet (6d); Cloudflare purge after saves is wired in Phase 8 (local saves refresh the Next.js cache at once).

### v0.7 (2026-10-13)
1. **`newsletter_subscriber` is dropped (owner-approved):** checked first that nothing depends on it (no foreign keys, views, rules or triggers; its `newsletter_status` type is used only there; no code reads it). New migration `0005_drop_newsletter_subscriber` (no CASCADE) carries the approval marker and a new **`-- manual-apply`** marker: `scripts/migrate.mjs` holds it (and anything after it) at container start until the deploy sets `MIGRATE_ALLOW=0005_drop_newsletter_subscriber`; `/api/ready` expects only the migrations that may run automatically, so a held migration never fails a deploy. It has not been applied to any database except throwaway test databases.
2. **Staff accounts with roles and permissions replace invitation links (decision 2, Section 9.3 rewritten):** the Owner (and admins allowed to) create, edit, deactivate and reactivate staff accounts directly in the dashboard; each account gets roles and, where needed, extra direct permissions per admin page with separate view, create, edit and delete (delete = archive, plan 10.1); data-level scopes (clinics, bookings vs leads, PII); least privilege by default; every unauthorized page, API call or server action answers **404 Not Found**; no email is involved anywhere (one-time temporary passwords shown once to the admin, forced change at first sign-in, admin-driven reset, Owner reset by a server command).
3. **No admin account exists yet (audit finding):** the `user` table is empty; only the 7 roles are seeded. The first Owner account is created at deploy by a server command (`npm run owner:create`, Phase 6a), behind the deploy approval gate. The Owner role keeps every permission.
4. **Section 17 (status and remaining work)** lists what is done and verified, what remains, launch blockers and the next task.

### v0.6 (2026-10-13)
1. **No email (decision 1):** nothing is built around an email provider. D-3 is removed; the console mail transport, the double opt-in, the confirm and unsubscribe pages and all email code are removed. The unused `newsletter_subscriber` table stays in the database (dropping it is a destructive migration that needs the owner's approval, plan 7.6); nothing reads or writes it.
2. **WhatsApp is a staff convenience in the dashboard (decision 2), Phase 6 only:** each booking request and each phone lead gets a WhatsApp button for staff that opens a chat with the PATIENT's number (stored E.164 reduced to digits for `wa.me`), with a prefilled message in the language the patient used on the site (Arabic text and line breaks URL-encoded). Staff send it themselves. The message templates are editable in the dashboard settings. No new public WhatsApp button, no "booking WhatsApp number" setting; the public contact settings of v0.5 are unchanged.
3. **"Leave your number" replaces the newsletter (decision 3):** the footer block keeps the reference layout and styling but asks only for a phone number (every Egyptian format accepted, stored as E.164, encrypted like booking phones, with a blind index). Each submission is a **phone lead** with status `new` and a first status event, shown in the dashboard; staff call or WhatsApp the person. Protections as for bookings: honeypot, too-fast trap, rate limits (5 per hour per IP, 3 per day per number), no DELETE for the app role, append-only history. A one-line consent note shows under the field (in the existing message line, so the layout does not move). New tables `phone_lead` and `phone_lead_status_event` (migration 0004). In Phase 6 leads get statuses New and Contacted with history, notes, and call and WhatsApp buttons for staff.
4. **Results page (decision 4):** `/results` is a normal indexable page and is listed in the sitemap. Safety net kept: `npm run launch:check` fails while any published review or article is still flagged as a sample (D-20).
5. **Medical disclaimer (decision 5):** no footer link; the footer stays exactly as in the reference. The page stays reachable through the sitemap.
6. **Encryption keys (decision 6):** the owner puts the production keys in the deploy environment; nothing is generated for production. The runbook says the same keys must be set at every deploy and copies must be kept outside the server.
7. **Staff accounts:** staff still sign in with an email address as their username, but nothing is ever emailed: invitations and password resets are one-time links shown in the dashboard for the Owner to pass on (Phase 6).
8. **New copy for review (D-21):** the phone-lead texts (title, text, field label, placeholder, button, consent line, success and error messages) are listed in D-21 in both languages.

### v0.5 (2026-10-13)
1. **Sample articles (decision 1):** stay exactly as they are: flagged `is_sample`, `noindex`, excluded from the sitemap, and launch stays blocked while they are published. No replacement yet (D-20 decided).
2. **Privacy page (decision 2):** the placeholder text stays and the page stays `noindex` until the owner provides the policy.
3. **Contact details (decision 3):** the phone number, WhatsApp number and social links are never hardcoded. They live in the `setting` table (key `contacts`: `phoneE164`, `whatsappE164`; key `socials`: list of `{ name, url }`), validated by one Zod schema (`src/lib/content/settings.ts`) and read everywhere they appear: header and mobile menu, closing section, footer, WhatsApp button, booking confirmation, JSON-LD and the calendar file. Clinic numbers (per clinic, `clinic.phone_e164` / `whatsapp_e164`) take precedence over the global numbers where a clinic is known. **While a value is empty, the element that needs it is not rendered** (no `20XXXXXXXXXX`, no `href="#"`, no link to an empty WhatsApp chat). The owner fills them in from the dashboard: the read side, validation and the save function with cache invalidation ship in Phase 4; the editing screen is the "Global contacts and socials" module of Phase 6.
4. **Results, About, Process (decision 4):** they stay homepage sections exactly as in the reference AND each gets its own page in both languages (`/about`, `/process`, `/results` with `/results/page/[n]`). The page and the homepage section render the same components from the same rows (`page_section` content, `process_step`, `testimonial`), so there is one copy to maintain. Each page has metadata, canonical, hreflang, JSON-LD (breadcrumbs included) and a sitemap entry. "See all results" on the homepage links to `/results`. Placed in **Phase 4**.
5. **New copy still open (D-21):** not reviewed yet; the Phase 4 additions (page descriptions, newsletter emails and confirmation pages, legal placeholders) are added to the D-21 list.
6. **Effort:** Phase 4 grows from 6 to 8 days to 8 to 10 days (three more pages and the contacts degradation); Phase 6 is unchanged because the contacts editor was already planned.
7. **Phase 4 implementation findings:**
   - **Results pages and samples:** superseded by v0.6 decision 4 (`/results` is always indexable).
   - **Redirects** answer 308 (Next.js permanent redirect), which search engines treat like 301. On the very first uncached render Next.js repeats the identical `Location` header; cached responses carry it once.
   - **Contact numbers** accept Egyptian landlines (for example 02 2345 6789) in addition to mobiles, because the clinic "Call" number may be a landline.
   - **Booking honeypot and timing:** the honeypot field and a 2-second minimum fill time answer bots with a normal success screen and store nothing.
   - **Newsletter:** superseded by v0.6 decision 3 (phone leads, no email).
   - **Deferred to Phase 5:** `/editorial-policy` (no approved text), `/journal/feed.xml` (RSS is a Phase 5 item), `/authors/[slug]` (only one author). The medical disclaimer page uses the reference's disclaimer text.
   - **Parity tooling:** full-page captures now freeze CSS transitions and retake until two frames match; a transition running during Chrome's full-page resize had produced random single-capture pixel failures (computed styles were always identical).

### v0.4 (2026-10-13)
1. **Phone numbers (decision 1):** every common Egyptian format is accepted (0120..., 120..., 20120..., +20 120..., 0020120..., spaces, dashes, dots, parentheses, Arabic-Indic and Persian digits) and stored as E.164 (+201201234567). Only numbers that are too short or too long after normalization are blocked, with friendly bilingual messages. Prefixes 10, 11, 12, 15 are flagged, never blocking. 40 unit-tested variants. Supersedes the v0.3.1 "superset" rule.
2. **Sample content (decision 2):** unchanged state (flagged samples, noindex articles, launch blocker); listed in 15.2 as still open for the owner's final answer.
3. **Backups (decision 3):** ONE automatic scheduled Dokploy backup to R2, set once, no manual step. The manual "backup before deploy" step and every pre-migration backup reference are removed. The destructive-migration guard is unchanged.
4. **Norsal font (decision 4):** self-hosting and subsetting are treated as allowed (assumption A1 with fallback); no longer a blocker or open question.
5. **Inner pages (decision 5):** no designer; all inner pages are built from existing components. New components, made only from existing tokens, type scale, spacing, motion and RTL rules: PageIntro, TechniqueLinks, Pagination, Prose, CredsStrip (Section 3.5).
6. **Rendering (implementation finding):** classic ISR instead of Cache Components. With Cache Components, routes with known params are prerendered at build, which needs the database at build time. Classic ISR (`generateStaticParams` returns `[]`) renders each page on its first request, caches it (`s-maxage`, Cloudflare-cacheable) and refreshes it with `revalidateTag` through `unstable_cache` tags. The build stays database-free. A secret-protected `/api/revalidate` applies the invalidation graph of 8.9.
7. **More Tailwind exactness rules (6.3.5)**, found by the full-page comparison: `rtl:` is redefined as `html[dir="rtl"] &` (the built-in one uses `:where()` and loses the reference's specificity); Tailwind and the CSS minifier rewrite `transform-origin: left` to `0`, so `[transform-origin:var(--origin-left,left)]` is used; `[list-style:none]` instead of `list-none`; `[justify-self:end]` and `[align-items:end]` where the reference writes `end`; Tailwind's own `sr-only` utility is blocked (`@source not inline("sr-only")`) so the reference's `.sr-only` rule is kept; reference descendant rules that reach other elements (`.c1-index h2` also styles the comparison heading) are anchored on the same ancestor.
8. **Navigation:** header items link to dedicated pages where they exist (techniques, journal, clinics, FAQ) and to homepage sections otherwise (about, results, process, quiz), so no link ever 404s. On the homepage those stay in-page anchors exactly as in the reference.
9. **404 and stray URLs:** the proxy passes the locale to the localized 404 page and prefixes stray paths (for example `/xyz`) with the visitor's language.
10. **Booking and newsletter submissions are Phase 3 stubs:** they validate and show the success state but store nothing until Phase 4.

### v0.3.1 (2026-10-13): findings from implementing Phases 0 to 2
1. **Tailwind exactness rules corrected (6.3.5)**, learned from the parity spike:
   - Borders are written as the reference's exact shorthand (`[border-top:1px_solid_var(--teal-15)]`, `[border-inline-start:0]`). Pairing utilities with `border-solid` is wrong: it sets all four sides (3px medium borders), and `border-s-0` leaves a different computed style than the reference's `border-inline-start: 0`.
   - `items-start` emits `flex-start`; where the reference writes `align-items: start`, use `[align-items:start]`.
   - Tailwind orders `max-*` blocks largest first only within one variant group (plain, `[&_li]:`, ...). Two breakpoint rules that set the same property on the same element must use the same anchor variant.
   - Tailwind owns the `sr-only` class name (with different CSS); the reference's visually-hidden rule is applied as exact utilities.
   - Only Tailwind's `--spacing` multiplier is defined (no other default theme), so numeric utilities compute exact pixels.
   - The base reset writes `background-image: none; background-color: transparent` for buttons: the CSS minifier rewrites `background: none` to `0 0`, which changes `background-position`.
   - Scanning is limited to `src/` (`source(none)` + `@source "../"`); scanning the repo generated stray utilities from docs and the reference.
2. **Fonts:** Norsal ships as one lossless WOFF2 (88 KB instead of 239 KB, `wght` and `ital` axes kept). Splitting by `unicode-range` is re-evaluated in Phase 8.
3. **Known sub-threshold finding:** on viewports wider than 860px a few small text runs render with LCD vs grayscale anti-aliasing (max 0.06% of pixels, largest cluster 3x11 px; computed styles identical). Re-checked in Phase 3 with the full DOM.
4. **Backups (8.7) simplified:** Dokploy's built-in scheduled PostgreSQL backups to R2 with unlimited retention (v0.4: one automatic schedule, no manual step). Patient fields are already encrypted at the application level and keys never enter the database, so dumps hold ciphertext only. The custom `backup.sh` is dropped.
5. **Local S3 stand-in:** `adobe/s3mock` instead of MinIO (MinIO images are no longer pullable anonymously).
6. **Phone validation (needs owner approval):** the reference regex rejects the standard international form `+20 1X XXXX XXXX` and only accepts `+20 01X...`. The app accepts a superset: every number the reference accepted, plus the standard form.
7. **Sample content:** the 3 sample testimonials and 5 sample articles are seeded as published (so the homepage matches the reference) but flagged `is_sample`; sample articles are `noindex` and the launch checklist blocks go-live while samples are published.
8. **Booking step 3 copy** seeded as "Choose a day." / "اختر اليوم." (decision 7).
9. **Production build** type-checks app code only (`tsconfig.build.json`); tests are type-checked by `npm run typecheck` in CI.

### v0.3 (2026-10-13)
1. **Infrastructure simplified.** No staging environment. One production application on the owner's existing VPS with Dokploy, building straight from the GitHub repo with the Dockerfile. Auto-deploy is **off**: every production deploy is triggered manually after owner approval. Valkey and WAL-G are removed for now (deferred, documented as the scaling path). Rate limiting is in-process (single instance). Nightly encrypted `pg_dump` backups to R2 stay.
2. **Cloudflare automated.** A dry-run-by-default, idempotent setup script (`scripts/cloudflare/setup.ts`) configures zone settings, cache rules, WAF rule, R2 buckets, the media domain and Image Transformations once credentials are provided. Least-privilege tokens: a setup token (revocable after setup), a purge-only runtime token, and bucket-scoped R2 keys. No credentials in code (8.8).
3. **Inner pages** are built from the homepage design (no external mockups). New components must follow the same tokens, typography, spacing and style. Question closed.
4. **Breadcrumbs** exist only in JSON-LD (`BreadcrumbList`), never visible.
5. **HTML changes allowed** when needed, as long as the homepage looks, moves and behaves the same. The parity comparator now matches elements by their original class hooks instead of exact DOM paths, so semantic fixes (header outside `main`, footer heading levels, skip link) are back in scope (1.11 T3).
6. **Header menu** links go to dedicated pages wherever they exist, on every page including the homepage (4.5).
7. **Booking is a request with a date only.** Time-slot selection is removed entirely (approved visual change to step 3). Statuses: New, Contacted, Confirmed, Cancelled. Clinic contacts, addresses, locations, map links and Google Business Profile links are editable in the admin.
8. **No data deletion, ever, without explicit approval.** No hard deletes in the app, no retention purges, no expiry or cleanup jobs on records, no backup expiry. Deletions become archiving. DB grants and a migration check enforce it (Section 10.1, 7.6).
9. **Language is remembered** with the `hh-lang` cookie, including on `/` (cookie, then browser language, then Arabic).
10. **SEO:** Dr. Hoda's credentials are deferred until verified information is provided. `/book` is indexable.
11. **Admin:** bilingual admin UI (English and Arabic with RTL); simple quiz editor covering questions, answers, rules and outcomes; granular permissions with roles stored in the database and per-clinic scoping, no implicit full access except the Owner.
12. **Package manager:** npm (already installed) instead of pnpm.
13. **Section 15 restructured** into confirmed requirements, deferred decisions with defaults, genuine blockers, and approval gates. Nothing blocks the start of development.
14. **Effort:** 64 to 82 days (was 70 to 87): less infrastructure, more admin work (i18n, granular RBAC).

### v0.2 (2026-10-13)
Tailwind CSS with all tokens in `tailwind.config.ts`; computed-style parity testing; `/ar` and `/en` for all routes with Arabic primary; Dokploy VPS hosting with Cloudflare R2 media; `SITE_URL` as the only domain source; technique routes under `/techniques`; Norsal license as an assumption.

### v0.1 (2026-10-13)
Initial plan.

---

## Table of contents

1. Reference audit of `atelier.html`
2. Architecture decisions
3. Route map, rendering, breadcrumbs, slugs, technique routes
4. SEO strategy
5. GEO strategy (AI answer engines)
6. Frontend architecture (including Tailwind)
7. Data model (schema, indexes, migrations, seed)
8. Hosting, deployment, caching and pagination
9. Admin dashboard
10. Security and data preservation
11. Testing strategy and the parity method
12. Phases (0 to 9) with testing gates
13. Phase overview and effort
14. Risk register
15. Requirements, deferred decisions, blockers and approval gates
16. Recommended order of execution
17. Status and remaining work (v0.7)

---

## 1. Reference audit of `atelier.html`

### 1.1 File facts

- A standalone single-page prototype generated by the gitignored `src/build.py`, which takes "Direction 01: Atelier" out of a five-direction exploration. A dead `.concept` / `App.show()` "direction" mechanism is left over. Only `c1` exists.
- One page, the homepage. Everything else is a `href="#"` placeholder or an in-page anchor.
- Bilingual in one DOM: every string is rendered twice, as `<span class="en">` and `<span class="ar">`, and CSS hides the inactive one. The switch changes `html[lang]`/`html[dir]` and stores the choice in `localStorage["hh-lang"]`. The reference defaults to English; production defaults to Arabic.
- The Arabic copy is Egyptian colloquial Arabic ("علشان", "إزاي", "هخس كام كيلو"), written for Arabic readers, not translated line by line.

### 1.2 Design tokens

These values move into `tailwind.config.ts` (Section 6.3.2).

**Colors (CSS custom properties on `:root`):**

| Token | Value | Notes |
|---|---|---|
| `--teal` | `#005A54` | Brand primary |
| `--sand` | `#EAD8C5` | Brand secondary, page background of `.c1` |
| `--teal-deep` | `#00423D` | Declared, unused in c1 |
| `--teal-ink` | `#012E2A` | Body text, dark sections |
| `--teal-70` | `rgba(0,90,84,.7)` | Declared, unused in c1 |
| `--teal-50` | `rgba(0,90,84,.5)` | Input borders, placeholders |
| `--teal-15` | `rgba(0,90,84,.15)` | Hairlines |
| `--teal-08` | `rgba(0,90,84,.08)` | Before/after placeholder hatch |
| `--sand-soft` | `#F2E7DB` | Alt section bg |
| `--sand-mist` | `#F8F2EC` | `body` bg (only visible on overscroll) |
| `--sand-deep` | `#DCC5AD` | After-photo placeholder |
| `--sand-60` | `rgba(234,216,197,.6)` | Newsletter underline |
| `--sand-20` | `rgba(234,216,197,.2)` | Hairlines on dark |

Hard-coded colors outside the tokens (each becomes a named token): `#A0322A` (error), `#F3C2B3` (error on dark), `#fff8f0` (sand button hover), `#ffffff` (Elite Shot figure bg), `#25D366` / `#1EBE5D` (WhatsApp, a documented exception), `rgba(234,216,197,.92)` (solid nav), `rgba(234,216,197,.88)` (booking aside caption), `rgba(1,46,42,.55)` (struck column), `rgba(234,216,197,.03)`, `.07`, `.55` (quiz panel, hover, placeholder).

**Typography:**
- `--font: "Norsal", "Readex Pro", system-ui, sans-serif`.
- Norsal: local variable TTF `fonts/NorsalGX.ttf` (238,620 bytes, weights 100 to 900, Arabic and Latin), `font-display: swap`, preloaded.
- Readex Pro (weights 200 to 700) is a fallback while Norsal loads.
- `:where(*) { word-spacing: .12em }` because Norsal's space glyph is narrow.
- Arabic overrides: `body` at 106%, `letter-spacing: 0 !important` and `font-style: normal !important` everywhere, larger heading line-heights.
- Weights in use: 300, 400, 500, 600.

**Motion and layout:**
- `--ease: cubic-bezier(.16, 1, .3, 1)`. CSS durations: .2s, .3s, .4s, .5s, .6s, .8s, .9s, 1.2s.
- `--pad: clamp(20px, 5vw, 72px)`, container max width 1440px.
- Section paddings: `clamp(100px,16vh,180px)`, `clamp(110px,18vh,220px)` (philosophy), `clamp(80px,14vh,160px)` (Elite Shot), `clamp(100px,18vh,200px)` (closing top), `clamp(90px,16vh,180px)` (footer top margin).
- Nav height 76px, `scroll-margin-top: 84px`.
- Radii: none except circles (`50%`).
- Shadows: WA FAB `0 10px 26px rgba(37,211,102,.35), 0 2px 6px rgba(1,46,42,.2)`; field focus `0 1px 0 var(--teal)`.

**Breakpoints (all `max-width`):** 480, 520, 560, 760, 860, 960, 1100, 1180. Container caps at 1440.

**z-index stack:** nav 100, WhatsApp FAB 120, mobile menu 250, booking overlay 300.

### 1.3 Assets

| File | Size | Dimensions | Used in atelier.html |
|---|---|---|---|
| `pics/website1.png` | 384 KB | 1080x1080 RGBA (cutout) | Hero portrait (LCP element), process fig 3, closing avatar |
| `pics/website2.png` | 458 KB | 1080x1080 RGBA | About portrait, process figs 2 and 5 |
| `pics/website3.png` | 609 KB | 1080x1080 RGBA | Elite Shot figure, process figs 1 and 4, featured article, booking aside |
| `assets/logo.png` | 121 KB | 1890x772 RGBA | Nav logo (42px tall) |
| `assets/logo-sand.png` | 89 KB | 1890x772 RGBA | Footer logo (52px tall) |
| `assets/logo-mark.png` | 34 KB | 705x772 RGBA | Favicon, hero watermark, about signature |
| `assets/logo-mark-sand.png` | 27 KB | 705x772 RGBA | Quiz watermark |
| `fonts/NorsalGX.ttf` | 239 KB | variable | Brand font |
| `assets/dr-hoda.jpg`, `hoda-elite-coat.jpg`, `hoda-elite-seated.jpg`, `hoda-sitting.jpg`, `hoda-standing.jpg` | 93 to 234 KB | ~1050x1400 | Not used on the homepage; default: used on inner pages (D-11) |

All existing assets are preserved. Nothing in the repo is deleted.

### 1.4 Third-party runtime dependencies

| Dependency | How loaded today | Plan |
|---|---|---|
| GSAP 3.13.0 + ScrollTrigger | jsDelivr CDN, render-blocking | npm `gsap` + `@gsap/react`, client components only |
| Phosphor Icons 2.1.1 (icon font) | unpkg CSS, `regular` and `light` | Only `ph-light` is used (11 glyphs: `arrow-left`, `arrow-right`, `arrows-left-right`, `calendar-plus`, `check`, `image`, `list`, `map-pin`, `phone`, `plus`, `x`). Self-host a subset with the same family and class names. |
| Readex Pro | Google Fonts CSS | Self-hosted WOFF2 (OFL), manual `@font-face` named exactly `"Readex Pro"` (T21) |
| WhatsApp mark | Inline SVG, 4 copies | One `<WaIcon/>` component |

### 1.5 Section inventory (in DOM order)

| # | Element / id | Purpose | Content (all bilingual) | Interactions | Animations |
|---|---|---|---|---|---|
| 0 | `header.c1-nav` | Fixed nav | 5 links, logo, EN/عربي switch, "Book an Appointment" | Lang switch; Book opens overlay; burger below 1180px | Turns solid after 80px of scroll |
| 0b | `.c1-mm` | Mobile menu | 7 links, Book button | Open/close | None |
| 1 | `section.c1-hero` | Hero | Eyebrow, two-line H1, sub, Book CTA, "Discover Elite Shot", watermark, portrait | CTA opens booking | Entrance timeline (1.8), watermark parallax |
| 2 | `section.c1-creds` | Credentials strip | 4 key/value pairs | None | Stagger |
| 3 | `#c1-about` | About | H2, lead, paragraph, 3 principles, signature | None | Portrait rise, principles stagger |
| 4 | `section.c1-philo` | Philosophy quote | Blockquote + cite | None | Word color scrub |
| 5 | `section.c1-diff` | Usual way vs Elite way | H2, 2 lists of 5 | None | Strike-through, slide-in |
| 6 | `#c1-shot` | Elite Shot | Label, giant H2, lead, image, 3 "nots" | None | Line rise, parallax, stagger |
| 7 | `#c1-index` | Elite family accordion | H2, 4 rows (Plus, Less, Fit, TIDE), note | Accordion | Row stagger |
| 7b | `#c1-compare` | Comparison table | 5 techniques x 6 columns, footnote, quiz link | Horizontal scroll under 880px | Row stagger |
| 8 | `#c1-quiz` | Quiz | Intro, 5-bar progress, JS panel | Answer, previous, retake, "Book for X" | Panel stagger |
| 9 | `#c1-process` | Process | Sticky aside + 5 steps + CTA | None | Step tracking, crossfade, scrubbed bar |
| 10 | `#c1-results` | Results | Before/after slider (placeholder), 3 reviews, link | Range slider | Rise, stagger |
| 11 | `#c1-clinics` | Clinics | 3 cards (days, hours, choose, directions) | "Choose this clinic" opens booking | Stagger |
| 12 | `#c1-journal` | Journal | 4 filter tabs, feature + 4 posts, empty state, link | Category filter | Entrance, filter stagger |
| 13 | `#c1-faq` | FAQ | 7 `<details>` | Toggle | Icon rotate |
| 14 | `section.c1-close` | Closing + footer | Face, quote, CTAs; footer columns, newsletter, disclaimer, socials, copyright, privacy | Newsletter, clinic buttons | Signature stagger |
| 15 | `a.c1-wa` | WhatsApp FAB | Icon | Link | Fades in after 0.8 x viewport |
| 16 | `.c1-cc` | Booking overlay | Aside image + 5 steps | See 1.6 | Clip-path wipe, zoom, step slide |

### 1.6 Booking overlay steps: reference and production

| Step | Reference | **Production (decision 7)** |
|---|---|---|
| 1 | Clinic (Tanta / Zagazig / Cairo) | Same |
| 2 | Technique (5 + "Dr. Hoda to advise") | Same |
| 3 | Day chips **and time chips** (hourly slots; fake "busy" slots) | **Day chips only.** Heading "Choose a day." / "اختر اليوم." (editable). The times grid and its empty-state text are removed. Required field: `date`. Days = the clinic's weekdays within the next 60 days (max 10), minus closures. No capacity limit. Note text keeps "The clinic confirms your time by phone." (editable). |
| 4 | Age, conditions, consent | Same |
| 5 | Summary, name, Egyptian mobile, submit, success (reference, add to calendar, WhatsApp confirm, directions) | Same, except: summary "When" shows the date only; "Add to calendar" creates an **all-day tentative** event titled "Appointment request"; the WhatsApp message has no time. |

Entry logic unchanged: `open(clinic, tech)` jumps to step 1, 2 or 3. Escape closes; body scroll locked while open. The booking request is stored with status **New**; the clinic contacts the patient to agree on the details.

### 1.7 Interaction inventory

1. Smooth scrolling for in-page anchors (instant with reduced motion).
2. Language switch: navigates to the same page in the other language, keeps `window.scrollY`, stores the choice in the `hh-lang` cookie.
3. Nav solid past 80px.
4. Mobile menu open/close.
5. Booking overlay from any `[data-book]`, including JS-rendered buttons.
6. Elite index accordion.
7. Quiz state machine with the rules in 1.9 (editable in the admin).
8. Before/after slider (5 to 95).
9. Journal category filter with feature hiding and empty state.
10. FAQ `<details>`.
11. Newsletter validation and submission.
12. WhatsApp FAB show/hide.
13. Process sticky step tracking (above 860px).
14. Booking health step logic.
15. Calendar file, WhatsApp confirmation and directions links.

### 1.8 Animation inventory

All GSAP motion is skipped under `prefers-reduced-motion: reduce`, and a global rule collapses CSS animations and transitions to 0.01ms.

**Hero entrance timeline (parity target):**

| Target | From | Start (s) | Duration (s) | Ease |
|---|---|---|---|---|
| `.c1-hero__photo img` | opacity 0, y 30px, scale 1.04 (origin 50% 100%) | 0.0 | 1.6 | power3.out |
| H1 line 1 | yPercent 110 | 0.2 | 1.1 | expo.out |
| H1 line 2 | yPercent 110 | 0.3 | 1.1 | expo.out |
| `.c1-eyebrow` | opacity 0, y 16 | 0.8 | 1.0 | power3.out |
| `.c1-hero__sub` | opacity 0, y 16 | 0.9 | 1.0 | power3.out |
| `.c1-hero__cta` | opacity 0, y 16 | 1.0 | 1.0 | power3.out |
| `.c1-hero__mark` | opacity 0, scale 0.9 | 0.6 | 2.0 | power3.out |

**Scroll-driven:** watermark parallax (yPercent -18), philosophy word color scrub, Elite Shot lines, shot image parallax (yPercent -6), about portrait, principles, difference strike and slide, journal entrance, `[data-fade]` reveals (y 28, 1.1s), `[data-stagger]` children (y 34, 1s, stagger .1), compare rows, before/after, signature, index rows, process tracking with scrubbed bar.

**Interaction motion:** booking open (clip-path wipe 0.9s expo.inOut, aside zoom 1.15 to 1 over 1.6s), close (0.7s), step change (y 24, 0.7s), error shake, chip stagger, quiz panel stagger, accordion height (0.7s), journal filter stagger.

**CSS transitions:** button hover, underline shrink, index name shift, icon rotations, feature image zoom, post arrow shift, quiz option hover, WA FAB.

### 1.9 Content entities discovered

| Entity | Instances | Fields observed |
|---|---|---|
| Person (Dr. Hoda Hatem) | 1 | Name, title variants, portraits, quotes |
| Technique | 5 + "advise" option | Key, Latin brand name, Arabic name, tag, booking subtitle, description, 3 bullets, compare attributes, is-core, quiz promise and "why" |
| Elite Shot highlights | 3 | Title + text |
| Clinic | 3 | Key, name, short name, sub-label, description, days label, hours label, weekdays, hours, map query |
| Credential strip item | 4 | Key + value |
| Principle | 3 | Title + text |
| Difference list | 2 x 5 | Text |
| Process step | 5 | Number, title, body, 2 bullets, figure |
| Quiz question | 5 | Text, 2 or 3 options |
| Quiz rule | 5 + default | See below |
| Testimonial | 3 (sample) | Quote, name, city, technique |
| Before/after case | 1 placeholder | Images, tag, caption |
| Article | 5 (sample) | Category, reading time, title, excerpt, cover |
| Article category | 3 | Appetite, Elite techniques, Everyday life |
| FAQ | 7 | Question, answer |
| Health condition | 7 | Key, label, flags |
| Phone lead (v0.6, replaces the newsletter) | form | Phone number |
| Booking request | form | Clinic, technique, date, age, conditions, consent, name, phone, reference |
| Site settings | n/a | WhatsApp, phone, socials, disclaimer, copyright |
| Section copy | ~15 sections | Headings, leads, labels, CTAs |
| UI microcopy | ~40 strings | Validation messages, counters, empty states |

**Quiz decision rules (seed defaults; unit tested on all 48 combinations; editable afterwards):**
1. Age "Over 55" (q1 = 2) **or** chronic condition "Yes" (q2 = 1) → `less`
2. Else goal "Weight loss and body shaping" (q3 = 1) → `fit`
3. Else pace "Faster" (q4 = 1) **and** tried before "Yes" (q5 = 1) → `tide`
4. Else pace "Faster" (q4 = 1) → `plus`
5. Else → `shot`

### 1.10 Bilingual and RTL findings

- RTL mirroring via logical properties plus explicit `html[dir="rtl"]` overrides (arrow flips, transform-origin swaps, hover direction swaps).
- Arabic-Indic digits in Arabic copy, dates via `Intl` `ar-EG`.
- Phone and email inputs and the before/after range are `dir="ltr"`.
- Styles depend on the exact attribute `lang="ar"`. `<html lang>` stays exactly `ar` or `en`; hreflang uses `ar` and `en` too.

### 1.11 Defects, placeholders and parity traps

| # | Finding | Handling |
|---|---|---|
| T1 | Language wrapper spans carry styling (`.c1-principles span` makes principle titles 15px, not the 19px set on `b`; similar in `.c1-hint`, `.c1-reviews footer > span`, `.c1-shot__nots li`). | Keep the active-language span; translate each descendant selector into an arbitrary variant on its anchor element (`[&_span]:text-[15px]`). Verified by computed styles. |
| T2 | `.concept { display:none }` unless `.is-active`. | Root wrapper keeps the hook classes and renders as block with `min-height:100dvh`. |
| T3 | `<header>` and footer inside `<main>`; footer inside a `<section>`; footer `h4` without `h3`; no skip link. | **Fixed (decision 5):** `div.c1` wrapper > `header` + `main#content` + closing `section` + `footer`; footer titles become `h2` with identical computed styles; visually hidden skip link. Verified by computed styles and screenshots. |
| T4 | GSAP `from()` causes a flash after hydration; the LCP image waits for JS. | Hero entrance in CSS keyframes with the exact timings; other reveals stay GSAP. |
| T5 | Watermark has an entrance scale and a scrubbed `yPercent`. | Entrance on the CSS `scale`/`opacity` properties, parallax on `transform`. |
| T6 | Booking reference `HH-XX-` + 4 random digits, collisions likely. | Server-generated, unique: `HH-TA-7K3Q9` (5 characters, Crockford base32). Default D-4. |
| T7 | ICS uses the visitor's timezone. | All-day tentative event (date only), no timezone issue. |
| T8 | "Busy" slots are fake. | Removed with time slots (decision 7). |
| T9 | Booking and newsletter submissions go nowhere. | Server Actions persisting to Postgres. |
| T10 | Placeholder contacts (`20XXXXXXXXXX`), `#` socials, privacy, article and results links. | Admin-editable settings and real routes. |
| T11 | Reviews and before/after are samples. | Seeded as unpublished drafts. |
| T12 | `aria-label="2 of 3"` is English in both languages. | Localized. |
| T13 | Footer Plus/Less/Fit/TIDE links all go to `#c1-index`. | Each links to its technique page. |
| T14 | No focus trap, focus return or `aria-expanded` on menu and dialog. | Added (`aria-expanded`, `inert`). |
| T15 | EN "every Monday" vs AR "كل سبت". | Kept as deliberate localization (D-13). |
| T16 | Clinic `to` hour was the last slot start. | With time slots removed, clinics store `opens_at` / `closes_at` per weekday for display and JSON-LD (closing time default: last reference slot + 1 hour; editable). |
| T17 | `index.html` duplicates `atelier.html`; gitignored legacy `src/`, `Dr. Hoda Hatem homepage/`, backups. `src/` collides with Next.js `src/`. | Legacy folders are **moved (not deleted)** into `_legacy/` (still gitignored); `.gitignore` updated; `atelier.html` + assets copied into `reference/` as the frozen oracle. `index.html` and all originals stay where they are. |
| T18 | Static `© 2026`. | Editable setting. |
| T19 | Unused `App.SLOTS`, `App.nextDays`, `--dock-h`, `--teal-deep`, `--teal-70`. | Dead code not ported; tokens kept. |
| T20 | Tailwind preflight is a different reset. | Disabled on the public site; original reset ported to `@layer base`. |
| T21 | `next/font` renames font families. | Manual `@font-face` with exact names. |

---

## 2. Architecture decisions

| Area | Decision | Justification |
|---|---|---|
| Framework | **Next.js App Router, TypeScript strict**, 16.4.0 (pinned) | Classic ISR (v0.4): pages render on first request and are cached; data through `unstable_cache` tags, refreshed by `revalidateTag`; `proxy.ts`. No database at build time. |
| Package manager | **npm** | Already installed; fewer moving parts. |
| ORM | **Drizzle ORM** + `drizzle-kit`, `node-postgres` | Declares partial/GIN/trigram indexes and generated columns in TypeScript; no engine binary; reviewed SQL migrations checked in CI. |
| Database | PostgreSQL 17 on the owner's VPS (Dokploy database service), internal network only | Decision 1. |
| Public styling | **Tailwind CSS 4** with `tailwind.config.ts` (via `@config`) as the single token source; preflight disabled; exact arbitrary values | Section 6.3. |
| Admin styling | Tailwind CSS 4 with preflight + shadcn/ui, separate root layout and CSS entry; **bilingual UI with RTL** | Decision 11. |
| Fonts | Manual `@font-face` with exact names, WOFF2 split by `unicode-range` | T21. |
| i18n | `/ar/...` and `/en/...`, Arabic primary, `hh-lang` cookie remembers the choice | Decisions 2 and 9. |
| Animation | GSAP 3.13 in client components; hero entrance in CSS | Exact motion parity. |
| Auth | First-party module (v0.8): username + password, Argon2id, DB sessions with hashed tokens, no 2FA | Revocable sessions, no email dependency, owner-defined flows. |
| Authorization | **Permission catalog in code, roles and assignments in the DB**, per-clinic scopes | Decision 11; Section 9.3. |
| Rich text | Tiptap 3, stored as JSON, whitelisted server renderer | No raw HTML stored; internal links as entity references. |
| Validation | Zod 4, shared everywhere | One source of truth. |
| Media | **Cloudflare R2** + **Image Transformations** via a custom `next/image` loader; fallback to the built-in optimizer | Section 8.6. |
| Cache | Next.js default cache (in-process, single instance) + Cloudflare edge cache with purge | Simplicity (decision 1). Valkey shared cache is the documented scaling path. |
| Rate limiting | In-process sliding windows (single instance) + Cloudflare WAF rate rule | Simplicity; no extra service. |
| Unit and integration tests | Vitest + RTL; integration against Postgres 17 (and MinIO as an R2 stand-in) in Docker | |
| E2E | Playwright MCP per phase gate; same scenarios as `@playwright/test` specs for CI | |
| Hosting | Owner's VPS + Dokploy, Git-based Dockerfile build, manual deploys, behind Cloudflare | Section 8. |
| Domain | `SITE_URL` environment variable only | Section 8.5. |

---

## 3. Route map, rendering, breadcrumbs, slugs, technique routes

### 3.1 Locale strategy

- Every public route lives under `/{locale}`, `locale ∈ {ar, en}`. **Arabic is primary.**
- **Remembering the language (decision 9):** the `hh-lang` cookie (`Path=/; Max-Age=31536000; SameSite=Lax; Secure`) is set whenever the visitor uses the language switcher. `/` resolves in this order: (1) `hh-lang` cookie, (2) `Accept-Language` (`ar*` → `/ar`, `en*` → `/en`, ranked by q-values), (3) `/ar`. The redirect is a 307 with `Vary: Cookie, Accept-Language` and `Cache-Control: private, no-store`; Cloudflare bypasses `/`.
- Visiting a localized URL directly (for example a shared `/en/...` link) shows that language and does **not** overwrite the remembered choice; only the switcher does.
- `/` is the hreflang `x-default`. Each page has a self-referencing canonical in its own language, with reciprocal hreflang `ar` and `en`.
- The switcher keeps its original button markup and navigates with `router.push(alternateUrl, { scroll: false })`, keeping `window.scrollY`. If the entity has no translation, it goes to the nearest translated parent.
- Arabic and English stay consistent: every published entity is expected in both languages; the admin flags missing translations, and the SEO health report lists them.

### 3.2 Full route map

Every route below exists as `/ar/...` and `/en/...`. "Runtime-static" means rendered on the first request at runtime (never during `next build`, because `SITE_URL` and DB content are runtime inputs), then cached in Next's cache and at Cloudflare, and invalidated on demand by tags. A post-deploy warm-up crawl fills the cache.

| Route (after `/{locale}`) | Page | Rendering | Breadcrumb (JSON-LD only) | Primary JSON-LD |
|---|---|---|---|---|
| `/` | Home | Runtime-static | none | `WebPage` + site graph |
| `/about` | Dr. Hoda Hatem profile (same content as the homepage About section, v0.5) | Runtime-static | Home > About Dr. Hoda | `ProfilePage` > `Person` |
| `/techniques` | Techniques index | Runtime-static | Home > Elite techniques | `CollectionPage` + `ItemList` |
| `/techniques/elite-shot` ... `/elite-tide` (5 pages) | Technique pages | Runtime-static | Home > Elite techniques > Elite Plus | `MedicalWebPage` + `Service` |
| `/techniques/compare` | Side-by-side comparison | Runtime-static | Home > Elite techniques > Compare | `WebPage` + `Table` |
| `/techniques/which-elite-suits-me` | Quiz page | Runtime-static shell + client | Home > Elite techniques > Which Elite suits me? | `WebPage` |
| `/process` | The Elite process (same content as the homepage Process section, v0.5) | Runtime-static | Home > The process | `WebPage` + `ItemList` |
| `/results`, `/results/page/[n]` | Results, testimonials, videos (same content as the homepage Results section, v0.5); target of "See all results" | Runtime-static | Home > Results | `CollectionPage` + `VideoObject`s |
| `/clinics` | All clinics | Runtime-static | Home > Clinics | `ItemList` of `MedicalClinic` |
| `/clinics/tanta`, `/clinics/zagazig`, `/clinics/cairo-cms-mall` | Clinic pages | Runtime-static | Home > Clinics > Tanta | `MedicalClinic` |
| `/journal`, `/journal/page/[n]` | Article index | Runtime-static | Home > Journal | `CollectionPage` + `ItemList` |
| `/journal/category/[category]` (+ `/page/[n]`) | Category pages | Runtime-static | Home > Journal > Appetite | `CollectionPage` |
| `/journal/[slug]` | Article | Runtime-static | Home > Journal > Appetite > Title | `MedicalWebPage` + `BlogPosting` |
| `/faq` | All FAQs | Runtime-static | Home > Questions | `FAQPage` |
| `/faq/[slug]` | Single FAQ with a long answer | Runtime-static | Home > Questions > Question | `FAQPage` |
| `/authors/[slug]` | Additional authors (only if more than one) | Runtime-static | Home > Authors > Name | `ProfilePage` |
| `/book` | **Indexable** booking page: how booking works, clinics and days, the booking flow inline; deep links `?clinic=&technique=` | Runtime-static shell + client | Home > Book an appointment | `WebPage` with `potentialAction` → `ReserveAction` targeting the page |
| `/privacy`, `/medical-disclaimer`, `/editorial-policy` | Legal and trust pages | Runtime-static | Home > Page | `WebPage` |
| `/journal/feed.xml` | RSS | Runtime-static | | |

System routes: `/` (locale redirect), `/sitemap.xml`, `/sitemaps/[name].xml`, `/robots.txt`, `/llms.txt`, `/llms-full.txt`, `/api/availability` (days per clinic, `no-store`), `/api/cron/publish`, `/api/media/upload`, `/api/health`, `/api/ready`, `/admin/**` (dynamic, `noindex`).

### 3.3 Technique slug structure

| Technique | Key | Arabic name | URL (both locales) |
|---|---|---|---|
| Index | n/a | تقنيات إيليت | `/{locale}/techniques` |
| Elite Shot (core) | `shot` | إيليت شوت | `/{locale}/techniques/elite-shot` |
| Elite Plus | `plus` | إيليت بلس | `/{locale}/techniques/elite-plus` |
| Elite Less | `less` | إيليت لِس | `/{locale}/techniques/elite-less` |
| Elite Fit | `fit` | إيليت فيت | `/{locale}/techniques/elite-fit` |
| Elite TIDE | `tide` | إيليت تايد | `/{locale}/techniques/elite-tide` |
| Compare | n/a | | `/{locale}/techniques/compare` |
| Quiz | n/a | | `/{locale}/techniques/which-elite-suits-me` |

Full brand-name slugs match searches ("elite plus"); Latin in both locales because the brand names are Latin in the UI and Arabic URLs stay readable when shared; Arabic names are in titles, headings, `alternateName` and metadata. `compare` and `which-elite-suits-me` are reserved. Renaming a slug creates a 301 automatically.

### 3.4 Internal linking between techniques

| From | Links to |
|---|---|
| Homepage | All five technique pages (footer column); header "The Elite method" → `/techniques` |
| Techniques index | Each technique, compare, quiz |
| Every technique page | The other four ("Other Elite techniques"), previous/next in order Shot → Plus → Less → Fit → TIDE, its compare row, the quiz, booking with the technique preselected, related articles, FAQs and results |
| Elite Plus, Elite TIDE | Elite Shot ("built on the Elite Shot principle") |
| Elite Less | The heart-conditions FAQ and the clinics page |
| Articles | At least one technique (enforced) |
| Clinic pages | All five techniques |

### 3.5 Inner page templates

Built from the homepage design (decision 3). New components reuse the same tokens, typography scale, spacing and motion vocabulary.

| Template | Composed from |
|---|---|
| Techniques index | `.c1-philo` + `.c1-diff` + `.c1-index` (rows link to pages) + `.c1-compare` + quiz teaser |
| Technique page | `.c1-shot` hero; `.c1-creds` strip with compare attributes; body in `.c1-about__body` typography; `.c1-faq`; `.c1-reviews`; `.c1-posts` for other techniques and articles; closing + footer |
| Clinic page | Enlarged `.c1-clinic` + meta, map link, contacts, techniques, FAQs, closing |
| About | `.c1-about` + `.c1-creds` + `.c1-philo` + `.c1-principles` (credentials block hidden until D-1 is provided) |
| Journal index | `.c1-journal` grid + pagination in `.c1-tabs` styling |
| Article | Prose from existing scales (H1 like `.c1-h2`, H2 like `.c1-feature h3`, H3 like `.c1-post h3`, body like `.c1-about__body p`, quotes like `.c1-reviews blockquote p`, meta like `.c1-meta`) |
| Book page | Intro in `.c1-about__body` typography + clinics grid + the booking flow rendered inline with the overlay's step components |
| FAQ hub / FAQ page | `.c1-faq` |
| Legal | Prose |

A design review of the templates (screenshots at three widths, both languages) happens at the end of Phase 3 as a check, not as a blocker.

**New components added in Phase 3 (decision 5), all built only from existing tokens, type scale, spacing, motion hooks and RTL rules:**

| Component | Built from | Used on |
|---|---|---|
| PageIntro | `.c1-eyebrow` + `.c1-h2` scale as `h1` + `.c1-about__lead`, padded below the fixed nav | Techniques index, clinics, journal, FAQ, privacy, article, 404 |
| TechniqueLinks | `.c1-row__head` look (name, tag, icon), as links | Techniques index, "Other Elite techniques" |
| Pagination | `.c1-tabs` look, as real `<a>` links with `aria-current` | Journal and category lists |
| Prose | `.c1-about__body p` paragraph style | Privacy, article body |
| CredsStrip | `.c1-creds` markup with arbitrary key/value items | Technique attributes |

### 3.6 Slug and redirect rules

- Lowercase `[a-z0-9-]` (Latin) or Arabic letters/digits plus `-` (NFC), max 80 chars, unique per `(locale, entity type)`.
- Changing a published slug creates a `redirect` row (301); slug misses look it up before `notFound()`.
- `/journal/page/1` → 301 to `/journal`; out-of-range or non-numeric page → 404. No trailing slash.
- Homepage section ids (`#c1-about` etc.) keep their exact values.

---

## 4. SEO strategy

### 4.1 Metadata per page

`buildMetadata(entity, locale)` with `metadataBase = new URL(env.SITE_URL)`.

| Field | Rule |
|---|---|
| `title` | `seo.metaTitle` or `"{title} | د. هدى حاتم"` / `"{title} | Dr. Hoda Hatem"`; warning over 60 chars |
| `description` | `seo.metaDescription` or the answer-first summary; warning outside 70 to 160 chars |
| `alternates.canonical` | Absolute self URL in this language |
| `alternates.languages` | `ar`, `en`, `x-default`, only for published translations |
| `openGraph` | type, `locale` (`ar_AR` / `en_US`), `alternateLocale`, url, title, description, 1200x630 image |
| `twitter` | `summary_large_image` |
| `robots` | `index,follow` by default, **including `/book`**; `noindex` only for thin FAQ pages, admin, and entities explicitly set to noindex |

OG images contain no text (Satori's Arabic shaping is unreliable): cover cropped to 1200x630 with the logo mark, generated at publish time, stored in R2.

### 4.2 Structured data (JSON-LD)

One `@graph` per page, all ids and URLs from `SITE_URL`, `<` escaped.

Global nodes: `{SITE_URL}/#organization` (`MedicalBusiness`, `medicalSpecialty: DietNutrition`, `hasOfferCatalog` → five services, `sameAs` from admin settings), `{SITE_URL}/#person` (`Person`; **credentials fields omitted until verified information is provided**, D-1), `{SITE_URL}/#website`, `{SITE_URL}/clinics/{slug}#clinic`, `{SITE_URL}/techniques/{slug}#service`.

| Page type | Graph |
|---|---|
| All inner pages | `BreadcrumbList` (**JSON-LD only, no visible breadcrumb**) + global nodes by reference |
| Home | `WebPage` |
| About | `ProfilePage` → `Person` |
| Techniques index | `CollectionPage` + `ItemList` (5 items, canonical order) |
| Technique | `MedicalWebPage` (`lastReviewed`, `reviewedBy`, `about`/`mainEntity` → `Service`) + `Service` + `FAQPage` for its primary FAQs. No `Product`, priced `offers` or `AggregateRating`. |
| Compare | `WebPage` + `Table` |
| Clinic | `MedicalClinic` (address, geo, telephone, `openingHoursSpecification` from `clinic_hours`, `hasMap`, Google Business Profile URL in `sameAs`, `availableService`) |
| Article | `MedicalWebPage` + `BlogPosting` (author, reviewer, dates, citations) |
| Lists | `CollectionPage` + `ItemList` |
| FAQ hub / page | `FAQPage` (each FAQ marked up on exactly one URL) |
| Process | `ItemList` of 5 steps |
| Results | `CollectionPage` + `VideoObject` |
| Book | `WebPage` + `ReserveAction` (`target` = the page URL) |

**Per-technique `Service` fields:** `name` (Latin), `alternateName` (Arabic), `description` (reviewed summary), `provider`, `brand` ("Elite"), `areaServed` (three cities), `availableChannel` per clinic, `image`, `url`; plus: Shot `category "Core technique"`, `isRelatedTo` the other four; Plus `isRelatedTo` Shot, `category "Advanced"`; Less `audience.healthCondition` heart disease, high blood pressure, diabetes; Fit `serviceType "Non-surgical weight loss and body contouring"`; TIDE `serviceType "Peptide-based weight management"`.

### 4.3 Sitemaps, robots, llms.txt, feeds

- Sitemap index + children (`pages`, `techniques`, `clinics`, `faqs`, `articles-n` per 5,000, `results`), each URL with `ar`/`en`/`x-default` alternates and real `lastmod`. `/book` included.
- `robots.txt`: allow all; disallow `/admin`, `/api/`; `Sitemap: {SITE_URL}/sitemap.xml`. AI crawlers allowed (D-9). Cloudflare "Block AI bots" and managed robots.txt off.
- `llms.txt` and `llms-full.txt` generated from the DB.
- RSS per locale; IndexNow pings on publish.

### 4.4 Semantic HTML and headings

- One `h1` per page. Homepage semantic fixes per T3 (allowed by decision 5). Landmarks and skip link on every page. No skipped heading levels.
- Accordion and FAQ content in server HTML. Compare table stays a `<table>`.

### 4.5 Internal linking and navigation

- **Header menu → dedicated pages wherever they exist (decision 6), on every page including the homepage:**

| Menu item | Target |
|---|---|
| About | `/{locale}/about` |
| The Elite method | `/{locale}/techniques` |
| Which Elite suits me? (mobile menu) | `/{locale}/techniques/which-elite-suits-me` |
| Process (mobile menu) | `/{locale}/process` |
| Results | `/{locale}/results` |
| Journal | `/{locale}/journal` |
| Clinics | `/{locale}/clinics` |
| Logo | `/{locale}` |

- Footer "Explore" uses the same targets; FAQ → `/{locale}/faq`. Footer techniques → each technique page. "View all articles" → `/journal`; "See all results and videos" → `/results`; Privacy → `/privacy`.
- In-content links that are part of the homepage storytelling stay as in-page anchors (hero "Discover Elite Shot" → `#c1-shot`; compare "Not sure? Take the one-minute quiz" → `#c1-quiz`). Default D-14.
- Technique names in the compare table and clinic names link to their pages (allowed by decision 5; same visuals).
- Admin SEO health reports orphans and links to drafts.

### 4.6 Images

`next/image` with the Cloudflare loader, explicit dimensions, `sizes` per slot, hero `preload` + `fetchPriority="high"`, alt per locale, EXIF stripped on upload.

### 4.7 Core Web Vitals targets

| Metric | Target (field p75 mobile) | Lab gate |
|---|---|---|
| LCP | ≤ 2.0 s | ≤ 2.2 s |
| CLS | ≤ 0.05 | ≤ 0.03 |
| INP | ≤ 150 ms | TBT ≤ 150 ms |
| TTFB | ≤ 300 ms (edge hit), ≤ 600 ms (origin) | n/a |
| Home JS | ≤ 140 KB gz | CI budget (v0.10: initial JS measures 156 to 163 KB, 132 KB of it the framework; owner decision 17.4) |
| Home CSS | ≤ 30 KB gz | CI budget |

Guaranteed by edge-cached HTML, preloaded hero AVIF, CSS hero entrance, preloaded and split WOFF2 fonts, dimensioned images, client islands only where needed, code-split booking, no third-party scripts.

---

## 5. GEO strategy (AI answer engines)

1. **Answer-first blocks** (40 to 60 words) on every technique, clinic, FAQ, article and the book page.
2. **Extractable structure**: question-style headings, real tables, short lists.
3. **Entity consistency**: glossary in settings; linter for variants ("Elite shot", "ايليت", "Dr Hoda"); one NAP source per clinic, editable in the admin.
4. **E-E-A-T**: medical reviewer line, `/editorial-policy`, real consented results, disclaimer; **credentials added when verified information arrives (D-1)**.
5. **Citations**: structured sources on articles.
6. **Real questions** in Egyptian Arabic first, then English.
7. **Crawlability**: everything in server HTML; quiz rules stated in text.
8. **Freshness**: honest dates, `lastmod`, IndexNow, Cloudflare purge on publish.
9. **Measurement**: monthly prompt checks on 20 queries (AR and EN).

---

## 6. Frontend architecture

### 6.1 Folder structure

```
/
├─ docs/                         plan, ADRs, CONTENT_GUIDELINES.md, RUNBOOK.md, SECURITY.md
├─ reference/                    FROZEN oracle: atelier.html + assets/ + pics/ + fonts/ (copies; originals untouched)
├─ _legacy/                      (gitignored) moved, not deleted: old src/, "Dr. Hoda Hatem homepage/"
├─ drizzle/                      SQL migrations
├─ docker/                       entrypoint.sh, healthcheck.mjs
├─ Dockerfile  .dockerignore  docker-compose.yml (local dev: postgres, minio)  docker-compose.prod.yml (local production check)
├─ scripts/
│  ├─ fonts/                     subset-norsal.py, subset-phosphor.py, fetch-readex.mjs
│  ├─ seed/                      extract-reference.ts, reference-content.json, index.ts (insert-if-absent)
│  ├─ parity/                    collect.mjs, compare.mjs, states.mjs, shoot.mjs
│  ├─ tokens/                    extract-reference-tokens.mjs
│  ├─ cloudflare/                setup.ts (dry run by default), verify.ts
│  ├─ check-migrations.mjs       blocks destructive SQL without an approval marker
│  ├─ migrate.mjs                migrations under an advisory lock
│  └─ warmup.mjs                 post-deploy cache warm-up from the sitemap
├─ tailwind.config.ts            single source of truth for design tokens
├─ src/
│  ├─ app/
│  │  ├─ (site)/[locale]/        public root layout, site.css; all public routes (Section 3.2)
│  │  ├─ (admin)/[adminLocale]/admin/   admin root layout (ar|en, rtl|ltr), admin.css
│  │  ├─ api/                    availability, cron/publish, media/upload, health, ready, auth/[...all]
│  │  ├─ sitemap.xml/ sitemaps/[name]/ robots.ts llms.txt/ llms-full.txt/
│  ├─ components/ ui/ layout/ sections/ features/ templates/ prose/ seo/ admin/
│  ├─ styles/ site.css admin.css
│  ├─ motion/
│  ├─ i18n/                      public dictionaries come from the DB; admin dictionaries in code (ar.ts, en.ts)
│  ├─ lib/                       site-url, routes, format, validation, booking-engine, quiz-engine, image-loader, seo
│  ├─ server/                    db, queries, actions, auth, rbac, audit, ratelimit, crypto, media, revalidate, cdn-purge, mail, indexnow
│  ├─ env.ts
│  └─ proxy.ts
└─ tests/ e2e/ parity/ integration/
```

Admin routes: `/admin` redirects to `/{adminLocale}/admin` using the user's saved admin language (default: the `hh-lang` cookie, then Arabic).

### 6.2 Component rules

1. **Visual parity first.** The homepage must look, move and behave like the reference. HTML may change where needed (decision 5); the parity comparator decides.
2. **Original class names stay as unstyled hooks** (`c1-hero__photo`, `c1-pstep`, ...), first in the class list. GSAP, tests and editors use them; the comparator matches elements by them.
3. **No literals** in sections, layout, features, templates (ESLint `react/jsx-no-literals`). All text from the DB (public) or the admin dictionaries (admin).
4. **Server first**; small client islands.
5. **Motion** in `src/motion`, values imported from the Tailwind config.
6. **All URLs** from `lib/routes.ts` and `lib/site-url.ts`.
7. **New components** (pagination, prose, book page intro, technique cards, admin-only pieces excepted) must use only config tokens and the existing type scale; each new public component gets a screenshot review at three widths in both languages.

### 6.3 Styling with Tailwind CSS

#### 6.3.1 Setup
Tailwind 4, `@config "../../tailwind.config.ts"`. `site.css` imports only the theme and utilities layers (no preflight) plus its own base layer. `admin.css` imports full Tailwind with preflight and shadcn variables, loaded only by the admin layout. `tailwind-variants` for component variants, `tailwind-merge` for conflicts.

#### 6.3.2 `tailwind.config.ts` (single source of truth)

| Key | Contents |
|---|---|
| `theme.colors` (replaces defaults) | `teal`, `sand`, `teal-deep`, `teal-ink`, `teal-70`, `teal-50`, `teal-15`, `teal-08`, `sand-soft`, `sand-mist`, `sand-deep`, `sand-60`, `sand-55`, `sand-20`, `sand-07`, `sand-03`, `nav-solid`, `caption-veil`, `struck`, `error`, `error-on-dark`, `sand-hover`, `white`, `wa`, `wa-hover`, `transparent`, `current` (exact values from 1.2) |
| `theme.fontFamily` | `brand: ["Norsal", "Readex Pro", "system-ui", "sans-serif"]` |
| `theme.extend.spacing` | `pad`, `nav` (76px), `scroll-offset` (84px), `section`, `section-philo`, `section-shot`, `section-close`, `foot-gap` (exact clamps) |
| `theme.extend.maxWidth` | `wrap: 1440px` |
| `theme.borderRadius` (replaces defaults) | `none: 0`, `circle: 50%` |
| `theme.boxShadow` (replaces defaults) | `wa-fab`, `field-focus` |
| `theme.extend.transitionTimingFunction` | `brand`, `power3-out`, `expo-out` (`linear()` sampled from GSAP) |
| `theme.extend.transitionDuration` | 200, 300, 400, 500, 600, 800, 900, 1200 |
| `theme.extend.zIndex` | `nav 100`, `fab 120`, `menu 250`, `overlay 300` |
| `theme.extend.keyframes` / `animation` | `spin`, hero entrance keyframes |
| `maxScreens` (custom) | 1180, 1100, 960, 860, 760, 560, 520, 480 |
| `motion` (custom) | GSAP eases and durations |
| `plugins` | Emits `:root` variables; registers `max-*` (largest first) and `ar`/`en` variants |

#### 6.3.3 Base layer
Original global rules ported verbatim: `@font-face`, box-sizing, `:where(*) { word-spacing }`, `[hidden]`, body, img/button/input/a resets, heading/list reset, `:focus-visible`, the language rules, `.sr-only`, booking state rules, `summary` marker, reduced motion.

#### 6.3.4 `lang="ar"`, RTL and breakpoints
- `<html lang="ar" dir="rtl">` or `<html lang="en" dir="ltr">`; never `ar-EG`.
- `ar:` = `html[lang="ar"] &`; `rtl:`/`ltr:` built in; logical utilities (`ps-`, `pe-`, `start-`, `end-`, `border-s`, `text-start`).
- `max-860:` = `@media (max-width: 860px)` (Tailwind's own `max-*` excludes the boundary and is not used), registered largest first.
- `hover:` redefined as plain `&:hover` (`@custom-variant hover (&:hover);`).
- Descendant selectors become arbitrary variants on the anchor element; JS state classes use `group-[.is-open]:` / `[&.is-on]:`; `aria-pressed:`; `group-open:`.
- Pseudo-elements via `before:`/`after:`.

#### 6.3.5 Exactness rules
Arbitrary font sizes only (named sizes also set line-height); named color tokens only (no `/opacity` modifiers); arbitrary properties for `transform`, `box-shadow`, `transition`, `backdrop-filter`, `filter`; individual `translate` only where the original uses it; borders written as the reference's exact shorthand (never `border-solid`); `[align-items:start]` where the reference uses `start`; default spacing only where it equals the original px value; original inline styles kept. Enforced by `eslint-plugin-better-tailwindcss` with a deny list and by the computed-style comparison.

#### 6.3.6 Styling tests
`tokens.test.ts` (config equals reference values), `tailwind-output.test.ts` (no preflight, correct `max-*` media and order, plain `hover`, `ar` selector, exact font names), plus the computed-style comparison.

### 6.4 Responsive behavior
Breakpoints as in the reference; 10 test viewports, one per breakpoint band, plus a boundary sweep (11.2).

---

## 7. Data model

### 7.1 Conventions

- `uuid` v7 keys; `created_at`, `updated_at`, `content_updated_at`.
- `*_translation` tables per `(entity_id, locale)` with their own slug, text, SEO and status.
- JSONB `{ ar, en }` for short section copy, Zod-validated per type.
- Publishing statuses: `draft`, `in_review`, `scheduled`, `published`, `archived`.
- **Every table that holds records has `archived_at` / `archived_by`.** "Delete" in the admin means archive. There is no hard-delete code path in the application (Section 10.1).
- No absolute site URLs stored; internal links are entity references.

### 7.2 ER overview

```mermaid
erDiagram
  USER ||--o{ USER_ROLE : has
  ROLE ||--o{ ROLE_PERMISSION : grants
  USER_ROLE }o--o| CLINIC : "scoped to"
  USER ||--o{ AUDIT_LOG : performs
  PERSON ||--o{ PERSON_TRANSLATION : ""
  PERSON ||--o{ CREDENTIAL : holds
  TECHNIQUE ||--o{ TECHNIQUE_TRANSLATION : ""
  TECHNIQUE ||--o{ TECHNIQUE_HIGHLIGHT : has
  TECHNIQUE ||--o{ TECHNIQUE_RELATION : "related to"
  CLINIC ||--o{ CLINIC_TRANSLATION : ""
  CLINIC ||--o{ CLINIC_HOURS : opens
  CLINIC ||--o{ CLINIC_CLOSURE : closes
  ARTICLE }o--|| PERSON : author
  ARTICLE }o--|| ARTICLE_CATEGORY : in
  ARTICLE ||--o{ ARTICLE_TRANSLATION : ""
  ARTICLE }o--o{ TECHNIQUE : about
  FAQ ||--o{ FAQ_TRANSLATION : ""
  FAQ }o--o| TECHNIQUE : about
  FAQ }o--o| CLINIC : about
  PAGE ||--o{ PAGE_SECTION : contains
  QUIZ_QUESTION ||--o{ QUIZ_OPTION : offers
  QUIZ_RULE ||--o{ QUIZ_RULE_CONDITION : "if"
  QUIZ_RULE }o--|| QUIZ_OUTCOME : "then"
  QUIZ_OUTCOME }o--|| TECHNIQUE : recommends
  BOOKING_REQUEST }o--|| CLINIC : at
  BOOKING_REQUEST ||--o{ BOOKING_STATUS_EVENT : history
  BOOKING_REQUEST ||--o{ BOOKING_NOTE : notes
  MEDIA ||--o{ MEDIA_TRANSLATION : alt
  RESULT_CASE }o--|| CONSENT_RECORD : "backed by"
```

### 7.3 Tables

**Identity, access, audit**
- `user` (username, optional email, name, admin_locale `ar|en`, password_hash, must_change_password, password_changed_at, failed_logins, locked_until, created_by, disabled_at, last_login_at; the old `two_factor_enabled` column stays unused) + `admin_session` (token hash, expiry, revocation; v0.8) + `user_permission` (direct grants, v0.8). Users are disabled, never deleted.
- `permission` is a **code catalog** (stable keys, Section 9.3), mirrored into a read-only table for joins.
- `role` (key, name jsonb `{ar,en}`, description, is_system, archived_at). Seeded roles: Owner (system, cannot be changed), Admin, Editor, Author, Medical reviewer, Clinic staff, Viewer.
- `role_permission` (role_id, permission_key).
- `user_role` (user_id, role_id, clinic_id nullable). `clinic_id` null = all clinics (only grantable by the Owner); set = that clinic only. A user can hold several rows (for example "Clinic staff" for Tanta and Zagazig).
- `audit_log` (actor, action, entity, diff with PII redacted, ip_hash, request_id, created_at). Append-only: trigger blocks UPDATE/DELETE; the app role has no UPDATE/DELETE grant.

**People and site**
- `person` + `person_translation`; `credential` (empty until D-1).
- `setting` (key, value jsonb, Zod-typed): global contacts (`contacts`: `phoneE164`, `whatsappE164`, both nullable; empty means the element is hidden, v0.5), socials (`socials`: `{ name, url }[]`, a social link is shown only when its URL is set), glossary, SEO defaults, booking rules (horizon 60 days, max 10 days, min/max age), analytics ids, verification tags, copyright, disclaimer.
- `ui_string` (key, ar, en).
- `nav_item` (location, sort, label jsonb, target_type `entity|path|anchor`, target_ref).
- `redirect` (from_path, to_path, status, hits).

**Pages and sections**
- `page` + `page_translation`; `page_section` (page_id, type, sort, visible, content jsonb). The homepage is 16 rows in reference order.

**Techniques**
- `technique` (key, brand_name, is_core, intensity, body_contouring, chronic_conditions, sort, hero_media_id, service_type, status, archived_at) + `technique_translation` (slug, name, tag, booking_subtitle, label, lead, summary, description, bullets, best_suited_for, goal, body, audience_text, SEO, reviewed_at, reviewed_by).
- `technique_highlight`, `technique_relation` (`builds_on|sibling`), `technique_condition`.

**Clinics (all contact data editable in the admin, decision 7)**
- `clinic` (key, sort, phone_e164, whatsapp_e164, lat, lng, map_url, map_query, gbp_url, timezone `Africa/Cairo`, status, archived_at) + `clinic_translation` (slug, name, short_name, sub_label, description, address, days_label, hours_label, SEO).
- `clinic_hours` (clinic_id, weekday 0..6, opens_at, closes_at). Seed: Cairo Sat 12:00 to 20:00; Tanta Sun/Mon/Wed 14:00 to 22:00; Zagazig Tue 14:00 to 22:00 (closing times are defaults per T16, editable).
- `clinic_closure` (clinic_id, date, reason jsonb).

**Booking requests (decision 7)**
- `booking_request` (ref unique, clinic_id, technique_key (`shot..tide|advise`), **requested_date** (date only), locale, status enum **`new|contacted|confirmed|cancelled`**, encrypted name/phone/age/conditions, `phone_bidx`, consent_at, consent_version, source (`overlay|book_page|quiz`), utm, ip_hash, assigned_to, archived_at, archived_by). No time column.
- `booking_status_event` (booking_id, from_status, to_status, actor_id, note_enc, created_at): full status history, append-only.
- `booking_note` (booking_id, author_id, body_enc, created_at): staff notes, append-only.
- `health_condition` (key, flags, label jsonb).

**Content**
- `article_category`, `article` (+ translation, `article_technique`, `article_source`), `faq_category`, `faq` (+ translation, `primary_page`), `testimonial`, `result_case`, `video`, `consent_record`, `process_step` (+ translation). All with `archived_at`.

**Quiz (decision 11, simple editor, Section 9.4)**
- `quiz_question` (sort, archived_at) + translation (text).
- `quiz_option` (question_id, sort, archived_at) + label jsonb.
- `quiz_outcome` (technique_id, promise jsonb, why jsonb, archived_at): what the visitor sees for each recommendation.
- `quiz_rule` (priority, outcome_id, match `all|any`, archived_at) + `quiz_rule_condition` (rule_id, question_id, option_ids[]).
- `quiz_setting` (default_outcome_id).
- Seed reproduces the reference rules (1.9) exactly.

**Media and revisions**
- `media` (r2_key, bucket, mime, bytes, width, height, blur_data_url, focal point, is_patient_photo, consent_record_id, checksum, archived_at) + `media_translation`; `media_usage`. Archiving hides media from pickers; **R2 objects are never deleted by the app.**
- `revision` (entity, locale, snapshot, author, created_at): **all revisions kept** (no pruning).

**Phone leads (v0.6, "leave your number")**
- `phone_lead` (phone_enc, phone_bidx, locale, status `new|contacted`, source, page_path, consent_at, consent_version, ip_hash, assigned_to, timestamps, archived_at, archived_by). No DELETE for the app role.
- `phone_lead_status_event` (lead_id, from_status, to_status, actor_id, note_enc, created_at): append-only like `booking_status_event`.
- `newsletter_subscriber`: unused since v0.6, kept until the owner approves dropping it.

**Rate limits**: in memory (no table).

### 7.4 Indexes

| Table | Index |
|---|---|
| `*_translation` | `UNIQUE(entity_id, locale)`, `UNIQUE(locale, slug)` |
| `article_translation` | partial `(locale, published_at DESC) WHERE status='published' AND archived_at IS NULL`; GIN on `search` |
| titles, emails | GIN trigram |
| `faq` | `(category_id, sort)`, `(technique_id)`, `(clinic_id)` |
| `booking_request` | `UNIQUE(ref)`; `(clinic_id, requested_date)`; `(status, created_at DESC)`; `(phone_bidx)`; `(assigned_to, status)` |
| `booking_status_event` | `(booking_id, created_at)` |
| `user_role` | `(user_id)`, `(clinic_id)`; unique `(user_id, role_id, clinic_id)` |
| `audit_log` | `(entity_type, entity_id, created_at DESC)`, `(actor_id, created_at DESC)`, BRIN `created_at` |
| `redirect` | `UNIQUE(from_path)` |
| `media` | `UNIQUE(checksum)` |

### 7.5 Seed

- `extract-reference.ts` parses the reference (parse5 + acorn) into `reference-content.json`.
- `seed/index.ts` is **insert-if-absent only**: it creates missing rows by natural key and **never updates or deletes existing rows**, so running it against a database with real edits changes nothing that exists. A `--report` flag lists what it would insert.
- Reference images are uploaded to R2 (new keys only) and registered as media.
- Samples (reviews, before/after, articles) are seeded as unpublished drafts with `is_sample=true`.
- The Owner account is created from `SEED_OWNER_EMAIL` with a one-time setup link.

### 7.6 Migrations and data preservation

- `drizzle-kit generate` → reviewed SQL in `drizzle/`; applied at container start under an advisory lock.
- **`scripts/check-migrations.mjs` runs in CI and before every migrate**: it fails if a migration contains `DROP TABLE`, `DROP COLUMN`, `DROP SCHEMA`, `TRUNCATE`, `DELETE FROM`, `ALTER COLUMN ... TYPE` (potentially lossy), or `DROP INDEX` on a unique constraint, unless the migration file carries the marker `-- approved-destructive: <owner name> <date> <reason>`. That marker is only added after written owner approval.
- Column changes use expand, migrate, contract: add the new column, backfill, switch reads, and leave the old column in place until the owner approves its removal.
- Before every production migration, the deploy runs a fresh encrypted backup (8.7).

---

## 8. Hosting, deployment, caching and pagination

### 8.1 Topology

```
Visitors ──HTTPS──> Cloudflare (DNS proxied, WAF, edge cache, Image Transformations)
                      │ origin (Full strict TLS)          │ media.{domain} → R2 public bucket
                      ▼                                    ▼
Owner's VPS (Dokploy, Docker Swarm, Traefik)          Cloudflare R2
  ├─ app (Next.js standalone, 1 instance)              buckets: media-public, media-private, backups
  ├─ postgres:17 (internal network only)
  └─ Dokploy schedules (publish cron, nightly backup)
```

VPS specifications and location are not a priority (D-8). No staging environment (decision 1). Local development and the pre-deploy check run the production image with `docker-compose.prod.yml`.

### 8.2 Dockerfile (multi-stage)

1. **deps:** `node:22-bookworm-slim`, `npm ci`.
2. **build:** `npm run build` with `output: "standalone"`. No DB, no secrets and no `SITE_URL` at build time.
3. **runner:** `node:22-bookworm-slim`, non-root user, standalone output + static + `drizzle/` + scripts; `HEALTHCHECK` via `node docker/healthcheck.mjs` (`/api/health`); `ENTRYPOINT docker/entrypoint.sh` → `check-migrations` → `migrate` (advisory lock) → `node server.js`.
4. `.dockerignore` excludes `reference/`, `_legacy/`, `tests/`, `.env*`.

### 8.3 Deploy flow (simple, manual)

1. **CI (GitHub Actions) on every push and PR:** typecheck, lint, unit, integration, production build, Docker image build, Playwright e2e and parity against the locally started image. Must be green.
2. **Dokploy application** connected to `github.com/winkadv/DemoDrHoda` (`main` branch), build type Dockerfile. **Auto-deploy disabled.**
3. **Production deploy = owner-approved manual action:** the owner (or I, after the owner's explicit go-ahead for that specific deploy) clicks "Deploy" in Dokploy or calls the Dokploy deploy API.
4. On start, the container checks migrations (destructive SQL refused without an approval marker), migrates under a lock, then starts. There is no manual backup step: the scheduled backup (8.7) runs on its own.
5. After the container is healthy: `warmup.mjs` crawls the sitemap; the Cloudflare HTML cache is purged.
6. **Rollback:** redeploy the previous commit from Dokploy. Migrations are backward compatible, so the app can roll back without touching the database.

### 8.4 Zero-downtime and health

- Dokploy Swarm settings: `update_config: { parallelism: 1, order: start-first, failure_action: rollback }`, `stop_grace_period: 30s`. Traefik routes to the new container only after its health check passes.
- `/api/health` (process up) for the Docker health check; `/api/ready` (DB reachable, migrations at the expected version) for the deploy check and uptime monitoring.
- During the short overlap of two containers, each has its own in-process cache; edits made during those seconds may show on one container only until the old one stops. Acceptable at this stage; the Valkey shared cache removes it (scaling path).
- Docker log rotation; disk-space alert.

### 8.5 Environment, secrets and `SITE_URL`

- `src/env.ts` validates all variables at boot.
- `SITE_URL` is the only domain source (canonicals, hreflang, sitemaps, OG, JSON-LD, RSS, llms.txt, robots, IndexNow, CSP, Server Action origins, Better Auth). `MEDIA_URL` defaults to `https://media.{host}`. Changing the domain = update `SITE_URL` in Dokploy, redeploy, purge. A CI test blocks hardcoded domains.
- Secrets live only in Dokploy's application environment (runtime), never in the image or repo. `.env.example` documents each one. gitleaks in pre-commit and CI.

| Variable | Purpose | Scope |
|---|---|---|
| `DATABASE_URL` | App DB role `app_rw` | Runtime |
| `MIGRATOR_DATABASE_URL` | DB role `app_migrator` (DDL) | Container start only |
| `AUTH_SECRET` | Better Auth | Runtime |
| `PII_ENC_KEYS`, `PII_BIDX_KEY` | Health data encryption | Runtime |
| `CRON_SECRET` | Publish cron endpoint | Runtime + Dokploy schedule |
| `R2_ACCOUNT_ID`, `R2_MEDIA_ACCESS_KEY_ID`, `R2_MEDIA_SECRET` | Read/write `media-public` and `media-private` only | Runtime |
| `R2_BACKUP_ACCESS_KEY_ID`, `R2_BACKUP_SECRET` | Write to `backups` only | Backup job |
| `BACKUP_AGE_PUBLIC_KEY` | Backup encryption (private key kept offline by the owner) | Backup job |
| `CF_ZONE_ID`, `CF_PURGE_TOKEN` | Cache purge only | Runtime |
| `CF_SETUP_TOKEN` | Setup script only, revocable after setup | Never in the app runtime |
| `INDEXNOW_KEY`, `SENTRY_DSN` | IndexNow, errors | Runtime |

### 8.6 Media: R2 + Image Transformations

Chosen over Cloudflare Images for S3 portability, a private bucket for patient photos and consent documents, backups in the same system, zero egress fees, on-demand widths matching `next/image`, and zero image CPU on the VPS. Upload: validate → `sharp` re-encode (strip EXIF/GPS) → R2 with a content-hash key → `media` row. Delivery: `{MEDIA_URL}/cdn-cgi/image/width=..,quality=..,format=auto/{key}`. Fallback: the built-in `next/image` optimizer on the VPS (config switch).

### 8.7 PostgreSQL backups

- **One automatic schedule (v0.4):** Dokploy's built-in PostgreSQL backup to the R2 `backups` bucket, configured once (daily), unlimited retention. No manual action, no pre-deploy step. Patient fields are encrypted at the application level and the keys never enter the database, so backups contain ciphertext only.
- **No automatic deletion of backups** (decision 8). Storage growth is reported on the admin dashboard; pruning old backups requires owner approval.
- Restore drill: a weekly CI job (or on demand) restores the latest dump into a throwaway container and verifies row counts and migration version. Full manual drill before launch.
- Point-in-time recovery (WAL-G) is deferred (D-7).

### 8.8 Cloudflare automation

`scripts/cloudflare/setup.ts` (TypeScript, Cloudflare API v4, idempotent):
- **Dry run by default**: prints every change it would make. `--apply` makes the changes. Running with `--apply` against the production zone is an approval gate (15.4).
- Reads only environment variables; no credentials in code or config files. Reads `SITE_URL` for the hostname.
- Configures:
  - Zone settings: SSL Full (strict), Always Use HTTPS, HTTP/3, Brotli on; Rocket Loader, Email Obfuscation, Automatic Platform Optimization, Polish, Mirage off; "Block AI bots" and managed robots.txt off.
  - Cache rules: (1) bypass `/`, `/admin*`, `/api/*`, and requests with the session or draft-mode cookie; (2) `/_next/static/*` and `/fonts/*` cached 1 year; (3) `/ar*` and `/en*` cached with "respect origin" (fallback 7 days), browser TTL 0, query string left out of the cache key (v0.10: no public page renders from it, so tracking links share the purgeable entry); RSC requests (`?_rsc=`) bypass the edge (v0.10: their URLs cannot be purged by URL); (4) sitemaps, robots, llms, feeds 1 hour; (5) `media.` 1 year.
  - WAF rate-limiting rule on POST to `/ar/*` and `/en/*` (20 per minute per IP).
  - R2 buckets `media-public`, `media-private`, `backups` (created if missing, never deleted), custom domain `media.{host}` on `media-public`, Image Transformations enabled for the zone.
  - Origin CA certificate creation is optional (`--origin-cert`); the certificate is printed once for installation in Dokploy/Traefik.
- `scripts/cloudflare/verify.ts` checks the live configuration against the expected one (read-only); run in CI weekly once credentials exist.

**Least-privilege tokens (created by the owner in the Cloudflare dashboard; the runbook lists exact permissions):**

| Token | Permissions | Used by | Lifetime |
|---|---|---|---|
| `CF_SETUP_TOKEN` | Zone: Zone Settings Edit, Cache Rules Edit, Zone WAF Edit, DNS Edit (for `media.`), SSL and Certificates Edit (optional); Account: Workers R2 Storage Edit; restricted to this zone and account | `setup.ts` only | Revoke after setup |
| `CF_PURGE_TOKEN` | Zone: Cache Purge only, this zone only | App runtime | Long-lived, rotated yearly |
| R2 media key | Object Read and Write on `media-public`, `media-private` only | App runtime | Rotated yearly |
| R2 backup key | Object Write on `backups` only (no read, no delete) | Backup job | Rotated yearly |
| `CF_READ_TOKEN` (optional) | Zone: Zone Settings Read, Cache Rules Read | `verify.ts` | Long-lived |

**Origin lock:** VPS firewall accepts 80/443 only from Cloudflare IP ranges; the app trusts `CF-Connecting-IP` only from those ranges. Documented in the runbook; applied by the owner (server access is the owner's).

**Purging:** after every content change, origin tags are invalidated first, then the affected URLs (both locales) are purged by URL (works on every plan), then IndexNow is pinged. On every deploy, all HTML paths are purged after warm-up.

### 8.9 Next.js caching

| Layer | Mechanism |
|---|---|
| Data | `unstable_cache` read models (`src/server/content/cached.ts`) with tags from `lib/cache-tags.ts` and a one-day safety net (v0.4, classic ISR) |
| Page | Runtime-static, cached after first render |
| Storage | Next.js default (in-process, single instance) |
| Invalidation | Admin actions call `updateTag()` for every affected tag, then purge Cloudflare |
| Safety net | `cacheLife('days')` on list pages |
| Preview | `draftMode()`; Cloudflare bypasses the draft cookie |
| Scheduled jobs | Dokploy schedules: publish cron every minute, nightly backup. **No deletion or cleanup jobs.** |
| Scaling path (deferred, D-7) | Valkey cache handler shared by all instances |

Tag taxonomy and the tag-to-URL dependency graph as in v0.2 (`server/revalidate/graph.ts`, unit tested).

### 8.10 Pagination

Public lists: offset pagination with page numbers in the path, size 12, self-canonical per language, `/page/1` → 301, out-of-range → 404, real links plus `rel=prev/next`. Homepage journal filter stays client-side. Admin: offset with counts for content; keyset for bookings, audit log, newsletter.

---

## 9. Admin dashboard

### 9.1 Bilingual admin (decision 11)

- Admin UI in **English and Arabic**: `/{adminLocale}/admin` with `adminLocale ∈ {ar, en}`, `<html lang dir>` per locale, Tailwind logical utilities so shadcn components mirror correctly in RTL.
- Admin strings in typed dictionaries (`src/i18n/admin/ar.ts`, `en.ts`); a test fails if a key is missing in either.
- Each user has a saved admin language; a switch in the top bar changes it.
- Content editing shows Arabic and English side by side regardless of the UI language. Arabic fields are `dir="rtl"`, English `dir="ltr"`; mixed text uses `dir="auto"` per block.
- Dates shown in Africa/Cairo time, digits per UI locale.

### 9.2 Modules

| Module | Filters | Notable features |
|---|---|---|
| Dashboard | n/a | New booking requests per clinic (only clinics the user may see), drafts in review, SEO issues, last backup status and storage size |
| Booking requests | clinic, status, requested date range, technique, source, assignee | Statuses **New, Contacted, Confirmed, Cancelled** with history and notes; assign to staff; click-to-call; **WhatsApp button for staff (v0.6): opens `wa.me/<patient digits>` with a prefilled message with the booking details in the patient's site language, from an editable template**; decrypted PII only with permission; CSV export (permission, audited). No delete; archive requires a dedicated permission. |
| Clinics and contacts | status | **Name, address, branch location (map pin, lat/lng), map link, Google Business Profile link, phone and WhatsApp per clinic**, opening hours per weekday, closures; NAP consistency check |
| Global contacts and socials | n/a | Site-wide WhatsApp and phone, Instagram, Facebook, TikTok, YouTube. Saved through `saveContacts` (Phase 4: Zod, E.164 normalization, `settings` invalidation); empty fields hide the matching buttons and links site-wide |
| Articles, categories | status, locale, category, author, technique, dates, missing translation | Tiptap, key takeaways, sources, schedule, side-by-side AR/EN, SEO preview, revisions |
| FAQs | category, technique, clinic, status | Primary page selector |
| Elite techniques | status | Compare attributes, highlights, relations, audience conditions, answer-first summary, reserved slug check |
| Quiz | n/a | Simple editor (9.4) |
| Pages and sections | page | Per-type forms, visibility, live preview |
| Testimonials, Results, Videos | technique, clinic, consent | Consent required to publish |
| Process steps | n/a | |
| Media library | type, used/unused, patient photo, missing alt | Upload to R2, alt per locale, focal point, usage; archive instead of delete |
| Phone leads (v0.6) | status, date, locale | Number decrypted only with permission; call and WhatsApp buttons for staff (prefilled message in the lead's language); status New, Contacted with append-only history and notes; export with permission. No delete |
| Redirects, Navigation, UI strings, Settings | | |
| Users | role, clinic, disabled | Create with one-time password, assign roles and direct permissions per clinic, deactivate, reset password (revokes sessions) |
| Roles and permissions | n/a | Owner edits roles as permission checklists (9.3) |
| Audit log | actor, entity, action, date | Read-only |
| SEO health | issue type | Lengths, duplicates, missing alt, missing translations, orphans |

### 9.3 Staff accounts, roles and permissions (decision 11, redesigned in v0.7)

**Audit (v0.7) of what exists:** the tables `user`, `role`, `permission` (mirror of the code catalog), `role_permission`, `user_role` (with optional clinic scope) and `audit_log` (append-only) exist and the 7 default roles are seeded; there is no sign-in, no session, no admin page and no authorization function yet; the only protected endpoint is `/api/revalidate` (shared secret). Phase 6a builds on these tables and on Better Auth as planned; there is one authorization system, in `src/server/rbac`.

**Accounts (no email anywhere)**
- Accounts are created in the dashboard by a user with `user.create`: display name, **username** (the sign-in name; an email address is optional and never used for delivery), admin language, roles and optional direct permissions. The account starts **without any access** unless roles or permissions are chosen (least privilege).
- **Initial password:** the system generates a random one-time password (20 characters) and shows it **once** to the admin who created the account, to hand over in person or by phone. Only its hash is stored; it is never logged. The account is flagged `must_change_password`: the first sign-in allows nothing except setting a new password (min 12 characters, not the temporary one, checked against known-breached passwords where the network allows).
- **Password reset:** staff cannot reset their own password by email (there is none). A user with `user.reset_password` presses "Reset password" on the account: a new one-time password is shown once, all of that account's sessions are revoked, `must_change_password` is set, and the action is audited. A user cannot reset an account with more permissions than their own; only the Owner resets an admin.
- **Owner:** the first Owner is created at deploy with `npm run owner:create -- --username <name>` (prints a one-time password once, refuses if an Owner exists). If the Owner loses access, `npm run owner:reset` on the server does the same reset. Both commands run only on the server and are audited.
- **Deactivate / reactivate:** sets or clears `disabled_at`; sessions are revoked immediately; accounts are never deleted (plan 10.1).
- **Sign-in protection:** lockout after 5 failures for 15 minutes per account and per IP; no 2FA (v0.8 owner decision).

**Permissions: per admin page, per action**

Every admin page is a module with separate actions. "Delete" always means archive (nothing is hard-deleted).

| Module (admin page) | Actions | Data-level rules |
|---|---|---|
| Bookings | `booking.view`, `booking.view_pii`, `booking.edit` (status, assignment), `booking.add_note`, `booking.whatsapp`, `booking.export`, `booking.delete` | Clinic-scoped: only rows of the clinics in the user's scope; name, phone, age and conditions decrypted only with `booking.view_pii` |
| Phone leads | `lead.view`, `lead.view_pii`, `lead.edit`, `lead.add_note`, `lead.whatsapp`, `lead.export`, `lead.delete` | Separate from bookings: booking permissions never grant lead access, and the reverse |
| Clinics | `clinic.view`, `clinic.create`, `clinic.edit`, `clinic.edit_contacts`, `clinic.edit_hours`, `clinic.delete` | Clinic-scoped |
| Global contacts and settings | `settings.view`, `settings.edit` | |
| Articles, FAQs, techniques, testimonials, results, videos, process, pages, quiz | `<module>.view`, `.create`, `.edit`, `.delete`, `.publish` (articles also `.edit_own`) | Authors edit only their own drafts with `.edit_own` |
| Media | `media.view`, `media.create`, `media.edit`, `media.delete`, `media.view_private` | Patient photos and consent documents only with `media.view_private` |
| Navigation, UI strings, redirects | `nav.*`, `ui_strings.*`, `redirects.*` (view, create, edit, delete) | |
| SEO health | `seo.view` | |
| Users | `user.view`, `user.create`, `user.edit`, `user.deactivate`, `user.reset_password` | Cannot grant a permission or scope the granting user does not hold; only the Owner grants all-clinic scope |
| Roles | `role.view`, `role.create`, `role.edit`, `role.delete` | System roles (Owner) cannot be edited |
| Audit log | `audit.view` | Read-only |
| Dashboard home | `dashboard.view` | Widgets show only what the user's other permissions allow |

**Model:** permissions are fixed keys in code (mirrored to the `permission` table). Roles are named sets of permissions, editable with `role.*`. A user's effective permissions are the union of their roles (`user_role`, each optionally limited to one clinic) and their **direct grants** (new table `user_permission`, also optionally clinic-scoped). There are no "deny" rules. Default roles (editable, never granted automatically): Owner (everything, system), Admin, Editor, Author, Medical reviewer, Clinic staff (bookings of their clinic, no leads), Lead handler (leads only), Viewer.

**Enforcement (server-side, defence in depth):**
1. `requireUser()` and `authorize(permission, { clinicId })` in `src/server/rbac`: every admin page (at the module layout and the page), every server action and every route handler calls them first. A signed-in user without the permission gets **404 Not Found** (`notFound()` in pages, a plain 404 response in route handlers and actions). A visitor without a session gets 404 on every admin URL except the sign-in page, so admin pages are not discoverable.
2. Data-layer functions for protected data take the authorized principal as an argument and filter by it (clinic scope, PII decryption only with `*.view_pii`). A URL or API call asking for another clinic's row returns 404, because the query cannot see it.
3. Navigation is built from the same permission set (items without `view` are not rendered), but hiding is only cosmetic; points 1 and 2 are what protect.
4. Every change to accounts, roles, permissions and scopes is written to the append-only audit log. Role or permission changes revoke the affected sessions.
5. Tests: a static test fails the build if an admin route, page or action lacks `authorize`; an integration matrix checks every permission x role x clinic; Playwright logs in as each default role and requests every admin URL and API directly, expecting 404 where not allowed.

### 9.4 Quiz editor (simple)

One page with three panels:

1. **Questions:** a list of cards. Each card has the question text (AR and EN side by side) and its answers (AR and EN), with add, reorder (drag) and archive. Archived questions and answers stay in the DB and in old analytics.
2. **Outcomes:** one card per possible result. Pick the technique; edit the promise line and the "why" line (AR and EN). The result title is the technique's name, so it stays consistent.
3. **Rules:** an ordered list read top to bottom, in plain language:
   *"If* [question ▾] *is* [answer(s) ▾] [+ add condition, joined by AND / OR] *then recommend* [outcome ▾]". The first matching rule wins; a fixed last line says *"Otherwise recommend* [outcome ▾]".

Plus a **Test panel**: pick answers and see which rule fires, and a "Check all combinations" button that shows a table of every answer combination and its result (48 with the seed questions), highlighting combinations that only reach the default. Validation stops publishing if a rule references an archived question or answer. Changes are saved as a draft and published with `quiz.publish`; the previous version stays in revisions.

### 9.5 Editorial workflow

Statuses, medical review, scheduling (Dokploy cron → `/api/cron/publish`), slugs with automatic redirects, SEO preview, revisions (all kept), draft preview. Archive instead of delete everywhere.

---

## 10. Security and data preservation

### 10.1 Data preservation (decision 8, critical)

| Rule | How it is enforced |
|---|---|
| No permanent deletion of patient records, booking requests, health information or any existing data without explicit owner approval | No hard-delete code paths: admin "delete" = archive (`archived_at`, `archived_by`, audited). The DB role `app_rw` has **no `DELETE` and no `TRUNCATE` privilege** on any table. Only `app_migrator` has DDL, and destructive SQL is blocked by `check-migrations.mjs` without an approval marker (7.6). |
| No automatic deletion, expiry or cleanup jobs | None exist. No retention purge, no session-row cleanup, no revision pruning, no backup expiry, no orphan-media cleanup. Expired sessions simply stop working (they are checked by expiry time) and stay in the table. |
| Booking status history preserved | `booking_status_event` and `booking_note` are append-only (trigger + grants). |
| Uploaded assets preserved | R2 objects are never deleted by the app; the media key used at runtime cannot delete in practice because the app has no delete code path; the backup key has no delete permission. |
| Existing repo files preserved | Legacy folders are moved into `_legacy/`, never deleted. Originals (`atelier.html`, `index.html`, `assets/`, `pics/`, `fonts/`) stay in place. |
| Seed never overwrites | Insert-if-absent only (7.5). |
| Backups | One automatic scheduled backup to R2 (8.7), never deleted automatically. |

If a deletion is ever genuinely needed (for example a legal request), it is executed manually by the owner, or by me only after written approval for that specific action, after a fresh backup, and recorded in the audit log.

### 10.2 Security controls

| Concern | Measure |
|---|---|
| Authentication | First-party module with **username** + password (no email delivery, no 2FA, v0.8); accounts created by authorized staff with one-time temporary passwords and forced change at first sign-in (9.3); passwords min 12 chars, not the temporary one, not a common password |
| Hashing | Argon2id (`m=19 MiB, t=2, p=1`) |
| Sessions | DB sessions (token hash only), HttpOnly, SameSite=Lax, Secure on https. **Inactivity timeout 24 hours, absolute lifetime 7 days** (owner decision v0.8.1): every authenticated dashboard request slides the 24-hour window (written at most once a minute), the 7-day limit from sign-in never moves, the cookie lives 7 days. Revoked at once on sign-out, password reset, deactivation and role or permission change |
| Authorization | Per-page view/create/edit/delete permissions, roles plus direct grants, clinic and PII scopes, enforced in pages, actions, route handlers and queries; unauthorized = 404 (9.3) |
| CSRF | Server Action origin check + `allowedOrigins` from `SITE_URL`; route handlers check Origin + custom header |
| Rate limiting | In-process sliding windows: login 5 failures / 15 min per (email, IP); booking 5/hour per IP and 3/day per phone; phone leads 5/hour per IP and 3/day per number; availability 60/min per IP. Cloudflare WAF rule as outer layer. Real IP from `CF-Connecting-IP` only from Cloudflare ranges. |
| Bot protection | Honeypot + minimum fill time; Turnstile (invisible) only if abuse appears |
| Validation | Zod `.strict()` everywhere, length caps, E.164 phones, Arabic digit normalization |
| SQL injection | Drizzle parameters only; `sql.raw` banned by lint |
| XSS | React escaping; JSON rich text with whitelisted renderer; link scheme allowlist; escaped JSON-LD |
| Uploads | JPEG/PNG/WebP/AVIF (+ PDF consent documents to the private bucket); magic bytes; 15 MB cap; sharp re-encode; content-hash keys; private bucket with short-lived presigned URLs |
| Health data | AES-256-GCM application-level encryption (name, phone, age, conditions, notes) with key ids for rotation; HMAC blind index for phone search; keys only in Dokploy secrets; never logged; kept indefinitely unless the owner decides otherwise (Egypt PDPL 151/2020 treats health data as sensitive) |
| Headers | HSTS, nosniff, Referrer-Policy, Permissions-Policy, COOP, `frame-ancestors 'self'` |
| CSP | Admin: nonce-based. Public (cached pages): `script-src 'self'` + hashes if Next SRI is stable, else `'unsafe-inline'` for scripts only; hosts from env; documented trade-off |
| Secrets | Runtime env only, scoped tokens (8.5, 8.8), gitleaks |
| Supply chain | `npm audit` + OSV-Scanner (fail on high), Renovate, pinned Actions, Trivy image scan |
| Monitoring | pino logs with PII redaction, Sentry with scrubbing, uptime check on `/api/ready` |

---

## 11. Testing strategy and the parity method

### 11.1 Per-phase checks (always)

Every phase ends with: `npm run typecheck`, `npm run lint`, `npm run test` (unit), `npm run test:integration`, `npm run build` (production), Docker image build where applicable, plus that phase's Playwright MCP scenarios. CI runs the same on every push.

### 11.2 Viewports

| # | Band | Viewport |
|---|---|---|
| V1 | ≤ 480 | 375 x 812 |
| V2 | 481 to 520 | 500 x 900 |
| V3 | 521 to 560 | 540 x 960 |
| V4 | 561 to 760 | 720 x 1024 |
| V5 | 761 to 860 | 820 x 1180 |
| V6 | 861 to 960 | 900 x 1000 |
| V7 | 961 to 1100 | 1024 x 768 |
| V8 | 1101 to 1180 | 1150 x 800 |
| V9 | 1181 to 1440 | 1280 x 800 |
| V10 | > 1440 | 1920 x 1080 |

Plus a boundary sweep at 480/481, 520/521, 560/561, 760/761, 860/861, 960/961, 1100/1101, 1180/1181. Setup: reduced motion, fixed clock `2026-10-14T10:00:00+02:00`, fonts ready, full scroll pass, language via `localStorage` (oracle) or URL (app).

### 11.3 Computed-style comparison

1. **Matching (updated for decision 5):** elements are matched by their **original class hook** plus its occurrence index (for example the 3rd `.c1-pstep`). Elements without a class are matched by their path relative to the nearest classed ancestor. Elements that exist only in the app (skip link, JSON-LD scripts, `main` wrapper) or only in the reference (time chips) are listed in `tests/parity/structure-map.json` with a reason.
2. **Compared:** bounding box and all standard computed longhands for the element, `::before` and `::after`; the reference's own custom properties; not Tailwind's `--tw-*`.
3. **Tolerances:** boxes ±0.5 px; numbers 0.01 px; colors exact; everything else exact. Exceptions only via `tests/parity/allowlist.json` (element, property, reason, approver).
4. **States S1 to S35** at all 10 viewports in both languages (default, scrolled nav, mobile menu, each accordion row, each quiz question and result, booking steps and error and success, journal filters, FAQ open, slider at 20/80, newsletter error/success, WA FAB, process step, hover and focus states).
5. **Approved deviations:** booking step 3 (date only), step 5 summary (no time), and the header menu link targets differ by decision. Their states are compared against **approved baselines** captured from the app after the owner's screenshot review, not against the reference. Everything else is compared against the reference.

### 11.4 Screenshot diff
Same states; ≤ 0.1% differing pixels per screenshot, no diff cluster over 24 x 24 px; image regions ≤ 1%.

### 11.5 Motion parity
Pause and seek animations at t = 0.3, 0.9, 1.5, 2.6 s; compare animated elements (computed) and hero screenshots (≤ 1%).

### 11.6 Playwright MCP conventions
Scenario ids `P{phase}-{nn}`; gate rule: zero console errors, failed requests and CSP violations; reports in `tests/reports/phase-{n}/`.

---

## 12. Phases

### Phase 0: Reference baseline

**Goal:** freeze the oracle and capture baselines.

**Tasks**
- [ ] Copy `atelier.html`, `assets/`, `pics/`, `fonts/` into `reference/` (originals untouched).
- [ ] Minimal tooling `package.json` with Playwright and pixelmatch (becomes the app's `package.json` in Phase 1).
- [ ] `scripts/parity/collect.mjs` (computed styles + boxes, pseudo-elements, class-hook matching keys), `compare.mjs`, `states.mjs`, `shoot.mjs`.
- [ ] `scripts/tokens/extract-reference-tokens.mjs` → `tests/parity/reference-tokens.json`.
- [ ] Capture baselines (S1 first for all 10 viewports x 2 languages; remaining states captured as their app counterparts are built).

**Files:** `reference/**`, `package.json`, `scripts/parity/**`, `scripts/tokens/**`, `tests/parity/**`
**Definition of Done:** reference self-comparison returns zero differences three runs in a row; tokens JSON extracted.

**Testing gate**
- Unit: `collect.test.mjs` (a 1 px move, a 1-unit color change and an `::after` width change are each detected; stable across runs).
- Playwright MCP: **P0-01** reference at 1280x800 EN, zero console errors; **P0-02** AR (`dir=rtl`, H1 "وزن أقل،"); **P0-03** self-comparison of S1 at all viewports and both languages, zero differences.

**Risks:** non-determinism (reduced motion, fonts-ready, fixed clock, three-run check).

---

### Phase 1: Foundation

**Goal:** Next.js app with tooling, Tailwind tokens proven against the reference, locale routing with the remembered language, Docker image, CI, Cloudflare setup script (dry run).

**Tasks**
- [ ] Move legacy gitignored folders into `_legacy/` (no deletion); update `.gitignore`.
- [ ] Next.js (pinned) + TypeScript strict + ESLint (no-literals, `sql.raw` ban, Tailwind deny list) + Prettier + Husky + gitleaks; npm scripts `typecheck`, `lint`, `test`, `test:integration`, `build`.
- [ ] `src/env.ts`, `lib/site-url.ts`.
- [ ] `tailwind.config.ts` + plugin; `site.css` (no preflight, base layer, hover variant); `admin.css`.
- [ ] Fonts and icon subsets; manual `@font-face`.
- [ ] `(site)/[locale]/layout.tsx`; `proxy.ts` (`/` → cookie, Accept-Language, Arabic).
- [ ] Parity spike `/{locale}/__parity` (only with `PARITY_SPIKE=1`; removed in Phase 3).
- [ ] Verify Next 16 API names and runtime-only rendering of DB pages.
- [ ] `Dockerfile`, `docker/entrypoint.sh`, `healthcheck.mjs`, `docker-compose.yml`, `docker-compose.prod.yml`; `/api/health`, `/api/ready`.
- [ ] GitHub Actions CI (no deploy step).
- [ ] `scripts/cloudflare/setup.ts` + `verify.ts` (dry run tested against a mocked API; `--apply` only with owner approval).
- [ ] `docs/RUNBOOK.md`: Dokploy app setup (Git source, Dockerfile, auto-deploy off, Swarm update settings), Postgres service, env variables, Cloudflare token creation steps.

**Definition of Done:** spike passes the computed-style comparison (S1, 10 viewports, both languages, boundary sweep) and screenshot diff; all per-phase checks green; production image runs locally via `docker-compose.prod.yml` and reports ready.

**Testing gate**
- Unit: `env.test.ts`; `site-url.test.ts` (two domains); `negotiateLocale.test.ts` (**cookie `hh-lang=en` wins over `Accept-Language: ar`**; invalid cookie ignored; `ar-EG,ar` → `ar`; `en-US` → `en`; `fr-FR` → `ar`; empty → `ar`); `digits.test.ts`; `tokens.test.ts`; `tailwind-output.test.ts`; `fonts.test.ts`; `no-hardcoded-domain.test.ts`; `cloudflare-setup.test.ts` (dry run against a mocked API produces the expected change list; running twice produces no changes the second time; refuses `--apply` without `CF_SETUP_TOKEN`; never prints secrets).
- Playwright MCP:
  - **P1-01** `/` with `Accept-Language: ar-EG` → 307 `/ar`; `en-US` → `/en`; `de-DE` → `/ar`; with cookie `hh-lang=en` and `Accept-Language: ar` → `/en`; headers `Vary: Cookie, Accept-Language`, `Cache-Control: private, no-store`.
  - **P1-02** Spike computed-style comparison (S1, all viewports, boundary sweep, both languages).
  - **P1-03** Spike screenshot diff.
  - **P1-04** Network: no Google Fonts, unpkg or jsDelivr requests; Arabic font not requested on EN.
  - **P1-05** Computed `font-family` exactly `Norsal, "Readex Pro", system-ui, sans-serif`; icons render.
  - **P1-06** Local production container: `/api/health` and `/api/ready` → 200.

**Risks:** a Tailwind rule that cannot match exactly (found in the spike; scoped base-layer fallback, allowlisted with a reason).

---

### Phase 2: Database and schema

**Goal:** schema, safe migrations, insert-only seed, query layer, engines, RBAC tables, backups script.

**Tasks**
- [ ] Drizzle schema (7.3) including `archived_at` everywhere, roles/permissions/user_role with clinic scope, booking status history, quiz tables.
- [ ] DB roles: `app_rw` (no DELETE/TRUNCATE), `app_migrator`; append-only triggers.
- [ ] `check-migrations.mjs`, `migrate.mjs`.
- [ ] `extract-reference.ts`, insert-if-absent seed (with `--report`), media upload to R2 (MinIO locally).
- [ ] Queries with cache tags; revalidation graph.
- [ ] `booking-engine` (date-only availability, all-day ICS, WhatsApp text), `quiz-engine` (rules, conditions, default outcome), validation, crypto, image loader, permission catalog.
- [ ] Restore verification script (the backups themselves are Dokploy's scheduled job, 8.7).

**Definition of Done:** fresh DB migrates and seeds; a second seed run inserts nothing and changes nothing; all reference strings and images present; per-phase checks green.

**Testing gate**
- Unit:
  - `quiz-engine.test.ts`: the seeded rules give the same result as the original code for all 48 combinations; a rule with `any` and one with `all` evaluate correctly; the default outcome applies when nothing matches; a rule pointing to an archived option is reported invalid.
  - `booking-engine.days.test.ts`: for 400 consecutive dates, days equal the original clinic weekday logic (10 days within 60); closures removed; no time output anywhere.
  - `ics.test.ts`: `DTSTART;VALUE=DATE:20261017`, `STATUS:TENTATIVE`, summary "Appointment request" (localized), UID = ref.
  - `validation.test.ts`, `crypto.test.ts`, `cache-tags.test.ts`, `revalidate-graph.test.ts`, `image-loader.test.ts`.
  - `check-migrations.test.ts`: migrations with `DROP COLUMN`, `TRUNCATE`, `DELETE FROM` or `ALTER COLUMN ... TYPE` fail without the marker and pass with it; an additive migration passes.
  - `permissions.test.ts`: every permission key used in code exists in the catalog; seeded roles grant exactly the documented sets.
- Integration:
  - Migrations apply; `drizzle-kit check` clean; two concurrent starts migrate once.
  - **`app_rw` DELETE and TRUNCATE on `booking_request`, `booking_status_event`, `audit_log`, `media`, `article` all fail with a permission error.**
  - Seed: counts correct (5 techniques, 3 clinics, 7 FAQs, 5 process steps, 5 questions, 5 outcomes, 7 conditions, 16 home sections, 7 roles); **seed run against a DB where a technique tag was edited leaves the edit untouched and reports 0 inserts**.
  - `reference-strings.test.ts`: zero missing strings.
  - Backup: dump, encrypt, upload to MinIO, download, decrypt, restore, compare counts.
- Playwright MCP: **P2-01** `/api/ready` reports db ok and the migration id; **P2-02** `/api/availability?clinic=cairo` (fixed clock) → 10 Saturdays from 2026-10-17, **no times**; invalid clinic → 400.

**Risks:** Arabic text search config (fallback to `simple` + normalization).

---

### Phase 3: Components, homepage and templates

**Goal:** homepage from Tailwind components and DB content, matching the reference except the approved deviations; inner page templates built from the homepage design.

**Tasks**
- [ ] UI primitives, layout (semantic structure per T3, skip link, menu links to pages), sections 1 to 13, client islands, motion.
- [ ] Booking overlay with **date-only step 3**, summary without time, all-day ICS.
- [ ] Language switcher sets `hh-lang` and keeps `scrollY`.
- [ ] Templates: techniques index, technique, clinic, about, journal, article, book page, FAQ, legal, pagination. JSON-LD breadcrumbs only.
- [ ] Owner screenshot review of the approved deviations and the templates; approved baselines captured.
- [ ] Remove the parity spike.

**Definition of Done:** computed-style and screenshot comparisons pass for all states (reference baselines, or approved baselines for the deviations) at 10 viewports in both languages; motion parity passes; templates reviewed; per-phase checks green.

**Testing gate**
- Unit (RTL): `Lang`, `Button` variants, `Accordion`, `Quiz` (with DB-shaped rules), `booking-reducer` (step 3 requires `date` only; selecting a clinic clears the date; entry logic 1/2/3; health step rules), `JournalFilter`, `BeforeAfter`, `Newsletter`, `LangSwitch` (sets cookie, `scroll:false`), `Nav` (menu items point to dedicated pages), lint (no literals, Tailwind deny list).
- Playwright MCP:
  - **P3-01** Homepage computed-style matrix, all states, 10 viewports, both languages.
  - **P3-02** Screenshot matrix; **P3-03** boundary sweep.
  - **P3-04** Nav solid at 81 px.
  - **P3-05** Header links: "About" → `/ar/about`, "The Elite method" → `/ar/techniques`, "Results" → `/ar/results`, "Journal" → `/ar/journal`, "Clinics" → `/ar/clinics`; mobile menu adds quiz and process pages; menu closes on navigation.
  - **P3-06** Language memory: on `/ar` scroll to clinics, switch to EN → `/en`, same `scrollY`, cookie `hh-lang=en`; then open `/` → 307 to `/en`.
  - **P3-07** Quiz: the five answer paths give the five outcomes; "Book for ..." opens step 1 with the technique.
  - **P3-08** Booking: clinic → technique → **day only** (no time grid in the DOM) → health → contact → success; summary shows the date; ICS is all-day; both languages; 375 and 1280.
  - **P3-09** Booking validation messages, hints, Escape, focus return.
  - **P3-10** Clinic "Choose this clinic" → step 2 with the clinic.
  - **P3-11** Hover and focus states, both directions.
  - **P3-12** Process tracking; **P3-13** motion parity; **P3-14** reduced motion.
  - **P3-15** Templates at V1, V5, V9, both languages: no horizontal scroll, no text overlap, only config tokens used (a script checks every computed color and font-family against the token set); **no visible breadcrumb element**, `BreadcrumbList` present in JSON-LD.
  - **P3-16** Gate rule on `/ar` and `/en`.

**Risks:** hydration flashes (CSS hero, GSAP initial states); template styling drifting from the design system (token check in P3-15).

---

### Phase 4: Public routes and server actions

**Goal:** all routes in both languages, technique linking, pagination, redirects, real booking requests and phone leads (v0.6).

**Tasks**
- [ ] All routes (3.2) including the indexable `/book` page.
- [ ] `/about`, `/process`, `/results` (+ `/results/page/[n]`) in both languages, rendering the homepage section components from the same rows; "See all results" links to `/results` (v0.5).
- [ ] Contacts and socials from the `setting` table everywhere (nav, footer, closing, WhatsApp button, booking confirmation, JSON-LD, calendar file); hidden while empty; `saveContacts` data function with validation and invalidation for the Phase 6 editor (v0.5).
- [ ] Alternate-URL resolution, redirects, localized 404 and error pages.
- [ ] Technique internal links (3.4).
- [ ] `createBookingRequest`: Zod, honeypot, rate limits, encryption, unique `HH-XX-XXXXX` ref, status `new`, first `booking_status_event`; date must be a valid clinic day within the horizon and not a closure.
- [x] `submitPhoneLead` (v0.6, replaces the email newsletter): phone only, E.164, encrypted, status `new` with its first event, honeypot, too-fast trap, rate limits.
- [ ] `/api/availability` (days only).
- [ ] `warmup.mjs`.

**Definition of Done:** every route 200 in both languages; requests stored encrypted with status New; per-phase checks green; homepage parity still passes.

**Testing gate**
- Unit/integration: `routes.test.ts`; `technique-links.test.ts`; `pagination.test.ts`; `createBookingRequest.int.test.ts` (encrypted columns contain no plaintext; status `new` and one status event; Friday date for Tanta rejected; closure date rejected; date beyond 60 days rejected; 50 concurrent inserts give unique refs; honeypot stores nothing; rate limit after 5/hour; missing consent rejected); `phone-lead.int.test.ts` (v0.6); `redirect.int.test.ts`; `RichText.test.tsx`.
- Playwright MCP:
  - **P4-01** Crawl from `/ar` and `/en`: zero 4xx/5xx; no `href="#"` except in-page anchors.
  - **P4-02** Techniques index and five technique pages in both languages: content, sibling/prev/next/compare/quiz links, Book preselects the technique, language switch keeps the technique.
  - **P4-03** `/ar/book` and `/en/book`: indexable (`robots` index), intro content, inline booking works end to end, `?clinic=tanta&technique=less` preselects both and opens on step 3.
  - **P4-04** Clinic pages show admin-managed contacts (phone, WhatsApp, address, map link, Google Business Profile link).
  - **P4-05** Journal pagination rules; **P4-06** missing translation fallback.
  - **P4-07** Booking request end to end in both languages; row has status New (checked through a test helper); WhatsApp link contains the ref and the date, no time.
  - **P4-08** Phone lead from the footer block in both languages (stored as New; too-short and too-long messages); **P4-09** old slug 301; **P4-10** homepage parity still passes (with contacts filled; with empty contacts only the approved hidden elements differ).
  - **P4-11** `/about`, `/process`, `/results` in both languages: content equals the homepage section, SEO set present, listed in the sitemap; "See all results" goes to `/results`.
  - **P4-12** Empty contacts: no WhatsApp button, no call link, no social link, no `wa.me/` without a number, no `href="#"`; filled contacts: every element appears with the right number.

---

### Phase 5: SEO and GEO layer

**Goal:** metadata, JSON-LD (no visible breadcrumbs), sitemaps with hreflang, robots, llms.txt, RSS, OG images, IndexNow, content guidelines. Credentials omitted until D-1.

**Testing gate**
- Unit: `metadata.test.ts` (own-language canonical; `ar`/`en`/`x-default`; `/book` indexable); `jsonld.techniques.test.ts`; `jsonld.test.ts` (`BreadcrumbList` on every inner page; `Person` has no `hasCredential`/`alumniOf` while the credential table is empty, and includes them once rows exist; clinic `sameAs` includes the Google Business Profile URL from the admin; FAQ uniqueness); `sitemap.test.ts` (includes `/book` in both languages); `llms.test.ts`; `robots.test.ts`; `site-url-switch.test.ts`.
- Playwright MCP: **P5-01** metadata and hreflang reciprocity on every page type in both languages; **P5-02** JSON-LD validity and expected types; **P5-03** heading audit; **P5-04** images; **P5-05** sitemap, robots, llms, RSS; **P5-06** JS-disabled content check; **P5-07** `/ar/book` is `index,follow` and in the sitemap; **P5-08** no element on any page is a visible breadcrumb (no `nav[aria-label*=readcrumb]`, no text "Home >").

---

### Phase 6: Admin dashboard

**Goal:** bilingual admin with granular RBAC and clinic scopes, all modules, simple quiz editor, editable contacts, booking request management, archive-only deletion.

Split into four deliverables (v0.7), each with its own testing gate and report:
- **6a. Staff accounts, sign-in, roles and permissions (9.3):** first-party auth (username + password, DB sessions, no 2FA), `user_permission` table and new `user` columns (`username`, `must_change_password`, `password_changed_at`, `created_by`), the restructured permission catalog, `requireUser`/`authorize` with 404, admin shell with permission-built navigation, Users and Roles pages, `owner:create` and `owner:reset` commands, audit entries, the static `authorize` test.
- **6b. Bookings, phone leads and contacts:** booking list and detail (status history, notes, assignment, clinic scope, PII on permission, staff WhatsApp button with editable template), phone leads (status New/Contacted, history, notes, call and WhatsApp), global contacts and socials (`saveContacts`), clinic contacts and hours.
- **6c. Content needed for launch:** testimonials and results (to replace the samples), articles (Tiptap, publish, revisions), media upload (R2), UI strings (D-21 edits), pages and sections, FAQs.
- **6d. Remaining modules:** techniques, quiz editor (9.4), navigation, redirects (with automatic slug redirects), SEO health, audit log viewer, dashboard widgets.

**Testing gate**
- Unit/integration:
  - `accounts.int.test.ts` (6a): creating an account stores only a password hash, shows the temporary password once, and grants nothing by default; first sign-in forces a password change; reset revokes sessions; a deactivated user cannot sign in; a user cannot grant permissions they do not hold.
  - `authorize-404.int.test.ts` (6a): every admin route, page, action and API answers 404 to a user without the permission and to a visitor without a session.
  - `authorize.test.ts`: permission x role x clinic matrix; a booking-only user gets 404 on every lead page and API; a Clinic staff user for Tanta cannot view, update or export a Cairo booking; an Admin without clinic assignments sees no bookings; only the Owner can grant all-clinic scope or edit roles.
  - `scoped-queries.int.test.ts`: booking list, counts and exports return only rows from the user's clinics, even if the request asks for another clinic.
  - `actions-authorize.static.test.ts`.
  - `admin-i18n.test.ts`: every key exists in `ar` and `en`; no hardcoded strings in admin components.
  - `quiz-editor.int.test.ts`: create a question with answers, a rule with two conditions (AND), an outcome; the test panel reports the right outcome; "check all combinations" returns 48 rows for the seed; publishing a rule that references an archived answer is blocked; the published quiz on the site uses the new rules.
  - `booking-status.int.test.ts`: New → Contacted → Confirmed writes two status events with actor and time; Cancelled can be reached from any status; notes are appended, never edited.
  - `no-delete.int.test.ts`: every admin "delete" action sets `archived_at` and the row still exists; there is no exported action that issues a SQL `DELETE` (static scan).
  - `audit.int.test.ts`, `upload.int.test.ts`, `schedule.int.test.ts`, `cdn-purge.test.ts`, `glossary.test.ts`, `internal-link.test.ts`.
- Playwright MCP:
  - **P6-01** Sign-in with username and password; forced password change; lockout after 5 failures; cookie flags.
  - **P6-02** Admin language: switch to Arabic → `html[lang=ar][dir=rtl]`, menus mirrored, all labels Arabic; switch back to English; preference remembered after sign-out and sign-in.
  - **P6-03** Booking requests: as Tanta clinic staff, list shows only Tanta; change a request New → Contacted → Confirmed with a note; history shows both changes; Cairo request URL → 403; no Delete button anywhere, Archive only with the permission.
  - **P6-13** (v0.6) Booking WhatsApp button for staff: opens `wa.me/<patient digits>` with the booking details in the patient's language; Arabic and line breaks survive the URL; editing the template in settings changes the next message.
  - **P6-14** (v0.6) Phone leads: list shows new leads; status New → Contacted writes an append-only event; call and WhatsApp buttons use the decrypted number only with `lead.view_pii`.
  - **P6-04b** Global contacts: fill WhatsApp, phone and two social links in the dashboard → the WhatsApp button, footer links, booking confirmation, JSON-LD `sameAs` and calendar file show them; clear them → the elements disappear.
  - **P6-04** Clinic contacts: edit Tanta's WhatsApp, phone, address, map pin, map link and Google Business Profile link → visible on `/ar/clinics/tanta` and in its JSON-LD within 5 s through Cloudflare (or origin locally).
  - **P6-05** Quiz editor: change a question's Arabic text, add a rule "If age is Over 55 AND goal is shaping → Elite Fit" above the first rule, test panel shows Elite Fit for those answers, publish → the homepage quiz gives Elite Fit for that path.
  - **P6-06** Roles: the Owner creates a "Reception" role with only `booking.view` + `booking.update_status`, assigns it to a user for Zagazig; that user sees only Zagazig requests, cannot see PII fields beyond what the role grants, and has no access to content modules.
  - **P6-07** Article CRUD with publish, slug change and redirect; **P6-08** homepage section edit and revision restore; **P6-09** media upload, alt texts, archive (object stays in R2); **P6-10** forged requests from a lower role → 403; **P6-11** tables search/filter/sort/paginate with URL state; **P6-12** draft preview isolation.

---

### Phase 7: Security hardening

Headers, CSP, rate limits, scans (ZAP, OSV, Trivy, gitleaks), `docs/SECURITY.md`, origin-lock instructions in the runbook.

**Testing gate:** `headers.test.ts`, `csp.test.ts`, `ratelimit.test.ts`, `grants.int.test.ts` (re-verifies no DELETE/TRUNCATE for `app_rw` on every table); Playwright **P7-01** headers, **P7-02** zero CSP violations, **P7-03** CSRF rejection, **P7-04** XSS payloads inert, **P7-05** SQL injection harmless, **P7-06** booking abuse limits, **P7-07** clickjacking blocked, **P7-08** private media access.

---

### Phase 8: Performance, caching and CDN

Budgets, image `sizes`, font-swap CLS, code splitting, Lighthouse CI, k6 against the local production container; Cloudflare checks once credentials exist.

**Testing gate:** `image-sizes.test.ts`, `bundle-budget.test.ts`; Playwright **P8-01** LCP/CLS on throttled mobile, **P8-02** INP proxy, **P8-03** (with Cloudflare) edge HIT and RSC/HTML separation, `/` bypassed, **P8-04** purge chain under 5 s, **P8-05** static and media cache headers, **P8-06** network budget, **P8-07** parity regression.

---

### Phase 9: Launch (approval-gated)

**Tasks**
- [ ] Owner provides: domain (`SITE_URL`), Cloudflare tokens, R2 keys, VPS/Dokploy access or performs the Dokploy steps from the runbook.
- [ ] Run `setup.ts` in dry run, show the change list, then `--apply` **after owner approval**.
- [ ] Configure the Dokploy application and Postgres per the runbook; set environment variables.
- [ ] **First production deploy after explicit owner approval.**
- [ ] Seed (insert-only) after approval; verify with `--report` first.
- [ ] Backups scheduled; restore drill on a throwaway container.
- [ ] Search Console and Bing Webmaster verification; submit the sitemap.
- [ ] Owner training, `docs/ADMIN_GUIDE.md` (English and Arabic).

**Testing gate:** full regression (P1 to P8) against the local production container before the deploy; after the deploy, Playwright **P9-01** production smoke (`/` redirect including remembered language, `/ar`, `/en`, a technique in each language, `/book`, sitemap, robots, llms, `/api/ready`, admin sign-in, canonicals use `SITE_URL`); **P9-02** axe scan on 16 URLs; **P9-03** keyboard-only booking in Arabic; **P9-04** a real test booking request, then set to Cancelled (not deleted); **P9-05** final parity; **P9-06** zero-downtime probe on a no-op redeploy (after approval); **P9-07** latest backup present in R2 and restore drill green.

---

## 13. Phase overview and effort

| Phase | Name | Effort (days) | Notes |
|---|---|---|---|
| 0 | Reference baseline | 3 to 4 | |
| 1 | Foundation | 6 to 8 | No staging; Cloudflare script added |
| 2 | Database and schema | 6 to 7 | RBAC, quiz and booking-history tables; data-preservation guards |
| 3 | Components, homepage, templates | 13 to 16 | Date-only booking, semantic fixes, templates |
| 4 | Public routes and server actions | 8 to 10 | Simpler booking (no slots); v0.5 adds About, Process, Results pages and contacts from settings |
| 5 | SEO and GEO | 4 to 5 | Credentials deferred |
| 6 | Admin dashboard | 17 to 21 | Bilingual admin, granular RBAC, quiz editor |
| 7 | Security hardening | 3 to 4 | No server hardening by us (owner's VPS), no Valkey |
| 8 | Performance, caching, CDN | 3 to 4 | |
| 9 | Launch | 3 to 5 | Approval-gated |
| | **Total** | **66 to 84 days (about 13 to 17 weeks)** | |

---

## 14. Risk register

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | Tailwind does not reproduce a rule exactly | High | High | Phase 1 spike; computed-style comparison; scoped fallback |
| R2 | Accidental data loss | Low | Critical | No DELETE grants, archive-only, migration guard, insert-only seed, backups before migrations, no cleanup jobs |
| R3 | Font license (A1) | Low | High | Fallback plan in 15.2 |
| R4 | Medical/regulatory wording | Medium | High | Medical review workflow |
| R5 | Health data handling (PDPL 151/2020) | Medium | High | Encryption, consent records, scoped access, audit |
| R6 | Single VPS with DB and app | Medium | High | Automatic scheduled off-server backups to R2, tested restore; Cloudflare serves cached pages during short outages |
| R7 | No staging: problems found in production | Medium | Medium | Full CI including the production image, local production compose, manual approval-gated deploys, instant rollback |
| R8 | Cloudflare caching mistakes | Medium | Medium | Scripted rules, `verify.ts`, P8 checks, purge after every change |
| R9 | Storage growth because nothing is deleted | Medium | Low | Dashboard shows sizes; pruning only with owner approval |
| R10 | Admin scope (bilingual + granular RBAC) | Medium | Medium | Generic tables and forms; modules in priority order |

---

## 15. Requirements, deferred decisions, blockers and approval gates

### 15.1 Confirmed requirements

| # | Requirement | Where in the plan |
|---|---|---|
| C-1 | Next.js App Router + TypeScript, Route Handlers/Server Actions, PostgreSQL (Drizzle), Vitest + Playwright MCP | 2 |
| C-2 | Homepage visually, behaviorally and in motion identical to `atelier.html`, except approved deviations | 6, 11 |
| C-3 | Tailwind CSS with all tokens in `tailwind.config.ts`, exact values | 6.3 |
| C-4 | HTML changes allowed where needed, visuals preserved | 1.11 T3, 11.3 |
| C-5 | `/ar` and `/en` for all routes; Arabic primary; hreflang `ar`, `en`, `x-default`; own-language canonicals | 3.1 |
| C-6 | Language remembered (cookie) including on `/` | 3.1 |
| C-7 | Inner pages built from the homepage design; new components follow the same system | 3.5, 6.2 |
| C-8 | Breadcrumbs in JSON-LD only, never visible | 4.2 |
| C-9 | Header menu links to dedicated pages where they exist | 4.5 |
| C-10 | Five technique pages + index in both languages | 3.3 |
| C-11 | Booking = request, date only, statuses New/Contacted/Confirmed/Cancelled, managed in the admin | 1.6, 7.3, 9.2 |
| C-12 | Clinic and global contacts, addresses, locations, map and Google Business Profile links editable in the admin | 7.3, 9.2 |
| C-13 | No permanent deletion of any data without explicit approval; no automatic deletion jobs | 10.1, 7.6 |
| C-14 | `/book` indexable | 3.2, 4.1 |
| C-15 | Quiz questions, answers, rules and outcomes editable through a simple editor | 9.4 |
| C-16 | Admin UI in English and Arabic with RTL | 9.1 |
| C-17 | Granular roles and permissions with per-clinic restrictions; no implicit full access | 9.3 |
| C-18 | VPS with Dokploy, Postgres on the same server, simple deploy, no staging | 8 |
| C-19 | Cloudflare works automatically once credentials are provided; least-privilege tokens; no hardcoded credentials | 8.8 |
| C-20 | `SITE_URL` as the only domain source | 8.5 |
| C-21 | Typecheck, lint, unit, integration and production build after every phase | 11.1 |
| C-22 | No production deploy and no destructive DB operation without explicit approval | 15.4 |

### 15.2 Deferred decisions (sensible defaults, documented; none of these block work)

| # | Topic | Default used until you decide | Needed by |
|---|---|---|---|
| D-1 | Dr. Hoda's credentials, qualifications, licenses, experience | Credentials block and `hasCredential`/`alumniOf` omitted; the admin credential editor exists and is empty | Whenever you provide verified information |
| D-2 | Final domain (`hodahatem` or `drhodahatem`, TLD) and redirects from any old site | `SITE_URL` placeholder `http://localhost:3000` in development | Launch |
| D-4 | Booking reference format | `HH-TA-7K3Q9` | Can change any time before launch |
| D-5 | New booking and lead notifications | Admin dashboard only (badge with count); no email (v0.6) | Launch |
| D-6 | Social media URLs, real contacts | **Decided (v0.5):** the owner adds them from the dashboard. Stored in the `setting` table, never hardcoded; every button or link that needs a value is hidden while it is empty | Launch |
| D-7 | Point-in-time recovery (WAL-G) and Valkey shared cache | Not used; one automatic scheduled backup; single instance | When traffic or risk grows |
| D-8 | VPS size and location | Whatever the existing VPS is; recommended minimum 2 vCPU, 4 GB RAM | Launch |
| D-9 | AI crawlers | All allowed | Any time |
| D-10 | Arabic article slugs | Latin transliteration, editable per article | Any time |
| D-11 | Unused photos in `assets/` | Used on inner pages (about, technique heroes) | Phase 3 review |
| D-13 | "Every Monday" (EN) vs "كل سبت" (AR) | Kept as deliberate localization | Any time |
| D-14 | Hero "Discover Elite Shot" and compare "Take the quiz" links | Stay as in-page anchors (story flow); change to page links on request | Phase 3 review |
| D-15 | Analytics | None until chosen; if added, cookieless (no banner) | Any time |
| D-16 | Copyright line | Editable text "© 2026" | Any time |
| D-17 | Clinic closing times | Last reference slot + 1 hour (Cairo 20:00, Tanta/Zagazig 22:00), editable | Launch |
| D-18 | Comparison pages per pair | Not created; one compare page | Any time |
| D-19 | Initial admin users and roles | Owner account only; Owner invites others | Launch |
| D-20 | **Sample content (decided v0.5: stays as is, launch blocker kept)** | Current state kept: 3 sample reviews and 5 sample articles are published so the homepage matches the reference, flagged `is_sample`; sample articles are `noindex` and excluded from the sitemap; launch is blocked while samples are published | Before launch |
| D-21 | New copy written in Phase 3 (not in the reference) | Arabic meta description of the homepage; 404 title, text and link; pagination labels; "Other Elite techniques"; "The full article is coming soon."; phone too short / too long messages; privacy placeholder (noindex until the real policy exists, decided v0.5). Phase 4 adds: About, Process, Results, Book, Compare and Quiz page descriptions; booking rate-limit and unavailable messages; the error page texts; v0.6 phone-lead block texts (title, text, label, placeholder, button, consent line, success and error messages, both languages, listed in `scripts/seed/seed.ts` under `lead.*`). All editable in the admin. **Still open: not reviewed yet** | Owner review |

**D-21, v0.6 "leave your number" texts (new or changed, owner review; editable as UI strings):**

| Where | Key | English | Arabic | Replaces (reference) |
|---|---|---|---|---|
| Footer block title | `lead.title` | A call from Dr. Hoda's team | مكالمة من فريق د. هدى | Letters from Dr. Hoda / رسائل من د. هدى |
| Footer block text | `lead.text` | Leave your number and the clinic will call or message you. | سيب رقمك هنا، والعيادة هتكلمك أو تبعتلك رسالة على واتساب. | Occasional notes on appetite and weight. No spam. |
| Field label (screen readers) | `lead.label` | Phone number | رقم الموبايل | Email |
| Field placeholder | `booking.copy` phone placeholder (existing) | 01x xxxx xxxx | 01x xxxx xxxx | name@email.com |
| Button | `lead.submit` | Send | إرسال | Subscribe / اشترك |
| Consent note (message line) | `lead.consent` | By sending, you agree to a call. | بإرسال الرقم، توافق إننا نكلمك. | (empty message line) |
| Success | `lead.success` | Thank you. The clinic will contact you soon. | شكرًا لك، العيادة هتتواصل معاك قريب. | Thank you. You're on the list. |
| Already received (rate limit) | `lead.rateLimited` | Thank you, we already have your number. | شكرًا لك، رقمك وصلنا بالفعل. | (new) |
| Too short / too long | `booking.error.phoneShort` / `phoneLong` (existing) | This number looks too short / too long. Please check it, for example 0120 123 4567. | الرقم ده شكله ناقص / زيادة. راجعه من فضلك، مثلًا ٠١٢٠ ١٢٣ ٤٥٦٧. | Please enter a valid email. |
| Server unavailable | `booking.error.unavailable` (existing) | Sorry, we could not send your request right now. Please try again in a moment. | عذرًا، مقدرناش نبعت طلبك دلوقتي. جرّب تاني بعد لحظات. | (new) |

The Arabic block text is sized so it wraps to the same number of lines as the reference text (the block keeps its height).

**Assumption A1, Norsal font license (decision 4, v0.4: treated as allowed, not asked again):** web embedding, self-hosting, WOFF2 conversion and subsetting are allowed. Fallback if that ever turns out wrong: (1) serve the original TTF unmodified if only modification is forbidden; (2) buy a webfont license or use the foundry's hosted delivery if self-hosting is forbidden (family name stays "Norsal", no visual change); (3) switch to Readex Pro only with the owner's approval if no web use is possible.

### 15.3 Genuine blockers

**Nothing blocks starting development (Phases 0 to 8 run locally and in CI).** These block only the launch steps of Phase 9:

| # | Blocker | Blocks |
|---|---|---|
| B-1 | Cloudflare credentials (`CF_SETUP_TOKEN`, `CF_PURGE_TOKEN`, `CF_ZONE_ID`, R2 keys) | Cloudflare setup, media on R2 in production, P8 edge checks |
| B-2 | Final domain (D-2) | DNS, Cloudflare zone, Search Console, production `SITE_URL` |
| B-3 | Dokploy access on the VPS, or you performing the runbook steps | Production deploy |

### 15.4 Approval gates (I will stop and ask before each)

1. Any production deploy (first and every later one).
2. Running `scripts/cloudflare/setup.ts --apply` against a real zone.
3. Running migrations or the seed against a database that holds real data (I show `--report` / the SQL first).
4. Any migration flagged as destructive by `check-migrations.mjs`.
5. Any deletion of data, files, R2 objects, backups, tables or columns.
6. Any change that alters the homepage's look or behavior beyond the approved deviations (date-only booking, menu link targets).

---

## 16. Recommended order of execution

1. **Now:** Phase 0 (reference freeze, parity tooling, baselines), then Phase 1 (foundation and the Tailwind spike, which retires the biggest technical risk first).
2. Phase 2 (schema with data-preservation guards, RBAC, quiz and booking tables).
3. Phase 3 (homepage, then templates; screenshot review of the approved deviations and templates).
4. Phase 4 (routes, booking requests, phone leads). Done.
5. From v0.7 the order is Section 17.3: Phase 6a (accounts and permissions), 6b (bookings, leads, contacts), 6c (launch content), Phase 5 (SEO/GEO), 6d (remaining admin modules).
6. Phases 7 and 8 overlap with the end of Phase 6.
7. Phase 9 when B-1 to B-4 are resolved, with each step behind its approval gate.

---

## 17. Status and remaining work (v0.10, 2026-10-15)

### 17.1 Completed and verified (local)

| Phase | What | How it was verified |
|---|---|---|
| 0 to 4 | Reference baseline, foundation, database, homepage and templates, all public routes, booking requests, phone leads, contacts from settings | Earlier gates; public homepage parity re-run after 6c (10 viewports x ar/en) |
| 6a | Staff accounts (one-time passwords, forced change, admin reset, deactivate), sign-in with lockout, sessions (24 h inactivity, 7 days maximum, v0.8.1), roles and direct permissions per page with clinic scope, anti-escalation, 404 for anything not permitted, Owner commands, audit log, bilingual admin shell | Unit (permissions, dictionaries, passwords, static check that every admin page, action and route authorizes), integration on real Postgres (accounts, lockout, sessions, roles, Owner commands), browser matrix: 8 roles plus visitors x 32 admin URLs = 288 checks, Playwright MCP ar/en |
| 6b | Booking requests (clinic-scoped list and detail, personal data only with permission, status history, notes, archive, CSV export with formula protection, staff WhatsApp with editable templates in the patient's language), phone leads (separate permissions, status, notes, WhatsApp, export), global contacts and socials, clinics (contacts, map and profile links, coordinates, names and texts, days and hours, closures) | Integration tests (scope, PII, history, encoding, export, clinics), Playwright MCP |
| 6c | Reviews (consent date required to publish real ones), articles (bilingual, slug checks, automatic redirect when a published slug changes, publish, archive, author edits own only), FAQs, site texts (D-21 copy editable), page texts and noindex (privacy), media uploads (type by magic bytes, re-encoded, metadata stripped, deduped) | Integration tests including the launch check turning green once samples are archived, Playwright MCP |
| 6d | Homepage section texts, techniques, process, quiz editor, navigation, redirects, SEO health, booking and lead assignment, private patient photos (private bucket, permission-gated route) | Unit and integration tests (6d), admin matrix: 8 roles plus visitors x 40 admin URLs = 360 checks, Playwright MCP |
| 7 | Security headers, CSP (public and admin), trusted IP header, revalidate secret in constant time, rate limits, CSV formula guard, grants on every table | Unit (CSP, headers, client IP), integration (grants), `scripts/qa/security.ts` browser checks P7-01 to P7-08, `npm audit --omit=dev` 0, gitleaks clean |
| 8 | Performance and caching: CSS hero entrance, responsive images per slot, Norsal subsets, GSAP after hydration, cache headers, Cloudflare purge after saves and deploys, Cloudflare rule fixes (RSC bypass, query-free cache key) | Unit (`image-sizes`, `cdn-purge`, `hero-motion`, `vendor-gsap`, `fonts`, Cloudflare setup), `scripts/perf/budget.mjs`, `scripts/perf/vitals.mjs` (Lighthouse), `scripts/perf/load.k6.js` (k6), parity 20/20, motion check (hero timeline and all 40 reveals end as with motion off), routes, crawl, Phase 4, admin matrix 369/369, Phase 7 browser checks; CI `perf` job |
| 6a to 6c | Production image | Docker build; in the container: readiness with 0005 held, admin 404s, Owner command and Argon2id inside the image, real sign-in with a 7-day HttpOnly cookie |

### 17.2 Built but not complete

- **Final gate after Phase 7, passed (2026-10-15):** typecheck, lint, unit 209/209, integration 131/131, production build, route QA, crawl, homepage parity 20/20 (V1 to V10, both languages; one V9 run hit a timing flake on the process image fade and passed on two reruns), Phase 4 scenarios including P4-12 with contacts empty and filled, admin access matrix 369/369, Phase 7 browser checks. Only the Trivy image scan is left (needs CI or the deploy machine). Note: the local S3 mock keeps files in memory, so after a Docker restart run the seed again (it re-uploads missing public images).
- **Trivy scan of the production image** (Phase 7): now a CI step (`docker` job); not yet run, because nothing has been pushed.
- **Phase 8 gate, partly met:** CLS, network size, load test, cache headers, purge and parity pass. Not met: initial JS 156 to 163 KB (budget 140 KB) and the lab LCP gate of 2.2 s (homepage 4.1 to 4.3 s, inner pages 2.3 to 3.3 s on the simulated slow-4G profile); TBT is under 150 ms on most inner pages and 190 to 330 ms on the homepage. Needs owner decision 6 (17.4). P8-03 and P8-04 against the real edge need the Cloudflare zone.
- **SEO extras** (llms.txt, RSS, OG images, IndexNow): Phase 5.

### 17.3 Remaining work in priority order

1. **Owner decision 6** on the Phase 8 budget, then either close Phase 8 or continue the performance work it chooses.
2. **First CI run** (push): Trivy scan and the `perf` job on a clean machine.
3. **Phase 5**: SEO and GEO layer, paused until the final content and the domain exist.
4. **Phase 9**: launch (approval-gated); P8-03 and P8-04 run against the real Cloudflare zone then.

### 17.4 Decisions and approvals needed from the owner

| # | Decision | Needed by |
|---|---|---|
| 1 | Approve Phase 5 once the content is entered and the domain is decided | After content and domain |
| 2 | D-21: review the new copy (also editable now under Site texts) | Before launch |
| 3 | Release `0005_drop_newsletter_subscriber` during the initial deployment (`MIGRATE_ALLOW`); no production exists yet | Initial deployment |
| 4 | Privacy policy text (placeholder, noindex today; editable under Pages) | Before launch (recommended) |
| 5 | D-1 credentials (optional) | Any time |
| 6 | Phase 8 budget: (a) raise the initial JS budget to 170 KB (framework 132 KB plus site code) and keep LCP 2.2 s as a field target (real-user p75 after launch) rather than a lab gate; or (b) keep both and continue: the remaining levers are smaller HTML (the page data is embedded twice), lower image quality (85 → 75) and fewer client components, each needing parity and motion re-checks | Before closing Phase 8 |

### 17.5 Launch blockers

| # | Blocker | Status | How it clears |
|---|---|---|---|
| L-1 | 3 sample reviews and 5 sample articles are published (`npm run launch:check` fails) | Open | In the dashboard: add the real reviews and articles, archive or un-flag the samples; the check then passes (tested) |
| L-2 | Staff can see booking requests and phone leads | Done (6a, 6b) | |
| L-3 | No Owner account in production | Open (deploy step) | `node scripts/owner.mjs create --username <name>` on the server after the first deploy |
| L-4 | Domain (B-2), Cloudflare and R2 credentials (B-1), Dokploy access (B-3) | Open (owner) | Owner provides |
| L-5 | Production encryption keys and secrets in the deploy environment | Open (owner, at deploy) | Owner sets them; copies kept outside the server |
| L-6 | Real contact numbers and social links | Open (owner) | Settings screen (built); the site works without them |
| L-7 | D-21 copy review | Open (owner) | Site texts screen (built) |
| L-8 | Phase 5 gate, Phase 8 budget (decision 6), the Phase 7 image scan (CI) and the Phase 9 regression | Open | Remaining phases |
| L-9 | Origin lock: `TRUSTED_IP_HEADER=cf-connecting-ip` and the firewall open only to Cloudflare | Open (deploy step) | Runbook, "Origin lock" |

### 17.6 Next recommended task: Phase 5 (SEO and GEO)

**Scope:** llms.txt and llms-full.txt, RSS per language, Open Graph images, IndexNow ping after publishes, a heading and metadata audit across every page type, JS-disabled content check, sitemap index if needed, and the Phase 5 testing gate in Section 12.

**Acceptance criteria:** the Phase 5 gate in Section 12 passes (metadata and hreflang reciprocity on every page type in both languages, valid JSON-LD with the expected types, heading audit, images, sitemap, robots, llms, RSS, no visible breadcrumb), public parity unchanged, full testing gate green.
