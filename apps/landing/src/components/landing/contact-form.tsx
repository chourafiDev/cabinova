"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { IconArrowRight, IconCheck } from "@/components/icons";
import { CONTACT_EMAIL } from "@/lib/site";
import { cn } from "@/lib/utils";

/*
 * The contact form: floating-label fields, the subject as chips, and a
 * « message prêt » state once sent. The site has no server of its own yet,
 * so sending opens the visitor's e-mail app with the message written out for
 * the support inbox, like the newsletter and the demo buttons.
 */

const SUBJECTS = ["Une démo", "Les tarifs", "De l’aide", "Autre chose"];

const input =
	"peer bg-gray-50 focus:bg-white focus:border-primary focus:ring-primary/12 w-full rounded-xl border px-4 pt-6 pb-2 text-[15px] outline-none transition-[background-color,border-color,box-shadow] duration-200 placeholder:text-transparent focus:ring-4";
const floating =
	"text-muted-foreground pointer-events-none absolute start-4 top-4 origin-[0] text-[15px] transition-all duration-200 peer-focus:top-2 peer-focus:text-xs peer-focus:text-primary peer-[:not(:placeholder-shown)]:top-2 peer-[:not(:placeholder-shown)]:text-xs";

function Field({ name, label, className, optional, children }: { name: string; label: string; className?: string; optional?: boolean; children?: ReactNode }) {
	return (
		<label className={cn("relative block", className)}>
			{children ?? <input name={name} placeholder={label} required={!optional} className={cn(input, "h-14")} />}
			<span className={floating}>
				{label}
				{optional && <span className="opacity-60"> · facultatif</span>}
			</span>
		</label>
	);
}

export function ContactForm() {
	const reduce = useReducedMotion();
	const [subject, setSubject] = useState(SUBJECTS[0]);
	const [sent, setSent] = useState(false);

	function onSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		const get = (key: string) => String(data.get(key) ?? "").trim();
		const name = `${get("firstName")} ${get("lastName")}`.trim();
		const details = [
			`Nom : ${name}`,
			`E-mail : ${get("email")}`,
			get("phone") ? `Téléphone : ${get("phone")}` : null,
			get("clinic") ? `Cabinet : ${get("clinic")}` : null,
		].filter(Boolean);
		const body = ["Bonjour,", "", get("message"), "", "—", ...details].join("\n");
		window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`${subject} · ${name}`)}&body=${encodeURIComponent(body)}`;
		setSent(true);
	}

	return (
		<AnimatePresence mode="wait" initial={false}>
			{sent ? (
				<motion.div
					key="sent"
					initial={reduce ? false : { opacity: 0, y: 12 }}
					animate={{ opacity: 1, y: 0 }}
					exit={{ opacity: 0 }}
					className="flex min-h-[28rem] flex-col items-center justify-center text-center"
				>
					<motion.span
						initial={reduce ? false : { scale: 0 }}
						animate={{ scale: 1 }}
						transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
						className="bg-primary text-primary-foreground grid size-14 place-items-center rounded-full"
					>
						<IconCheck className="size-6" />
					</motion.span>
					<h3 className="mt-6 text-2xl font-semibold tracking-tight">Votre message est prêt</h3>
					<p className="text-muted-foreground mt-2 max-w-sm text-[15px] leading-relaxed">
						Il s’est ouvert dans votre messagerie : il ne reste qu’à l’envoyer. Rien ne s’est ouvert ? Écrivez-nous à{" "}
						<a href={`mailto:${CONTACT_EMAIL}`} className="text-primary font-medium underline underline-offset-[3px]">
							{CONTACT_EMAIL}
						</a>
						.
					</p>
					<button type="button" onClick={() => setSent(false)} className="btn-line mt-7 h-10 px-5 text-sm font-semibold">
						Modifier le message
					</button>
				</motion.div>
			) : (
				<motion.form
					key="form"
					initial={reduce ? false : { opacity: 0, y: 12 }}
					animate={{ opacity: 1, y: 0 }}
					exit={{ opacity: 0 }}
					onSubmit={onSubmit}
					className="grid gap-3.5 sm:grid-cols-2"
				>
					<fieldset className="sm:col-span-2">
						<legend className="mb-3 text-sm font-medium">Vous souhaitez…</legend>
						<div className="flex flex-wrap gap-2">
							{SUBJECTS.map((s) => (
								<button
									key={s}
									type="button"
									aria-pressed={subject === s}
									onClick={() => setSubject(s)}
									className={cn(
										"relative h-9 rounded-full border px-4 text-sm font-medium transition-colors",
										subject === s ? "text-primary-foreground border-transparent" : "text-muted-foreground hover:text-foreground bg-white",
									)}
								>
									{subject === s && (
										<motion.span
											layoutId="subject-chip"
											transition={{ type: "spring", stiffness: 380, damping: 30 }}
											className="bg-primary absolute inset-0 rounded-full"
										/>
									)}
									<span className="relative">{s}</span>
								</button>
							))}
						</div>
					</fieldset>

					<Field name="firstName" label="Prénom" className="mt-2" />
					<Field name="lastName" label="Nom" className="sm:mt-2" />
					<Field name="email" label="E-mail">
						<input name="email" type="email" required autoComplete="email" placeholder="E-mail" className={cn(input, "h-14")} />
					</Field>
					<Field name="phone" label="Téléphone" optional>
						<input name="phone" type="tel" autoComplete="tel" placeholder="Téléphone" className={cn(input, "h-14")} />
					</Field>
					<Field name="clinic" label="Cabinet et ville" optional className="sm:col-span-2">
						<input name="clinic" autoComplete="organization" placeholder="Cabinet" className={cn(input, "h-14")} />
					</Field>
					<Field name="message" label="Votre message" className="sm:col-span-2">
						<textarea name="message" required rows={5} placeholder="Message" className={cn(input, "resize-none pt-7 leading-relaxed")} />
					</Field>

					<div className="mt-2 flex flex-col gap-5 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
						<label className="text-muted-foreground flex items-start gap-2.5 text-[13px] leading-snug">
							<input type="checkbox" required className="accent-primary mt-0.5 size-4 shrink-0" />
							<span>
								J’accepte les{" "}
								<Link href="/conditions-d-utilisation" className="text-foreground underline underline-offset-[3px]">
									conditions
								</Link>{" "}
								et la{" "}
								<Link href="/politique-de-confidentialite" className="text-foreground underline underline-offset-[3px]">
									politique de confidentialité
								</Link>
								.
							</span>
						</label>
						<button
							type="submit"
							className="btn-3d group bg-primary text-primary-foreground inline-flex h-12 shrink-0 items-center justify-center gap-3 ps-6 pe-2 text-[15px] font-semibold"
						>
							Envoyer
							<span className="grid size-8 place-items-center overflow-hidden rounded-lg bg-white/15">
								<IconArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
							</span>
						</button>
					</div>
				</motion.form>
			)}
		</AnimatePresence>
	);
}
