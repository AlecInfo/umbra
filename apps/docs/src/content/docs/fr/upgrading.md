---
title: "Mises à jour et sauvegardes"
description: "Mettre à jour le serveur, les agents et l'app ; sauvegarder et changer de machine."
---

UMBRA a trois choses à mettre à jour : le serveur, les agents sur tes nœuds, et l'app desktop. Seul le serveur a besoin de toi.

## Mettre à jour le serveur

Un serveur fait tourner une **version publiée** : un tag `vX.Y.Z` du dépôt. À la fin de chaque déploiement, `deploy.sh` signale quand une version plus récente existe :

```text
UMBRA 0.9.0 is available (this server runs 0.8.0).
Read its notes (https://umbravpn.io/docs/releases/), then:
  git fetch --tags && git checkout v0.9.0 && ./deploy.sh
```

1. Lis les notes de la version dans [Versions et releases](/docs/fr/releases/#journal-des-changements). Une version mineure (0.8 → 0.9) peut demander une étape avant ou après le déploiement, par exemple une nouvelle variable dans `.env`.
2. Depuis le dépôt sur le serveur :

   ```bash
   git fetch --tags
   git checkout v0.9.0
   ./deploy.sh
   ```

`deploy.sh` détermine les images du commit extrait :

- il **récupère** `ghcr.io/alecinfo/umbra-api` et `umbra-web` étiquetées avec le SHA du commit, construites et testées par la CI pour ce commit précis. Pour une version publiée, ce sont les images aussi étiquetées `0.9.0` ;
- il **construit en local** à la place quand des fichiers sous `apps/`, `packages/` ou `agent/` ont des modifications locales, quand GitHub est injoignable, ou quand tu lances `UMBRA_BUILD=1 ./deploy.sh`. Une construction locale prend plusieurs minutes sur un Raspberry Pi.

Les migrations de base s'exécutent automatiquement au démarrage du conteneur de l'API. Les anciennes étiquettes d'image sont supprimées après chaque déploiement.

:::caution
Revenir à une version plus ancienne après l'exécution de ses migrations n'est pas pris en charge : restaure plutôt une sauvegarde (voir plus bas). Sauvegarde avant une mise à jour mineure.
:::

:::note
`git checkout` seul ne change rien à ce qui tourne. Les conteneurs ne changent que lorsque `deploy.sh` (ou `docker compose up -d`) les recrée. Un dépôt extrait sur une version est en *detached HEAD* : `git pull` ne s'y applique pas, `git fetch --tags` et `git checkout` si.
:::

### Suivre `main`

La branche `main` porte du travail qui a passé la CI mais n'est pas encore publié. La faire tourner (`git checkout main`, puis `git pull && ./deploy.sh`) sert à développer et tester UMBRA, pas à le faire tourner pour d'autres : ses migrations peuvent encore changer avant une version, et cette documentation décrit les versions publiées. `deploy.sh` attend que la CI publie un commit récent (environ cinq minutes) et refuse un commit dont la CI a échoué.

## Agents

Chaque agent interroge `GET /api/v1/agent/version` toutes les six heures, et n'installe un binaire plus récent que si sa signature ed25519 correspond à la clé publique compilée dedans. Les binaires sont servis par ta propre API, depuis l'image que tu as déployée : c'est la mise à jour du serveur qui rend un nouvel agent disponible. Les mises à jour automatiques se désactivent par nœud, ou pour tous tes nœuds dans **Paramètres → Agent & réseau**.

## App desktop

L'app interroge ton API (`/api/v1/desktop/update`) au lancement et toutes les six heures, et installe les mises à jour signées avec la clé de release d'UMBRA. L'image du serveur porte la dernière release publiée : l'app suit donc elle aussi les mises à jour du serveur. Voir [App desktop](/docs/fr/desktop-app/#mises-à-jour).

## Quoi sauvegarder

| Quoi | Où | Pourquoi c'est important |
|---|---|---|
| `.env` | racine du dépôt | Adresses et secrets générés |
| Volume `headscale-data` | Docker | Registre des machines, clés des nœuds, certificat Let's Encrypt. Sans lui, chaque nœud et client doit se ré-enrôler. |
| Volume `umbra-pgdata` | Docker | Comptes, équipes, permissions, métriques et historique |

`caddy-data` et `derper-certs` contiennent des certificats réémis automatiquement et n'ont pas besoin de sauvegarde.

## Changer de machine

`scripts/migrate-volumes.sh` exporte et importe les deux volumes :

```bash
# sur l'ancien hôte, stack en marche
./scripts/migrate-volumes.sh export ./umbra-backup

# copie ./umbra-backup et .env, puis sur le nouvel hôte,
# avant le premier déploiement
./scripts/migrate-volumes.sh import ./umbra-backup
./deploy.sh
```

La base voyage sous forme de dump SQL, pas de copie de volume. L'image TimescaleDB écrit `postgresql.conf` dans le répertoire de données au premier démarrage, dimensionné pour la RAM de l'hôte : un volume brut copié depuis une machine plus grosse échoue sur un Raspberry Pi avec `could not map anonymous shared memory`. Le volume SQLite de Headscale est copié tel quel.

Après le déménagement, redirige les ports de la box (443/tcp, 3478/udp) et l'enregistrement DNS `hs` vers le nouvel hôte.

:::caution
Ne copie jamais le volume `umbra-pgdata` directement d'un hôte à l'autre, et ne change pas à la légère l'étiquette épinglée de l'image TimescaleDB : un dump ne se restaure que dans la même version de TimescaleDB.
:::
