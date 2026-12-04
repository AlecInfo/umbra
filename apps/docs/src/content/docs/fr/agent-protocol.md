---
title: "Protocole de l'agent"
description: "Les trois requêtes entre umbra-agent et l'API : enregistrement, heartbeat et vérification de version."
---

L'agent parle à l'API en HTTPS avec trois requêtes. Cette page les documente champ par champ, pour qui écrit un agent alternatif, en débogue un, ou veut auditer ce qu'envoie un nœud.

Tous les chemins sont relatifs à `API_PUBLIC_URL` (`…/api/v1`). Les corps sont en JSON, avec des clés en `snake_case`.

## Enregistrement

Échange un token d'enrôlement à usage unique contre l'identité et les identifiants du nœud. Lancé une fois, par `umbra-agent register`.

```http
POST /api/v1/agent/register
Content-Type: application/json
```

```json title="Requête"
{
  "token": "<enroll token>",
  "hostname": "pi-maison",
  "hardware_model": "Raspberry Pi 5 Model B Rev 1.0",
  "arch": "linux-arm64",
  "os_version": "Debian GNU/Linux 12 (bookworm)",
  "agent_version": "1.1.0"
}
```

| Champ | Type | Requis | Notes |
|---|---|---|---|
| `token` | string, 20–200 | oui | Le token d'enrôlement du dashboard. Aussi accepté dans l'en-tête `X-Agent-Token`. |
| `hostname` | string, ≤ 255 | non | Sert de nom au nœud si le dashboard n'en a pas donné |
| `hardware_model` | string, ≤ 200 | non | Affiché sur la page du nœud |
| `arch` | string, ≤ 20 | non | `linux-amd64`, `linux-arm64` ou `linux-armv7` |
| `os_version` | string, ≤ 100 | non | |
| `agent_version` | string, ≤ 20 | non | |
| `wireguard_pubkey` | string, ≤ 500 | non | Historique, inutilisé depuis la migration vers Tailscale |
| `ip_address` | IP | non | Ignorée au profit de l'adresse source de la requête |

```json title="Réponse 201"
{
  "node_id": "0193…",
  "auth_token": "<agent token>",
  "headscale_auth_key": "<pre-auth key>",
  "headscale_url": "https://hs.example.com"
}
```

- `auth_token` authentifie toutes les requêtes suivantes, valable 90 jours.
- `headscale_auth_key` est une clé pré-autorisée pour le tenant du nœud ; l'agent la passe à `tailscale up --advertise-exit-node`. Elle vaut `null` si Headscale était injoignable, et le nœud ne peut pas rejoindre le réseau : vérifie `HEADSCALE_API_KEY` et génère une nouvelle commande.
- Le nœud passe `online`, et un événement `enrolled` est enregistré.

| Statut | Sens |
|---|---|
| `401` | Token absent, inconnu, déjà utilisé ou expiré (une heure) |
| `422` | Erreur de validation |
| `429` | Plus de 10 enregistrements par heure depuis cette IP |

Ré-enrôler un nœud existant (nouvelle commande générée depuis sa page) réutilise le même nœud : son id, son adresse VPN, ses réglages et son historique sont gardés.

## Heartbeat

Envoyé toutes les `heartbeat_interval_seconds` (10 par défaut, de 5 à 300).

```http
POST /api/v1/agent/heartbeat
Authorization: Bearer <agent token>
Content-Type: application/json
```

```json title="Requête"
{
  "timestamp": "2026-12-02T10:15:00Z",
  "agent_version": "1.1.0",
  "config": { "heartbeat_interval_seconds": 10, "auto_update": true },
  "metrics": {
    "tailscale_ip": "100.64.0.1",
    "cpu_percent": 3.2,
    "cpu_cores": 4,
    "load_avg": 0.18,
    "memory_percent": 41.5,
    "mem_total_gb": 7.8,
    "disk_percent": 22.0,
    "disk_total_gb": 117.2,
    "temperature_celsius": 48.3,
    "uptime_seconds": 1209600,
    "bytes_sent": 81723344,
    "bytes_received": 912044511,
    "latency_ms": 12,
    "active_peers": 2
  },
  "peers": [
    {
      "public_key": "nodekey:3f…",
      "name": "laptop-work",
      "allowed_ips": ["100.64.0.2/32", "fd7a:115c:a1e0::2/128"],
      "endpoint": "203.0.113.7:41641",
      "last_handshake_at": "2026-12-02T10:14:51Z",
      "bytes_sent": 1048576,
      "bytes_received": 524288
    }
  ]
}
```

### Champs

