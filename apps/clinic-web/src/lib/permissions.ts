// Rights of a cabinet member (clinic-api src/auth/roles.ts: keep the two lists in sync). Each role
// has defaults; the responsible doctor gives or takes away any of them in
// Équipe › Permissions. The API enforces them; the app only hides what can't be used.

export const PERMISSIONS = [
	"agenda",
	"patients",
	"collect",
	"cashClose",
	"medical",
	"reports",
	"pricing",
	"cashReports",
	"refunds",
	"tarifs",
	"expenses",
	"settings",
	"team",
	"billing",
	"activity",
	"employees",
	"payroll",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Each role's defaults (the owner has everything). */
export const ROLE_PERMISSIONS: Record<string, readonly Permission[]> = {
	owner: PERMISSIONS,
	doctor: ["agenda", "patients", "collect", "cashClose", "medical", "reports", "pricing"],
	secretary: ["agenda", "patients", "collect", "cashClose"],
};

/** The permissions dialog, by theme. */
export const PERMISSION_GROUPS: { key: string; items: Permission[] }[] = [
	{ key: "reception", items: ["agenda", "patients", "collect", "cashClose"] },
	{ key: "care", items: ["medical", "reports"] },
	{ key: "money", items: ["pricing", "cashReports", "refunds", "tarifs", "expenses"] },
	{ key: "hr", items: ["employees", "payroll"] },
	{ key: "admin", items: ["settings", "team", "billing", "activity"] },
];

/** Tied to the responsible doctor's own account, never given to anyone else. */
export const OWNER_ONLY = ["integrations", "meetings"] as const;

export type Viewer = { role: string; permissions?: Partial<Record<Permission, boolean>> };

/** Whether this member may: what the API sent (role + owner's choices), else the role's default. */
export function can(user: Viewer, permission: Permission) {
	if (user.role === "owner") return true;
	return user.permissions?.[permission] ?? ROLE_PERMISSIONS[user.role]?.includes(permission) ?? false;
}
