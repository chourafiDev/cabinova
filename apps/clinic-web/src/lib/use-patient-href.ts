"use client";

import { usePathname, useSearchParams } from "next/navigation";

/**
 * Where a patient's name links to: the current page with ?patient=…, so the
 * patient sheet (mounted in the clinic layout) opens over it instead of
 * leaving for the Patients list. The page's own params (tab, filters) stay.
 */
export function usePatientHref() {
	const pathname = usePathname();
	const params = useSearchParams();
	return (id: string) => {
		const query = new URLSearchParams(params);
		query.delete("modifier");
		query.delete("nouveau");
		query.set("patient", id);
		return `${pathname}?${query}`;
	};
}
