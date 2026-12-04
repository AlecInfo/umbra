---
title: "Configuration"
description: "Où vivent les réglages, lesquels sont obligatoires, et comment appliquer un changement."
---

Tous les réglages du serveur vivent dans un seul fichier, `.env`, à la racine du dépôt `umbra`. `deploy.sh` le lit, et Docker Compose transmet les valeurs aux conteneurs. Aucune configuration n'est stockée en base, à part ce que modifie le dashboard (mode d'inscription, comptes, nœuds).

## Appliquer un changement

Modifie `.env`, puis lance :

```bash
./deploy.sh
```

Compose recrée les conteneurs dont l'environnement a changé. Lancer directement `docker compose up -d` marche aussi, mais saute les vérifications de `deploy.sh` (topologie, alertes HTTP en clair, configuration du tunnel).

:::caution
`DB_PASSWORD` est inscrit dans la base à la création de son volume. Le changer ensuite dans `.env` coupe l'accès de l'API à la base. Pour le changer, lance d'abord `ALTER USER umbra PASSWORD '...'` dans le conteneur `umbra-postgres`.
:::

## Trois sortes de réglages

**Obligatoires.** Les adresses du déploiement : `HEADSCALE_TLS_HOSTNAME`, `HEADSCALE_EXTERNAL_URL`, `WEB_PUBLIC_URL`, `API_PUBLIC_URL`, et `CLOUDFLARE_TUNNEL_TOKEN` pour la topologie recommandée.

**Générés.** `APP_KEY`, `DB_PASSWORD` et `HEADSCALE_API_KEY` sont remplis par `deploy.sh` au premier déploiement. Garde une copie de `.env` avec tes sauvegardes. `APP_KEY` chiffre des états de courte durée, comme une connexion unique en cours ; les jetons de session sont stockés hachés en base et n'en dépendent pas.

**Optionnels.** L'email (`SMTP_*`, `MAIL_FROM*`) et la connexion unique (`OIDC_*`). Sans eux, UMBRA fonctionne entièrement ; voir plus bas.

La liste complète, avec types et valeurs par défaut, est dans la [Référence des variables](/docs/fr/environment/).

## Les adresses sont gravées dans les commandes

`API_PUBLIC_URL` et `HEADSCALE_EXTERNAL_URL` sont inscrites dans chaque commande d'installation et chaque commande de connexion client. Les nœuds enrôlés avec une adresse continuent de l'utiliser. Changer l'une ou l'autre après l'enrôlement de nœuds oblige à les ré-enrôler : choisis-les une fois pour toutes.

## Email

Sans `SMTP_HOST`, l'API n'envoie rien et renvoie les secrets à l'appelant : codes d'invitation et mots de passe temporaires s'affichent une fois dans le dashboard, pour que tu les transmettes. Avec SMTP configuré, ils partent par email et ne s'affichent plus, et les alertes sont envoyées.

```bash title=".env"
SMTP_HOST=mail.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=umbra@example.com
SMTP_PASS=...
MAIL_FROM=umbra@example.com
MAIL_FROM_NAME=UMBRA
```

`SMTP_SECURE=true` sert au TLS implicite (généralement le port 465). Sur 587, laisse `false` : la connexion passe en TLS par STARTTLS.

## Connexion unique

Connexion OIDC optionnelle via ton propre serveur d'identité. Voir [Connexion unique (SSO)](/docs/fr/sso/).

## Voir aussi

- [Référence des variables](/docs/fr/environment/)
- [Référence réseau](/docs/fr/network/)
