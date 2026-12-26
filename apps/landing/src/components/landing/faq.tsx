import { IconMail, IconMinus, IconPlus, IconSparkles } from "@/components/icons";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { CONTACT_EMAIL, FAQ } from "@/lib/site";

/*
 * « Questions fréquentes », just above the footer. The pitch on the left
 * (pill, title, a line and a button to write to us), the questions on the
 * right as separate bordered cards in a shadcn accordion. The open card turns
 * plum with white text and its + becomes a −; one open at a time, the first
 * open by default.
 */

const accent = "text-primary font-serif font-normal tracking-normal italic";

export function Faq() {
	return (
		<section id="faq" aria-labelledby="faq-title" className="py-14 sm:py-16">
			<div className="mx-auto grid max-w-7xl gap-10 px-6 sm:px-10 lg:grid-cols-[1fr_1.25fr] lg:gap-16">
				<div className="lg:pt-2">
					<span className="bg-card inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium">
						<IconSparkles className="text-warning size-3.5" /> FAQ
					</span>
					<h2 id="faq-title" className="mt-5 text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
						Vos questions, <span className={accent}>nos réponses</span>
					</h2>
					<p className="text-muted-foreground mt-2 max-w-sm text-base leading-relaxed sm:text-lg">
						Tout ce qu’il faut savoir avant de commencer. Une autre question ? Nous répondons par e-mail.
					</p>
					<a
						href={`mailto:${CONTACT_EMAIL}`}
						className="btn-3d bg-primary text-primary-foreground mt-8 inline-flex h-11 items-center gap-2 px-6 text-[15px] font-semibold"
					>
						<IconMail className="size-4" /> Nous écrire
					</a>
				</div>

				<Accordion type="single" collapsible defaultValue="q-0" className="flex flex-col gap-3">
					{FAQ.map((item, i) => (
						<AccordionItem
							key={item.q}
							value={`q-${i}`}
							className="group data-[state=open]:bg-primary rounded-xl border bg-white px-5 transition-colors duration-300 last:border-b data-[state=open]:border-transparent sm:px-6"
						>
							<AccordionTrigger
								icon={
									<span className="grid size-7 shrink-0 place-items-center rounded-full border border-current/25 transition-colors group-data-[state=open]:border-transparent group-data-[state=open]:bg-white">
										<IconPlus className="size-3.5 group-data-[state=open]:hidden" />
										<IconMinus className="text-primary hidden size-3.5 group-data-[state=open]:block" />
									</span>
								}
								className="py-4 text-[15px] font-semibold group-data-[state=open]:text-white group-data-[state=open]:hover:text-white sm:text-base"
							>
								{item.q}
							</AccordionTrigger>
							<AccordionContent className="pb-5 text-white/80">{item.a}</AccordionContent>
						</AccordionItem>
					))}
				</Accordion>
			</div>
		</section>
	);
}
