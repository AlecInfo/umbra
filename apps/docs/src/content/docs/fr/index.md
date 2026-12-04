---
title: "Introduction"
description: "Ce qu'est UMBRA, sur quoi il repose, et ce qu'il ne fait pas."
---

**UMBRA est un gestionnaire auto-hébergé de réseau privé WireGuard.** Il fait tourner un serveur de coordination [Headscale](https://github.com/juanfont/headscale) sur ta machine, y ajoute une API et un dashboard, et enrôle des hôtes Linux comme nœuds de sortie en une seule commande. Les clients se connectent avec les apps Tailscale officielles.

UMBRA est open source sous licence Apache 2.0. Il n'existe pas de version hébergée ni de compte à créer où que ce soit : le serveur est le tien, et rien de ce qu'il fait tourner ne rend compte à un tiers.

:::note
UMBRA est en bêta publique. Le serveur, l'agent et l'app desktop servent au quotidien, mais l'app desktop n'est pas encore signée et il n'y a pas d'app mobile native. Signale les problèmes sur [GitHub](https://github.com/AlecInfo/umbra/issues).
:::

## Ce qu'UMBRA ajoute à Headscale

Headscale implémente le protocole de coordination de Tailscale, et rien de plus : utilisateurs, machines et clés se gèrent en ligne de commande. UMBRA construit le reste autour.

- **Comptes, équipes et permissions par nœud**, projetés sur des utilisateurs Headscale isolés et une politique ACL générée.
- **Enrôlement en une commande.** Un agent Go installe Tailscale, rejoint le réseau, annonce un nœud de sortie et remonte des métriques.
- **Routage par nœud de sortie.** Les routes sont activées côté serveur à l'enrôlement, et les clients passent d'un nœud à l'autre depuis le dashboard.
- **Supervision.** CPU, mémoire, disque, température, latence et trafic par nœud, stockés dans TimescaleDB, avec des alertes.
- **Des clients sans agent.** Le dashboard fournit la commande `tailscale up` pour n'importe quelle machine ; l'app desktop la lance pour toi.

## Ce qu'il ne fait pas

- **Ce n'est pas un plan de données.** Chiffrement, traversée de NAT et rotation des clés relèvent de WireGuard et Tailscale. UMBRA ne voit jamais une clé privée.
- **Ce n'est pas un VPN commercial.** Il n'y a pas de serveur à louer. Le trafic sort par les machines que tu enrôles.
- **Il ne remplace pas les apps Tailscale.** Les clients font tourner le client Tailscale officiel, dirigé vers ton serveur.

## Prérequis en bref

| | |
|---|---|
| Serveur | Linux, amd64 ou arm64, ~2 Go de RAM, Docker avec Compose, git, python3 |
| Réseau | Un domaine sur le DNS de Cloudflare, 443/tcp et 3478/udp redirigés vers le serveur |
| Nœuds | Linux avec systemd, amd64, arm64 ou armv7, `sudo` |
| Clients | Tailscale sur Linux, Windows, macOS ou Android ; ou l'app desktop UMBRA |

## Étapes suivantes

- **Tu découvres UMBRA ?** Lis d'abord [Fonctionnement](/docs/fr/architecture/) : deux choix de l'installation n'ont de sens qu'avec cette page.
- **Prêt à installer ?** Va à [Installation](/docs/fr/install/).
