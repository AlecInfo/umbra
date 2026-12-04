---
title: "Fonctionnement"
description: "Les composants, les deux chemins réseau, et l'isolation entre comptes."
---

Un réseau UMBRA compte trois sortes de machines : un **serveur** qui coordonne, des **nœuds** qui portent le trafic, et des **clients** qui se connectent. Cette page explique ce qui tourne où et quel chemin prend le trafic. La plupart des erreurs de déploiement viennent d'une confusion entre les deux chemins décrits plus bas.

## Composants

![Vue d’ensemble : le navigateur et les agents passent par le tunnel Cloudflare vers Caddy, le dashboard et l’API ; les clients et les nœuds joignent Headscale en direct ; le trafic WireGuard va du client au nœud.](/docs/diagrams/topology.fr.svg)

```text title="Serveur (Docker Compose)"
headscale    Plan de contrôle : machines, clés, politique ACL, relais DERP
api          API AdonisJS : comptes, permissions, enrôlement, métriques
web          Dashboard Nuxt
postgres     PostgreSQL 16 + TimescaleDB, tout l'état hors Headscale
caddy        Route le dashboard et l'API, derrière le tunnel
cloudflared  Connecteur Cloudflare Tunnel (optionnel, recommandé)
```

Sur chaque **nœud**, le service `umbra-agent` enrobe le CLI `tailscale`. Il lance `tailscale up --advertise-exit-node`, lit ses pairs dans `tailscale status --json`, et envoie un heartbeat avec ses métriques à l'API.

Les **clients** font tourner le client Tailscale officiel. Ils n'ont besoin d'aucun logiciel UMBRA ; l'app desktop est une commodité qui pilote `tailscale` pour toi.

## Plan de contrôle et plan de données

Deux chemins transportent des choses très différentes.

![Plan de contrôle : dashboard, API et Headscale ; clients et nœuds s’y inscrivent. Plan de données : WireGuard du client au nœud puis vers internet, en direct ou par DERP.](/docs/diagrams/planes.fr.svg)

- **Plan de contrôle.** Clients et nœuds parlent à Headscale pour s'enregistrer et apprendre comment se joindre. Il ne transporte aucun trafic utilisateur.
- **Plan de données.** Clients et nœuds échangent des paquets WireGuard directement, de pair à pair. Quand aucun chemin direct n'existe (CGNAT en données mobiles, la plupart des connexions à la maison), les paquets sont relayés par **DERP**, un relais intégré à Headscale. Les paquets relayés restent chiffrés de bout en bout.

Headscale sert le plan de contrôle, le relais DERP et son challenge de certificat ACME sur **un seul listener TLS**, le port 443. DERP est un upgrade HTTP de longue durée qui n'est pas un WebSocket, et son compagnon STUN est en UDP (3478). **Aucun reverse proxy ne peut le transporter.** C'est pourquoi la configuration recommandée expose Headscale directement et ne met que le dashboard et l'API derrière un tunnel.

:::caution
Mettre Headscale derrière Caddy, nginx, ou un enregistrement Cloudflare proxifié (nuage orange) semble marcher au début : les nœuds passent en ligne et le dashboard fonctionne. Les clients derrière un CGNAT échouent ensuite avec *« Relay server unavailable »*.
:::

UMBRA n'utilise que son propre relais DERP. Les relais publics de Tailscale ne sont pas configurés : le trafic relayé ne quitte jamais ton serveur.

## Comptes et isolation

Chaque compte UMBRA, et chaque équipe, est un **utilisateur Headscale** distinct (`u-<id>`, `o-<id>`), appelé *tenant*. L'API génère la politique ACL et la pousse dans Headscale à chaque changement : un tenant peut joindre lui-même et `autogroup:internet`, rien d'autre. Deux comptes sur le même serveur ne voient pas les machines l'un de l'autre.

Un client qui se connecte à un nœud rejoint **le tenant du nœud**. Partager un nœud donne donc accès au réseau de ce nœud seulement, jamais aux autres machines de celui qui partage.

![Deux tenants dans Headscale, isolés par la politique ACL. Bob, à qui Alice a partagé home-pi, rejoint le tenant d’Alice et n’atteint que ce nœud.](/docs/diagrams/tenants.fr.svg)

Les permissions s'additionnent sur trois niveaux : l'instance (opérateur ou utilisateur), l'équipe (propriétaire, admin, membre) et le nœud (lecture, connexion, gestion, administration). Voir [Partage et permissions](/docs/fr/sharing/).

## Adressage

Headscale attribue les adresses séquentiellement dans `100.64.0.0/10` et `fd7a:115c:a1e0::/48`. Les clients se connectent avec `--accept-dns=false` : MagicDNS est désactivé, et ton résolveur local continue de fonctionner.

## Ce que voit le serveur

Le serveur sait quelles machines existent, quelle session se connecte à quel nœud, quand, depuis quelle IP publique, et combien d'octets passe chaque session (lus dans les compteurs de pairs du nœud). Il ne voit jamais le contenu des paquets. La liste complète est dans [Données et vie privée](/docs/fr/data/).

## Voir aussi

- [Référence réseau](/docs/fr/network/) : chaque port et nom d'hôte.
- [Référence de l'agent](/docs/fr/agent/) : ce que l'agent installe et fait tourner.
