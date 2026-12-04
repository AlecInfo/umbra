---
title: "Agent"
description: "Ce qu'installe umbra-agent, comment il s'authentifie, rapporte et se met à jour."
---

`umbra-agent` est un binaire Go qui tourne sur chaque nœud. C'est un enrobage du CLI `tailscale`, pas une implémentation de WireGuard : l'interface est `tailscale0`, les clés sont générées et renouvelées par `tailscaled`, et UMBRA ne manipule jamais une clé privée. Source : [`agent/`](https://github.com/AlecInfo/umbra/tree/main/agent).

## Fichiers

| Chemin | Contenu |
|---|---|
| `/usr/local/bin/umbra-agent` | Le binaire |
| `/etc/umbra/agent.json` | Configuration de l'agent : adresse de l'API, token d'agent, réglages |
| `/etc/systemd/system/umbra-agent.service` | L'unité du service |
| `/var/log/umbra/agent.log` | Log, tourné chaque jour, sept jours gardés |
| `/etc/sysctl.d/99-umbra.conf` | `net.ipv4.ip_forward` et `net.ipv6.conf.all.forwarding` |

## Service

```ini title="/etc/systemd/system/umbra-agent.service"
[Service]
Type=notify
ExecStart=/usr/local/bin/umbra-agent start
Restart=on-failure
RestartSec=5s
WatchdogSec=60
```

L'agent signale à systemd qu'il est prêt et nourrit le watchdog ; un agent bloqué est redémarré en moins d'une minute.

## Commandes

| Commande | Effet |
|---|---|
| `umbra-agent register --token=<enroll token>` | Enrôlement unique, lancé par le script d'installation |
| `umbra-agent start` | Lance le démon (systemd s'en charge) |
| `umbra-agent stop` | Arrête le démon |
| `umbra-agent status` | Affiche l'état local |

## Authentification

1. Le dashboard émet un **token d'enrôlement** : à usage unique, valable une heure.
2. `register` l'échange sur `POST /api/v1/agent/register` contre un **token d'agent** valable 90 jours, stocké dans `/etc/umbra/agent.json`, et une clé pré-autorisée Headscale pour le tenant du nœud.
3. Chaque heartbeat s'authentifie avec le token d'agent. Quand il lui reste moins de sept jours, l'API en émet un nouveau dans la réponse au heartbeat. L'ancien reste valable jusqu'à la première utilisation du nouveau : une réponse perdue ne peut pas enfermer l'agent dehors.

## Heartbeat

`POST /api/v1/agent/heartbeat`, toutes les 10 secondes par défaut (5–300 s, réglable depuis le dashboard). Il transporte :

- l'usage CPU, mémoire et disque, la température, la charge, l'uptime, le nombre de cœurs et les totaux ;
- la latence, les compteurs d'octets et les pairs de `tailscale status --json` ;
- la version de l'agent.

La réponse transporte les réglages de l'agent, un token renouvelé quand il le faut, et le nœud de sortie choisi par le propriétaire. Les agents à partir de 1.1.0 appliquent les changements de réglages sans redémarrer.

Quand l'API est injoignable, les 100 derniers relevés sont gardés en mémoire et envoyés dès qu'elle répond à nouveau.

## Mises à jour

Toutes les six heures, l'agent appelle `GET /api/v1/agent/version`. Si une version plus récente existe et que les mises à jour automatiques sont actives, il télécharge le binaire depuis `GET /releases/<file>` sur ton API, vérifie sa **signature ed25519** avec la clé publique compilée dans l'agent, se remplace et se relance sur le nouveau binaire.

Les binaires sont construits et signés par la CI d'UMBRA, et livrés dans l'image de l'API. Un serveur compromis ne peut pas pousser de binaire non signé vers tes nœuds.

## Plateformes prises en charge

| `uname -m` | Cible de release |
|---|---|
| `x86_64` | `linux-amd64` |
| `aarch64` | `linux-arm64` |
| `armv7l` | `linux-armv7` |

Linux avec systemd uniquement.
