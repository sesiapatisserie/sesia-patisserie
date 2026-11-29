# Sesia Pâtisserie — site vitrine

Refonte complète du site de **Sesia Pâtisserie**, pâtisserie artisanale à Essarts-en-Bocage
(Vendée). Site statique rendu côté serveur, pensé pour être rapide, accessible et
entièrement modifiable depuis un seul fichier de contenu.

## Stack

| Brique | Choix |
| --- | --- |
| Framework | Next.js 16 (App Router, React 19, TypeScript strict) |
| Styles | Tailwind CSS v4 (thème et tokens définis dans `src/app/globals.css`) |
| Typographies | Cormorant Garamond (titres) + Jost (textes), via `next/font` — auto-hébergées |
| Animations | CSS + IntersectionObserver, aucune librairie tierce |
| Rendu | 100 % statique (SSG) — aucune base de données, aucun service externe |

Toutes les pages sont prérendues à la compilation : le site peut être hébergé sur Vercel,
Netlify, ou n'importe quel hébergeur Node.

## Démarrage

```bash
npm install
npm run dev        # http://localhost:3000
```

Autres commandes :

```bash
npm run build      # build de production
npm run start      # sert le build de production
npm run lint       # ESLint (config Next flat)
npm run typecheck  # TypeScript sans émission
```

Copier `.env.example` vers `.env.local` et renseigner `NEXT_PUBLIC_SITE_URL` avec l'URL
définitive : elle alimente les métadonnées SEO, le sitemap et les données structurées.

## En cas de souci à l'installation

**`Cannot find module '../lightningcss.win32-x64-msvc.node'` (ou l'équivalent
`@tailwindcss/oxide`) au premier `npm run dev`.**

