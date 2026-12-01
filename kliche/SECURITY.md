# Politique de sécurité

## Signaler une vulnérabilité

Ne publiez pas la faille dans une issue. Utilisez le signalement privé de GitHub (« Security » → « Report a vulnerability ») sur
le dépôt Kliché. Indiquez : la version ou le commit concerné, les étapes de reproduction, l'impact estimé.

Nous accusons réception sous 72 heures et vous tenons informé de la correction. Merci de laisser un délai raisonnable (90 jours
au plus) avant toute divulgation publique.

## Périmètre

Code de ce dépôt : API, worker, applications Studio / Client / Administration, scripts et configuration de déploiement fournis.
Les instances hébergées par des tiers relèvent de leurs exploitants.

## Mesures en place

Voir [documentation/05-securite.md](documentation/05-securite.md) : mots de passe Argon2id, sessions révocables à jeton haché,
protection CSRF, limitation des tentatives partagée, contrôle d'accès serveur, isolation par studio, journal d'audit.
