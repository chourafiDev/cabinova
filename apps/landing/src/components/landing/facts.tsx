import { Stagger, StaggerItem } from "@/components/ui/reveal";

/*
 * The band under the hero: four facts about the product, each a big figure
 * over a short label, in a light grey strip split by hairlines. Only things
 * that are true of Cabinova today, no usage numbers we can't back up.
 */

const FACTS = [
	{ value: "100 %", label: "En ligne, rien à installer" },
	{ value: "2 espaces", label: "Médecin et secrétaire" },
	{ value: "2 langues", label: "Français et arabe" },
	{ value: "AES-256", label: "Accès aux dossiers chiffré" },
];

export function Facts() {
	return (
		<section aria-label="Cabinova en chiffres" className="border-y">
			<Stagger className="mx-auto max-w-full">
			<dl className="grid grid-cols-2 lg:grid-cols-4">
				{FACTS.map((f, i) => (
					<StaggerItem
						key={f.value}
						className={[
							"flex flex-col items-center justify-center gap-2 px-6 py-10 text-center sm:py-14",
							i % 2 === 1 ? "border-s" : "",
							i >= 2 ? "border-t lg:border-t-0" : "",
							i === 2 ? "lg:border-s" : "",
						].join(" ")}
					>
						<dt className="text-muted-foreground order-2 text-sm font-medium">{f.label}</dt>
						<dd className="order-1 text-4xl font-semibold tracking-tight sm:text-5xl">{f.value}</dd>
					</StaggerItem>
				))}
			</dl>
			</Stagger>
		</section>
	);
}
