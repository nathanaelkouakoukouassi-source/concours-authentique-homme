# 08 — Identité visuelle Kliché

Sources fournies par la marque (conservées telles quelles dans `documentation/identite/`) :
`source-kliche-logo-avec-icone.svg`, `source-kliche-icone-1024.png`, `source-kliche-animation-logo.mp4`.

## Logo — déclinaisons

| Fichier (`apps/studio/public/brand/`) | Usage |
|---|---|
| `kliche-logo.svg` | Logo complet (icône + logotype), fonds clairs |
| `kliche-logo-blanc.svg` | Logo complet, fonds sombres |
| `kliche-logotype.svg` / `kliche-logotype-blanc.svg` | « kliché » seul |
| `kliche-icone.svg` | Icône d'application (carré graphite arrondi) |
| `kliche-monogramme.svg` / `kliche-monogramme-blanc.svg` | « k » seul (favicon monochrome, filigrane, petites tailles) |
| `src/app/icon.svg`, `favicon.ico`, `apple-icon.png` | Favicons (générés depuis l'icône) |
| `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Application installable (PWA) |

Dans le code, utiliser les composants de `@kliche/ui` : `Logo`, `KlicheIcon`, `KlicheWordmark`, `KlicheMonogram`. Les lettres suivent
la couleur du texte (`currentColor`) : le logo s'adapte au thème clair ou sombre ; la jambe du k et l'accent restent rouges.
Les tracés (`packages/ui/src/brand-paths.ts`) sont ceux du SVG fourni, sans retouche.

## Couleurs

| Rôle | Clair | Sombre |
|---|---|---|
| Graphite (texte, actions principales) | `#151715` | `#eef0ec` |
| Rouge Kliché (marque, accents) | `#e1252f` (dégradé `#ff4b53` → `#b9121b`) | `#ff4b53` |
| Rouge des boutons (contraste AA) | `#c8202a` | `#ff5d64` |
| Bleu (liens, actions secondaires) | `#2463eb` | `#7aa7ff` |
| Fond vert de l'animation | dégradé `#b8daad` → `#e3efde` → `#a9d39b` | dégradé graphite vert `#1f3322` → `#0e120f` |
| Panneaux | `#ffffff` | `#1a1c1a` |
| Puces, champs secondaires | `#f5f6f4` | `#232623` |

Tous les couples texte / fond sont conformes WCAG AA (vérifiés par calcul : 4,5 : 1 minimum pour le texte courant).

## Interface

Inspirée de la maquette de référence : **panneaux blancs flottants** aux grands rayons (28 px pour les panneaux, 20 px pour les
cartes) posés sur le fond vert de la marque ; barre latérale avec le studio, la navigation (barre graphite sur l'élément actif) et le
choix du thème ; barre supérieure avec recherche ; grille de cartes (jauge circulaire, jauge verticale en pilule, listes d'appareils,
pastilles d'état). Police : Inter.

Thèmes : clair (par défaut), sombre, automatique (suit l'appareil). Choix mémorisé sur l'appareil (cookie `kliche_theme`), appliqué
dès le rendu serveur, donc sans flash.

## Animation d'ouverture

Reconstitution vectorielle (SVG + CSS, ~6 Ko) de `source-kliche-animation-logo.mp4`, préférée à la vidéo (364 Ko, 16:9, qui aurait
coupé le logo sur un téléphone en portrait et ne se lance pas en mode économie d'énergie sur iPhone) :

| Instant | Étape |
|---|---|
| 0,1 s | Le carré graphite apparaît avec un léger rebond |
| 0,4 – 1,1 s | Le monogramme se trace : fût, arc, jambe rouge |
| 1,3 – 1,9 s | Lumière et onde rouge ; le carré se dissout, le k devient graphite |
| 2,0 – 2,8 s | Le k glisse à sa place, « liche » s'écrit lettre par lettre |
| 3,0 s | Accent rouge |
| 3,3 – 3,5 s | Badge PRO, signature « une solution DANAEL SOLUTIONS » |
| 4,3 – 4,75 s | Fondu vers l'application |

Règles : jouée **à chaque ouverture de l'application** (nouvel onglet, nouvelle fenêtre, application installée relancée), pas aux
rechargements ni aux changements de page dans le même onglet ; **un clic ou une touche la passe** ; désactivée si l'appareil demande
de réduire les animations ; la page se charge dessous pendant ce temps (aucun ralentissement). Pour la jouer à chaque chargement de
page, supprimer le script de tête (`SPLASH_HEAD_SCRIPT`).
