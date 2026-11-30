/**
 * Permission catalog (plan 9.3, v0.7 redesign). Keys are stable; roles in the DB are sets of these
 * keys, and users can also get direct grants. Every admin page is a module with separate actions;
 * "delete" always means archive (plan 10.1). clinicScoped permissions are checked against the
 * clinic of the row (a grant without a clinic covers all clinics).
 */
const actions = <M extends string, A extends string>(module: M, list: readonly A[], clinicScoped = false) =>
  Object.fromEntries(list.map((a) => [`${module}.${a}`, { clinicScoped }])) as Record<`${M}.${A}`, { clinicScoped: boolean }>;

const CRUD = ["view", "create", "edit", "delete"] as const;

export const PERMISSIONS = {
  ...actions("dashboard", ["view"]),
  ...actions("booking", ["view", "view_pii", "edit", "add_note", "whatsapp", "export", "delete"], true),
  ...actions("lead", ["view", "view_pii", "edit", "add_note", "whatsapp", "export", "delete"]),
  ...actions("clinic", ["view", "create", "edit", "edit_contacts", "edit_hours", "delete"], true),
  ...actions("settings", ["view", "edit"]),
  ...actions("testimonial", [...CRUD, "publish"]),
  ...actions("result", [...CRUD, "publish"]),
  ...actions("video", [...CRUD, "publish"]),
  ...actions("article", [...CRUD, "edit_own", "publish"]),
  ...actions("faq", [...CRUD, "publish"]),
  ...actions("technique", ["view", "edit", "publish"]),
  ...actions("process", ["view", "edit"]),
  ...actions("page", ["view", "edit", "publish"]),
  ...actions("media", [...CRUD, "view_private"]),
  ...actions("quiz", ["view", "edit", "publish"]),
  ...actions("nav", ["view", "edit"]),
  ...actions("ui_strings", ["view", "edit"]),
  ...actions("redirects", CRUD),
  ...actions("seo", ["view"]),
  ...actions("content", ["medical_review"]),
  ...actions("user", ["view", "create", "edit", "deactivate", "reset_password"]),
  ...actions("role", CRUD),
  ...actions("audit", ["view"]),
} as const;

export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];
export const isPermission = (k: string): k is Permission => k in PERMISSIONS;
export const isClinicScoped = (p: Permission) => PERMISSIONS[p].clinicScoped;

/** Admin pages (modules) in navigation order; a page is reachable with its `view` permission. */
export const MODULES = [
  "dashboard", "booking", "lead", "clinic", "settings", "testimonial", "result", "video", "article", "faq", "technique",
  "process", "page", "media", "quiz", "nav", "ui_strings", "redirects", "seo", "content", "user", "role", "audit",
] as const;
export type Module = (typeof MODULES)[number];
export const permissionsOf = (m: Module) => ALL_PERMISSIONS.filter((p) => p.startsWith(`${m}.`));

const pick = (modules: Module[], except: Permission[] = []) => modules.flatMap(permissionsOf).filter((p) => !except.includes(p));
const CONTENT: Module[] = ["testimonial", "result", "video", "article", "faq", "technique", "process", "page", "quiz", "nav", "ui_strings", "redirects", "seo"];

/**
 * Default roles (seeded; editable except the Owner). New accounts get none of them automatically
 * (least privilege). Booking roles never include lead access and the reverse (v0.7).
 */
export const DEFAULT_ROLES: { key: string; name: { en: string; ar: string }; isSystem: boolean; permissions: Permission[] }[] = [
  { key: "owner", name: { en: "Owner", ar: "المالك" }, isSystem: true, permissions: ALL_PERMISSIONS },
  {
    key: "admin",
    name: { en: "Admin", ar: "مسؤول" },
    isSystem: false,
    // Everything except editing roles; user management limited to what the admin holds (9.3).
    permissions: ALL_PERMISSIONS.filter((p) => !p.startsWith("role.") || p === "role.view"),
  },
  { key: "editor", name: { en: "Editor", ar: "محرر" }, isSystem: false, permissions: ["dashboard.view", ...pick(CONTENT), ...pick(["media"], ["media.view_private"])] },
  { key: "author", name: { en: "Author", ar: "كاتب" }, isSystem: false, permissions: ["dashboard.view", "article.view", "article.create", "article.edit_own", "faq.view", "faq.edit", "media.view", "media.create"] },
  { key: "medical_reviewer", name: { en: "Medical reviewer", ar: "مراجع طبي" }, isSystem: false, permissions: ["dashboard.view", "content.medical_review", "article.view", "faq.view", "technique.view"] },
  {
    key: "clinic_staff",
    name: { en: "Clinic staff", ar: "فريق العيادة" },
    isSystem: false,
    permissions: ["dashboard.view", "booking.view", "booking.view_pii", "booking.edit", "booking.add_note", "booking.whatsapp", "clinic.view", "clinic.edit_hours", "clinic.edit_contacts"],
  },
  {
    key: "lead_handler",
    name: { en: "Lead handler", ar: "متابعة الأرقام" },
    isSystem: false,
    permissions: ["dashboard.view", "lead.view", "lead.view_pii", "lead.edit", "lead.add_note", "lead.whatsapp"],
  },
  { key: "viewer", name: { en: "Viewer", ar: "مشاهد" }, isSystem: false, permissions: ["dashboard.view", "seo.view"] },
];

/** Version of the default role permission sets; the seed applies a version once per database. */
export const RBAC_CATALOG_VERSION = 2;
