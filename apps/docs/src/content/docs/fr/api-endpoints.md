---
title: "Routes de l'API"
description: "Chaque route de l'API HTTP : paramètres, corps, réponses et permission requise."
---

Chemins relatifs à `/api/v1`. L'authentification, les erreurs et la pagination sont décrites dans [API](/docs/fr/api/). Sauf mention **publique**, chaque route demande un jeton de session.

## Authentification

### `GET /auth/methods` — publique

Les méthodes de connexion que propose cette instance.

```json
{ "password": true, "sso": { "name": "Authentik", "icon": "authentik" } }
```

`sso` vaut `null` sans connexion unique ; `password` vaut `false` quand `OIDC_DISABLE_PASSWORD_LOGIN` s'applique.

### `POST /auth/register` — publique

| Champ | Type | |
|---|---|---|
| `email` | email, ≤ 255 | Mis en minuscules |
| `password` | string, 8–128 | |
| `name` | string, 1–100 | Optionnel |

Renvoie `201` avec `user` et `token`, comme la connexion. Soumis au [mode d'inscription](/docs/fr/administration/#modes-dinscription) : `403` quand il refuse. `409` si l'email est déjà pris.

### `POST /auth/login` — publique

| Champ | Type |
|---|---|
| `email` | email |
| `password` | string |

Renvoie `user`, `mustChangePassword` et `token`. `400` sur des identifiants faux, `403` pour un compte désactivé ou quand les mots de passe sont désactivés (`code: "password_disabled"`).

### `POST /auth/logout`

Révoque le jeton courant. `204`.

### Connexion unique

`POST /auth/oidc/start`, `POST /auth/oidc/callback` (publiques) et `POST`/`DELETE /auth/oidc/link` sont appelées par le serveur du dashboard et l'app desktop ; leur déroulement est décrit dans [Connexion unique](/docs/fr/sso/). Elles ne sont pas faites pour les scripts.

## Compte

### `GET /auth/me`

```json
{
  "user": {
    "id": "0193…",
    "email": "toi@example.com",
    "name": "Toi",
    "avatarUrl": null,
    "emailVerified": false,
    "instanceRole": "user",
    "notificationPrefs": { "offline": true, "system": true },
    "agentDefaults": { "heartbeatIntervalSeconds": 10, "autoUpdate": true },
    "uiMode": null
  },
  "mustChangePassword": false,
  "mailEnabled": true,
  "hasPassword": true,
  "sso": { "name": "Authentik", "icon": "authentik", "linked": true, "email": "toi@example.com" }
}
```

### `PATCH /auth/me`

| Champ | Type | Effet |
|---|---|---|
| `name` | string, 1–100 | |
| `avatarUrl` | URL ou `null` | |
| `notificationPrefs.offline` | booléen | Email quand un nœud passe hors ligne |
| `notificationPrefs.system` | booléen | Email quand un seuil de métrique est franchi |
| `uiMode` | `"simple"`, `"full"` ou `null` | `null` revient au choix automatique |
| `agentDefaults.heartbeatIntervalSeconds` | 5–300 | Aussi appliqué à tous tes nœuds personnels |
| `agentDefaults.autoUpdate` | booléen | Aussi appliqué à tous tes nœuds personnels |

Renvoie `{ "user": … }`.

### `POST /auth/change-password`

`currentPassword`, `newPassword` (8–128). `204` ; `401` si le mot de passe actuel est faux ; `400` pour un compte sans mot de passe.

### `GET /auth/sessions`

```json
{
  "tokens": [
    { "id": "…", "name": "UMBRA-App (Linux)", "createdAt": "…", "lastUsedAt": "…", "expiresAt": "…", "isCurrent": true }
  ]
}
```

### `DELETE /auth/sessions/:id`

Révoque un jeton. `204`, ou `404`.

### `GET /auth/login-logs`

Les 50 dernières connexions et déconnexions : `id`, `action` (`login` ou `logout`), `ipAddress`, `userAgent`, `createdAt`.

### `DELETE /auth/account`

Révoque tous les jetons, désactive le compte et supprime son tenant Headscale : ses nœuds et clients quittent le réseau. `204`.

## Nœuds

Un objet nœud, tel que renvoyé par la liste et le détail :

```json
{
  "id": "0193…",
  "name": "pi-maison",
  "category": "sbc",
  "status": "online",
  "hostname": "pi-maison",
  "ipAddress": "203.0.113.7",
  "wireguardIp": "100.64.0.1",
  "countryCode": "CH",
  "city": "Genève",
  "latitude": 46.2,
  "longitude": 6.14,
  "locationSource": "geoip",
  "hardwareModel": "Raspberry Pi 5 Model B Rev 1.0",
  "arch": "linux-arm64",
  "osVersion": "Debian GNU/Linux 12 (bookworm)",
  "agentVersion": "1.1.0",
  "heartbeatIntervalSeconds": 10,
  "autoUpdate": true,
  "lastSeenAt": "2026-12-02T10:15:00.000+00:00",
  "ownerUserId": "0193…",
  "ownerOrgId": null,
  "org": null,
  "permission": "admin",
  "latestMetric": { "cpuPercent": 3.2, "memoryPercent": 41.5, "…": "…" }
}
```

| Champ | Valeurs |
|---|---|
| `category` | `sbc`, `vps`, `router`, `nas`, `desktop`, `other` |
| `status` | `pending` (jamais rapporté), `online`, `warning` (une alerte se déclenche), `offline`, `error` |
| `locationSource` | `geoip` (suit l'IP publique), `manual` (jamais écrasée), `null` |
| `permission` | Ta permission effective : `read`, `connect`, `manage`, `admin` |

### `GET /nodes`

Les nœuds que tu vois, du plus récent au plus ancien, paginés. Filtres : `orgId`, `status`, `category`, `page`, `perPage`.

### `POST /nodes`

| Champ | Type | |
|---|---|---|
| `name` | string, 1–100 | Requis |
| `category` | catégorie | `other` par défaut |
| `orgId` | UUID | Le créer pour une équipe dont tu es propriétaire ou admin |

Renvoie `201 { "node": … }` au statut `pending`. Génère sa commande d'installation avec `POST /nodes/:id/enroll-token`.

### `GET /nodes/:id` — `read`

`{ "node": … }`, avec en plus un objet `agent` : `version`, `latestVersion`, `updateAvailable`, `tokenExpiresAt`, `heartbeatIntervalSeconds`, et `settingsApplied` (`true`, `false` tant qu'un changement est en attente, `null` pour les agents antérieurs à 1.1.0).

### `PATCH /nodes/:id` — `manage`

| Champ | Type | |
|---|---|---|
| `name` | string, 1–100 | |
| `category` | catégorie | |
| `countryCode`, `city`, `latitude`, `longitude` | | Définit une position manuelle |
| `autoLocation` | `true` | Revient à la position d'après l'IP |
| `heartbeatIntervalSeconds` | 5–300 | Transmis au heartbeat suivant |
| `autoUpdate` | booléen | |

### `DELETE /nodes/:id` — `admin`

Retire la machine de Headscale et supprime logiquement le nœud. `204`.

### `POST /nodes/:id/enroll-token` — `manage`

```json
{
  "enrollToken": "…",
  "expiresAt": "2026-12-02T11:15:00.000+00:00",
  "installCommand": "curl -sSL https://umbra-api.example.com/install.sh | bash -s -- --name=pi-maison --category=sbc --token=…"
}
```

Usage unique, valable une heure. S'enrôler avec sur une autre machine remplace la machine du nœud et garde son historique.

### `POST /nodes/:id/transfer` — propriétaire

Corps : `userId` **ou** `orgId`. Transfère le nœud à ce compte ou cette équipe, et sa machine dans leur tenant.

### `GET /nodes/:id/metrics` — `read`

Avec `period`, des tranches agrégées pour les graphiques :

| `period` | Étendue | Tranche | Source |
|---|---|---|---|
| `1h` | 1 heure | 15 s | relevés bruts |
| `1d` | 1 jour | 5 min | relevés bruts |
| `1w` | 7 jours | 1 heure | agrégat horaire |
| `1m` | 1 mois | 2 heures | agrégat horaire |
| `1y` | 1 an | 1 jour | agrégat horaire |

Les jauges sont moyennées par tranche ; les compteurs d'octets gardent la dernière valeur de la tranche (calcule les débits entre tranches).

Sans `period` : les relevés bruts, du plus récent au plus ancien. `since` (ISO 8601) et `limit` (500 par défaut, 5000 au plus).

### `GET /nodes/:id/peers` — `read`

Les pairs du nœud tels que rapportés en dernier : `peerName`, `peerPubkey`, `allowedIps`, `endpoint`, `lastHandshakeAt`, `bytesSent`, `bytesReceived`, et `isActive` (handshake dans les trois dernières minutes).

### `GET /nodes/:id/activity` — `read`

`{ "events": [ … ] }`, du plus récent au plus ancien, `limit` de 1 à 100 (20 par défaut). Chaque événement a `id`, `type`, `at`, `actor` et `data`. Types : `created`, `enrolled`, `renamed`, `transferred`, `went_offline`, `back_online`, `agent_updated`, `connected`, `disconnected` (avec `durationSeconds`, `bytesSent`, `bytesReceived`).

## Partage

### `GET /nodes/:id/members` — propriétaire

Les attributions explicites sur le nœud : comptes et équipes, avec leur `permission`.

### `POST /nodes/:id/members` — propriétaire

| Champ | Type | |
|---|---|---|
| `email` | email | Un compte existant sur ce serveur… |
| `orgId` | UUID | …ou une équipe dont tu fais partie. Exactement l'un des deux. |
| `permission` | `read`, `connect`, `manage`, `admin` | |

`201 { "member": … }`. `404` si aucun compte n'a cet email.

### `PATCH /nodes/:id/members/:memberId` — propriétaire

`{ "permission": "connect" }`.

### `DELETE /nodes/:id/members/:memberId` — propriétaire

`204`.

## Connexions

### `POST /connect` — `connect`

Corps : `{ "nodeId": "…" }`. Ferme ta session ouverte s'il y en a une, en ouvre une nouvelle, vérifie que le tenant, la politique et les routes de sortie du nœud sont en place, et renvoie :

```json
{
  "ok": true,
  "nodeId": "0193…",
  "nodeName": "pi-maison",
  "exitNodeIp": "100.64.0.1",
  "connectCommand": "sudo tailscale up --login-server=https://hs.example.com --authkey=… --exit-node=100.64.0.1 --exit-node-allow-lan-access --accept-routes --accept-dns=false --reset",
  "switchCommand": "sudo tailscale set --exit-node=100.64.0.1 --exit-node-allow-lan-access",
  "disconnectCommand": "sudo tailscale set --exit-node=",
  "headscaleUrl": "https://hs.example.com",
  "authKey": "…"
}
```

`connectCommand` et `authKey` valent `null` tant que le nœud n'a pas rapporté son adresse VPN.

### `GET /connect`

Ta session ouverte, telle que la voit le réseau :

```json
{
  "session": {
    "id": "0193…",
    "nodeId": "0193…",
    "nodeName": "pi-maison",
    "state": "active",
    "connectedAt": "…",
    "deviceName": "laptop-work"
  }
}
```

`state` vaut `pending` tant que le nœud n'a pas rapporté de handshake ou de trafic venant de ta machine. `session` vaut `null` quand aucune n'est ouverte.

### `DELETE /connect`

Ferme ta session. La machine reste sur le réseau ; lance `disconnectCommand` dessus pour ne plus sortir par le nœud.

### `GET /connections`

Les 200 sessions les plus récentes sur chaque nœud que tu vois, quel que soit le niveau de permission. Filtre avec `status=active` ou `status=ended`.

Chaque élément : `id`, `user`, `device`, `node`, `nodeId`, `location`, `category`, `connectedAt`, `disconnectedAt`, `bytesSent`, `bytesReceived` (bruts), `upload`, `download` (formatés), `clientIp` (IP publique au moment de la connexion), `status`.

:::note
Un accès en lecture à un nœud montre toutes ses sessions, y compris les appareils et IP publiques des autres. Partage en conséquence.
:::

### `GET /alerts`

Les alertes sur les nœuds que tu vois : `id`, `type`, `severity`, `node`, `nodeId`, `thresholdValue`, `thresholdUnit`, `lastValue`, `firing`, `isActive`, `triggeredAt`, `resolvedAt`, `createdAt`.

## Équipes

| Méthode | Chemin | Corps | Qui |
|---|---|---|---|
| GET | `/orgs` | | Tes équipes |
| POST | `/orgs` | `name` (1–100) | Tout le monde ; tu en deviens propriétaire |
| GET | `/orgs/:id` | | Membres |
| PATCH | `/orgs/:id` | `name` | Propriétaire, admin |
| DELETE | `/orgs/:id` | | Propriétaire. Supprime le tenant de l'équipe. |
| GET | `/orgs/:id/members` | | Membres |
| PATCH | `/orgs/:id/members/:userId` | `role` : `admin` ou `member` | Propriétaire, admin |
| DELETE | `/orgs/:id/members/:userId` | | Propriétaire, admin, ou toi-même |
| GET | `/orgs/:id/invitations` | | Propriétaire, admin |
| POST | `/orgs/:id/invitations` | `email`, `role` | Propriétaire, admin |
| DELETE | `/orgs/:id/invitations/:invitationId` | | Propriétaire, admin |
| POST | `/orgs/invitations/accept` | `token` | La personne invitée |

Un admin ne peut ni modifier ni retirer le propriétaire de l'équipe. N'importe quel membre peut quitter une équipe en se retirant lui-même.

`POST /orgs/:id/invitations` ne renvoie le `token` de l'invitation (`umbra_invite_…`) que si le serveur ne peut pas envoyer d'email ; sinon il part par email et `token` vaut `null`. Réinviter le même email remplace l'invitation en attente.

## Instance

Opérateurs seulement ; les autres comptes reçoivent `404`.

| Méthode | Chemin | |
|---|---|---|
| GET | `/admin/overview` | Comptages : comptes, opérateurs, nœuds, équipes |
| GET | `/admin/users` | Tous les comptes, avec nombre de nœuds, rôle et statut |
| POST | `/admin/users` | `email`, `name` ; crée le compte avec un mot de passe temporaire |
| PATCH | `/admin/users/:id` | `name`, `email`, `isActive`, `instanceRole` |
| DELETE | `/admin/users/:id` | Supprime le compte et son tenant |
| POST | `/admin/users/:id/reset-password` | Émet un nouveau mot de passe temporaire |
| GET | `/admin/orgs` | Toutes les équipes |
| PATCH, DELETE | `/admin/orgs/:id` | |
| POST, PATCH, DELETE | `/admin/orgs/:id/members` … | Gérer les membres de n'importe quelle équipe |
| GET, PATCH | `/admin/settings` | `registrationMode` : `open`, `invite_only`, `closed` |

## Autres routes publiques

| Chemin | |
|---|---|
| `GET /health` | `{"status":"ok","version":"0.8.0"}` |
| `GET /desktop/update` | Manifeste de mise à jour de l'app desktop, `204` s'il n'y en a pas de publié |
| `GET /desktop/files/:file` | Fichiers listés dans ce manifeste |
| `GET /places?q=` | Recherche de ville, 2 à 100 caractères (GeoNames, local), pour placer un nœud à la main |
| `GET /places/nearest?lat=&lng=` | Ville la plus proche de coordonnées |
