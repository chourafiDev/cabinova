import type { Metadata } from "next";
import { IconShieldCheck } from "@/components/icons";
import { LegalPage, type LegalSection } from "@/components/landing/legal-page";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
	title: "Politique de confidentialité · Cabinova",
	description: "Quelles données Cabinova traite, pourquoi, combien de temps elles sont gardées et comment exercer vos droits.",
	alternates: { canonical: "/politique-de-confidentialite" },
};

/*
 * Review this text with a lawyer before going live: the retention periods,
 * the hosting providers and the CNDP formalities (number of Cabinova's
 * declaration, authorisation for transfers abroad) must match reality.
 */
const EMAIL = CONTACT_EMAIL;
const accent = "text-primary font-serif font-normal tracking-normal italic";

const SECTIONS: LegalSection[] = [
	{
		id: "qui-sommes-nous",
		title: "Qui sommes-nous",
		body: (
			<>
				<p>
					Cabinova est un logiciel en ligne de gestion des cabinets médicaux au Maroc : agenda, salle d’attente, dossiers
					patients, ordonnances et encaissements, pour le médecin et la secrétaire. Cette politique explique comment nous
					traitons les données personnelles, conformément à la loi n° 09-08 relative à la protection des personnes physiques à
					l’égard du traitement des données à caractère personnel.
				</p>
				<p>Nous traitons les données dans deux rôles différents :</p>
				<ul>
					<li>
						<strong>Responsable du traitement</strong> pour les données des visiteurs de ce site et des comptes de nos clients
						(les cabinets et leur équipe).
					</li>
					<li>
						<strong>Sous-traitant</strong> pour les données des patients que chaque cabinet saisit dans le logiciel. Le
						cabinet reste responsable de ces données et du secret médical : nous les traitons uniquement pour lui et selon ses
						instructions.
					</li>
				</ul>
			</>
		),
	},
	{
		id: "donnees-collectees",
		title: "Les données que nous traitons",
		body: (
			<>
				<h3>Sur ce site</h3>
				<ul>
					<li>
						<strong>Demande de démo ou d’essai :</strong> ce que vous nous écrivez par e-mail, en général votre nom, celui du
						cabinet, votre spécialité, votre ville et votre téléphone.
					</li>
					<li>
						<strong>Newsletter :</strong> votre adresse e-mail.
					</li>
					<li>
						<strong>Données techniques :</strong> adresse IP, type de navigateur et pages consultées, enregistrés par nos
						serveurs pour leur bon fonctionnement et leur sécurité.
					</li>
				</ul>
				<h3>Dans le logiciel</h3>
				<ul>
					<li>
						<strong>Comptes de l’équipe :</strong> nom, e-mail, téléphone, rôle (médecin ou secrétaire) et espaces de chaque
						membre.
					</li>
					<li>
						<strong>Données administratives des patients :</strong> identité, coordonnées, couverture (CNSS, CNOPS,
						mutuelle…), rendez-vous, visites et paiements.
					</li>
					<li>
						<strong>Données de santé :</strong> antécédents, consultations, ordonnances, bilans et documents saisis par les
						médecins du cabinet.
					</li>
					<li>
						<strong>Journal d’activité :</strong> les actions sensibles (dossier modifié, paiement encaissé…) avec leur auteur
						et leur date.
					</li>
				</ul>
			</>
		),
	},
	{
		id: "sante",
		title: "Les données de santé",
		body: (
			<>
				<p>
					Les données de santé sont des données sensibles. Elles sont saisies par les médecins du cabinet, pour le suivi de
					leurs patients, et Cabinova les protège en conséquence :
				</p>
				<ul>
					<li>elles ne sont visibles que par les médecins du cabinet, jamais par la secrétaire ;</li>
					<li>elles restent dans la base de données du cabinet, séparée de celles des autres cabinets ;</li>
					<li>
						elles ne sont jamais envoyées à l’assistant d’intelligence artificielle, qui ne voit que des données
						administratives ;
					</li>
					<li>nous ne les utilisons jamais à d’autres fins, ni sous forme agrégée, ni pour entraîner un modèle.</li>
				</ul>
				<p>
					Le cabinet, en tant que responsable du traitement, accomplit les formalités qui le concernent auprès de la CNDP et
					informe ses patients.
				</p>
			</>
		),
	},
	{
		id: "utilisation",
		title: "Pourquoi nous les utilisons",
		body: (
			<>
				<ul>
					<li>Vous répondre, vous présenter Cabinova et préparer une offre adaptée à votre cabinet.</li>
					<li>Fournir le logiciel : créer le cabinet et les comptes, enregistrer et afficher ses données.</li>
					<li>Assurer la sécurité du service, prévenir les abus et corriger les erreurs.</li>
					<li>Facturer notre service et respecter nos obligations comptables.</li>
					<li>Vous envoyer la newsletter, si vous l’avez demandée.</li>
				</ul>
				<p>
					<strong>Nous ne vendons jamais vos données</strong> et nous ne les utilisons pas pour de la publicité.
				</p>
			</>
		),
	},
	{
		id: "base-legale",
		title: "Sur quelle base",
		body: (
			<ul>
				<li>
					<strong>Votre consentement</strong> pour la newsletter et les demandes envoyées depuis ce site. Vous pouvez le
					retirer à tout moment.
				</li>
				<li>
					<strong>Le contrat</strong> qui nous lie au cabinet, pour fournir le logiciel.
				</li>
				<li>
					<strong>Notre intérêt légitime</strong> à sécuriser le service et à l’améliorer.
				</li>
				<li>
					<strong>Nos obligations légales</strong>, notamment comptables et fiscales.
				</li>
			</ul>
		),
	},
	{
		id: "destinataires",
		title: "Qui peut y accéder",
		body: (
			<>
				<ul>
					<li>
						<strong>Les membres du cabinet</strong>, chacun selon son rôle et ses espaces.
					</li>
					<li>
						<strong>L’équipe Cabinova</strong>, uniquement les personnes qui en ont besoin pour le support et la maintenance,
						tenues à la confidentialité.
					</li>
					<li>
						<strong>Nos prestataires techniques</strong> : l’hébergement du logiciel (Amazon Web Services) et des bases de
						données (Neon) ; le fournisseur de l’assistant d’intelligence artificielle (DeepSeek), uniquement si le cabinet
						l’active et seulement pour des données administratives.
					</li>
					<li>
						<strong>Les autorités</strong>, lorsque la loi nous y oblige.
					</li>
				</ul>
				<p>Nos prestataires n’utilisent les données que pour nous rendre leur service et sont tenus à la confidentialité.</p>
			</>
		),
	},
	{
		id: "transferts",
		title: "Transferts hors du Maroc",
		body: (
			<p>
				Nos prestataires d’hébergement conservent des données sur des serveurs situés hors du Maroc. Ces transferts se font dans
				le respect de la loi n° 09-08 et, lorsqu’elle est nécessaire, avec l’autorisation de la Commission nationale de contrôle
				de la protection des données à caractère personnel (CNDP).
			</p>
		),
	},
	{
		id: "conservation",
		title: "Combien de temps nous les gardons",
		body: (
			<ul>
				<li>
					<strong>Demandes envoyées depuis ce site :</strong> 3 ans après le dernier échange, si elles n’aboutissent pas à un
					abonnement.
				</li>
				<li>
					<strong>Newsletter :</strong> jusqu’à votre désinscription.
				</li>
				<li>
					<strong>Données du cabinet :</strong> pendant toute la durée de l’abonnement, et conservées si l’accès est suspendu.
					À la fin du contrat, le cabinet peut les récupérer, puis elles sont supprimées dans les 90 jours.
				</li>
				<li>
					<strong>Factures et pièces comptables :</strong> 10 ans, comme l’exige la loi.
				</li>
				<li>
					<strong>Journaux techniques :</strong> 12 mois.
				</li>
			</ul>
		),
	},
	{
		id: "securite",
		title: "Comment nous les protégeons",
		body: (
			<ul>
				<li>Chaque cabinet a sa propre base de données ; les identifiants qui y donnent accès sont chiffrés.</li>
				<li>Les échanges entre votre navigateur et nos serveurs sont chiffrés (HTTPS).</li>
				<li>Les mots de passe sont enregistrés sous forme chiffrée : personne ne peut les lire, pas même notre équipe.</li>
				<li>Chaque membre a son propre compte, avec double authentification possible, et ne voit que ce que son rôle autorise.</li>
				<li>Les actions sensibles sont inscrites au journal d’activité du cabinet.</li>
				<li>Les données sont sauvegardées régulièrement.</li>
			</ul>
		),
	},
	{
		id: "vos-droits",
		title: "Vos droits",
		body: (
			<>
				<p>Conformément à la loi n° 09-08, vous pouvez à tout moment :</p>
				<ul>
					<li>accéder à vos données et en obtenir une copie ;</li>
					<li>les faire corriger ou compléter ;</li>
					<li>vous opposer à leur traitement pour un motif légitime, ou à la prospection sans motif ;</li>
					<li>demander leur suppression, lorsque nous ne sommes pas tenus de les garder.</li>
				</ul>
				<p>
					Écrivez-nous à <a href={`mailto:${EMAIL}`}>{EMAIL}</a>. Nous répondons dans un délai d’un mois.
				</p>
				<p>
					<strong>Patients :</strong> votre dossier est géré par votre médecin. Adressez-vous d’abord au cabinet ; nous
					l’aiderons à répondre à votre demande.
				</p>
				<p>
					Si vous estimez que vos droits ne sont pas respectés, vous pouvez saisir la CNDP sur{" "}
					<a href="https://www.cndp.ma" target="_blank" rel="noreferrer">
						www.cndp.ma
					</a>
					.
				</p>
			</>
		),
	},
	{
		id: "cookies",
		title: "Cookies",
		body: (
			<p>
				Ce site et le logiciel n’utilisent que les cookies nécessaires à leur fonctionnement, par exemple pour garder votre
				session ouverte. Nous n’utilisons pas de cookies publicitaires.
			</p>
		),
	},
	{
		id: "modifications",
		title: "Modifications",
		body: (
			<p>
				Nous pouvons mettre cette politique à jour. La date en haut de la page indique la dernière version. En cas de changement
				important, nous prévenons nos clients par e-mail.
			</p>
		),
	},
];

export default function PrivacyPolicy() {
	return (
		<LegalPage
			icon={IconShieldCheck}
			badge="Confidentialité"
			title={
				<>
					Politique de <span className={accent}>confidentialité</span>
				</>
			}
			intro="Les données de votre cabinet et de vos patients vous appartiennent. Voici ce que nous traitons, pourquoi, et comment vous gardez la main dessus."
			updated="23 décembre 2026"
			summary={[
				"Nous ne vendons jamais vos données et ne les utilisons pas pour de la publicité.",
				"Les dossiers des patients appartiennent au cabinet : nous les traitons uniquement pour lui.",
				"Les données de santé ne sont visibles que par les médecins et ne quittent jamais la base du cabinet.",
				"Vous pouvez consulter, corriger ou supprimer vos données à tout moment.",
			]}
			sections={SECTIONS}
		/>
	);
}