Tailwind v4 s'appuie sur des binaires natifs compilés par plateforme, installés
comme dépendances optionnelles. npm les saute parfois quand l'arbre `node_modules`
a été construit en plusieurs passes ([npm/cli#4828](https://github.com/npm/cli/issues/4828)).
Le correctif est une réinstallation propre :

```bash
rm -rf node_modules && npm install      # PowerShell : Remove-Item -Recurse -Force node_modules
```

Ne pas supprimer `package-lock.json` : il référence déjà les binaires de toutes les
plateformes (Windows, macOS, Linux, x64 et arm64). Le regénérer ferait seulement
perdre les versions verrouillées.

## Modifier le contenu

**Tout le texte du site est dans `src/content/site.ts`.** Aucune connaissance de React
n'est nécessaire pour le faire évoluer :

| Bloc | Ce qu'il pilote |
| --- | --- |
| `site`, `contact` | Nom, description, adresse, téléphone, e-mail, coordonnées GPS |
| `openingHours`, `openingHoursCompact`, `openingHoursSchema` | Horaires affichés et horaires transmis à Google |
| `socials` | Réseaux sociaux — laisser `href: ""` masque le lien |
| `creations` | Catalogue : nom, catégorie, description, notes, prix, badges « signature » / « de saison » |
| `bespoke` | Page Sur mesure : occasions, déroulé, délais |
| `story`, `savoirFaire`, `pillars` | Page La Maison et sections éditoriales de l'accueil |
| `testimonials`, `faq` | Avis clients et questions fréquentes |

Ajouter une création revient à ajouter un objet dans le tableau `creations` — la page
et les filtres se mettent à jour automatiquement.

### Données à confirmer

Le site a été reconstruit à partir du contenu public de l'ancien site et des
informations de l'établissement. Trois blocs sont à **valider ou corriger** par la
maison avant mise en ligne, tous dans `src/content/site.ts` :

1. `openingHours` / `openingHoursCompact` — horaires donnés à titre d'hypothèse.
2. `creations` — noms, compositions et prix des pièces, à ajuster à la carte réelle.
3. `socials` — liens Instagram / Facebook (vides par défaut, donc masqués).

Les mentions légales (`src/app/mentions-legales/page.tsx`) attendent le SIRET et la
forme juridique.

## Passer aux photographies

Les visuels sont pour l'instant des **illustrations vectorielles au trait**
(`src/components/PastryArt.tsx`), volontairement sobres et sans dépendance externe.
Pour basculer sur des photos :

1. Déposer les images dans `public/images/`.
2. Ajouter un champ `image` à chaque entrée de `creations`.
3. Dans `src/components/CreationCard.tsx`, remplacer `<PastryArt … />` par
   `<Image src={creation.image} alt={creation.name} fill className="object-cover" />`
   (`next/image` optimise et sert automatiquement en AVIF/WebP).

Faire de même dans `Hero.tsx`, `src/app/page.tsx` et `src/app/maison/page.tsx` pour les
blocs décoratifs.

## Structure

```
src/
├── app/
│   ├── layout.tsx            en-tête, pied de page, métadonnées, données structurées
│   ├── page.tsx              accueil
│   ├── creations/            la carte, avec filtres par catégorie
│   ├── maison/               histoire, valeurs, savoir-faire
│   ├── sur-mesure/           mariages, anniversaires, délais
│   ├── contact/              coordonnées, formulaire, plan, FAQ
│   ├── mentions-legales/
│   ├── sitemap.ts robots.ts  SEO technique
│   └── opengraph-image.tsx   image de partage générée à la compilation
├── components/               composants d'interface réutilisables
├── content/site.ts           ► tout le contenu éditorial
└── lib/                      utilitaires et données structurées schema.org
```

## Formulaire de contact

Le formulaire compose un e-mail prérempli et l'ouvre dans la messagerie du visiteur :
aucun backend, aucun service tiers, aucune donnée collectée côté serveur. Pour un envoi
direct (sans passer par le client mail), brancher une route API dans
`src/components/ContactForm.tsx` — le point d'insertion est commenté dans le fichier.

## SEO & accessibilité

- Métadonnées et URL canoniques par page, Open Graph et image de partage générée.
- Données structurées `schema.org/Bakery` (adresse, horaires, contact) et `FAQPage`.
- `sitemap.xml` et `robots.txt` générés automatiquement.
- Navigation au clavier, lien d'évitement, contrastes conformes, `prefers-reduced-motion`
  respecté, contenu entièrement lisible sans JavaScript.

## Coffrets de Noël (paiement en ligne SumUp)

Page `/noel` : commande de deux coffrets, avec paiement en ligne sur la page sécurisée de
SumUp. Tant que `"active": true` dans `src/content/noel.json`, elle est mise en avant sur le site :
**bandeau noir** au-dessus du menu, **encart** sur l'accueil (après le bandeau défilant) et entrée
**« Noël »** dans le menu. Elle n'est pas dans le plan du site et reste `noindex` (page de saison).

### Ce qui se passe quand un client commande

1. Le formulaire envoie la commande au Worker (`POST /api/noel`), qui **recalcule le prix**
   depuis `src/content/noel.json` (le navigateur n'est jamais cru), **réserve les coffrets**
   dans une base D1 (le stock ne peut pas être dépassé, même avec 100 clients à la seconde) puis
   crée le paiement chez SumUp.
2. Le client paie sur la page SumUp (30 min de validité) et revient sur `/noel/merci`.
3. Le Worker **relit toujours le paiement auprès de SumUp** avant de valider (la notification de
   SumUp n'est pas signée, un faux appel ne peut donc rien valider), vérifie la référence, le montant
   et la devise, puis envoie **un seul e-mail** « Commande de Noël payée » à la pâtisserie.
4. Un panier non payé rend ses coffrets au stock après 35 minutes.

### Régler les coffrets, le stock et l'heure d'ouverture

Tout est dans `src/content/noel.json` : prix (en centimes), stock, créneaux de retrait, textes.
Pour ouvrir les commandes à **20h pile** un jour donné, renseigner `opensAt` en heure de Paris :

```json
"opensAt": "2026-12-01T20:00:00+01:00"
```

Avant cette heure, la page affiche un compte à rebours et le **serveur refuse les commandes**, quelle
que soit l'horloge du visiteur. Le formulaire s'ouvre tout seul à l'heure dite, sans recharger.
`closesAt` ferme de la même façon. Le contenu de la page (coffrets, prix) reste lisible avant
l'ouverture : pour la cacher aussi, ne publier qu'à 20h.

### Mise en service (une seule fois)

1. **SumUp** — se connecter sur <https://me.sumup.com>, puis *Paramètres → Pour les développeurs →
   Toolkit → Clés API → Créer*. Copier la clé tout de suite (SumUp ne la réaffiche pas) et noter le
   code marchand (du type `MCxxxxxx`).
2. **Cloudflare** — *Workers & Pages → sesia-patisserie → Paramètres → Variables et secrets* :
   ajouter deux **secrets** : `SUMUP_API_KEY` et `SUMUP_MERCHANT_CODE`. Ne jamais les mettre dans le code.
3. **Base de données** — le binding `DB` est déclaré dans `wrangler.jsonc`. Si Cloudflare ne crée pas
   la base tout seul au déploiement : `npx wrangler d1 create sesia-noel`, puis ajouter
   `"database_id": "<identifiant affiché>"` dans `wrangler.jsonc`. Les tables se créent seules.

Tant que ces secrets manquent, `/api/noel` répond « paiement indisponible » : rien ne casse.

### Tester sans argent

- **Sans compte SumUp** : `cp .dev.vars.example .dev.vars`, puis dans trois terminaux
  `npm run mock:sumup`, `npm run build`, `npx wrangler dev`. Ouvrir <http://127.0.0.1:8787/noel> : le
  faux SumUp propose « Payer », « Échec » et « Expirer ».
- **Bac à sable SumUp** : créer un compte test dans *Paramètres développeur → Sandboxes*, mettre sa
  clé et son code marchand dans `.dev.vars` (supprimer `SUMUP_API_BASE`) et payer avec les cartes de test
  de la [documentation](https://developer.sumup.com/online-payments/testing/).
- **Logique du Worker** : `npm test`.

### Après la vente

- Les commandes (nom, téléphone, e-mail) sont conservées dans la base D1. Une fois les coffrets
  remis, les supprimer : `npx wrangler d1 execute sesia-noel --remote --command "DELETE FROM orders"`.
- Un remboursement se fait dans SumUp ; il ne remet pas le coffret en stock (à ajuster dans `stock`).
- Mentionner ce traitement dans les mentions légales (paiement via SumUp, conservation limitée).

### Tester en ligne avant la mise en production

Un **second Worker, totalement séparé du vrai site** (`wrangler.test.jsonc` : autre nom, autre base
de données, adresse en `*.workers.dev` jamais indexée par Google). Le domaine `sesia-patisserie.com`
et le site en ligne ne sont pas touchés.

```bash
npx wrangler login          # une fois : ouvre le navigateur pour autoriser le compte Cloudflare
npm run deploy:test         # construit le site et le publie sur l'adresse de test affichée
```

1. Si Cloudflare ne crée pas la base de test tout seul : `npx wrangler d1 create sesia-noel-test`, puis
   ajouter `"database_id": "<identifiant affiché>"` dans `wrangler.test.jsonc` et relancer.
2. Dans Cloudflare : *Workers & Pages → sesia-patisserie-test → Paramètres → Variables et secrets* :
   ajouter `SUMUP_API_KEY` et `SUMUP_MERCHANT_CODE` du **compte bac à sable SumUp** (*Paramètres développeur →
   Sandboxes*). Aucun vrai paiement : utiliser les cartes de test SumUp.
3. Ouvrir l'adresse de test : accueil (bandeau, encart, menu), `/noel`, commande complète, retour de paiement.
   La commande de test envoie un **vrai e-mail** à `sesiapatisserie@gmail.com`.
4. Quand tout est validé : fusionner la branche dans `main` (mise en production), puis remplacer les secrets du
   vrai Worker par ceux du compte SumUp **réel**. Supprimer le Worker de test : `npx wrangler delete -c wrangler.test.jsonc`.

### Après Noël : revenir au site actuel

- **Automatique** : à la date `promoUntil` (14 décembre 2026, 0h), le bandeau, l'encart et l'entrée de menu
  disparaissent seuls et les commandes se ferment. Aucun déploiement à faire.
- **Définitif** : mettre `"active": false` dans `src/content/noel.json` et pousser. Le site redevient identique
  à celui d'avant Noël (les 11 pages existantes sont inchangées, vérifié page par page) ; `/noel` affiche
  « Les coffrets de Noël sont terminés » ; les commandes sont refusées. Les paiements déjà lancés se
  terminent normalement.
- **Nettoyage** : supprimer les données clients (commande de la section « Après la vente »), retirer les secrets SumUp.
- **Noël suivant** : remettre `"active": true` et mettre à jour dates, stock et créneaux dans le même fichier.
