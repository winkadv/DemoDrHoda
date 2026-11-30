import type { AdminKey } from "@/i18n/admin";
import { MODULES, isClinicScoped, permissionsOf, type Permission } from "@/server/rbac/permissions";
import { ui } from "./ui";

type Dict = Record<AdminKey, string>;
type Clinic = { id: string; name: string };
const actionLabel = (d: Dict, p: Permission) => d[`perm.${p.split(".")[1]}` as AdminKey] ?? p;

/** Clinic choice for a scoped permission or role: empty value = all clinics. */
function ClinicSelect({ name, value, clinics, dict }: { name: string; value: string | null; clinics: Clinic[]; dict: Dict }) {
  return (
    <select name={name} defaultValue={value ?? ""} className="rounded-md border border-brand/25 bg-white px-2 py-1 text-xs" aria-label={dict["users.scope"]}>
      <option value="">{dict["app.allClinics"]}</option>
      {clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );
}

/** Permission checkboxes grouped by admin page; optional clinic choice for clinic-scoped ones. */
export function PermissionFields({ dict, selected, clinics, withScope }: { dict: Dict; selected: { permission: string; clinicId: string | null }[]; clinics: Clinic[]; withScope: boolean }) {
  return (
    <div className="admin-permissions-grid">
      {MODULES.map((m) => (
        <details key={m} className="admin-permission-group">
          <summary>{dict[`module.${m}` as AdminKey]}<span className="admin-badge admin-badge-muted">{selected.filter((item) => permissionsOf(m).some((permission) => permission === item.permission)).length}</span></summary>
          <fieldset><legend className="sr-only">{dict[`module.${m}` as AdminKey]}</legend>
          <div className="space-y-1">
            {permissionsOf(m).map((p) => {
              const sel = selected.find((x) => x.permission === p);
              return (
                <div key={p} className="flex flex-wrap items-center gap-2 text-sm">
                  <label className="flex items-center gap-2"><input type="checkbox" name={`perm:${p}`} defaultChecked={!!sel} data-perm={p} />{actionLabel(dict, p)}</label>
                  {withScope && isClinicScoped(p) && <ClinicSelect name={`permClinic:${p}`} value={sel?.clinicId ?? null} clinics={clinics} dict={dict} />}
                </div>
              );
            })}
          </div>
          </fieldset>
        </details>
      ))}
    </div>
  );
}

/** Roles with an optional clinic each, plus direct permissions. */
export function AccessFields({ dict, roles, clinics, value, locale }: { dict: Dict; roles: { id: string; key: string; name: { ar: string; en: string } }[]; clinics: Clinic[]; value: { roles: { roleId: string; clinicId: string | null }[]; grants: { permission: string; clinicId: string | null }[] }; locale: "ar" | "en" }) {
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className={ui.label}>{dict["users.roles"]}</legend>
        <div className="space-y-2">
          {roles.map((r) => {
            const sel = value.roles.find((x) => x.roleId === r.id);
            return (
              <div key={r.id} className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" name={`role:${r.id}`} defaultChecked={!!sel} data-role={r.key} />{r.name[locale]}</label>
                <ClinicSelect name={`roleClinic:${r.id}`} value={sel?.clinicId ?? null} clinics={clinics} dict={dict} />
              </div>
            );
          })}
        </div>
      </fieldset>
      <details open={value.grants.length > 0}>
        <summary className="cursor-pointer text-sm font-medium">{dict["users.directPermissions"]}</summary>
        <p className={`${ui.hint} mb-3`}>{dict["users.directHint"]}</p>
        <PermissionFields dict={dict} selected={value.grants} clinics={clinics} withScope />
      </details>
    </div>
  );
}
