# Admin experience audit

Scope: all 22 signed-in sections, their create/detail screens, shared forms, navigation, authorization and operational actions. Existing brand: Readex Pro, deep teal, warm sand; Arabic RTL and English LTR.

| Area | Finding | Implementation direction |
| --- | --- | --- |
| Navigation | Flat 22-link list mixes daily operations, content and technical configuration; mobile navigation occupies the entire first screen. | Task groups, active state, compact mobile disclosure, persistent desktop navigation and breadcrumbs. |
| Overview | Only new booking/lead counters. No dates, workload, upcoming requests, clinic distribution or activity. | Live scoped status totals, today's requests, outstanding follow-up, upcoming requests, clinic workload, recent activity and contextual shortcuts. No invented revenue or appointment times. |
| Bookings | Reference is the only entry point; status changes require a detail visit; date filters are unlabeled; no reset or result count. | Explicit open/contact actions, inline status editor using existing audited action, status tabs, labeled filters, counts and reset. Retain clinic and PII restrictions. |
| Leads | Same hidden-action workflow; no quick contact or status update. | Share operational table/status patterns with bookings. |
| Booking/lead details | Assignment, status, notes, history and archiving compete at equal weight; no way back. | Breadcrumbs/back links, patient/request information hierarchy, clear section headings, primary status workflow, secondary assignment and archive actions. |
| Pages | Technical keys and a yes/no noindex flag replace understandable content health; Arabic indexing is shown even in English. | Searchable directory, translated title, translation coverage, explicit search visibility and edit action. Link homepage content separately. |
| Redirects | Every record is an open form with Save and Archive; archived records mixed with active ones. | Searchable directory, active/archive filter, explicit status/type, contextual expandable editor; creation on demand. |
| Articles, FAQs, reviews | No search/filter/count; archive status mixed with active records; implicit edit links. | Shared searchable, sortable, paginated table and explicit open/edit actions, status filters. |
| Clinics, techniques, staff, roles | Basic tables lack search and explicit actions. | Shared table controls and contextual links; preserve existing edit scopes. |
| Activity log / SEO | Technical data without headers/context or efficient discovery. | Searchable table, clear headings, human-readable activity descriptions, contextual fix links. |
| Homepage sections / treatment steps | Internal field paths; long editors obscure purpose. | Descriptive field labels and progressive disclosure; keep original form names and values. |
| Menus / site texts | Dense repeated inline fields, no visible language labels; potentially hundreds of forms. | Language headings, searchable/paginated text directory, edit on demand. |
| Quiz | Questions, rules, test matrix and additions all compete in a very long page. | Section navigation, collapsed advanced rules and question additions; keep draft/test/publish lifecycle. |
| Media | Every image opens editable metadata; uploads dominate browsing. | Upload on demand, metadata editing on demand, searchable directory with archive filtering. |
| Settings / permissions | Advanced templates and overrides distract from common tasks. | Progressive disclosure; keep all business capabilities available. |
| Shared system | Tiny labels, weak hierarchy, inconsistent table overflow, no pending copy, no back navigation. | Reusable table, status editor, semantic badges, page descriptions, focus/pending states, responsive surfaces and breadcrumbs. |

No schema changes or removals of business capabilities. Complexity is reduced through organization and contextual disclosure. Operational mutations continue through existing authorization, validation, encrypted data handling, status history and audit functions.

## Delivered

- Task-based, collapsible navigation; advanced configuration is closed by default. Active sections expand automatically. Mobile navigation closes after selecting a destination. Breadcrumbs connect detail screens to their lists.
- Live overview: follow-up workload, requests for today in Cairo, seven-day intake, new leads, upcoming requests, recent requests, status distribution, clinic workload and permission-gated team activity. Upcoming requests exclude cancelled and archived records. Patient details are never selected by the overview queries.
- Booking and lead lists: direct status updates, explicit open/contact actions, result counts, resettable filters and mobile request cards. Booking reference search treats wildcard characters literally. Status totals use the same predicates as the list. Successful mutations refresh the list, detail and overview.
- Shared record directory: search across all authorized rows, sortable columns, pagination, counts, status filtering and contextual empty states. Applied to pages, redirects, content, clinics, treatments, staff, roles, activity, SEO, media and website texts. Archived records are excluded from normal daily work.
- Redirects, image metadata and website texts open their editors on demand. Uploads, treatment-step editors, quiz additions/rules, WhatsApp templates, access overrides and archive controls use progressive disclosure.
- Page editors show body text only where the public site uses it; all existing submitted values are preserved. Search visibility and publication badges use the displayed language. Homepage editors show readable field labels and language headings.
- Shared teal/sand/Readex design system: consistent controls, tables, badges, spacing, focus, saving states and error/success feedback. Arabic RTL and English LTR verified.

## Verification

- TypeScript and ESLint.
- Production build.
- 239 unit tests, including record search, archive discovery, sorting and pagination.
- 40 admin integration tests, including Cairo date handling, clinic-scoped summaries/queues, archive exclusion, reference search, filtered status totals and existing content/structure operations.
- 52 browser screen visits across all sections, detail/create pages, Arabic/English and mobile; actual booking/lead status mutations, append-only status history, redirect creation/editing, search/sort and restricted-account denials.
- Final browser check for matching filtered totals, compact mobile filters and mobile request cards. Verification fixtures are archived; temporary review sessions are revoked.

## Homepage section editor refinement

Replaced the accordion of raw forms with a searchable section navigator and focused editor. Arabic/English tabs retain per-section drafts. Text, images/descriptions and advanced formatting have separate groups; image selections show real previews. A sticky save bar exposes saving, errors, dirty state and discard. Empty required content automatically reveals its language and focuses the field. Mobile uses a compact section selector. Related-content links and live-site links open separately so drafts remain intact.

Validated all 16 sections in the browser, exact content preservation through the existing save action, draft retention, discard, image changes, Arabic RTL, mobile and access denial. The focused unit run passed 19 tests; the structure integration suite passed 10 tests. Type checking, production build and lint passed. Restored 12 checksum-matched reference images to the local mock store without database changes and verified image previews load.
