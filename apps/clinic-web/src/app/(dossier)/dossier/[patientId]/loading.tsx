import { DossierLoadingOverlay } from "@/components/dossier-loading";

/** While the dossier's page is prepared on the server. */
export default function Loading() {
	return <DossierLoadingOverlay />;
}
