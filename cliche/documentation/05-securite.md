# 05 — Sécurité

## Mesures en place (Phase 1)

| Domaine | Mesure | Vérifiée par |
|---|---|---|
| Mots de passe | Argon2id (m = 19 Mio, t = 2, p = 1 — recommandations OWASP) ; 10 caractères min., 128 max. ; différent de l’email | tests `auth`, `crypto` |
| Énumération de comptes | Connexion : message et temps de réponse identiques (vérification factice si le compte n’existe pas). Mot de passe oublié : réponse identique | test « même erreur… » |
| Force brute | Compteurs en base partagés entre instances : par IP, par adresse email (échecs), par compte | test « bloque l’adresse… » |
| Sessions | Jeton aléatoire 256 bits ; seule l’empreinte SHA-256 est stockée ; cookie `httpOnly`, `SameSite=Lax`, `Secure` + préfixe `__Host-` en production ; session glissante 30 jours ; une session par appareil, révocable | tests sessions |
| Révocation | Déconnexion, déconnexion d’un appareil, de tous ; réinitialisation du mot de passe → toutes les sessions ; changement → les autres appareils ; compte suspendu → accès coupé à la requête suivante | tests dédiés |
| CSRF | `SameSite=Lax` + corps JSON obligatoire + vérification de l’en-tête `Origin` (liste blanche) sur toute requête modifiante | test « origine inconnue » |
| Jetons email | 256 bits, usage unique (consommation atomique), expirants (48 h / 1 h), invalidés à chaque nouvel envoi, liés à l’adresse ; générés par le worker, jamais stockés en clair ; transmis dans le fragment d’URL et retirés de la barre d’adresse | tests vérification / réinitialisation |
| Autorisation | Contrôle serveur à chaque requête (`requireStudio`) ; isolation par studio ; contrainte de base empêchant un rôle d’un autre studio | tests permissions et isolation |
| Validation | Toutes les entrées validées (Zod) ; propriétés inconnues ignorées (ex. `email` sur `PATCH /v1/me`) ; sorties validées | tests validation |
| En-têtes | API : `Content-Security-Policy: default-src 'none'`, `nosniff`, `frame-ancestors 'none'`, `no-store`. Studio : `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, HSTS, `Permissions-Policy` | test en-têtes |
| Journal d’audit | Création de compte, connexions (réussies / échouées), vérification, réinitialisation, changement de mot de passe, révocations, modifications (noms des champs seulement) | tests audit |
| Données personnelles dans les journaux | Journaux applicatifs sans IP, sans en-têtes, sans cookies ; IP pseudonymisées (HMAC) en base ; aucun mot de passe ni jeton dans l’audit | test « jamais dans le journal » |
| Minimisation | Nettoyage quotidien : compteurs expirés, jetons expirés depuis 7 jours, sessions terminées depuis 30 jours | test nettoyage |
| Configuration | Démarrage refusé si la configuration est invalide ; en production : cookie `Secure` et SMTP obligatoires | `@cliche/config` |

## Risques connus et décisions

| Sujet | Statut |
|---|---|
| L’inscription indique qu’une adresse est déjà utilisée (409) | **Accepté** pour l’ergonomie ; atténué par la limite de 10 inscriptions / heure / IP. Alternative possible : réponse neutre + email au titulaire. |
| `TRUST_PROXY=true` : l’IP vient de `X-Forwarded-For` | L’API ne doit pas être exposée directement sur Internet (seulement via les applications / un proxy de confiance). Sinon, régler `TRUST_PROXY` sur le nombre de proxys. Les limites par adresse email restent effectives. |
| MFA | Prévue pour les administrateurs (Phase 7, champ `sessions.mfa_verified_at` déjà présent) ; proposée ensuite aux photographes. |
| Changement d’adresse email | Non disponible (nécessite une double confirmation) — prévu. |
| Export / suppression de compte (§27.6) | Non disponible dans l’interface — prévu ; mentionné dans la politique de confidentialité. |
| Documents légaux | Rédigés en version provisoire, signalée comme telle ; validation juridique nécessaire avant ouverture publique. |
| Analyse antivirus des fichiers | Sans objet en Phase 1 (aucun import de fichier) ; prévue avec le module Stockage. |
