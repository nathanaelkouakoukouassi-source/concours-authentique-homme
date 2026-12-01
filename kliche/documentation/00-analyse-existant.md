# 00 — Analyse de l’existant

*Date : 1er décembre 2026 — préalable à la Phase 1 (règle 1 et règle 10 de la directive).*

## 1. Ce que contient le dépôt

Le dépôt `concours-authentique-homme` ne contient **aucun code de Kliché**. Il héberge une autre application, en production :
la plateforme du **concours AUTHENTIQUE HOMME** (Ministère Porteur d’Amour).

| Élément | Constat |
|---|---|
| Framework | Next.js 16.3 (App Router) + Payload CMS 3.92 (back-office `/admin`) |
| Langage | TypeScript (vérification stricte désactivée au build : `ignoreBuildErrors: true`) |
| Base de données | MongoDB (adaptateur Mongoose de Payload, Atlas via Vercel) |
| Stockage | Vercel Blob privé (photos des candidats, vidéos, PDF) |
| Emails | Gmail (nodemailer) ou Resend |
| IA | API Anthropic pour noter les réflexions des candidats |
| Déploiement | Vercel (`vercel.json`, cron quotidien de sélection) |
| Taille | ~7 700 lignes TypeScript : 4 collections, 1 global, 16 routes API, site public d’un seul composant de 1 900 lignes |
| Tests | Aucun test automatisé |

### Fonctionnalités opérationnelles (concours)

Inscription en 4 étapes avec QCM, présélection automatique notée par IA, espace candidat par code, dépôt de travaux,
vote public par code email, notes du jury, classement 80/20, publication des résultats.

### Points notables (pour mémoire, hors périmètre Kliché)

- Limitation de débit en mémoire par instance (`isRateLimited`) : inefficace sur plusieurs instances serverless.
- Clé secrète dérivée de l’URL MongoDB à défaut de `PAYLOAD_SECRET` : pratique, mais couple deux secrets.
- `ignoreBuildErrors: true` : les erreurs de typage n’arrêtent pas un déploiement.
- Composant `contest-site.tsx` de 1 900 lignes : difficile à maintenir.
- Aucun test.

## 2. Conclusion : que réutiliser pour Kliché ?

| Question | Réponse |
|---|---|
| Fonctionnalités Kliché existantes ? | Aucune. |
| Modèle de données réutilisable ? | Non : MongoDB et modèle « concours », sans rapport avec photographes / galeries / sélections. |
| Architecture réutilisable ? | Partiellement en idée (Next.js, TypeScript), mais Payload + MongoDB ne correspond pas aux exigences de Kliché : base relationnelle (§26), trois applications séparées autour d’une API centrale (§2), permissions par studio et par rôle (§20), file de tâches (§30). |
| Faut-il modifier le concours ? | **Non.** Il est en production et sans lien avec Kliché (règle 1 : ne pas casser une fonctionnalité opérationnelle). |

**Décision :** Kliché est construit **dans un dossier isolé `kliche/`** (monorepo autonome, son propre `pnpm-workspace.yaml`).
L’application du concours n’est pas modifiée ; son build Vercel (racine du dépôt) ignore `kliche/`. Seule modification hors de
`kliche/` : le dossier est exclu du `tsconfig.json` racine, pour que la vérification de types du concours ne tente pas d’analyser Kliché.
Le dossier peut être déplacé tel quel dans un dépôt dédié lorsque vous le souhaiterez (recommandé à terme : déploiements,
droits d’accès et historique séparés).

## 3. Risques identifiés au démarrage

| Risque | Mesure |
|---|---|
| Cohabitation de deux produits dans un dépôt | Dossier isolé ; seul le `tsconfig.json` racine est ajusté (exclusion de `kliche/`). Migration vers un dépôt dédié possible sans changement de code. |
| Périmètre très large (38 sections) | Développement par phases validées (règle 4) ; chaque module non livré est signalé dans l’interface. |
| Volume de photos (cœur du produit) | Stockage objet S3, traitements asynchrones par workers, file de tâches dès la Phase 1. |
| Sécurité des galeries partagées sans compte | Jetons imprévisibles, contrôle serveur systématique, journalisation (prévu Phase 3). |
| Dépendance à un fournisseur (paiement, email, stockage) | Interfaces d’abstraction : transport email interchangeable (SMTP), stockage S3-compatible, paiements multi-fournisseurs (Phase 8). |
