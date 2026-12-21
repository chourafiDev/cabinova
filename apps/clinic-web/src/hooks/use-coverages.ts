"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { type CoverageOption, COVERAGES_KEY } from "@/lib/patients";

/** The cabinet's coverages (Paramètres › Couvertures), in the order they are offered. */
export function useCoverages() {
	const { data = [], isError } = useQuery({
		queryKey: COVERAGES_KEY,
		queryFn: () => api<CoverageOption[]>("/coverages"),
		staleTime: 60_000,
	});
	return { data, isError };
}
