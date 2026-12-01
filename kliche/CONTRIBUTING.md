# Contribuer à Kliché

Merci de votre intérêt ! Kliché est un logiciel libre (AGPL-3.0-or-later) développé par Danael Solutions et sa communauté.

## Avant de commencer

- Les échanges se font en français ; le code, les noms de variables et les commits peuvent être en français ou en anglais, mais
  restent cohérents avec le fichier modifié.
- Pour une évolution importante, ouvrez d'abord une discussion (issue) pour valider l'approche.
- Les failles de sécurité ne se signalent **jamais** dans une issue publique : voir [SECURITY.md](SECURITY.md).

## Installer le projet

```bash
pnpm install
docker compose --profile dev up -d    # PostgreSQL, stockage S3 local, boîte mail de test
cp .env.example .env                  # puis générer SECRET_KEY : openssl rand -base64 48
pnpm db:migrate
pnpm dev                              # API :4000 · Studio :3001
```

## Règles du projet

1. **Aucune fonctionnalité simulée** : pas de bouton qui ne fait rien, pas de chiffre fictif, pas de formulaire non enregistré. Un
   module non livré est signalé comme tel dans l'interface.
2. **Contrôle côté serveur** : toute action est autorisée par l'API (`requireStudio(request, 'permission')`), jamais seulement
   masquée dans l'interface.
3. **Données isolées par studio** : toute donnée métier porte `studio_id` et chaque requête filtre dessus.
4. **Tests réels** : base PostgreSQL réelle, parcours Playwright dans un vrai navigateur. Une modification sans test n'est pas
   terminée.
5. **Accessibilité** : libellés, navigation clavier, contrastes AA, `prefers-reduced-motion`.

## Avant d'ouvrir une demande de fusion (pull request)

```bash
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
```

Toutes les commandes doivent réussir ; l'intégration continue les exécute à nouveau. Décrivez ce qui change, pourquoi, et comment
vous l'avez vérifié.

## Licence des contributions

En contribuant, vous acceptez que votre contribution soit distribuée sous la licence du projet (AGPL-3.0-or-later).
