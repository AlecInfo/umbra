---
title: "Données et vie privée"
description: "Ce que stocke le serveur, combien de temps, et ce qui en sort."
---

Tout ce que stocke UMBRA reste sur ton serveur, à deux endroits : PostgreSQL (`umbra-pgdata`) et la base SQLite de Headscale (`headscale-data`). Cette page liste ce qu'elles contiennent.

## Ce qui est stocké

| Donnée | Contenu | Conservation |
|---|---|---|
| Comptes | Email, nom, hash scrypt du mot de passe, rôle, préférences | Jusqu'à la suppression du compte |
| Jetons de session | Jeton haché, nom (user agent ou app), création et dernière utilisation | 30 jours, ou jusqu'à révocation |
| Journal d'audit | Connexions, déconnexions et invitations acceptées, avec adresse IP et user agent | Non purgé |
| Identités | Issuer, subject et dernier email de la connexion unique | Jusqu'à la déliaison ou la suppression du compte |
| Nœuds | Nom, catégorie, adresse VPN, IP publique, position, réglages | Jusqu'à la suppression |
| Métriques des nœuds | Une ligne par heartbeat : CPU, mémoire, disque, température, charge, uptime, latence, octets, nombre de pairs | Non purgées. Compressées après 30 jours ; un agrégat horaire sert les longues périodes. |
| Statistiques de pairs | Par nœud : adresse, endpoint, compteurs d'octets et dernier handshake de chaque pair | Mises à jour sur place |
| Sessions (connexions) | Compte, nœud, appareil, début et fin, octets envoyés et reçus, IP publique du client au moment de la connexion | Non purgées |
| Événements de nœud | Créé, enrôlé, renommé, cédé, hors ligne, de retour, agent mis à jour, client connecté ou déconnecté | Non purgés |
| Headscale | Machines, clés des nœuds, clés pré-autorisées, routes, politique ACL | Gérées par Headscale |

UMBRA ne stocke jamais de clé privée WireGuard (elles restent dans `tailscaled` sur chaque machine) et ne voit jamais le contenu du trafic.

:::note
Métriques, sessions et journaux ne sont pas purgés automatiquement dans cette version. Sur une instance qui tourne longtemps, surveille la taille du volume `umbra-pgdata`.
:::

## Ce qui sort du serveur

| Destination | Quoi | Quand |
|---|---|---|
| Cloudflare | Le trafic du dashboard et de l'API, déchiffré en bordure chez Cloudflare | Si le tunnel est utilisé |
| Let's Encrypt | Demandes de certificat pour `HEADSCALE_TLS_HOSTNAME` | Émission et renouvellement |
| Ton fournisseur OIDC | Demandes de connexion | Si la connexion unique est configurée |
| Ton serveur SMTP | Invitations, mots de passe temporaires, alertes | Si l'email est configuré |
| GitHub | Requêtes d'état de la CI et récupération des images | Quand tu lances `deploy.sh` |

Il n'y a ni télémétrie, ni statistiques d'usage, ni appel à un service opéré par UMBRA : il n'en existe pas.

:::caution[Important]
Un tunnel Cloudflare termine le TLS chez Cloudflare. Les jetons de session et le contenu du dashboard y passent en clair sur l'infrastructure de Cloudflare. Le trafic VPN entre tes appareils et tes nœuds, lui, n'y passe pas : il prend le chemin direct de Headscale et reste chiffré de bout en bout. Si ce compromis ne te convient pas, sers le dashboard et l'API depuis ton propre terminateur TLS sur une autre IP publique, ou garde-les sur ton LAN et joins-les par le VPN.
:::

## Supprimer des données

- **Un compte** supprimé par son titulaire ou par un opérateur perd son tenant dans Headscale : ses nœuds et clients quittent le réseau. Ses lignes sont supprimées logiquement (soft delete).
- **Un nœud** supprimé depuis le dashboard est retiré de Headscale et supprimé logiquement ; ses métriques restent jusqu'à une purge manuelle de la base.
- **Tout** : `docker compose down -v` supprime les conteneurs et tous les volumes.
