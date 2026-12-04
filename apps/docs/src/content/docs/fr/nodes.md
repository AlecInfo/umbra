---
title: "Nœuds"
description: "Enrôler un hôte Linux comme nœud de sortie, le superviser, le retirer."
---

Un nœud est un hôte Linux enrôlé dans ton réseau. Il est joignable depuis tes clients, et il s'annonce comme **nœud de sortie** : les clients peuvent faire passer leur trafic internet par lui.

## Prérequis

- Linux avec systemd, en `x86_64` (amd64), `aarch64` (arm64) ou `armv7l`.
- Un utilisateur avec `sudo`, et `curl`.
- Un accès sortant à internet. Aucun port entrant n'est nécessaire : un nœud derrière un NAT ou en données mobiles fonctionne, par DERP si besoin.

## Enrôler un nœud

Dans le dashboard, clique sur **Nouveau nœud**, donne-lui un nom et une catégorie (la catégorie ne change que l'icône). Le dashboard affiche une commande :

```bash
curl -sSL https://umbra-api.example.com/install.sh | bash -s -- --name=pi-maison --category=sbc --token=<enroll token>
```

Lance-la sur l'hôte en utilisateur normal ; le script appelle `sudo` quand il le faut. Le nœud apparaît en ligne dans le dashboard quelques secondes après son premier heartbeat.

Le token d'enrôlement est à usage unique et expire après **une heure**. Pour ré-enrôler, par exemple après un changement de matériel, génère une nouvelle commande depuis la page du nœud : le nœud garde son adresse VPN, son historique et ses réglages.

![Enrôlement : le dashboard demande un token à l’API, tu lances la commande sur le nœud, l’agent s’enregistre et reçoit une clé pré-autorisée, rejoint Headscale, puis son premier heartbeat fait activer ses routes de sortie.](/docs/diagrams/enrollment.fr.svg)

### Ce que fait le script d'installation

1. Installe Tailscale depuis `tailscale.com/install.sh` si `tailscale` est absent, et active `tailscaled`.
2. Active le routage IP de façon persistante (`/etc/sysctl.d/99-umbra.conf`), nécessaire pour router le trafic des clients.
3. Télécharge `umbra-agent` pour l'architecture de l'hôte depuis `GET /releases/<file>` sur **ton** API, et l'installe dans `/usr/local/bin/umbra-agent`.
4. Lance `umbra-agent register` : le token d'enrôlement est échangé contre un token d'agent longue durée, et l'API renvoie une clé pré-autorisée Headscale pour le tenant du nœud.
5. Lance `tailscale up --advertise-exit-node` avec cette clé.
6. Installe et démarre le service systemd `umbra-agent`.

Au premier heartbeat, l'API enregistre l'adresse VPN du nœud et active ses routes de sortie annoncées dans Headscale.

:::note
Les `autoApprovers` de Headscale n'activent pas les routes de sortie dans la version qu'épingle UMBRA (v0.23). L'API les active explicitement, à l'enrôlement et à nouveau dès qu'un heartbeat montre qu'elles manquent.
:::

La liste complète des fichiers et le comportement de l'agent sont dans la [Référence de l'agent](/docs/fr/agent/).

## Supervision

Chaque heartbeat (toutes les 10 secondes par défaut) transporte CPU, mémoire, disque et température, charge, uptime, latence, compteurs d'octets et liste des pairs. Le dashboard les affiche par nœud dans le temps, avec les clients connectés et un journal d'activité (hors ligne, de retour, connexions).

Un nœud est marqué **hors ligne** quand il manque ses heartbeats. Des alertes se déclenchent sur les nœuds hors ligne et sur des seuils (CPU, mémoire, disque, température) ; elles s'affichent dans le dashboard et partent par email aux personnes qui l'ont choisi, si SMTP est configuré.

### Localisation

Le nœud est placé sur la carte d'après son IP publique, recherchée dans une base DB-IP embarquée dans l'image de l'API. Aucun service externe n'est interrogé. Une position saisie à la main sur la page du nœud n'est jamais écrasée.

## Réglages

Par nœud, ou pour tous tes nœuds personnels d'un coup dans **Paramètres → Agent & réseau** :

| Réglage | Valeurs | Effet |
|---|---|---|
| Intervalle de rapport | 5–300 s, 10 par défaut | Fréquence des heartbeats de l'agent |
| Mises à jour automatiques | activées (défaut) / désactivées | Si l'agent installe seul les mises à jour signées |

Les changements partent dans la réponse au heartbeat suivant ; les agents à partir de la version 1.1.0 les appliquent sans redémarrer.

## Retirer un nœud

Supprime le nœud depuis sa page. Sa machine est retirée de Headscale et quitte le réseau immédiatement. Pour nettoyer aussi l'hôte :

```bash
sudo systemctl disable --now umbra-agent
sudo rm -f /etc/systemd/system/umbra-agent.service /usr/local/bin/umbra-agent
sudo rm -rf /etc/umbra /var/log/umbra
sudo tailscale logout
```

## Voir aussi

- [Référence de l'agent](/docs/fr/agent/)
- [Partage et permissions](/docs/fr/sharing/) : qui peut voir, utiliser et gérer un nœud.
