"use client";

import { IconPrinter } from "@/components/icons";
import { usePrintDialog } from "@/components/print-dialog";
import { Button } from "@/components/ui/button";

/** Opens a payslip in the print dialog (preview, PDF, print). */
export function PayslipButton({ id, label }: { id: string; label: string }) {
	const openPrint = usePrintDialog();
	return (
		<Button variant="ghost" size="icon" className="size-8" aria-label={label} title={label} onClick={() => openPrint(`/bulletins-paie/${id}`)}>
			<IconPrinter />
		</Button>
	);
}
