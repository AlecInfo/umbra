---
title: "Dépannage"
description: "Symptômes, causes et corrections, en commençant par le chemin réseau vers Headscale."
---

La plupart des pannes se situent sur le chemin vers Headscale. Vérifie-le d'abord, depuis n'importe quelle machine :

```bash
curl -sSI https://hs.example.com/health
```

La réponse doit être `HTTP/2 200` avec un certificat valide. Puis l'API, à travers le tunnel :

```bash
curl -s https://umbra-api.example.com/api/v1/health
```

Logs des conteneurs :

```bash
docker logs umbra-headscale --tail 100
docker logs umbra-api --tail 100
docker logs umbra-cloudflared --tail 50
```

## Les clients en données mobiles n'arrivent pas à se connecter

**Symptôme.** *« Relay server unavailable »*. Les appareils sur le même LAN que le nœud marchent ; les téléphones en 4G/5G, sur le Wi-Fi d'un hôtel ou sur une autre connexion domestique, non.

**Cause.** Le relais DERP est injoignable. Quelque chose s'interpose devant Headscale, ou un port manque.

**Correction.**

- L'enregistrement `hs` doit être en **DNS uniquement** dans Cloudflare, pas proxifié.
- Le tunnel ne doit avoir **aucun** public hostname pour `hs.example.com`.
- 443/tcp **et** 3478/udp doivent être redirigés vers le serveur.

## Headscale n'a pas de certificat

**Symptôme.** Erreurs TLS sur `https://hs.example.com`, ou `curl` qui reste bloqué.

**Cause.** Le challenge TLS-ALPN-01 n'atteint pas Headscale sur le port 443.

**Correction.** Vérifie que `hs.example.com` résout vers ton IP publique (`dig +short hs.example.com`), que 443 est redirigé, et que rien d'autre n'écoute sur 443 sur l'hôte. Cherche `acme` dans `docker logs umbra-headscale`.

## Le dashboard renvoie une 404, une 502 ou une erreur TLS

| Réponse | Cause | Correction |
|---|---|---|
| `404` de Cloudflare | Le nom d'hôte n'est pas un public hostname du tunnel, ou ne correspond pas à `.env` | Dans **Zero Trust → Tunnels**, les noms doivent être les hôtes de `WEB_PUBLIC_URL` et `API_PUBLIC_URL`, avec le service `http://caddy:80` |
| `502` | Les conteneurs ne tournent pas | `docker ps` ; relance `./deploy.sh` |
| Erreur de handshake TLS | Le nom d'hôte est à deux niveaux | Utilise `umbra-api.example.com`, pas `api.umbra.example.com` |

Un tunnel créé depuis le dashboard Cloudflare ne prend ses routes que là ; le `config.yaml` que génère `deploy.sh` est ignoré. `deploy.sh` affiche un avertissement à ce sujet.

## Un nœud ne passe jamais en ligne

- Le token d'enrôlement a expiré (une heure) ou a déjà servi : génère une nouvelle commande depuis la page du nœud.
- Le nœud n'atteint pas l'API : depuis le nœud, `curl -s https://umbra-api.example.com/api/v1/health`.
- `install.sh` échoue au téléchargement de l'agent (`404` sur `/releases/…`) : l'image de l'API n'a pas de binaires. Ça n'arrive qu'avec une image construite en local sans avoir lancé `agent/build-releases.sh`.
- Lis le log de l'agent : `sudo tail -n 50 /var/log/umbra/agent.log`, et `systemctl status umbra-agent`.

## Connecté, mais pas d'internet

- Le nœud doit être **en ligne** dans le dashboard.
- Sur le client, `tailscale status` doit lister le nœud avec `exit node`. Sinon, relance la commande de changement de nœud.
- Si `tailscale up` a signalé que le nœud de sortie n'est pas annoncé, attends le heartbeat suivant du nœud (l'API active alors ses routes) et reconnecte-toi.
- Si le LAN du client utilise la même plage que celui du nœud, l'accès au LAN et le routage peuvent entrer en conflit ; cherche des routes qui se chevauchent dans `tailscale status`.

## `tailscale up` refuse de s'exécuter

**Symptôme.** `Error: changing settings via 'tailscale up' requires mentioning all non-default flags`.

**Correction.** La commande contient `--reset` pour cette raison ; vérifie qu'elle a été copiée en entier. Sur une installation existante dont tu veux garder d'autres réglages, utilise plutôt la commande *déjà sur le réseau*.

## L'app desktop demande un mot de passe à chaque connexion (Linux)

La machine a rejoint le réseau en dehors de l'app, donc l'utilisateur courant n'est pas opérateur de Tailscale. Accepte la prochaine demande : l'app pose alors `--operator=$USER`, et les changements suivants ne demandent plus rien.

## `deploy.sh` attend ou refuse

- *Waiting for CI to publish…* : les images de ce commit ne sont pas encore publiées. Il attend au plus 30 minutes.
- *CI failed for …; nothing was deployed* : ce commit a échoué à ses tests. Refais un pull plus tard, ou force une construction locale avec `UMBRA_BUILD=1 ./deploy.sh`.

## Postgres n'est pas en bonne santé après un changement d'hôte

**Symptôme.** `container umbra-postgres is unhealthy`, et `could not map anonymous shared memory` dans ses logs.

**Cause.** Le volume de données a été copié depuis une autre machine.

**Correction.** Restaure depuis un dump avec `scripts/migrate-volumes.sh` ([Mises à jour et sauvegardes](/docs/fr/upgrading/#changer-de-machine)).

## Signaler un problème

Ouvre une issue sur [GitHub](https://github.com/AlecInfo/umbra/issues) avec la version (`git rev-parse --short HEAD`), la topologie, ce que tu as lancé et les logs utiles. Retire les jetons et les clés avant de publier.
