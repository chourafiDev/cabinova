import { Features } from "@/components/landing/features";
import { Faq } from "@/components/landing/faq";
import { Footer } from "@/components/landing/footer";
import { Guides } from "@/components/landing/guides";
import { Experience } from "@/components/landing/experience";
import { Facts } from "@/components/landing/facts";
import { Hero } from "@/components/landing/hero";
import { Modules } from "@/components/landing/modules";
import { Testimonials } from "@/components/landing/testimonials";
import { Navbar } from "@/components/landing/navbar";
import { Pricing } from "@/components/landing/pricing";
import { Solutions } from "@/components/landing/solutions";
import { Reveal } from "@/components/ui/reveal";

/** cabinova.ma: the public presentation of the product. */
export default function Home() {
	return (
		<>
			<Navbar />
			<main>
				<Hero />
				<Facts />
				<Reveal>
					<Features />
				</Reveal>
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
