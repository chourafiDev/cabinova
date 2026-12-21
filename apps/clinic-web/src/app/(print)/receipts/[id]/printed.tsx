"use client";

import { useEffect } from "react";
import { DOCUMENT_SAVED } from "@/app/(print)/_components/print-bridge";
import { api } from "@/lib/api-client";

/**
 * Tells the API the receipt was printed or saved as a PDF: the visit's
 * « Facture » in the Comptabilité becomes Oui. The browser doesn't say
 * whether its print window was cancelled, so opening it counts.
 */
export function ReceiptPrinted({ id }: { id: string }) {
	useEffect(() => {
		let told = false;
		const tell = () => {
			if (told) return;
			told = true;
			// Kept alive: the print dialog may close right after. A failure is retried at the next print.
			api(`/payments/${id}/printed`, { method: "POST", keepalive: true }).catch(() => {
				told = false;
			});
		};
		window.addEventListener("afterprint", tell);
		window.addEventListener(DOCUMENT_SAVED, tell);
		return () => {
			window.removeEventListener("afterprint", tell);
			window.removeEventListener(DOCUMENT_SAVED, tell);
		};
	}, [id]);
	return null;
}
