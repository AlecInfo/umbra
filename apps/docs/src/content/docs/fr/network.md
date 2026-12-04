---
title: "Réseau"
description: "Ports, noms d'hôte, conteneurs et volumes, et les topologies prises en charge."
---

## Ports sur le serveur

| Port | Conteneur | Exposition | Rôle |
|---|---|---|---|
| `443/tcp` | headscale | **Internet** (redirigé) | Plan de contrôle (TS2021), relais DERP intégré, ACME TLS-ALPN-01 |
| `3478/udp` | headscale | **Internet** (redirigé) | STUN, pour la traversée de NAT |
| `8080/tcp` | headscale | Hôte | Listener HTTP en clair, LAN et développement uniquement |
| `3333/tcp` | api | Hôte | API, aussi jointe par le tunnel via Caddy |
| `3000/tcp` | web | Hôte | Dashboard, aussi joint par le tunnel via Caddy |
| `5432/tcp` | postgres | `127.0.0.1` seulement | Base de données |

Seuls 443/tcp et 3478/udp doivent être joignables depuis internet. Les ports 3333, 3000 et 8080 sont publiés sur l'hôte pour un usage en LAN ; ne les redirige pas sur ta box, ils sont en HTTP clair. Caddy ne publie aucun port : seul `cloudflared` le joint, sur le réseau Compose.

## Connexions sortantes

| Depuis | Vers | Quand |
|---|---|---|
| Headscale | Let's Encrypt | Émission et renouvellement du certificat |
| cloudflared | Cloudflare | En permanence, si le tunnel est activé |
| API | Ton fournisseur OIDC | Connexion, si la connexion unique est configurée |
| API | Ton serveur SMTP | Envoi d'emails, si configuré |
| `deploy.sh` | `api.github.com`, `ghcr.io` | Vérification de la CI et récupération des images, au déploiement |
| Script d'installation | `tailscale.com` | Installation de Tailscale sur un nœud, s'il manque |

Les bases GeoIP et de lieux sont téléchargées à la construction de l'image de l'API, pas à l'exécution. Les mises à jour de l'agent et de l'app desktop sont servies par ta propre API.

## Noms d'hôte

| Variable | Résout vers | Proxifié |
|---|---|---|
| `HEADSCALE_TLS_HOSTNAME` | Ton IP publique | **Jamais** |
| hôte de `WEB_PUBLIC_URL` | Tunnel Cloudflare | Oui |
| hôte de `API_PUBLIC_URL` | Tunnel Cloudflare | Oui |

## Conteneurs et volumes

| Conteneur | Image | Profil |
|---|---|---|
| `umbra-headscale` | `headscale/headscale:v0.23.0` | toujours |
| `umbra-postgres` | `timescale/timescaledb:2.29.2-pg16` | toujours |
| `umbra-api` | `ghcr.io/alecinfo/umbra-api:<sha>` (celle d'une version aussi `:<version>`) | `prod` |
| `umbra-web` | `ghcr.io/alecinfo/umbra-web:<sha>` | `prod` |
| `umbra-caddy` | `caddy:2-alpine` | `prod`, `tunnel` |
| `umbra-cloudflared` | `cloudflare/cloudflared` | `tunnel` |
| `umbra-derper` | `derper` de Tailscale | `derp` |

| Volume | Contenu |
|---|---|
| `headscale-data` | Base SQLite de Headscale, clés noise et DERP, certificat ACME |
| `umbra-pgdata` | Répertoire de données PostgreSQL |
| `caddy-data` | État de Caddy |
| `derper-certs` | Certificats du DERP autonome |

Les images de l'API et du web sont construites pour `linux/amd64` et `linux/arm64`.

## Réseau overlay

| | |
|---|---|
| Plage IPv4 | `100.64.0.0/10`, attribuée séquentiellement |
| Plage IPv6 | `fd7a:115c:a1e0::/48` |
| MagicDNS | Désactivé ; les clients utilisent `--accept-dns=false` |
| Carte DERP | Le relais intégré seulement (région 999). Aucun relais opéré par Tailscale. |
| Politique ACL | Générée par l'API : chaque tenant joint lui-même et `autogroup:internet` |

## Autres topologies

`deploy.sh` refuse les combinaisons qui laissent les clients derrière un CGNAT sans connexion.

**Headscale derrière un proxy, avec un DERP autonome.** Pour qui a déjà un VPS public. Headscale passe derrière Caddy ou le tunnel, et un `derper` séparé fournit le relais :

```bash title=".env"
DERP_HOSTNAME=derp.example.com
DERP_RUN_LOCAL=1   # seulement si cet hôte a l'IP publique
```

`deploy.sh` génère `headscale/derp.yaml` pour ce relais et désactive celui intégré. L'hôte du DERP a besoin de 80/tcp, 443/tcp et 3478/udp, et d'un enregistrement DNS seul. `derper` tourne sans `--verify-clients` : il relaie pour quiconque le trouve.

**LAN seulement.** Sans `HEADSCALE_TLS_HOSTNAME` ni `DERP_HOSTNAME`, Headscale sert du HTTP clair sur 8080. Tout marche entre machines du même réseau ; rien ne marche depuis les données mobiles. `deploy.sh` prévient et continue.

Ces topologies sont moins testées que celle recommandée. [DEPLOYMENT.md](https://github.com/AlecInfo/umbra/blob/main/DEPLOYMENT.md) donne les détails.
