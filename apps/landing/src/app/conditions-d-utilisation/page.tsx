import type { Metadata } from "next";
import { IconDocument } from "@/components/icons";
import { LegalPage, type LegalSection } from "@/components/landing/legal-page";
import { CONTACT_EMAIL, TRIAL_DAYS } from "@/lib/site";

export const metadata: Metadata = {
	title: "Conditions d’utilisation · Cabinova",
	description: "Les règles d’utilisation de Cabinova : votre compte, votre abonnement, vos données et nos engagements.",
	alternates: { canonical: "/conditions-d-utilisation" },
};

/* Review this text with a lawyer before going live: durations, notice periods and the competent court depend on your contracts. */
const EMAIL = CONTACT_EMAIL;
const accent = "text-primary font-serif font-normal tracking-normal italic";

const SECTIONS: LegalSection[] = [
	{
		id: "objet",
		title: "Objet",
		body: (
			<p>
				Ces conditions fixent les règles d’utilisation du site et du logiciel Cabinova. En créant un cabinet ou en utilisant le
				logiciel, le cabinet et chaque membre de son équipe les acceptent. Si le cabinet a accepté un devis de notre part, ce
				document prime sur les présentes conditions en cas de différence.
			</p>
		),
	},
	{
		id: "service",
		title: "Le service",
		body: (
			<>
				<p>Cabinova est un logiciel en ligne de gestion des cabinets médicaux au Maroc. Selon l’offre choisie, il permet notamment de gérer :</p>
				<ul>
					<li>l’agenda, les rendez-vous et la salle d’attente ;</li>
					<li>les dossiers patients, les consultations, les ordonnances et les bilans ;</li>
					<li>les encaissements, les reçus, les charges et les statistiques ;</li>
					<li>l’équipe (médecins et secrétaires) et les sites du cabinet.</li>
				</ul>
				<p>Le logiciel s’utilise dans le navigateur, en français et en arabe. Nous le faisons évoluer régulièrement.</p>
			</>
		),
	},
	{
		id: "pas-un-avis-medical",
		title: "Un outil, pas un avis médical",
		body: (
			<p>
				Cabinova aide à organiser le cabinet. Les décisions médicales, les prescriptions et les documents remis aux patients
				restent sous la seule responsabilité du médecin, qui vérifie ce qu’il signe et imprime. La base des médicaments est
				fournie à titre d’aide à la saisie.
			</p>
		),
	},
	{
		id: "compte",
		title: "Votre compte",
		body: (
			<ul>
				<li>Le médecin responsable du cabinet invite les membres de son équipe et leur attribue un rôle et des espaces.</li>
				<li>Chaque compte est personnel : il ne doit pas être partagé.</li>
				<li>
					Chaque membre garde son mot de passe confidentiel, active la double authentification si le cabinet l’exige, et nous
					prévient sans attendre s’il pense que son compte a été utilisé par quelqu’un d’autre.
				</li>
				<li>Le cabinet est responsable des actions faites avec les comptes de son équipe.</li>
			</ul>
		),
	},
	{
		id: "abonnement",
		title: "Essai, abonnement et paiement",
		body: (
			<ul>
				<li>L’essai gratuit dure {TRIAL_DAYS} jours, sans engagement.</li>
				<li>Le prix dépend de l’offre choisie (nombre de médecins, de secrétaires et de sites). Il figure sur votre devis.</li>
				<li>L’abonnement se paie à l’avance, par virement, pour la période indiquée sur le devis (mois ou année).</li>
				<li>
					En cas de retard de paiement, nous vous prévenons. Sans régularisation après ce rappel, l’accès peut être suspendu ;
					vos données restent conservées.
				</li>
				<li>Toute évolution de prix vous est annoncée au moins 30 jours avant de s’appliquer.</li>
			</ul>
		),
	},
	{
		id: "donnees",
		title: "Vos données",
		body: (
			<>
				<ul>
					<li>
						<strong>Les données saisies par le cabinet lui appartiennent.</strong> Nous les traitons uniquement pour fournir le
						service.
					</li>
					<li>
						Le cabinet est responsable des données qu’il enregistre et du secret médical : il informe ses patients et respecte
						la loi n° 09-08.
					</li>
					<li>Le cabinet peut demander à tout moment une copie de ses données.</li>
				</ul>
				<p>
					Le détail figure dans notre <a href="/politique-de-confidentialite">politique de confidentialité</a>.
				</p>
			</>
		),
	},
	{
		id: "usage",
		title: "Utilisation acceptable",
		body: (
			<>
				<p>En utilisant Cabinova, vous vous engagez à ne pas :</p>
				<ul>
					<li>enregistrer des contenus illégaux ou des données sans en avoir le droit ;</li>
					<li>tenter d’accéder aux données d’un autre cabinet ou de contourner la sécurité ;</li>
					<li>perturber le fonctionnement du service ou le surcharger volontairement ;</li>
					<li>revendre, louer ou copier le logiciel.</li>
				</ul>
				<p>En cas de manquement grave, nous pouvons suspendre l’accès concerné, après vous avoir prévenus sauf urgence.</p>
			</>
		),
	},
	{
		id: "disponibilite",
		title: "Disponibilité et support",
		body: (
			<ul>
				<li>Nous faisons tout pour que le logiciel soit disponible en permanence, sans pouvoir garantir l’absence totale d’interruption.</li>
				<li>Les maintenances prévues sont faites de préférence en dehors des heures de consultation, et annoncées à l’avance.</li>
				<li>Les données sont sauvegardées régulièrement.</li>
				<li>Notre équipe vous accompagne en français et en arabe, aux heures ouvrables.</li>
			</ul>
		),
	},
	{
		id: "assistant",
		title: "L’assistant intelligent",
		body: (
			<p>
				Si le cabinet l’active, l’assistant répond à des questions sur l’agenda, la salle d’attente, la caisse ou les
				statistiques, à partir de données administratives uniquement. Il ne donne aucun avis médical. Ses réponses sont une
				aide : elles peuvent contenir des erreurs. Vérifiez les chiffres importants avant de prendre une décision.
			</p>
		),
	},
	{
		id: "propriete",
		title: "Propriété intellectuelle",
		body: (
			<p>
				Le logiciel, son code, son design et la marque Cabinova nous appartiennent. L’abonnement donne au cabinet un droit
				d’utilisation personnel et non exclusif, pour la durée du contrat. Il ne transfère aucun droit de propriété.
			</p>
		),
	},
	{
		id: "responsabilite",
		title: "Responsabilité",
		body: (
			<ul>
				<li>Nous nous engageons à fournir le service avec soin et selon les règles de l’art.</li>
				<li>Le cabinet reste responsable des informations qu’il saisit et des décisions qu’il prend à partir du logiciel.</li>
				<li>
					Notre responsabilité ne couvre pas les dommages indirects. Elle est limitée aux sommes payées par le cabinet au cours
					des 12 derniers mois.
				</li>
			</ul>
		),
	},
	{
		id: "duree",
		title: "Durée et résiliation",
		body: (
			<ul>
				<li>L’abonnement est conclu pour la période indiquée sur le devis et se renouvelle à son terme.</li>
				<li>Le cabinet peut y mettre fin à la fin de chaque période, en nous prévenant par écrit.</li>
				<li>
					À la fin du contrat, le cabinet peut récupérer ses données. Elles sont ensuite supprimées dans les 90 jours, sauf
					obligation légale de les garder.
				</li>
			</ul>
		),
	},
	{
		id: "modifications",
		title: "Modifications",
		body: (
			<p>
				Nous pouvons faire évoluer ces conditions. Les changements importants sont annoncés par e-mail au moins 30 jours à
				l’avance. Continuer à utiliser le logiciel après cette date vaut acceptation.
			</p>
		),
	},
	{
		id: "droit",
		title: "Droit applicable",
		body: (
			<p>
				Ces conditions sont soumises au droit marocain. En cas de désaccord, nous cherchons d’abord une solution amiable. À
				défaut, le litige est porté devant les tribunaux compétents du Maroc.
			</p>
		),
	},
	{
		id: "nous-contacter",
		title: "Nous contacter",
		body: (
			<p>
				Pour toute question sur ces conditions, écrivez à <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
			</p>
		),
	},
];

export default function TermsOfUse() {
	return (
		<LegalPage
			icon={IconDocument}
			badge="Conditions"
			title={
				<>
					Conditions <span className={accent}>d’utilisation</span>
				</>
			}
			intro="Les règles simples qui encadrent l’utilisation de Cabinova : votre compte, votre abonnement, vos données et nos engagements."
			updated="23 décembre 2026"
			summary={[
				`${TRIAL_DAYS} jours d’essai gratuit, sans engagement.`,
				"Les données de votre cabinet vous appartiennent ; nous les traitons uniquement pour vous.",
				"Vous pouvez arrêter à la fin de chaque période d’abonnement.",
				"Tout changement de prix ou de conditions est annoncé 30 jours à l’avance.",
			]}
			sections={SECTIONS}
		/>
	);
}
