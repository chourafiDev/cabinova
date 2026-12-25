import type { Metadata } from "next";
import { Geist_Mono, Playfair_Display, Urbanist } from "next/font/google";
import "./globals.css";

// The site's typeface.
const urbanist = Urbanist({ variable: "--font-sans", subsets: ["latin", "latin-ext"] });
// Elegant italic accents in the headings (« mieux organisé », « Essayez Cabinova aujourd'hui »).
const playfair = Playfair_Display({ variable: "--font-serif", weight: ["400", "500"], style: ["normal", "italic"], subsets: ["latin", "latin-ext"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
	title: "Cabinova — Le logiciel des cabinets médicaux au Maroc",
	description:
		"Agenda, dossiers patients, encaissements et statistiques : Cabinova organise votre cabinet médical, pour le médecin et la secrétaire. Essai gratuit de 7 jours.",
	openGraph: {
		title: "Cabinova — Le logiciel des cabinets médicaux au Maroc",
		description: "Agenda, dossiers patients, encaissements et statistiques, dans une base dédiée à votre cabinet.",
		locale: "fr_MA",
		type: "website",
	},
};

export default function RootLayout({ children }: LayoutProps<"/">) {
	return (
		<html lang="fr" className={`${urbanist.variable} ${playfair.variable} ${geistMono.variable} antialiased`}>
			<body className="min-h-svh font-sans">
				{children}
			</body>
		</html>
	);
}