| Champ | Type | Notes |
|---|---|---|
| `timestamp` | ISO 8601 | Moment du relevé ; les relevés envoyés en retard gardent leur heure. Un horodatage à plus de deux minutes de l'horloge du serveur est remplacé par celle-ci (un Raspberry Pi n'a pas d'horloge matérielle avant la synchro NTP). |
| `agent_version` | string | Un changement depuis le heartbeat précédent enregistre un événement `agent_updated` |
| `config` | objet | Les réglages avec lesquels l'agent **tourne réellement** (agents ≥ 1.1.0). Stockés pour affichage ; la page du nœud montre « en attente » tant qu'un changement n'est pas appliqué. |
| `metrics.tailscale_ip` | string | L'adresse VPN du nœud. Au premier heartbeat, elle devient la `wireguardIp` du nœud, et ses routes de sortie sont activées. |
| `metrics.cpu_percent`, `memory_percent`, `disk_percent` | 0–100 | Usage instantané |
| `metrics.temperature_celsius` | −50–200 | Absent quand l'hôte n'expose pas de capteur |
| `metrics.bytes_sent`, `bytes_received` | nombre | Compteurs cumulés de l'interface, pas des deltas |
| `metrics.latency_ms` | 0–65535 | Aller-retour d'une requête non authentifiée vers l'API UMBRA |
| `peers[]` | tableau | Une entrée par pair de `tailscale status --json`. Les pairs absents sont retirés de la table du nœud. |
| `peers[].last_handshake_at` | ISO 8601 | Un handshake dans les trois dernières minutes marque le pair actif |
| `peers[].bytes_sent`, `bytes_received` | nombre | Compteurs WireGuard cumulés. Les sessions en prennent des deltas bornés : un redémarrage de `tailscaled` ne fait jamais reculer le trafic d'une session. |

Tous les champs sont optionnels ; un corps vide compte quand même comme signe de vie.

### Ce que l'API en fait

1. Met à jour `last_seen_at`, l'IP publique (adresse source de la requête) et, si l'IP a changé ou que le nœud n'a jamais été placé, sa position.
2. Si le nœud était `offline` : le passe `online`, résout ses alertes hors ligne, enregistre `back_online`.
3. Stocke une ligne dans `node_metrics`, évalue les alertes de métriques, et passe le statut à `warning` tant qu'une alerte se déclenche.
4. Remplace les statistiques de pairs du nœud.
5. Réactive les routes de sortie du nœud dans Headscale si elles manquent (vérifié au plus une fois par heure une fois confirmées).
6. Renouvelle le token d'agent s'il expire dans moins de sept jours.

```json title="Réponse 200"
{
  "ok": true,
  "peers_updated": true,
  "new_token": null,
  "exit_node_id": null,
  "exit_node_ip": null,
  "exit_node_hostname": null,
  "config": { "heartbeat_interval_seconds": 10, "auto_update": true }
}
```

| Champ | Notes |
|---|---|
| `new_token` | Un nouveau token d'agent quand le renouvellement a eu lieu, sinon `null`. L'agent l'écrit dans `/etc/umbra/agent.json`. L'ancien reste valable jusqu'à la première utilisation du nouveau. |
| `config` | Les réglages définis par le propriétaire dans le dashboard. Les agents ≥ 1.1.0 les appliquent tout de suite et les renvoient dans le `config` suivant. |
| `exit_node_*` | Le nœud de sortie choisi par le propriétaire pour ses propres agents, s'il y en a un |

`401` veut dire que le token d'agent est inconnu, révoqué ou expiré ; l'agent ne peut pas s'en remettre seul et doit être ré-enrôlé.

### Détection hors ligne

Un balayage tourne toutes les 30 secondes sur l'API. Un nœud passe `offline` quand son dernier heartbeat date de plus de `max(90 s, 3 × intervalle + 30 s)` : 90 secondes à l'intervalle par défaut, 15,5 minutes à 300 s. Une alerte hors ligne se déclenche, et un événement `went_offline` est enregistré.

## Vérification de version

Toutes les six heures, si les mises à jour automatiques sont actives.

```http
GET /api/v1/agent/version?arch=linux-arm64
```

```json title="Réponse 200"
{
  "version": "1.1.0",
  "url": "https://umbra-api.example.com/releases/umbra-agent-linux-arm64",
  "signature": "<signature ed25519 en base64>",
  "sha256": "<hex>"
}
```

Sans authentification : les binaires sont publics et signés. `404` veut dire que l'image de l'API ne porte pas de binaire pour cette architecture.

Quand `version` est plus récente que la sienne, l'agent télécharge `url`, vérifie `signature` avec la clé publique ed25519 compilée dedans, écrit le binaire à côté de `/usr/local/bin/umbra-agent`, le met en place par renommage et se relance dessus. Une signature invalide laisse le binaire en place. `sha256` est informatif.

## Binaires et manifeste

| Chemin | Contenu |
|---|---|
| `GET /releases/manifest.json` | `version`, et par architecture son `sha256` et sa `signature` |
| `GET /releases/umbra-agent-linux-amd64` | Binaire de l'agent |
| `GET /releases/umbra-agent-linux-arm64` | Binaire de l'agent |
| `GET /releases/umbra-agent-linux-armv7` | Binaire de l'agent |

Ils sont produits par `agent/build-releases.sh` dans la CI et intégrés à l'image de l'API.
