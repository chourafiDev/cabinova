import { IconSparkles } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/format";
import { FormCard } from "../../_components/shared/form-card";

/** GET /integrations/deepseek */
export type DeepseekBalance =
	| { configured: false }
	| { configured: true; reachable: false }
	| {
			configured: true;
			reachable: true;
			available: boolean;
			balances: { currency: string; total: number; granted: number; toppedUp: number }[];
			checkedAt: string;
	  };

const TONES = {
	success: "bg-emerald-50 text-emerald-700",
	danger: "bg-red-50 text-red-700",
	neutral: "bg-muted text-muted-foreground",
};

function Pill({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
	return (
		<Badge variant="outline" className={cn("border-transparent", TONES[tone])}>
			{children}
		</Badge>
	);
}

const money = (amount: number, currency: string) =>
	new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(amount);

/**
 * The DeepSeek account behind the clinics' assistant (Cabinova's one key):
 * set up or not, reachable, and what is left on it. Cabinets get the
 * assistant through Fonctionnalités (« Assistant IA »).
 */
export function DeepseekCard({ balance }: { balance: DeepseekBalance | null }) {
	return (
		<FormCard
			className="mb-3"
			title={
				<span className="flex items-center gap-2">
					<IconSparkles className="size-4 text-primary" />
					Assistant IA (DeepSeek)
				</span>
			}
			action={
				!balance ? null : !balance.configured ? (
					<Pill tone="neutral">Non configuré</Pill>
				) : !balance.reachable ? (
					<Pill tone="danger">Injoignable</Pill>
				) : balance.available ? (
					<Pill tone="success">Actif</Pill>
				) : (
					<Pill tone="danger">Plus de crédit</Pill>
				)
			}
		>
			{!balance ? (
				<p className="text-sm text-muted-foreground">Solde indisponible pour le moment.</p>
			) : !balance.configured ? (
				<p className="text-sm text-muted-foreground">
					Ajoutez <code className="text-xs">DEEPSEEK_API_KEY</code> à clinic-api et admin-api pour proposer
					l’assistant. Il s’active ensuite par offre ou par cabinet dans Fonctionnalités.
				</p>
			) : !balance.reachable ? (
				<p className="text-sm text-muted-foreground">
					DeepSeek ne répond pas, ou la clé est refusée. L’assistant reste indisponible dans les cabinets.
				</p>
			) : (
				<div className="flex flex-wrap items-end gap-x-8 gap-y-2">
					{balance.balances.length === 0 ? (
						<p className="text-sm text-muted-foreground">Aucun solde.</p>
					) : (
						balance.balances.map((b) => (
							<div key={b.currency}>
								<p className="text-xs text-muted-foreground">Solde {b.currency}</p>
								<p className="text-xl font-semibold tabular-nums">{money(b.total, b.currency)}</p>
								<p className="text-xs text-muted-foreground tabular-nums">
									Rechargé {money(b.toppedUp, b.currency)} · offert {money(b.granted, b.currency)}
								</p>
							</div>
						))
					)}
					<p className="ms-auto text-xs text-muted-foreground">
						Vérifié le {formatDate(balance.checkedAt, { month: "short", hour: "2-digit", minute: "2-digit" })}
					</p>
				</div>
			)}
		</FormCard>
	);
}
