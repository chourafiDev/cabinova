# Cabinova

Cabinova is a multi-tenant SaaS for medical cabinets in Morocco. Each cabinet gets:

- its own subdomain (`atlas.cabinova.ma`);
- its own database;
- an app in French and Arabic (RTL) for the doctor, the secretary and the cash desk.

The platform team runs every cabinet from a separate Super Admin app.

> This README is a living document. Every new feature adds a line to [What's new](#whats-new) and, when it changes how the product works, to [Features](#features).

---

## Contents

- [Apps and packages](#apps-and-packages)
- [Architecture](#architecture)
- [Features](#features)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Testing](#testing)
- [Conventions](#conventions)
- [What's new](#whats-new)

---

## Apps and packages

A pnpm monorepo (`pnpm@9`, Node 22).

| Path | What it is | Stack | Dev port |
| --- | --- | --- | --- |
| `apps/clinic-web` | Cabinet app for doctors, secretaries and the cash desk (fr/ar) | Next 16, React 19, next-intl, TanStack Query, shadcn | 3002 |
| `apps/clinic-api` | Cabinet API, which resolves the tenant from the host | NestJS 12, raw SQL on Neon | 4100 |
| `apps/admin-web` | Super Admin console | Next 16, React 19, TanStack Query | 3000 |
| `apps/admin-api` | Super Admin API: tenants, plans, billing, provisioning | NestJS 12, Drizzle, Neon | 4000 |
| `apps/landing` | Public site and docs (cabinova.ma), light only | Next 16, Tailwind 4, motion | 3001 |
| `packages/tenant-db` | Schema and migrations of a cabinet's own database | | |
| `packages/medicines-db` | Schema and migrations of the shared medicines database (the AMMPS list) | | |
| `packages/features` | Registry of every feature the code implements, synced to the admin catalog | | |
| `packages/mail` | Shared e-mail layout: logo, brand colour, footer | | |
| `packages/secret-box` | AES-256-GCM for secrets at rest (tenant DB credentials, 2FA) | | |
| `packages/morocco-time` | Correct Moroccan time on any runtime (permanent UTC+0) | | |
| `packages/request-timing` | `Server-Timing` header and slow-request logs for both APIs | | |

## Architecture

```
            cabinova.ma (landing)        admin.cabinova.ma (admin-web)
                                                   │ /api/*
                                                   ▼
  {cabinet}.cabinova.ma (clinic-web)          admin-api ──► platform DB (Neon)
            │ /api/*                               │  provisions
            ▼                                      ▼
        clinic-api ──── TenancyService ──► one Neon database per cabinet
            │
            └── Cloudflare R2 (patient documents) · Resend (e-mail)
```

- **Database per tenant.** For each request, `TenancyService.resolve(host)` maps the subdomain to its tenant and returns a connection pool. Credentials are stored encrypted with `secret-box`.
- **Shared medicines database.** One Neon database (`MEDICINES_DATABASE_URL`) holds the national AMMPS medicines list for every cabinet. Only admin-api writes it, and migrates it at startup; clinics only read it. A cabinet's own wording, favorites and custom medicines stay in its own database, linked by `ammps_id`, with no keys across databases. No patient data goes there.
- **Same-origin API.** Both Next apps proxy `/api/*` to their API, so the session cookie stays on the cabinet's subdomain.
- **Daily upkeep.** On each cabinet's first request of the Moroccan day, the API closes the previous days' appointments that were never moved on (see the Agenda section below).

## Features

### Cabinet app (`clinic-web` + `clinic-api`)

**Dashboard**
- Period filter: 7 jours (default), 30 jours, 90 jours, 1 an, or a custom date range (a year at most). The KPI cards compare with the previous period of the same length, and the activity chart switches between days, weeks and months to fit the period.
- Today's appointments, the waiting room and the welcome line always show today.
- The owner of several spaces picks one space or *Tous les espaces* from a dropdown next to the period.

**Agenda and waiting room**
- Calendar per space (cabinet location), with opening hours, closures and protection against double booking across spaces.
- Status flow: Planifié → Confirmé → Salle d'attente → En consultation → Terminé, plus Annulé and Absent.
- Agenda header, **acts filter** next to the status filter: tick acts (with their colour) to show only their appointments; none ticked shows them all. Kept in the URL (`?acte=`), like the status filter.
- Events on the calendar wear their act's colour (Paramètres › Tarifs), matched by the motif; a motif that isn't an act shows in grey. Absent and Annulé visits are faded, and Annulé is struck through. Status colours stay on the badges and the status filter.
- When an appointment's day ends:
  - **Confirmé** becomes **Absent**;
  - **Planifié** becomes **Annulé**.
- **Tableau** tab: today's patient flow as a kanban board (Planifié → Confirmé → Salle d'attente → En consultation → Terminé). Drag a card, or use its menu, to change the status. The desk moves cards between the first three columns; only a doctor moves a card into or out of En consultation. Visits are finished in the dossier, so Terminé accepts no drops.
- Waiting room tab for today's visits. When a consultation is in progress, the doctor sees a "Reprendre la consultation" button.
- Header chips:
  - patients waiting, with a **Suivant** shortcut to call the doctor's next patient;
  - the doctor's current consultation and how long it has been running.

**Patients and consultations**
- Global search (⌘K / Ctrl+K or `/`): type 2 characters to find a patient of the current space by name, phone, CIN or file number, then open their file. Pages and actions are listed under the results.
- Search (⌘K) in the header; one round button in the bottom-right corner unfolds the chat and quick messages (on the dossier, the search too).
- Quick messages from a doctor to the front desk: 4 one-click messages in the floating **Accueil** button, popping up bottom-left with a sound on the secretaries' screens until acknowledged.
- Appointment form with an optional **Motif** (why the patient comes), shown in the dossier's Motif section; no Praticien choice when the space has one doctor.
- Patient form with an optional **Source** (how the patient came to the cabinet), shown in the file's Identité card; the cabinet can add its own sources beside the built-in ones, managed in Paramètres → Sources des patients.
- Patient files with a dossier, consultations, vitals, prescriptions, certificates and documents (stored on R2).
- Dossier header, during a visit: **Renouveler l'ordonnance** (the last ordonnance's lines into today's, then its tab) and **Imprimer ▾** (everything written at this visit: ordonnance, certificates, bilans biologiques, comptes rendus, letters, numbered when there are several of a kind, each on its print page; what is being typed is saved first). A keyboard button lists the dossier's shortcuts (1–9 for the tabs, ⌘/Ctrl+S, formatting).
- Dossier **tab bar**: the tabs that fit, then **Plus ▾** with the others (showing the active one when it is there). Keys **1–9** open a tab when the doctor isn't typing. Counts on Bilan, Documents and Ordonnance; an amber dot when work isn't saved yet (red if saving failed) on Interrogatoire, Ordonnance, Bilan biologique, Compte rendu and Lettres. Those writing tabs stay mounted, so switching tabs never loses a draft.
- Dossier header, **clinical alerts**: the name, file number and age, then chips from the medical profile that stay visible on every tab: sensitive treatments found in the current treatments (anticoagulant, antiagrégant, insuline, corticoïdes, immunosuppresseur; orange) and the permanent note. An ⓘ button explains what each label is and where it comes from; the note's label opens the tab where it is edited. A chip shows the full text on hover and opens the patient file to edit it.
- Dossier header, **Rendez-vous** button: the agenda's booking dialog over the dossier, the patient already chosen and the doctor as practitioner; opening hours, congés, holidays and double booking are checked as in the agenda. Beside the form, a small calendar and the practitioner's appointments on the chosen day; picking a day there sets the date.
- Dossier, **Interrogatoire et examen** tab: first a **Note permanente** (rich text on the patient, autosaved, also shown in the header's alerts), then Motif, Observation and Diagnostic (rich text, saved with today's visit), Antécédents (one rich-text note on the patient, the same at every visit) and Traitement (the past ordonnances, with a reprint link). Rich text is cleaned by the API to the editor's formatting.
- Dossier, **Bilan** tab (second): the analyses the patient had done elsewhere, kept on the patient across visits, shown as a grid (a row per test, searchable, a column per date, newest first, with ↑/↓ against the previous value; an empty cell adds a value for that test and day, a filled one shows it to delete), or switched to **Graphiques**: one curve per test with numbers on a real time axis, its last value with the % change since the previous one, min, max and since when (values that aren't numbers are listed apart). The doctor sets the day of the analysis once, then ticks as many tests as the lab report has in one list (a built-in catalog: glycémie, NFS, bilan lipidique, rénal, hépatique, thyroïde…, with its unit) and types a value for each, and saves them all with one button. Newest first, each with the previous value of the same test. Doctors only.
- Dossier, **Documents** tab (third): the same documents as the patient sheet. The doctor adds them (classified, by file or camera), opens them and filters the history; deleted by whoever added them, or the owner.
- Dossier, **Bilan biologique** tab (fifth): the analyses the doctor asks for. For the patient or for someone with them (an accompagnant, printed under their own name). Pick one or more bilans (Cabinova's list or the doctor's own custom bilans) and the rich editor fills in; the doctor edits the text, then **Enregistrer** and **Imprimer** (letterhead, A5 or A4, at `/bilans/:id`). The history reprints a bilan or takes it up again. Written by doctors, printed by the whole staff.
- Dossier, **Compte rendu** tab (just before Lettres): works like Lettres, with its own history; the print page is titled "Compte rendu".
- Lettres and Compte rendu offer **examples** to start from (adressage, urgences, liaison, avis cardiologique, radiologie, kiné, médecine du travail, mutuelle; consultation, suivi diabète/HTA, pédiatrie, ECG, échographie, préopératoire, soins). Picking one fills the editor with the patient, age, CIN, date and doctor; what was written can be brought back.
- Dossier, **Lettres** tab (last, in place of Historique): the doctor writes a letter in the rich editor, then **Enregistrer** and **Imprimer** (letterhead, A4 or A5, at `/lettres/:id`). The history reprints a letter or opens it to correct it. Written by doctors, printed by the whole staff.
- In the patient sheet, doctors also get **Ordonnances** and **Certificats** history tabs, read-only, with a reprint link. Cancelled certificates show struck through.
- Reusable phrases and printable documents.

**Payments**
- Cash desk (*Caisse du jour*) with blind cash counting.
- *Visites du jour* table. Its "Voir" button opens a read-only view; "Encaisser" records a payment.
- Owner-only KPIs: total received, number of visits, cancelled visits and payment rate.
- **Mutuelle (Oui / Non)** per visit, in the checkout and the dossier's Prix consultation: whether the patient sends this visit to their mutuelle. Anyone at the cabinet can answer; saved with the checkout and shown on a settled visit.
- A visit paid in full is final: the checkout shows its details only, and the API refuses changes (`VISIT_SETTLED`). To correct it, cancel the payment first.
- Tariffs, reports. Each act has a colour, picked from the calendar palette or any custom colour (colour chooser or a "#rrggbb" code); a new act without one gets the least-used palette colour.

**Charges du cabinet**
- **Charges** sidebar group (right « Charges », the responsible doctor by default) with three pages: Charges, Charges récurrentes, Types de charges. **Charges**: the months to record on top (when some are due), then the cabinet's expenses (loyer, salaires, CNSS, eau…), each of a type, to someone, paid on a day, in a space, with a remark. Search, type, space and Payée entre filters; total, count and biggest expense; 25 a page; deleted charges are kept out of the list and totals.
- **Types**: one list for the whole cabinet, each with an optional usual amount offered when a charge is entered; a type in use can't be deleted.
- **Récurrentes**: a charge that comes back every month (Loyer, 8 000 MAD, le 5, from a first month; the 31st falls on the month's last day). Each month due waits in **À enregistrer**, on top of the Charges page (late ones marked, last 12 months), until recorded in one click (amount and date editable, once per month). Stop / resume / delete; recorded charges stay.
- **Statistiques › Résultat**: encaissé (payments minus refunds) minus charges per month over the period, chart and table, with the margin.

**Team and communication**
- Staff, roles (owner, doctor, secretary…), absences, sessions and activity log.
- Internal chat, with the unread count on the header's Inbox button.
- Meetings and notifications.

**Medicines (AMMPS)**
- The ordonnance suggests medicines from the national AMMPS list (about 9,950), shared by every cabinet: one line per medicine (name, dosage, form) with its boxes and lowest PPV, each word typed matched on its own ("doliprane 1g"). Withdrawn and suspended medicines are never suggested.
- Each doctor's own layer: favorites first, their label, usual posology and duration, hidden medicines, and their medicines outside the list. Managed in Paramètres › Mes médicaments, and from the ordonnance (★, 🔖, "Ajouter à mes médicaments").
- Medicines always show the AMMPS name and dosage (doctors set only posology, duration, favorite, hidden). Renewing an old ordonnance flags what has been withdrawn since.
- Ordonnance lines are snapshots: what was printed never changes, whatever happens to the list later.

**Assistant (DeepSeek)**
- An « Assistant » button in the floating dock (bottom right, above Accueil and Inbox) opens a side panel where any staff member asks about the cabinet in French, Arabic or darija: who is in the waiting room, today's agenda, what was collected, unpaid visits, a patient's next appointment, Comptabilité and statistics figures, or where to do something. Answers link to the right page.
- Read-only and administrative only: its tools reuse the app's services within the person's rights and current space, and never read consultations, prescriptions, bilans, antécédents or vitals; no CIN, phones masked. Conversations are each person's own, kept 30 days; the journal records that a question was asked, not its text.
- One Cabinova DeepSeek key on the server; a cabinet gets the assistant through its plan or an exception in Super Admin › Fonctionnalités (« Assistant IA »).

**Settings**
- Cabinet, spaces, opening hours, tariffs, integrations (Google), profile, Mes médicaments (doctors).
- French and Arabic, with full RTL support.

### Super Admin (`admin-web` + `admin-api`)

- Tenants: creation, database provisioning, subdomains.
- Plans, features catalog and billing, with a `billing:sweep` script.
- Platform users, security (2FA), audit log, support, settings and a technical view (with the DeepSeek account's balance behind the assistant).
- Médicaments: the shared AMMPS list (counts, search, status filters) and its imports. A Super Admin uploads the AMMPS export (.xlsx); the import is all or nothing, never deletes a medicine, and refuses a file that looks incomplete (under 80 % of the active medicines, or over 5 % unreadable lines). Every import is audited.

### Landing (`apps/landing`)

- Marketing homepage in French, light only: for now the hero, « Pourquoi Cabinova », « Nos solutions », the pricing and the footer (the other sections are being redesigned one by one).
- Product docs under `/docs`.

## Getting started

```bash
pnpm install
```

1. Create `.env` files from the examples. The variables are listed in the next section.
2. Set up the platform database and seed the first admin:
   ```bash
   pnpm --filter admin-api db:migrate
   pnpm --filter admin-api db:seed
   pnpm --filter admin-api db:seed-demo   # optional demo cabinet
   ```
3. Run the four main apps:
   ```bash
   pnpm dev
   ```
   Start the landing separately with `pnpm dev:landing`.

In development, open a cabinet at `http://{subdomain}.localhost:3002`.

### Medicines database (optional)

Without it, everything runs; ordonnances then suggest only each doctor's own medicines.

1. Create a dedicated Neon database and put its owner URL in `apps/admin-api/.env` as `MEDICINES_DATABASE_URL`. admin-api creates and migrates the tables at startup (`packages/medicines-db`).
2. Give clinic-api a role that can only read, and put its URL in `apps/clinic-api/.env` as `MEDICINES_DATABASE_URL`. clinic-api also opens every session read-only.
   ```sql
   create role medicines_reader login password '…';
   grant connect on database <medicines_db> to medicines_reader;
   grant usage on schema public to medicines_reader;
   grant select on all tables in schema public to medicines_reader;
   alter default privileges in schema public grant select on tables to medicines_reader;
   ```
3. Fill it once with the AMMPS export, then refresh it from Super Admin › Médicaments:
   ```bash
   pnpm --filter admin-api medicines:import ~/Downloads/medicaments-ammps.xlsx
   ```
4. Run `pnpm --filter admin-api db:seed` once so the Super Admin gets the `medicines:read` / `medicines:write` permissions, and apply the cabinet migration `0041_medication_overrides` with **Migrer**.

## Environment variables

Each API validates its variables at boot (`src/config/env.ts`). Never commit real values.

| App | Variables |
| --- | --- |
| `admin-api` | `DATABASE_URL`, `DATABASE_MIGRATION_URL`, `MEDICINES_DATABASE_URL` (optional: owner URL of the medicines database; fill it with `pnpm medicines:import <file.xlsx>`), `TENANT_DB_ADMIN_URL`, `TENANT_SECRETS_KEY`, `TENANT_SECRETS_KEY_VERSION`, `TENANT_SECRETS_PREVIOUS_KEYS`, `TENANT_BASE_DOMAIN`, `WEB_ORIGIN`, `CLINIC_APP_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL` (optional: the assistant's balance), `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `PORT`, `TRUST_PROXY`, `NEON_WS_PROXY`, `SLOW_REQUEST_MS`, `LOG_ALL_REQUESTS` |
| `clinic-api` | `DATABASE_URL`, `MEDICINES_DATABASE_URL` (optional, ideally a read-only role), `TENANT_SECRETS_KEY`, `TENANT_SECRETS_KEY_VERSION`, `TENANT_SECRETS_PREVIOUS_KEYS`, `TENANT_BASE_DOMAIN`, `CLINIC_APP_URL`, `PLATFORM_WEB_ORIGIN`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL`, `DEEPSEEK_MODEL` (optional: the assistant), `RESEND_API_KEY`, `EMAIL_FROM`, `PORT`, `TRUST_PROXY`, `NEON_WS_PROXY`, `SLOW_REQUEST_MS`, `LOG_ALL_REQUESTS` |
| `admin-web` | `API_URL` (default `http://localhost:4000`) |
| `clinic-web` | `CLINIC_API_URL` (default `http://localhost:4100`; needed at build and at start) |
| `landing` | `NEXT_PUBLIC_CLINIC_APP_URL`, `NEXT_PUBLIC_TENANT_BASE_DOMAIN` (both optional) |

## Scripts

Run these from the repo root:

| Command | What it does |
| --- | --- |
| `pnpm dev` | admin-api, admin-web, clinic-api, clinic-web in parallel |
| `pnpm dev:landing` | Public site on :3001 |
| `pnpm typecheck` | Type-check every workspace |
| `pnpm lint` | oxlint for the APIs, eslint for the web apps |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | End-to-end tests against a throwaway database (needs Docker) |
| `pnpm build` | Build everything |
| `pnpm --filter admin-api medicines:import <file.xlsx>` | Imports the AMMPS export into the medicines database once (`MEDICINES_DATABASE_URL`) |

## Testing

- **Unit tests:** `pnpm test`.
- **End-to-end tests:** `pnpm test:e2e`.
  - Docker starts Postgres 17 behind Neon's WebSocket proxy, plus an S3 mock (`apps/admin-api/test/docker-compose.yml`). The APIs run the same Neon driver as in production.
  - The suites provision real cabinets and run clinic-api in-process.
  - Stop the containers with `pnpm --filter admin-api test:e2e:db:down`.
- **CI** (`.github/workflows/ci.yml`) runs typecheck, lint, unit tests, every build and the end-to-end suite on each PR and on pushes to `master`.

## Conventions

- **Icons:** each web app imports icons only from its own `@/components/icons` (Iconsax Bulk). Lint enforces this.
- **Time:** use `moroccoZone` from `packages/morocco-time`. Node's built-in time zone data is stale for Morocco.
- **i18n:** clinic-web keeps its messages in `fr` and `ar` JSON files, one per namespace. Every new string goes in both.
- **Money is for the owner:** the cash desk counts blind, so money totals are shown only to the owner.

## What's new

Add new entries at the top, as *date: what changed*.

- **2026-12-21**
  - **Landing: facts band**: under the hero, a light grey strip with four facts split by hairlines: « 1 base » de données dédiée à chaque cabinet, « AES-256 », « AMMPS » and « FR · ع ». Two by two on phones. Only true product facts, no usage numbers.
  - **Landing: « Témoignages »**: a section after « Fonctionnalités » with doctors' quotes in a shadcn carousel (Embla), on a light grey band. The title is on the left and the controls on the right: an outlined ‹, dots (the current one a long dark bar), and a plum ›. White bordered cards, three at a time on large screens, each with a star rating (partly filled for 4.8), the quote, the doctor and their city. No shadows. The names and quotes are placeholders for the layout; replace them with real customers before going live.
  - **Landing: « Fonctionnalités »**: a new section after « Nos solutions », taken from the Dirassa Pro site. Three tabs: Fonctionnalités générales, Médecin and Secrétaire. Each shows six cards with a small drawn picture (sample names and figures only) and a few more features below. No shadows.
  - **Landing: buttons**: the website's buttons follow one style. They have soft rounded corners (not pills). Filled buttons (`btn-3d` in `globals.css`) have a solid darker edge underneath that presses down on hover and click; its colour is set with `--btn-edge`. Secondary buttons (`btn-line`) are a thin outline in the text colour with the same pressing edge in dark navy (`--btn-edge` to change it), like « Poser une question → ». This applies to the hero, the navbar, the login dialog, the pricing cards and the footer's « S'abonner ».
  - **Landing: Iconsax Outline icons**: the website's icons are now all Iconsax in the Outline style (they were Bulk), including the arrows, chevrons, menu and plus that came from Lucide. The pricing plans use Health, Flash and Building, and the docs' « Démarrer » uses Flash. Only tick, close, spinner and the « enter » key stay on Lucide's thin outline (Iconsax has no plain version), plus the social brand marks.
  - **Landing: pricing** (`#tarifs`, fourth section): « Découvrez *nos offres* », a Mensuel / Annuel switch (« 2 mois offerts »), then the three plans from `PLANS` in `lib/site.ts` side by side (Starter 299, Pro 599, Enterprise 1 199 MAD / mois; 2 990, 5 990, 11 990 MAD / an). Pro is plum with a yellow « Le plus choisi » badge; each card has its icon, price, a « Commencer l'essai » button, one line about it, and a white « Inclus » box. No shadows.
  - **Landing: new palette**: the marketing site now uses violet `#5B45BF` as its brand colour, yellow `#FFF480` (`--sun`) for accents on violet panels, and off-white `#FAFAFA` for soft surfaces. Every brand-coloured element follows through the `--brand` token; the clinic and admin apps keep the plum.
  - **Landing: animated « Fonctionnalités » cards**: the pictures come alive once on screen: rows slide in and a soft highlight walks through them, bars grow and light up under the pointer with their figure, the visits curve draws itself with a pulsing peak, progress bars fill, the permission switches flip on in turn and can be clicked, the agenda blocks pop in, and the messages and assistant chats play out with a typing indicator, then start over. On hover the card's frame warms to the brand tint and the title turns violet. Still with reduced motion.
  - **Landing: full-width navbar**: after SimplePractice's, the top bar is now a full-width white bar fixed at the top of every page (no floating pill, no transparent state over the hero). Logo and sections on the left, « Se connecter » (opens the cabinet sign-in dialog, now also on desktop) and « Demander une démo » on the right; a hairline appears under it once the page scrolls. On the homepage (from 1280 px wide), before any scroll, the bar keeps to the hero's white half (logo, sections, « Demander une démo »; `<Navbar split />`) so the animated stage on the right runs the full screen height; from the first scroll, or with the menu open, it spans the full width. The « Fonctionnalités » mega menu opens full width under it, and the mobile menu folds out under it too.
  - **Landing: « Fonctionnalités » menu**: in the navbar, « Fonctionnalités ⌄ » opens a mega menu laid out after SimplePractice's (on hover or click; Escape or a click outside closes it). A wide yellow card (title, a line, and « Vue d’ensemble » and « Demander une démo » as outline buttons) beside a picture card for the latest feature (« Nouveau » : les médicaments du Maroc dans vos ordonnances), then four titled columns of feature pages: le cabinet au quotidien, le suivi des patients, piloter le cabinet, sécurité et accompagnement (`FEATURE_MENU` in `lib/site.ts`). On mobile it folds into the menu. The pages `/fonctionnalites/<slug>` are still to design and 404 until then.
  - **Landing: « Comment ça marche »** (`#comment`, after « Pourquoi Cabinova » and the target of the hero's second button): « Prêt à recevoir vos patients *en trois étapes* », three steps on a dashed line (vous nous contactez, vous préparez le cabinet, vous recevez vos patients), each with a small animated drawing made of shapes and icons, never a screen of the app. Below, four reassurances the product backs up (nothing to install, French and Arabic, a database per cabinet, health data for doctors only), then « Essayer 7 jours gratuitement » and « Poser une question ».
  - **Landing: contact page** `/contact`: a centred header on a faint grid (« Parlons de *votre cabinet* »), three cards lit by a violet spotlight that follows the pointer (e-mail, demo, help centre; `SpotlightCard`), then one large card with a beam of light running around its border (`BorderBeam`). On its left a violet panel: « Trois étapes, *rien de plus* » and the social links; on its right the form: subject chips, floating-label fields (name, e-mail, optional phone and cabinet, message), consent to the terms and privacy policy. With no server behind the site yet, « Envoyer » opens the visitor's e-mail app with the message written out to support, then shows « Votre message est prêt ». The navbar and footer « Contact » links open it, and the footer's Produit links now work from any page.
  - **Landing: footer wordmark**: « Cabinova » in huge letters across the bottom of the footer, cut by the bottom edge, filled with a faint tone and a fine grid, fading into a dark shadow that rises from the bottom with a faint violet light (decorative, hidden from screen readers).
  - **Landing: animated hero background**: the hero's floating cards now sit on a slow WebGL gradient (ShaderGradient, `@shadergradient/react` with `@react-three/fiber` and `three`) in the violet, a deep indigo and a touch of yellow. It loads in the browser only, renders once near the screen, fetches nothing from elsewhere and stands still with reduced motion. The phone photo stays in `public/` but is no longer used.
  - **Landing: « Nos solutions » on plum**: the section now sits in a plum panel with a still backdrop (`PlumBackdrop`): depth towards the bottom, a light plum glow and a warm gold glow, a soft light in the middle, a fine dot grid fading to the edges and a hairline of light along the top. White text and lines.
  - **Landing: « Guides »** (`#guides`, the last section before the footer), laid out like a blog teaser: « Prenez Cabinova en main *pas à pas* » with a line beside it, then three picture cards (topic pill, reading time, title, « Équipe Cabinova », « Lire le guide → ») that open real documentation pages: Premiers pas, Encaisser une visite, Double authentification. The picture zooms slightly on hover.
  - **Landing: legal pages** `/politique-de-confidentialite` and `/conditions-d-utilisation`, in the layout of the school project's site (`LegalPage`): a centred header with the pill, the title with a serif accent and the update date; then a numbered table of contents that stays in view, « L’essentiel » in a plum box, the numbered sections and a contact box. Written for Cabinova (health data seen only by doctors, a database per cabinet, the assistant limited to admin data, 7-day trial, payment by transfer). The footer links to both. To review with a lawyer before going live.
  - **Landing: testimonial cards refined**: a quote mark in a soft plum tile (it fills plum on hover, and the card border warms) beside the rating in a small pill with smaller stars; the quote in quotation marks; the doctor with plum initials in a soft ring, and the city in a grey pill.
  - **Landing: animated « Activité du cabinet »** (in « Une meilleure façon… »): when it comes into view, every figure counts up (164 visites, 85 %, 42 / 128 / 20 min, 2 542 patients), the presence ring and the sparkline draw themselves, the +12 % badge springs in, the three cells rise in turn and the patients card glides in, then floats slowly with a soft pulse on its latest point; a live dot beside « 7 derniers jours ». Still with reduced motion.
  - **Landing: animated « Pourquoi Cabinova » drawings** (`feature-mocks.tsx`): while on screen, a new patient arrives in the waiting room every few seconds (card, count and queue update, a live dot pulses); the doctor and secretary tiles float, the cabinet tile sends out rings and patients pop into the empty slots; the quick durations get picked in turn, the highlight slides over and the end time follows. Still with reduced motion.
  - **Landing: « Questions fréquentes »** (`#faq`, just above the footer): two columns. On the left « Vos questions, *nos réponses* », a line and a « Nous écrire » button to the support address; on the right the six questions as separate bordered cards in a shadcn accordion (Radix). The open card turns plum with white text and its + becomes a − in a white circle; one open at a time, the first open by default.
  - **Landing: specialties pile**: in « Pourquoi Cabinova », a white card under the three points with « 12+ spécialités, un seul logiciel » beside the specialties as white pills tumbled into a pile (`SpecialtyPile`). When it comes into view they drop in one after the other and settle at their angle; with reduced motion they are simply there. The middle point of the strip above is now « Français et arabe ».
  - **Landing: « Nos solutions »** (`#solutions`): « Un cabinet plus simple *à faire tourner* », centred, over four points in a 2 × 2 grid: Toute l'équipe sur la même page, Moins de temps sur l'administratif, Aucun paiement oublié, Votre activité en clair. Thin lines cross between them with a small ring where they meet; each point has its icon in a bordered circle tinted with a palette colour, and they appear one after the other. No shadows, no unbacked figures. The stethoscope photo `solutions-stethoscope.jpg` is no longer used.
  - **Landing: specialties card pattern**: the plum « 12+ spécialités » card in « Pourquoi Cabinova » now has a pattern of hand-drawn medical objects behind it (`apps/landing/public/specialties-pattern.jpg`), under a plum veil that deepens towards the chips.
  - **Landing: Urbanist font**: the website's text is now set in Urbanist (Google Fonts, through `next/font`), in place of Instrument Sans, and the italic accent words (« mieux organisé », « Essayez Cabinova aujourd'hui ») are in Playfair Display italic in place of Instrument Serif.
  - **Landing: hero text**: the hero's left side is bolder and simpler: a « — LOGICIEL MÉDICAL » label, the title in heavy sans with « cabinet médical » in plum, the subtitle, a plum « Essayer 7 jours gratuitement » pill with a white arrow circle beside « Comment ça marche » with a play circle, then two figures (12+ Spécialités | 7 jours Essai gratuit). The quote and the doctors' initials are gone.
  - **Landing: hero photo**: the hero's right half now shows a photo of a plum stethoscope on dark satin (`apps/landing/public/hero-stethoscope-plum.jpg`) under a light dark veil. The three floating cards (Rendez-vous, Ordonnance, Reçu) are dark glass with white text, and the navbar's « Demander une démo » is a white glass pill over it.
  - **Landing: animations**: the hero comes in line by line (label, title, text, buttons), then its three cards fade and grow in. Each section below fades in and rises a little the first time it scrolls into view, and the four figures under the hero appear one after the other (`components/ui/reveal.tsx`, with `motion`). People who ask their system to reduce motion see everything as is.
  - **Landing: « Une meilleure façon de gérer votre cabinet »**: a section after « Pourquoi Cabinova » with two rows that alternate text and a drawing of the app. First, a pitch with three points that open one at a time (a plum bar marks the open one) beside the dashboard, cropped at its frame's edge. Then the week's activity with a presence ring and a « Patients du cabinet » card over its corner, beside a pitch for the modern tools and the assistant. Sample figures only, no shadows.
  - **Landing: « Pourquoi Cabinova » redesigned**: one grey panel under the centred title. On top, three white cards each with a small drawing of the app (the waiting room, the doctor and secretary working together, picking a visit's length) and « En savoir plus → »; underneath, a white strip with Encaissement immédiat, the specialties and Dossiers protégés beside an icon. The plum specialties card with the doodle pattern is gone.
  - **Landing: « Pourquoi Cabinova »** (`#fonctionnalites`, after the hero, replacing the features grid): a pill label, « Tout pour un cabinet *mieux organisé* », then three cards side by side. « Rendez-vous en un clic » (a small booking form: patient, hour, motif, Réserver), a plum card in the middle with « 12+ spécialités » and the specialty chips, and « Encaissement immédiat » (Paiement reçu, the receipt summary, Imprimer le reçu). The drawings are of the app, not live data.
  - **Landing: new footer**: on the hero's dark plum. A last call (« Prêt à simplifier votre cabinet ? Essayez Cabinova aujourd'hui ») beside « Recevez nos nouveautés » (an e-mail field and a yellow « S'abonner »; with no mailing tool yet, it opens an e-mail to support). Below: the logo, a one-line description and social icons (`SOCIAL` in `lib/site.ts`, still "#": to replace before launch), the Produit, Ressources and Cabinova columns, and « Votre cabinet » with two tiles (Mon cabinet opens the sign-in dialog, Demander une démo). Bottom line: ©, Confidentialité des données, Support.
  - **Landing: hero only, light only**: the homepage keeps only the navbar and the new hero; the other sections (specialties, figures, features, roles, how it works, security, pricing, testimonials, FAQ, CTA, footer) are removed until each is redesigned. The site has no dark mode any more (no theme toggle, no theme script, no dark palette), including the docs.
  - **Landing: new hero**: the first screen is split in two. On white: « Le logiciel qui organise votre cabinet médical » with plum italic accents, two calls to action (essai gratuit, comment ça marche), a doctor's quote (the same placeholder as the testimonials) and the specialties count. On a dark plum stage: three floating glass cards (rendez-vous, ordonnance, reçu) above a bar of facts (7 jours d'essai, 1 base par cabinet, AES-256). Over the hero the navbar is flat (sections above the white half, sign-in and demo in white above the dark one) and becomes the floating pill once the page scrolls.
  - **Cabinova mascot**: a smooth warning-yellow rounded square with a warm orange shade, wearing a surgical mask (`CabinovaMascot`, built on the MIT-licensed Fuzzy Mascot from ui.devsloka.in with new `mask`, `shadeColor` and `shadeOpacity` options; adds the `motion` package). Its eyes follow the pointer, it blinks, breathes and hops on click. It replaces the icon on the clinic app's empty pages (salle d'attente, agenda, patients vus, patients, dépenses, absences, réunions, notifications, messages, retards de paiement, documents, ordonnances and paiements du dossier) and appears in the assistant panel's header, empty chat and « thinking » row. It is also the cabinet's picture in the switcher at the top of the sidebar and in its menu.
  - **Watermark opacity**: Paramètres › Papier à en-tête has an « Opacité » slider under « Logo en filigrane » (3–30 %, 7 % by default and for letterheads saved before): the preview follows it live, and every printed document (ordonnances, certificats, lettres, bilans) uses it. Stored in the letterhead's JSON (`watermarkOpacity`), no migration.
  - **Solid alerts**: the clinic app's alerts are now solid cards in the palette (yellow with ink text, red, blue-teal, green) with an icon tile, a bold title, a softer line and their own button — one `Notice` component (`components/notice.tsx`): Reste à payer, Rendez-vous à fixer, the dossier's reminder and permanent note, the subscription banner, the unpaid-charges bar, « déjà un rendez-vous », no-show risk, double booking, absences' conflicts, vitals already taken and the permanent-deletion warning.
  - **Note RDV (doctor → desk)**: in the dossier, « Note RDV » beside « Prendre rendez-vous » lets the doctor ask for the next visit: the act, in N days or months (presets 15 jours, 1/3/6 mois, the day shown), and an optional word for the desk. « Patients vus » then shows a « Vérifier » button beside « Détail » on that patient's latest visit (for staff with the agenda; hovering it shows « Rendez-vous à fixer · demandé par Dr … », the plan and the word): it opens the booking form filled from the note (act, doctor, comment, the planned day — today if it's past). The desk keeps the day or picks another and saves; the note is then done. One note per patient at a time: while it waits, « Note RDV » shows a dot and opens on it, filled in, to edit (« Enregistrer ») or withdraw. API `GET/POST /patients/:id/appointment-notes` (a second → 409 `APPOINTMENT_NOTE_EXISTS`), `PATCH /patients/:id/appointment-note`, `DELETE /appointment-notes/:id`, `POST /appointment-notes/:id/booked` (tenant migrations `0065_appointment_notes`, `0066_appointment_note_one`: one pending note per patient, older duplicates removed).
  - **Unpaid recurring charges, always in view**: a thin yellow bar fixed across the top of the app (above the sidebar and the top header), on every page, when at least one recurring charge (loyer, CNSS…) has a month that is due and not recorded yet. It shows how many and the total, and leads to Charges du cabinet. It disappears once every due month is recorded. Shown to whoever manages the charges (`expenses` permission), from `GET /recurring-expenses/dues`.
  - **Permanent patient deletion**: the responsible doctor can delete a file for good from its « ⋯ » menu (active or archived), after typing their own password again. Everything about the patient is erased: visits, consultations, prescriptions, certificates, bilans, documents (stored files too), charges and payments, so Comptabilité and the caisse no longer count them. The Journal d'activité keeps who deleted whom. Archiving stays the usual, reversible way out. API `POST /patients/:id/purge` (owner only, 5 tries a minute).
  - **Own bilans in the Bilan tab**: when a test isn't in the list, a doctor types it in the search and picks « Ajouter « … » » to add it with its unit. It joins « Mes bilans » for the whole team (doctors can remove it; past results keep it). API `GET/POST /lab-tests`, `DELETE /lab-tests/:id` (tenant migration `0064_lab_tests`). The bilan search now matches whole words, accents aside.
  - **Archived patients in searches**: searching a patient (Patients page, the ⌘K search, the booking and walk-in picker) also finds archived files, after the active ones and marked « Archivé », so an old patient isn't re-created by mistake. Without a search, lists still show active files only. The agenda can't book an archived file: the picker shows it greyed out with a hint to unarchive it first (API `GET /patients?search=` returns archived matches too).
  - **Assistant IA (DeepSeek)**: an « Assistant » button in the floating dock (bottom right) opens a chat where the team asks about the cabinet (waiting room, agenda, cash desk, unpaid visits, patients' appointments, Comptabilité, statistics, where to do something). DeepSeek answers through read-only tools over the app's own services, within each person's rights and space, with administrative data only (nothing medical, no CIN, phones masked). Conversations are kept 30 days per person. Off by default: a cabinet gets it through the new feature `assistant` (plan or exception in Fonctionnalités) once `DEEPSEEK_API_KEY` is set; Super Admin › Technique shows the account's balance (migration `0063_assistant`, API `/assistant/*`, `GET /integrations/deepseek`).
  - **Tables, one cleaner look** across the clinic app (`components/ui/table.tsx`): quieter headers, more room in rows and at the edges, finer lines, a light hover and aligned figures. States use one badge (`components/status-pill.tsx`), file numbers one font, and patients are always « NOM Prénom ».
  - **Comptabilité, one line per visit** (no longer grouped by patient): date, patient, acts, amount paid (with what is still owed under it), couverture, **Facture** (Oui once someone prints or saves a payment receipt of the visit; Non again if its payments are all cancelled), **État de la mutuelle** (Oui / Non, the visit's own answer), payment method and doctor. The PDF (now landscape) and Excel exports have the same columns (migration `0062_visit_followup`, API `GET /accounting/visits`, `POST /payments/:id/printed`).
  - **Paramètres › Couvertures**: the cabinet manages its own coverage list (add, rename, remove), started with CNSS, CNOPS, AMO Tadamon, FAR and private insurance. The patient form picks from it in a select, where the team can also add a new one, and Comptabilité filters by it. Renaming updates the patient files; a removed one stays on the files that have it (table `coverages`, API `/coverages`, migration 0061).
  - **Patient form**: every field is in view (no folded sections), without example placeholders in phone, CIN, e-mail and emergency contact.
  - **Salle d'attente › Bilan**: a doctor now sees the patient's past results there too (table and charts), as in the patient's sheet; the desk still only adds results.
  - **Agenda**: hovering an appointment (day, week and month views) shows the patient's full name, the date and the time.
  - **Statistiques › Affluence**: « Origine des rendez-vous », how many were booked in the agenda and how many came without an appointment (straight to the waiting room), with their shares (API `affluence.origins`).
  - **Statistiques › Vue d'ensemble**: two new panels under the activity chart: « Par motif » (the motifs picked on the appointments, from Paramètres › Motifs) and « Médicaments les plus prescrits » (the ordonnance lines of the period, with how many patients). They follow the period, space and doctor filters (API `GET /reports` returns `motifs` and `medicines`).
  - **Acts in colour everywhere**: the cash dialog's tariff chips are tinted in each act's colour (with its abbreviation), the day list's act filter shows the colour dot, and the reports' « by act » list uses the act badges (they already were on the agenda, the cash desk, the dossier and the visit sheets).
  - **Comptabilité › À la mutuelle (Tous / Oui / Non)**: shows only the visits sent to the mutuelle, or only those that were not; the lines, the totals and the PDF/Excel exports follow it (`?mut=oui|non`, API `sentToMutuelle=yes|no`).
  - **Comptabilité › Année**: a year picker (this year and the four before) next to « Période personnalisée »; it sets the period to 1 January – 31 December of that year.

- **2026-12-12**
  - **Rich text editor**: a « Style du texte » menu (Paragraphe, Titre 1 to 6), a font menu (Arial, Georgia, Times New Roman, Verdana, Tahoma, Courier New, Comic Sans MS) and a text colour, in every editor (certificats, lettres, comptes rendus, bilans, ordonnances, notes). The API keeps headings and only those fonts and plain colours; documents and the dossier show and print them.
  - **Paramètres › Papier à en-tête** (doctors, new tab): each doctor builds their letterhead — logo (photos shrunk to 600 px, SVG kept), the French side and the Arabic side (name, specialty lines, and one rich text field for the rest: diplomas, what they treat, in colour or as a list), the footer band's text (the coloured band itself is always printed at the foot of the page) and the accent colour, with the logo as a faint watermark if wanted. A live preview shows it on each document (ordonnance, certificat, compte rendu, lettre, bilan) in A4 or A5; once saved, all of the doctor's printed documents carry it instead of the plain header (« Revenir à l’en-tête simple » undoes it). New `letterheads` table (migration 0060); the API takes JSON bodies up to 1 MB for the logo.
  - **Auth pages redesigned** (connexion, mot de passe oublié, invitation, sécurité): split layout, the form on one side with icon fields, a « Connexion sécurisée » note and the language switch, a dark panel on the other in the theme's colours: a headline, a quote signed « L'équipe Cabinova » and the modules (Agenda, Salle d'attente, Dossier médical…), large screens only, mirrored in Arabic.
  - **Caisse du jour**: lists only the finished visits (Terminé), with an Acte column (the billed acts, or the booked one); the Rendez-vous column is gone.
  - **Comptabilité**: the mutuelle filter takes several at once (`?mutuelle=cnss,far`), in the page, its PDF and its Excel.
  - **Patients' last names in capitals**: shown so as they're typed and saved so by the API (« El Ouafi » → « EL OUAFI », accents kept); migration 0059 puts the existing ones in capitals too.
  - **Paramètres › Mes modèles** (doctors): a tab each for Compte rendu, Lettre, Bilan, Ordonnance and Certificat, the doctor's own models. Comptes rendus and lettres (new `document_models` table, migration 0058) show first in the dossier's example picker, with the patient's blanks filled; an ordonnance type (medicines, posology, duration, advice) is added to the visit's ordonnance from « Ordonnance type », withdrawn medicines flagged as when renewing; bilans and certificats use the models the dossier already had.
  - **Paramètres on two levels**: tabs for the groups (Mon compte, Cabinet, Agenda & tarifs, Sécurité), the group's sections as a row below; a new section only needs its `group` in `SETTINGS_SECTIONS`.
  - **Dossier: Constantes | Cycle glycémique**: the left column's card has two tabs; Cycle glycémique shows the latest 3 days as on the paper sheet (a column per meal, avant / 2 h après, amber over target, red under 0,70), « Tout voir » opens every day, editable, in a side sheet (a day typed there is linked to the visit). The constantes' note shows above their tiles.
  - **Dossier: an « Accompagnant » tab**: the accompagnant's certificat and bilan biologique (one each per visit), with their history; « Terminer » delivers them with the patient's and the summary prints them. Certificat and Bilan biologique are the patient's alone now (`only` on both tabs). The patient may have several certificats and bilans in one visit (« Ajouter un autre… », numbered « Certificat 2 · … »), each once the one before is written; opening one folds the others to a line (title, start of the text, « Modifier »), still delivered by « Terminer », which reopens the one it stops on.
  - **Salle d'attente: the visit's constantes reopen to correct**: they are saved linked to the visit (migration 0057, `vital_signs.appointment_id`); reopening the patient's Constantes shows them filled in, with who took them and when, and « Mettre à jour les constantes » corrects that record (`PUT /patients/:id/vitals/:vitalsId`) instead of adding a second one. Constantes taken earlier today, before the link, are picked up too.
  - **Patient form asks before closing**: on the new-patient and Modifier forms, a click outside the sheet, Escape or ✕ asks « Quitter sans enregistrer ? » (« Rester », focused, or « Quitter »); « Annuler » closes at once.
  - **Payments: time and age of each visit**: the patient sheet's Paiements and the dossier's history show the visit's hour and « il y a 1 mois » beside its date.
  - **The appointment's act follows the dossier**: saving the visit's acts (Prix tab, « Terminer », or the checkout) sets the appointment's act to the first act billed, unless its own act is still on the bill; the agenda, its act filter and colour, the day list and the dossier header follow. Free lines (no act) change nothing. The other way too: a visit not yet billed opens its Prix (dossier and desk checkout) with the act booked already on the bill. The « Acte » column (day list, salle d'attente, « Patients vus ») shows every act billed, the act booked until then. **Acts are badges everywhere**: one `ActBadge` (`components/act-badge.tsx`) in the act's agenda colour, abbreviation then name (colour looked up in the price list when not given; free lines grey): lists, board cards, dashboard, patient sheet, dossier header, bills and payment histories, calendar dialogs; past two, a « +N ».
  - **Page transitions**: opening a clinic page (and each Paramètres section) fades it in with a 6px rise, 260 ms; the sidebar and top bar stay still; off with the system's reduce-motion setting.
  - **Colour themes**: the header's sun/moon menu has « Couleurs »: Thème 1 · Prune (the current palette, default) and Thème 2 · Sarcelle (from #0E9594: teal brand, sidebar and accents, no plum). Remembered per browser (cookie `cabinova-palette`, applied on the server: no flash); charts follow through `--series-1/2`. A new theme is a CSS block plus an entry in `lib/palettes.ts`.
  - **Patient sheet › Bilan and Cycle glycémique**: the same two panels as in Salle d'attente, outside a visit (not for an archived patient). A doctor's Bilan tab is the dossier's (every result, table and charts); the desk only adds.
  - **One for the accompagnant per visit**: in the dossier, Certificats and Bilan biologique take one draft for the patient and one for an accompagnant (the button « Pour un accompagnant » goes once it is added); the API refuses a second accompagnant certificat (not cancelled) or bilan on the same visit (`COMPANION_CERTIFICATE_EXISTS`, `COMPANION_LAB_REQUEST_EXISTS`).
  - **Mutuelle needs a coverage**: « Mutuelle : Oui » (checkout, Patients vus) is greyed out with a hint when the patient's file has no coverage (Aucune); the API refuses it too (`MUTUELLE_NO_COVERAGE`). « Non » always works.
  - **Employees without access**: « Ajouter un employé » (Employés) now asks only for the name and the HR file: no e-mail, role, spaces or invitation. The person (role « Employé ») is on the payroll but cannot sign in, never appears in Équipe and takes no seat of the offer; their sheet has Désactiver / Réactiver. Accounts are still made in Équipe. New tenant migration `0056_users_email_optional` (`users.email` may be null).
  - **Already booked**: choosing a patient who has an appointment on a later day, in « Nouveau rendez-vous » or « Patient sans RDV », shows it (« Ce patient a déjà un rendez-vous : … »). If the patient is at the desk and wants to be seen today, « Il est là : le recevoir aujourd’hui sans RDV » (after a confirmation) puts them in the waiting room sans RDV and deletes the later appointment for good.
  - **Cycle glycémique**: the sheet a diabetic patient fills at home (before and 2 h after breakfast, lunch and dinner, in g/L) is copied at the desk, Salle d'attente › Cycle glycémique: a row per day saved as you leave it, values above target in amber and hypos (< 0,70) in red, an average per column; « 120 » is read as 1,20 g/L. New tenant migration `0055_glycemia_days`.
  - **Salle d'attente › Bilan**: beside Constantes, the desk enters the analysis results a patient brought; they land in the doctor's Bilan tab. The desk can remove only what it added.
  - **Ressources humaines** (new sidebar group, two new permissions « Employés » and « Salaires », the responsible doctor's by default): **Employés** lists the team with each member's HR file (poste, CIN, téléphone, adresse, naissance, embauche, espace de rattachement, salaire de base, n° et part CNSS / AMO, IR mensuel), cards for active employees, the monthly salaries and the files still missing, search and filters (actifs / désactivés, espace, rôle); « Ajouter un employé » adds someone without access to the app (see Employees without access). **Salaires** runs the payroll month by month: « Nouveau mois » makes a payslip for every active employee with a file (CNSS and IR copied from their last payslip, else from the file), each payslip takes primes, heures sup., absences non payées and avances with brut and net worked out live, « Avant de valider » lists what to fix (no salary, no CNSS number, negative net, new employees to add), then Valider (locked) → Marquer payé (with the day), or Rouvrir; a draft month can be deleted. Each payslip prints as a « Bulletin de paie » (A4, gains / retenues, net in words, signatures). **Mes bulletins** shows every member their own payslips once validated, with the year's totals. New tenant migration `0054_hr_payroll`.
  - **Comptabilité** (Gestion, the responsible doctor's: « Rapports de caisse » permission): every patient seen in the period with visits, actes, remises, facturé, encaissé and reste dû, and the totals of all matching patients (cards and table footer). Filters: Aujourd’hui / 7 jours / 30 jours / Ce mois-ci or Du … au …, space, search (name, CIN, phone, N°), mutuelle, and Tous / Reste dû / Soldés; columns sort (who owes most first by default); a name opens the patient's file. An overpaid visit never offsets another's debt. « Exporter » gives every matching line (not only the page): PDF (« État comptable des patients », A4, from the print dialog: Enregistrer / Imprimer) or Excel (.xlsx, amounts as numbers, a bold total row).
  - **Dossier redesign**: the top bar and the Patient card's header on the sidebar's plum; the Patient card shows the file number (copy in one click), the age and the mutuelle as chips, then the details two to a row (no « À prévenir » box). « Dernières constantes » puts out-of-range values first with « ↑ Élevée » / « ↓ Basse », shows changes as arrows, and never cuts a unit; the constantes history shows each measurement as a card of tiles with « n valeurs à surveiller ». The « Renouveler » button left the top bar (past ordonnances stay in the Ordonnance tab's history). « Consultation terminée » names whom each certificat and bilan is for.
  - **Bilan biologique saved by « Terminer »**: during a visit the tab starts with « Ajouter un bilan » (the patient's) and « Ajouter un bilan pour un accompagnant » (in a companion's name, no « Pour » choice); no Enregistrer / Imprimer. « Terminer » saves them all (corrected if saved by an earlier « Terminer ») and they are printed from « Consultation terminée ». « Reprendre » in the history adds a new bilan from a past one. Outside a visit the single form keeps Pour, Enregistrer and Imprimer.
  - **Certificat delivered by « Terminer », then « Consultation terminée »**: during a visit the Certificat tab starts with « Ajouter un certificat » (« Retirer » to drop it), empty until a model is picked or text written, for the patient, and « Ajouter un certificat pour un accompagnant » adds one in a companion's name (no « Pour » choice during a visit); no Enregistrer / Imprimer. « Terminer » saves the notes, the documents and the price, then creates the certificates (each once, even if Terminer stopped and is clicked again), completes the visit and shows « Consultation terminée »: this visit's ordonnance, certificats, bilans, comptes rendus and lettres, each with « Imprimer », then « Retour à l’agenda ». Outside a visit the tab keeps « Enregistrer et imprimer ».
  - **Motif prefilled from the booking**: in the dossier, the consultation's Motif starts with the motifs given at booking (e.g. « Diabète, Céphalées ») while the doctor hasn't written one, and is saved with the notes; no separate « Motif donné à la prise de rendez-vous » box and « Reprendre » button.
  - **Board card**: the time chips stay on one line; the act moved under the patient's name.
  - **Nouveau rendez-vous from any page**: a patient calls, the desk books without leaving the page. « Nouveau rendez-vous » at the top of the sidebar, the « R » key and ⌘K › Nouveau rendez-vous open the booking dialog over the current page: search the patient or create the file, the day's appointments beside the form. The dashboard's button and the patient sheet's « Prendre rendez-vous » / « En planifier un » / « Enregistrer et prendre rendez-vous » open it too, patient filled in. Shown to members with the agenda right.
  - **Page header icons in brand**: the icon box beside each page title (Patients, Caisse, Paramètres, Absences, Dépenses, Réunions, Notifications, Équipe) is a plum circle with a white icon.
  - **Dossier header: no « Imprimer » menu**: each document is printed from its own tab (ordonnance, certificat, bilan biologique) or reprinted from its history.
  - **Compte rendu and Lettre saved by « Terminer »**: during a visit the two tabs have no Enregistrer / Imprimer; « Terminer la consultation » saves what was written (nothing written: nothing saved) with the notes, and reprinting is from each tab's history. Outside a visit they keep their buttons.
  - **Prix consultation saved by « Terminer »**: no Enregistrer button in the dossier's Prix consultation tab; « Terminer la consultation » saves the notes, then the acts, mutuelle and réduction, and stops with « Ajoutez le prix de la consultation avant de terminer. » (opening the tab) while no act is entered. The notes are kept either way. clinic-api enforces it too: a visit can't be set to « Terminé » without at least one act in its price (409 `PRICE_MISSING`), from the dossier, the agenda panel or État du jour.
  - **Notifications page** (`/notifications`, « Voir toutes les notifications » under the bell): everything kept (90 days), grouped by day (Aujourd'hui, Hier, date), Toutes / Non lues, a filter by type, « Tout marquer comme lu », « Voir plus » 30 at a time; a click marks it read and opens it. API `GET /notifications/all?kind=&unread=&page=&pageSize=`.
  - **Notifications: four kinds only**: a new patient, a new appointment (walk-ins included), a payment received and a mutuelle switched to Oui or Non. Sent to the responsible doctor(s) and the visit's doctor, never to the person who did it. Arrivals, absences, cancellations, team joins, meetings and devis/factures are no longer notified, and older notifications of those kinds no longer show.
  - **Motifs de rendez-vous as a list**: the booking form and the walk-in sheet pick one or more motifs (up to 10) from the cabinet's list, searchable, with « Ajouter « … » » for a missing one; the free-text motif is no longer asked (an appointment's earlier text stays shown and kept when it is edited). New Paramètres › Motifs (rename, remove, count of appointments); renaming renames past appointments, removing keeps them. Tenant migration 0053 adds `appointment_motifs` (seeded with 22 common motifs) and `appointments.motifs text[]`; API `GET/POST /appointment-motifs`, `GET /appointment-motifs/manage`, `PATCH/DELETE /appointment-motifs/:id`, appointments take `motifs`. Shown as tags in the waiting room's Motif column and in the dossier's « Motif à la prise de rendez-vous ».
  - **Caisse en retard: KPI cards**: Reste à encaisser and Visites non soldées; they follow the table's filters. Footer « Depuis le début · 500 max »: counted on the 500 most recent unpaid visits (the desk's limit).
  - **Salle d'attente fits without scrolling**: names, Acte and Motif wrap; « Risque » and « En retard » sit under the file number and the arrival time; Source shows from 2xl screens; « Ouvrir le dossier » is an icon (label from 2xl).
  - **État du jour: the panel's actions on each row**: the next step as a button (« Arrivé » / « Ouvrir le dossier »), then a ⋯ menu with Statut, Modifier and Supprimer définitivement. Modifier opens the appointment's form in the Agenda tab (`?modifier=<id>`).
  - **Delete an appointment for good**: « Supprimer définitivement » in the appointment panel (calendar), behind a confirmation; `DELETE /appointments/:id` (permission `agenda`, logged in the activity). Refused (409 `APPOINTMENT_HAS_RECORDS`) when the visit has a consultation, an ordonnance or a charge, which would go with it; cancel those instead. Certificates, letters, requests and results stay in the dossier, unlinked.
  - **Archiving a patient asks for a motif**: required in the dialog (3–300 characters), stored with the file (tenant migration 0052 adds `patients.archive_reason`) and shown on the archived file under « Archivé le … »; restoring clears it. `POST /patients/:id/archive` now requires `{ reason }`.
  - **Salle d'attente: Âge column** after Patient (« 34 ans », from the birth date; « Non renseigné » without one); can be hidden from the columns menu.
  - **Initials avatars in the brand plum**: round, plum background, white letters (patient sheet header, visit detail, Équipe, Mon profil, Absences, Messages and the new-conversation list, the new-meeting participants, the account button). Archived/disabled ones stay grey; Réunions keeps its per-person colours.
  - **Mutuelle is always a switch**: Oui / Non everywhere the visit's answer shows (checkout, a paid visit, the visit's Détail, the dossier's Prix consultation; tables such as Patients vus keep the Oui/Non text), for the doctor and the desk alike; it saves at once. clinic-api drops the `MUTUELLE_LOCKED` rule (a desk could not take back a doctor's Oui); the « Réduction et mutuelle » permission is now « Réduction ».
  - **Constantes from the waiting room**: a ♥ « Constantes » icon button (tooltip, like « Il est parti ») on each Salle d'attente row (everyone: front desk, nurse, doctor) opens a sheet with the constantes form; it closes once saved. The patient sheet's Constantes tab now shows only the history (date, who took them, the values with unusual ones in amber, the note), the latest first.
  - **Patient sheet › Rendez-vous: time between visits**: the Historique header says « Dernière visite : il y a 3 semaines » (or « aujourd'hui »); each finished visit shows « 2 mois après la précédente » (days under 2 weeks, then weeks, months, years; « Le même jour que la précédente »). Counted between visits marked Terminé only.
  - **Ordonnance remembers the posology**: on « Enregistrer », the posology and duration written for a medicine (AMMPS or the doctor's own) become that doctor's usual ones (Paramètres › Mes médicaments, via `PUT /medications/ammps/:id/override` or `PATCH /medications/custom/:id`), so the next pick fills them in. Only when they differ from the usual; a blank field keeps the old value.
  - **Ordonnance: numbered medications**: the composed text numbers each medication (1., 2., 3.: its own `<ol start>`, so how to take it stays unnumbered below); a medication added to a reworded text takes the next number; the printed ordonnance is numbered too. clinic-api keeps `ol start` when it cleans the HTML.
  - **Interrogatoire et examen: one white card per field**: Motif, Observation, Diagnostic, Conduite à tenir, Prochaine visite, Antécédents and Note permanente fill their card's white sheet (no second bordered box inside); the sheet shows the focus ring. `RichTextEditor` takes `bare`.
  - **Dossier tabs: Ordonnance right after Bilan biologique** (before Prix consultation); the number shortcuts follow the new order (Ordonnance is 6).
  - **Salle d'attente › Partis sans consultation** highlighted: the list on the teal highlight (`bg-highlight`, #119DA4) with white text; « Il est revenu » stays a white button.
  - **The patient sheet opens over any page**: a patient's name (Salle d'attente, Patients vus, État du jour, Patient aujourd'hui, the dashboard, the agenda's panel, ⌘K) adds `?patient=…` to the current page instead of leaving for Patients; closing it leaves you where you were. Mounted once in the clinic layout (`usePatientHref`).
  - **Patient aujourd'hui cards are lighter**: no N° de dossier, no doctor (name or initials); the time, act and status (« En retard », the wait or consultation time, « Fini à ») share the top line, the patient's name below. Search by N° still works.
  - **Rendez-vous › État du jour** (new tab before Agenda): the day's appointments as a table, by start time: Heure, Patient (N° de dossier), Téléphone, Médecin (with several doctors), Acte, Statut. Filters: name or N° de dossier, statut (« Confirmé » by default), acte (Paramètres › Tarifs), jour (today by default; refreshed every 30 s on today); « Réinitialiser les filtres » brings the defaults back. Also in the sidebar under Agenda (shortcut J).
  - **Deep plum sidebar** (`#2c1320`, light and dark mode): the frame around the page, light text; active, hovered and focused items are a white pill with plum text and a plum marker; light-plum cabinet tile and unread badge.
  - **« Non renseigné(e) » the same everywhere**: italic, in a dashed rounded pill (`EmptyValue`, new kind `notProvidedFem` for « Non renseignée »): tables (Patients, Salle d'attente, Patients vus, Charges), the patient sheet's empty blocks (with « Compléter » beside it), Statistiques › Sources.
  - **Salle d'attente: Motif column** after Acte: why the patient comes, as typed at booking (the dossier's « Motif donné à la prise de rendez-vous »), two lines at most with the full text on hover; can be hidden from the columns menu.
  - **Patient form › Informations complémentaires in the two-layer card**: each folded group (Adresse et e-mail, Couverture, Contact d'urgence…) shows its title and summary in the grey frame; opened, its fields sit on the white sheet.
  - **Patient sheet tabs in the two-layer card** (all of them: Aperçu, Rendez-vous, Paiements, Constantes, Documents, Ordonnances, Certificats): Prochain rendez-vous, Identité, Adresse, Couverture, Contact d'urgence and the note get their icon and title in the grey frame, the content on the white sheet; blocks side by side keep the same height. Rendez-vous: « À venir » and « Historique » each in their own card, the visits listed on the sheet. Paiements: « Reste à payer » and its amount in the frame, the visits on the sheet. Constantes: each group (Informations générales, Endocrinologie, Cardiologie…) with its name in the frame and its fields on the sheet. Ordonnances: each one's date, doctor and Réimprimer in the frame, the medicines on the sheet. Certificats: « N certificats » in the frame, the list on the sheet. Documents: « Classer comme » in the frame with the categories and drop zone on the sheet; « N documents » and the category filters in the frame, the files on the sheet.
  - **Charges: create a type inside the charge dialog**: « + Nouveau type » at the end of the Type list (or straight away when there is none) opens a name field in place; Entrée adds the type and selects it, Échap goes back to the list. No more leaving the dialog for Types de charges.
  - **Charges du cabinet** (the school project's charges, for the cabinet): a **Charges** sidebar group with three pages (Charges, with the months to record on top; Charges récurrentes; Types de charges), recurring monthly charges whose due months wait to be recorded, types with a usual amount, and a Résultat tab in Statistiques (encaissé − charges, month by month). New right « Charges » (Encaissements et tarifs), the owner's by default. API `expenses/` (`/expenses`, `/expense-types`, `/recurring-expenses`, `/reports/result`); tenant migration 0051 (`expense_types`, `recurring_expenses`, `expenses`; named expenses since `charges` are a visit's honoraires).
  - **Équipe › Permissions**: a « Permissions » item in each member's menu opens its own dialog that lists the rights of their role (Dossiers médicaux, Statistiques, Réduction et mutuelle, Historique et clôtures, Remboursements, Tarifs) with a switch to give or take one away for that person only; changed rights are marked, can go back to the role's default, and the team list shows « N permissions modifiées ». All fourteen rights, grouped Accueil (Agenda et rendez-vous, Dossiers administratifs, Encaisser, Clôturer la caisse: on for both roles) / Soins / Encaissements et tarifs / Administration (Paramètres du cabinet, Équipe, Abonnement, Journal d'activité), start from the role and can be switched for the person; a member with Équipe can't change their own account or the owner's. Only the Google agenda link and team meetings stay the owner's. Enforced by the API (`can()` in `auth/roles.ts`); the app hides what can't be used. Tenant migration 0050 (`users.permissions`).
  - **Settings lists on one white area**: medication lists (AMMPS, own medicines), patient sources, devices and opening hours sit straight on the card's sheet, no box inside the box (`SHEET_LIST`).
  - **Équipe: seat cards (Médecins, Secrétaires) in the two-layer card**: title and count in the grey frame, bar and message on the white sheet.
  - **Dossier › Prix consultation in the two-layer card**: title and visit line in the grey frame, acts, mutuelle, réduction, totals and Enregistrer on the white sheet (the Encaissements dialog is unchanged).
  - **Certificat for « Un accompagnant »** (as the bilan): Pour le patient / Un accompagnant + name; the name fills {patient} (age and CIN left blank), or the new {accompagnant} blank in the présence model; history shows « Pour … ». Tenant migration 0049 (`certificates.companion_name`).
  - **Patient dossier in the two-layer card**: consultation sections, antécédents, ordonnance, prescription and payment histories, bilan (add + results), and the side panel's sections.
  - **Paramètres and Congés et absences in the two-layer card** too (SettingsCard: title, description and action in the grey frame; content and footer on the white sheet).
  - **Titled tables in the same two-layer card** (Encaissements: Visites du jour, Paiements en retard, Mouvements): title and controls in the grey frame, the table on the white sheet. Shared in `components/panel.tsx` (`Panel`, `FRAME`, `FRAME_HEADER`, `SHEET`).
  - **Statistiques → Patients breakdowns cleaner**: Sexe, Âge, Couverture and Sources in one grid of equal panels; bars are the real share (28 % fills 28 %), thinner; « N nouveaux » as a small badge; Non renseignée listed last.
  - **Chart and stat panels** (Statistiques, Tableau de bord, Encaissements › Historique) in the school project's two-layer card: a soft grey frame with the title and controls, a white sheet inside with the content.
  - **Statistiques cards** use the dashboard's KpiCard (as in the school project): coloured icon tile, uppercase title, ⋮ with the explanation, grey panel with the figure, the change and the period; sparklines dropped. KpiCard gains `tone` and `compact`.
  - **Statistiques → Patients: Sources des patients** — patients seen in the period by their file's source (with how many were new), Non renseignée included; follows the period, space and doctor filters.
  - **Historique / Clôtures: Période personnalisée** — a du … au … calendar (two months) beside the presets, kept in the URL (`?du=&au=`), cleared with ×.
  - **Clôtures → Détail**: a sheet with the close (space, who, when), the count against the expected cash (juste / excédent / manque), what was expected per payment method, the note, and that day's payments with their receipts.
  - **Caisse en retard filters**: search by patient or file number, how late (week / month / 3 months), rien réglé / partiellement réglé, doctor (with several); the header sums what the shown visits owe. The list now holds the 500 latest late visits.
  - **No more "—" for missing data**: a short muted word instead (Non renseigné, Inconnu, Non noté, Sans motif, Non calculé, Non facturé, Pas de données, Première mesure), in fr and ar.
  - **Partial payment from the visit's Règlement tab**: a "Montant reçu" field (the full amount by default); a smaller amount is recorded and the rest stays owed, shown in Caisse en retard.
  - **Encaissements → Caisse en retard** (second tab, for the desk too): visits that still owe something (earlier days, and today's once finished — Patients vus — or partly paid; fully paid ones never), with the amount left, how many days late, and Encaisser.
  - **Date de naissance** is typed, not picked: JJ / MM / AAAA, digits only, moving to the next part on its own (Backspace goes back; "/" too). An impossible day (31/02, half typed) is refused by the form.
  - **Nouveau rendez-vous**: "Patient existant / Nouveau patient" tabs as in Patient sans rendez-vous; a new file is created in the same window, then chosen for the appointment (date, time and act kept).
  - **Mutuelle**: once it's **Oui**, the front desk sees "Oui · indiquée par le médecin" as text (payment window and the visit's Détail) and can't take it back; only a doctor can (the API refuses it too: `MUTUELLE_LOCKED`).
  - Salle d'attente and Patients vus: the **Médecin** column is replaced by the patient's **Source** (how they came to the cabinet, built-in or the cabinet's own); appointments now carry `patient.source` and `patient.coverage`. The waiting room also shows a **Couverture** column (CNSS, CNOPS…; "Aucune" without one).
  - Salle d'attente: an **En retard** badge beside the arrival time when the patient came more than 5 minutes after their appointment time (hover: by how many minutes). Never on a walk-in.
  - Calendrier: visits added with **Patient sans rendez-vous** no longer show on the calendar (they stay in the waiting room, Patient aujourd'hui and Patients vus).
  - **Patients vus**: a date filter (today by default, back to any past day; kept in the URL as `?jour=`), with an "Aujourd'hui" shortcut back.
  - The bottom dock is gone: the search (⌘K) is in the header, and one round button in the bottom-right corner unfolds the chat and Accueil (quick message to the front desk), and carries the unread count. On the dossier, which has no app header, the search unfolds with them.
  - Sidebar: the purple "Besoin d'aide ?" card is now a plain "Contacter le support" link (it also stays as an icon when the sidebar is collapsed).
- **2026-12-07**
  - Staging: the landing page is hidden behind a "bientôt disponible" page (not indexed) until the GitHub variable `LANDING_PUBLIC` is set to `true`; console and cabinets are unchanged. `certificate.sh` no longer leaves a cabinet off the certificate when the catalog can't be read.
  - Patient **Source**: a cabinet can add its own answers ("+ Ajouter une source…" at the end of the list, e.g. a neighbourhood pharmacy). They're saved for the whole team (`patient_sources`, migration 0048) and listed after the built-in ones. The responsible doctor renames or removes them in **Paramètres → Sources des patients** (a rename follows on the patient files; a removed source stays on the files that have it).
  - Patient sans rendez-vous: a **Motif** field (optional, like the agenda's), shown at the top of the dossier.
  - A cabinet with a single doctor no longer sees a doctor picker: hidden in Patient sans rendez-vous and in the agenda's filter (the only doctor is used).
  - Deployment groundwork (AWS): Docker images for the 5 apps (`deploy/docker/`) and the server in `infra/` (Terraform, t3.small in Stockholm, Session Manager only). Until a domain is bought, the platform answers at `<ip>.sslip.io`: landing at the root, Super Admin at **console.**, each cabinet at its subdomain.
  - Security updates: Next.js 16.4.2 → 16.4.6 in the three web apps (cookie exposure, cross-client response injection, `use cache` leaks), `ws` 8.23 in both APIs, `dompurify` 3.5 and `cross-spawn` 7.1.2 by pnpm override; `pnpm audit --audit-level high` passes again.
  - Deploy pipeline: `.github/workflows/deploy.yml` builds the 6 images to ghcr.io once CI passes on `master`, then releases on the server through Session Manager (off until the repository variable `DEPLOY_ENABLED` is `true`).
  - Reserved subdomains: a cabinet can no longer be created on `console`, `admin`, `www`, `api` and other platform names (« Ce sous-domaine est réservé à la plateforme. »).

- **2026-11-24**
  - Dossier reopened from Patients vus (visit already « vu »): **Terminer la consultation** stays in the header and saves the corrections, then goes back to the agenda; the visit stays completed (no new status change).

- **2026-11-23**
  - Patients vus › Détail: the visit's Mutuelle: the dossier's Oui / Non, which the desk can change until the visit is paid (whoever set it); once paid, « Mutuelle : oui / non » as text. API `PUT /appointments/:id/mutuelle` (409 `NO_CHARGE` before the acts are entered).
  - Patients vus: a **Mutuelle** column (Oui / Non, as answered at checkout; « — » before checkout), hideable from Colonnes. `charge.mutuelle` added to the appointments' account.
  - Tables: **Colonnes ▾** to show or hide columns, remembered per table in each browser — Patients, Encaissements (mouvements, clôtures de caisse), Caisse du jour, Salle d’attente, Patients vus (`components/table-columns.tsx`: cells carry `data-col`, a style rule hides the unticked ones, so server-rendered tables work too).
  - Ordonnance text, as doctors write it on paper: each medicine's name underlined in bold, then « posologie pendant durée » on the line below (no numbers, no « Durée : »), in the preview and on the printed sheet.
  - Dossier, Ordonnance: one form (médicament, posologie, durée) with **Enregistrer**: the medicine joins the ordonnance (seen in the preview below, where it can be reworded or removed) and the form clears for the next one (Enter in Posologie goes to Durée, Enter in Durée adds); in a preview already reworded, it is added at the end of the medicines. A medicine left in the form is added when the consultation ends or the ordonnance prints.
  - Dossier, Antécédents: **Modèles** like the Motif's (the doctor's saved phrases, one click inserts one; the phrases API's `history` field).
  - Patients vus aujourd’hui: the folder button now reads **Dossier**.
  - Medicines: doctors no longer rename AMMPS medicines. Paramètres › Mes médicaments keeps only usual posology, duration, favorite and hidden; suggestions and ordonnances always show the AMMPS name and dosage. Labels set before are dropped (tenant migration 0047 drops `custom_name` and `custom_dosage` from `medication_overrides`), and with them the « AMMPS updates to review » card and `POST /medications/ammps/:id/override/accept-ammps`.
  - Dossier, Bilan biologique: **Pour** the patient or **Un accompagnant** (a spouse, a parent…): their name, printed in place of the patient's with « Accompagnant(e) de … (N° dossier) » below; kept in the patient's history marked « Pour … », renewed for the same person. Tenant migration 0046 adds `companion_name` to `lab_requests`.
  - Dossier, Bilan biologique history: « Reprendre » is now « Renouveler ».
  - Dossier, Bilan: a whole lab report at once. One date, the tests ticked in one list that stays open (with **Valider**), then a value per test (Enter moves to the next), and **Ajouter N résultats** saves them all. A line that fails to save stays to try again.
- **2026-11-22**
  - **Dock**: a floating bar at the bottom centre of every page (clinic pages and the dossier) with the search (⌘K, moved out of the header), the chat (replacing the round button bottom-right) and, for doctors, **Accueil** with the 4 quick messages (moved out of the Messages panel). The secretaries' quick-message cards now sit above it.
  - **Quick messages to the front desk**: above the search of the Messages panel, doctors get 4 one-click messages (Faites entrer le patient suivant, Pouvez-vous venir au cabinet ?, Faites patienter, j’ai un peu de retard, Apportez-moi le dossier du patient). Each secretary of the current space sees it pop up bottom-left, with the doctor's name, role, space and time, and a short chime (made in the browser, no sound file), until **Compris**. Checked every 5 s; unseen messages older than 2 hours are dropped. Tenant migration 0045 adds `staff_alerts`; API `POST /chat/alerts`, `GET /chat/alerts/pending`, `POST /chat/alerts/:id/seen`.
  - New appointment form: a **Motif** field (why the patient comes, optional), shown at the top of the dossier's Motif section during the visit, with **Reprendre** to copy it into the doctor's note. Moving an appointment on the agenda keeps it. The **Praticien** select is hidden when the space has a single doctor. Tenant migration 0044 adds `appointments.motif`.
  - Patient form: a **Source** select (how the patient came to the cabinet: bouche à oreille, adressé par un médecin, Internet, réseaux sociaux, passage devant le cabinet, autre), optional, shown in the file's Identité card. Tenant migration 0043 adds `patients.source`.
  - Checkout: the Mutuelle Oui / Non toggle shows the choice in color (Oui green, Non red).
- **2026-11-16**
  - Dossier, Bilan › Graphiques, redesigned for patients with many bilans: a list of tests on the side (grouped as on a lab report, searchable, each with its last value, trend and a small curve) and one large chart for the test picked, with Tout / 1 an / 6 mois, round axis values, min / moyenne / max, the change since the previous value (in units, and % when meaningful) and its values in a table. A single measure shows a message instead of an empty chart.
  - Every **Imprimer** in the cabinet app (ordonnance, certificats, bilans biologiques, comptes rendus, lettres, reçus, devis, factures) opens a print dialog instead of a new tab: the document previewed exactly as printed, A5 / A4 where offered, then **Annuler**, **Enregistrer (PDF)** (a PDF of the sheet, made in the browser, about 70 KB) or **Imprimer** (the document only). Ctrl / ⌘ click still opens the page in a new tab. The print pages themselves no longer have a toolbar (A5 / A4, Imprimer / PDF): the dialog has those buttons.
  - Ordonnance: **Aperçu et modification**, a rich editor under the lines showing the whole ordonnance (numbered medicines, posology, duration, advice). It follows the lines until the doctor rewords it; then that text is saved and printed as is, with "Recomposer à partir des lignes" to start again from the lines, and a warning when the lines change after the rewording (migration `0042_prescription_body`).
  - Medicines, step 1: the shared medicines database (`packages/medicines-db`, migration `0000_baseline`: `medications`, `medication_imports`, `pg_trgm`). admin-api migrates it at startup when `MEDICINES_DATABASE_URL` is set.
  - Medicines, step 2: admin-api reads the AMMPS export (.xlsx, inline or shared strings): columns found by header, prices to DH ("4.303.00 DH", "10,70 DH", "SANS PPV"), status to marketed / not marketed / withdrawn, bad lines and repeated ids reported. The 2026-11-15 file reads in full: 9,947 medicines.
  - Medicines, step 3: the AMMPS import, all or nothing: new medicines added, only real changes updated, medicines no longer in the file marked inactive (never deleted), returning ones reactivated. Refused, with nothing changed, when the file has under 80% of the active medicines or over 5% unreadable lines. One import at a time; one cut off by a restart is released after 15 minutes. `pnpm medicines:import <file.xlsx>` runs it once (the 2026-11-15 file: under 2 s).
  - Medicines, step 4: Super Admin **Médicaments** page (Administration): active / marketed / not marketed / withdrawn counts, the searchable list with status filters, the import history, and **Importer la liste AMMPS** (drop the .xlsx, see what was added, changed or retired, or why the file was refused). New permissions `medicines:read` / `medicines:write` (run `pnpm db:seed` once so the Super Admin gets them); every import is in the audit journal.
  - Medicines, step 5: each doctor's own medicines data in the cabinet database (migration `0041_medication_overrides`): `medication_overrides` (their wording, usual posology and duration, favorite or hidden, per AMMPS medicine, with the AMMPS name and dosage saved alongside to spot later AMMPS changes) and `custom_medications` (products outside the AMMPS list). Ordonnance lines may now keep `ammpsId` / `customMedicationId` next to the text they print, which never changes once saved.
  - Medicines, step 6: clinic-api reads the medicines database (`MEDICINES_DATABASE_URL`, every session read-only) and `/medications` serves doctors:
    - `search?q=` from 2 letters, accents aside: their own medicines and the AMMPS list, one line per medicine (name, dosage, form) with its boxes and lowest PPV, their wording, posology, favorite and hidden ones applied, never a withdrawn or inactive medicine, favorites first;
    - `favorites`, `overrides` (with "updated by the AMMPS" when the AMMPS changed what they renamed), `PUT / DELETE ammps/:id/override`, `POST ammps/:id/override/accept-ammps`, CRUD `custom`;
    - `check-renewal`: before renewing an ordonnance, the lines whose medicine was withdrawn, left the list, or was deleted (warnings only).
    Without the medicines database, search falls back to the doctor's own medicines.
  - Medicines, step 7: the ordonnance's medicine field suggests from 2 letters, each word matched on its own ("doliprane 1g", "amlor 5"): favorites ★ first with their usual posology, the AMMPS list (dosage, form, substances, boxes, lowest PPV, "Non commercialisé" / "Mis à jour par l'AMMPS"), the doctor's own medicines, then what they prescribed before, and "Ajouter « … » à mes médicaments" for anything typed. Picking fills the line and its usual posology, then moves to the posology. On a picked line, ★ makes it a favorite and 🔖 keeps its posology as the usual one. Renewing an old ordonnance flags the lines whose medicine has since been withdrawn, left the list, or was deleted.
  - Medicines, step 8: **Paramètres › Mes médicaments** (doctors only; each doctor's own): AMMPS updates to review ("Prendre la nouvelle valeur" or "Garder la mienne") when the AMMPS changed the name or dosage of a medicine they renamed; their AMMPS medicines (their label with the official name below, usual posology and duration, favorite, hidden), customised from a search of the list or reverted to the AMMPS values; their medicines outside the list (add, edit, favorite, delete). Medicine names stay readable in Arabic (isolated as left-to-right text), here and in the ordonnance suggestions.
- **2026-11-15**
  - Dossier, Bilan: results as a tests × dates grid.
  - Dossier, Bilan: Tableau / Graphiques switch, with a curve per test.
- **2026-11-14**
  - Tarifs: a custom colour for an act, shown everywhere in the agenda (migration `0040_act_custom_color`).
  - Prix consultation / checkout: Mutuelle oui/non per visit (migration `0039_charge_mutuelle`).
  - Agenda: filter by act.
  - Dossier header: Renouveler l'ordonnance, an Imprimer menu for the visit's documents, and the shortcuts help.
  - Dossier: tabs that always fit (Plus menu), keys 1–9, counts and unsaved markers.
  - Dossier: the permanent note is editable again, as a rich editor at the top of Interrogatoire et examen.
  - Maladies chroniques removed from the app and the database (migration `0038_drop_chronic_conditions`, which deletes the stored values).
  - Allergies removed from the app (header chips, appointment panel, antécédents, API) and from the database (migration `0037_drop_allergies`, which deletes the stored allergies).
  - Patient sheet: the Note administrative is gone (no longer in the form); the sheet shows the Note permanente instead, so the patient has a single note.
  - Dossier header: clinical alert chips replace the repeated identity and the allergies strip.
  - Dossier: book the patient's next appointment without leaving the page, with a small calendar and the day's appointments beside the form.
  - Dossier: Lettres tab replaces Historique (migration `0035_letters`).
  - Dossier: Compte rendu tab, like Lettres (migration `0036_letter_kind`).
  - Lettres and Compte rendu: a list of examples to start from.
  - Dossier: Bilan biologique tab, fifth, with custom bilans, print page and history (migration `0034_lab_requests`).
  - Dossier: Documents tab, third (history and upload, shared with the patient sheet).
  - Dossier: Bilan tab, second, for the analyses done outside (migration `0033_lab_results`); Bilan biologique stays a placeholder for now.
  - Dossier: a compact left column (one patient card with a line per detail, latest constantes three to a row) that fits the screen without scrolling.
  - Dossier: the Interrogatoire et examen tab now holds Motif, Antécédents, Observation, Diagnostic (rich editors) and Traitement; constantes, conduite à tenir and the next-visit note left the tab (migrations `0031_rich_dossier`, `0032_rich_diagnosis`).
  - Global search finds patients (name, phone, CIN, file number).
  - Tarifs: each act has a colour, and the agenda colours appointments by act instead of by status (migration `0030_act_color`).
- **2026-11-13**
  - Dashboard: period filter (7 days, 30 days, 90 days, 1 year or a date range) instead of the space toggle; the space choice moved to a dropdown.
  - Sidebar: Patient aujourd’hui (the flow board) in the Agenda group, and a marker on the active item.
- **2026-11-10**
  - Agenda: new Tableau tab, a kanban board of the day's patient flow.
  - Paid visits are read-only in the checkout (UI and API).
  - New icon (airplane) for Congés et absences.
  - Patient sheet: Ordonnances and Certificats history tabs (doctors only).
  - At the end of an appointment's day, Confirmé becomes Absent and Planifié becomes Annulé.
  - Header chips for the waiting room ("Suivant") and the current consultation.
  - "Reprendre la consultation" in the waiting room.
  - Wider status dropdown.
  - Owner KPIs on the *Visites du jour* tab, and a read-only "Voir" sheet.
  - Unpaid table removed from *Caisse du jour*.
  - Landing page redesign with light and dark modes, and a fixed security section.
  - Header Inbox button with the unread count.
