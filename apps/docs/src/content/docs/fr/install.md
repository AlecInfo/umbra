---
title: "Installation"
description: "Déployer le serveur avec Docker Compose, Headscale sur 443 et un tunnel Cloudflare."
---

Ce guide déploie la topologie recommandée : Headscale termine lui-même le TLS sur le port 443, et le dashboard et l'API sont servis en HTTPS par un tunnel Cloudflare. C'est la topologie validée de bout en bout, clients en données mobiles derrière un CGNAT compris. Les autres topologies sont décrites dans la [Référence réseau](/docs/fr/network/#autres-topologies).

## Prérequis

Sur le serveur :

- Linux, amd64 ou arm64, avec environ 2 Go de RAM libres. Sur un Raspberry Pi, mets la base sur un SSD plutôt que sur la carte SD.
- Docker Engine avec le plugin Compose, `git` et `python3`. L'utilisateur qui lance `deploy.sh` doit pouvoir lancer `docker` sans `sudo`.

```bash
docker compose version
python3 --version
```

Ailleurs :

- Un domaine dont le DNS est hébergé chez Cloudflare. L'offre gratuite suffit.
- Des redirections de ports sur ta box : **443/tcp** et **3478/udp** vers le serveur. Sur un VPS, ouvre-les plutôt dans le pare-feu.

Ce guide utilise `example.com` et trois noms d'hôte :

| Nom d'hôte | Sert | Joint par |
|---|---|---|
| `hs.example.com` | Headscale | Un enregistrement DNS seul, vers ton IP publique |
| `umbra.example.com` | Dashboard | Le tunnel Cloudflare |
| `umbra-api.example.com` | API, script d'installation, binaires de l'agent | Le tunnel Cloudflare |

:::tip
Garde les noms du tunnel à un seul niveau sous ton domaine. Le certificat Universal SSL gratuit de Cloudflare ne couvre que `example.com` et `*.example.com` : `api.umbra.example.com` échoue avec une erreur de handshake TLS.
:::

## 1. Enregistrement DNS pour Headscale

Dans Cloudflare, **DNS → Records**, crée :

| Type | Nom | Contenu | Statut du proxy |
|---|---|---|---|
| A | `hs` | ton IPv4 publique | **DNS uniquement** (nuage gris) |

L'enregistrement doit pointer directement vers ton serveur. Un enregistrement proxifié casse le relais DERP et le challenge TLS-ALPN-01 qu'utilise Headscale pour obtenir son certificat.

## 2. Tunnel Cloudflare

Dans **Zero Trust → Networks → Tunnels**, crée un tunnel de type *Cloudflared*. Copie le token dans la commande d'installation qu'il affiche ; inutile de lancer cette commande, UMBRA fait tourner le connecteur dans Docker.

Ajoute deux **public hostnames** au tunnel :

| Public hostname | Type de service | URL |
|---|---|---|
| `umbra.example.com` | HTTP | `caddy:80` |
| `umbra-api.example.com` | HTTP | `caddy:80` |

`caddy` est le conteneur qui dirige chaque nom d'hôte vers le dashboard ou l'API, dans le réseau Compose.

## 3. Cloner et créer `.env`

```bash
git clone --branch v0.8.0 https://github.com/AlecInfo/umbra.git
cd umbra
./deploy.sh
```

`--branch v0.8.0` récupère la version publiée, pas la branche de développement : remplace-la par la dernière version listée dans [Versions et releases](/docs/fr/releases/#journal-des-changements). Au premier lancement, `deploy.sh` copie `.env.example` vers `.env` (mode `600`) et s'arrête.

## 4. Configurer

Renseigne les adresses et le token du tunnel :

```bash title=".env"
HEADSCALE_TLS_HOSTNAME=hs.example.com
HEADSCALE_EXTERNAL_URL=https://hs.example.com

WEB_PUBLIC_URL=https://umbra.example.com
API_PUBLIC_URL=https://umbra-api.example.com/api/v1
CLOUDFLARE_TUNNEL_TOKEN=eyJh...
```

Laisse `APP_KEY`, `DB_PASSWORD` et `HEADSCALE_API_KEY` vides. Chaque variable est décrite dans la [Référence des variables](/docs/fr/environment/).

## 5. Déployer

```bash
./deploy.sh
```

À ce lancement, `deploy.sh` :

1. génère `APP_KEY` et, puisqu'aucun volume de base n'existe encore, `DB_PASSWORD`, et les écrit dans `.env` ;
2. démarre Headscale seul et crée une clé d'API pour UMBRA (`HEADSCALE_API_KEY`, valable 999 jours) ;
3. récupère les images `umbra-api` et `umbra-web` de la version, construites et testées par la CI ;
4. démarre la stack et le connecteur du tunnel.

:::note
`deploy.sh` récupère les images du commit extrait, publiées par la CI sous son SHA (celles d'une version portent aussi son numéro : `umbra-api:0.8.0`). Il ne déploie jamais un commit dont la CI a échoué.
:::

## 6. Vérifier

Headscale demande son certificat Let's Encrypt au premier handshake TLS. Déclenche-le et vérifie-le :

```bash
curl -sSI https://hs.example.com/health
```

Attendu : `HTTP/2 200`. Puis l'API, à travers le tunnel :

```bash
curl -s https://umbra-api.example.com/api/v1/health
```

Attendu : `{"status":"ok"}`.

## 7. Créer le premier compte

Ouvre `https://umbra.example.com` et inscris-toi. **Le premier compte devient l'opérateur de l'instance.** Il gère les comptes et les réglages de l'instance, et n'a aucun accès aux nœuds des autres comptes.

L'inscription est ouverte par défaut. Sur un serveur privé, passe-la tout de suite en *sur invitation* ou *fermée* dans **Paramètres → Instance**.

## Étapes suivantes

- [Ajouter un nœud](/docs/fr/nodes/).
- [Configuration](/docs/fr/configuration/) : email, connexion unique, et comment appliquer un changement.
- [Mises à jour et sauvegardes](/docs/fr/upgrading/) avant de t'appuyer dessus.
