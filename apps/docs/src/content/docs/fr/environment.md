---
title: "Variables d'environnement"
description: "Chaque variable lue dans .env, avec son type et sa valeur par défaut."
---

Les variables sont lues dans `.env` à la racine du dépôt par `deploy.sh` et Docker Compose. Les changements prennent effet avec `./deploy.sh`.

## Adresses

**`HEADSCALE_TLS_HOSTNAME`**
`string` · défaut : non défini

Active la topologie recommandée : Headscale écoute sur 443 avec un certificat Let's Encrypt pour ce nom d'hôte (TLS-ALPN-01), et sur 3478/udp pour STUN. `deploy.sh` ajoute alors `docker-compose.tls.yml` et écrit `COMPOSE_FILE` dans `.env`. Doit correspondre à `HEADSCALE_EXTERNAL_URL`.

**`HEADSCALE_EXTERNAL_URL`**
`URL` · défaut : `http://localhost:8080`

L'adresse par laquelle clients et nœuds rejoignent Headscale. Inscrite dans chaque commande de connexion et d'installation. En mode TLS, doit valoir `https://<HEADSCALE_TLS_HOSTNAME>`.

**`API_PUBLIC_URL`**
`URL` · défaut : `http://localhost:3333/api/v1`

L'adresse publique de l'API, `/api/v1` compris. Utilisée par le dashboard dans le navigateur, par les nœuds pour l'enrôlement, les heartbeats et le téléchargement de l'agent, et par l'app desktop. Gravée dans les commandes d'installation : la changer oblige à ré-enrôler les nœuds.

**`WEB_PUBLIC_URL`**
`URL` · défaut : `http://localhost:3000`

L'adresse publique du dashboard. Sert aux liens dans les emails, comme origine CORS autorisée, et comme base de l'adresse de retour de la connexion unique.

**`CLOUDFLARE_TUNNEL_TOKEN`**
`string` · défaut : non défini

Démarre le connecteur `cloudflared` (profil Compose `tunnel`). Les public hostnames du tunnel doivent pointer vers `http://caddy:80`.

## Secrets

**`APP_KEY`**
`string, 32 caractères ou plus` · généré

Clé de chiffrement de l'API (état des flux de connexion unique). Générée par `deploy.sh` si vide.

**`DB_PASSWORD`**
`string` · généré · repli : `umbra`

Mot de passe de l'utilisateur de base `umbra`. Fixé à la création du volume `umbra-pgdata` ; généré par `deploy.sh` seulement si ce volume n'existe pas encore. Postgres n'écoute que sur `127.0.0.1`.

**`HEADSCALE_API_KEY`**
`string` · généré

Clé d'API avec laquelle l'API UMBRA gère Headscale (utilisateurs, clés pré-autorisées, routes, politique). Créée par `deploy.sh` avec `headscale apikeys create --expiration 999d` si vide. Renouvelle-la avant son expiration :

```bash
docker exec umbra-headscale /ko-app/headscale apikeys create --expiration 999d
```

## Email

Tout est optionnel. Sans `SMTP_HOST`, rien n'est envoyé et les secrets sont renvoyés au dashboard.

| Variable | Type | Défaut |
|---|---|---|
| `SMTP_HOST` | nom d'hôte | non défini |
| `SMTP_PORT` | nombre | `587` |
| `SMTP_SECURE` | booléen | `false`. `true` pour le TLS implicite (465) ; `false` utilise STARTTLS quand il est proposé. |
| `SMTP_USER` | string | non défini |
| `SMTP_PASS` | string | non défini |
| `MAIL_FROM` | email | `umbra@localhost` |
| `MAIL_FROM_NAME` | string | `UMBRA` |

## Connexion unique

Tout est optionnel. Voir [Connexion unique (SSO)](/docs/fr/sso/).

**`OIDC_ISSUER_URL`**
`URL` · défaut : non défini

L'issuer du fournisseur. La connexion unique est active quand cette variable, `OIDC_CLIENT_ID` et une adresse de retour sont définies.

**`OIDC_CLIENT_ID`**, **`OIDC_CLIENT_SECRET`**
`string` · défaut : non défini

Identifiants du client. Sans secret, UMBRA s'authentifie en client public (PKCE seul).

**`OIDC_DISPLAY_NAME`**
`string` · défaut : `SSO`

Affiché sur le bouton de connexion.

**`OIDC_ICON`**
`string` · défaut : deviné

Logo du bouton : `authentik`, `authelia`, `keycloak`, `fusionauth`, `ory`, `okta`, `auth0`, `entra`, `google`, `gitlab`, `github`, `gitea`, `forgejo`, `nextcloud`, `openid`, ou `none` pour une icône de clé. Deviné d'après le nom affiché, ou la forme de l'issuer (`/application/o/` → Authentik, `/realms/` → Keycloak).

**`OIDC_SCOPES`**
`string` · défaut : `openid profile email`

**`OIDC_REDIRECT_URL`**
`URL` · défaut : `<WEB_PUBLIC_URL>/auth/oidc/callback`

À ne définir que si le dashboard est joint à une autre adresse.

**`OIDC_AUTO_REGISTER`**
`booléen` · défaut : `true`

Si une identité inconnue peut obtenir un nouveau compte. Le mode d'inscription s'applique toujours.

**`OIDC_DISABLE_PASSWORD_LOGIN`**
`booléen` · défaut : `false`

Refuse la connexion et l'inscription par mot de passe. Ignoré tant que `OIDC_ISSUER_URL` n'est pas défini.

## Déploiement

Lues par `deploy.sh`, pas par les conteneurs.

| Variable | Défaut | Effet |
|---|---|---|
| `UMBRA_BUILD` | `0` | `1` construit les images sur l'hôte au lieu de les récupérer |
| `UMBRA_IMAGE_REPO` | `ghcr.io/alecinfo` | Registre d'où viennent les images |
| `DERP_HOSTNAME` | non défini | Utilise un relais DERP autonome au lieu de celui de Headscale ([autres topologies](/docs/fr/network/#autres-topologies)) |
| `DERP_RUN_LOCAL` | `0` | `1` fait tourner ce relais sur cet hôte (profil Compose `derp`) |
| `LOG_LEVEL` | `info` | Niveau de log de l'API |
| `COMPOSE_FILE` | écrit par `deploy.sh` | Garde les commandes `docker compose` simples sur la même topologie |
