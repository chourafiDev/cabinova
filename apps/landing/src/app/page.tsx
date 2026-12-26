import { Experience } from "@/components/landing/experience";
import { Facts } from "@/components/landing/facts";
import { Faq } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { Footer } from "@/components/landing/footer";
import { Guides } from "@/components/landing/guides";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Modules } from "@/components/landing/modules";
import { Navbar } from "@/components/landing/navbar";
import { Pricing } from "@/components/landing/pricing";
import { Solutions } from "@/components/landing/solutions";
import { Testimonials } from "@/components/landing/testimonials";
import { Reveal } from "@/components/ui/reveal";

/** cabinova.ma: the public presentation of the product. */
export default function Home() {
	return (
		<>
			<Navbar split />
			<main>
				<Hero />
				<Facts />
				<Reveal>
					<Features />
				</Reveal>
				<Reveal>
					<HowItWorks />
				</Reveal>
				<div className="h-px bg-ink/10 mx-auto max-w-300 px-6 sm:px-10" />
				<Reveal>
					<Experience />
				</Reveal>
				<Reveal>
					<Solutions />
				</Reveal>
				<Reveal>
					<Modules />
				</Reveal>
				<Reveal>
					<Testimonials />
				</Reveal>
				<Reveal>
					<Pricing />
				</Reveal>
				<Reveal>
					<Faq />
				</Reveal>
				<Reveal>
					<Guides />
				</Reveal>
			</main>
			<Footer />
		</>
	);
}
