---
title: "Versions et releases"
description: "Comment UMBRA est versionné, comment connaître ta version, et la documentation des anciennes versions."
---

## Trois numéros de version

UMBRA livre trois choses, chacune à son rythme :

| Composant | Version | Tag | Où la lire |
|---|---|---|---|
| Serveur (API, dashboard, configuration de Headscale) | `0.8.0` | `v0.8.0` | `GET /api/v1/health`, **Paramètres → À propos** |
| Agent | `1.1.0` | construit avec le serveur | La page du nœud ; `GET /api/v1/agent/version` |
| App desktop | `0.1.5` | `desktop-v0.1.5` | **Paramètres → Application** dans l'app |

Cette documentation suit la version du **serveur**. Les agents et l'app desktop sont mis à jour par le serveur que tu fais tourner : une version du serveur implique la leur.

```bash
curl -s https://umbra-api.example.com/api/v1/health
```

```json
{ "status": "ok", "version": "0.8.0" }
```

## Numéros de version

Les versions suivent `MAJEUR.MINEUR.CORRECTIF`. Avant la 1.0 :

- une version **mineure** (0.8 → 0.9) peut changer la configuration, le comportement ou l'API ; ses notes disent quoi faire ;
- une version **corrective** (0.8.0 → 0.8.1) ne fait que corriger des bugs.

Les migrations de base s'exécutent toujours vers l'avant, automatiquement, au démarrage de l'API. Revenir à une version plus ancienne après une migration n'est pas pris en charge : restaure plutôt une sauvegarde.

## Documentation des anciennes versions

La documentation sur [umbravpn.io/docs](/docs/fr/) décrit la dernière version. Quand une nouvelle version mineure sort, la documentation de la précédente est archivée et reste en ligne à sa propre adresse, par exemple `/docs/fr/0.8/`, avec un sélecteur de version dans l'en-tête.

Si ton serveur fait tourner une version plus ancienne que celle documentée ici, utilise le sélecteur, ou l'adresse de ta version.

## Journal des changements

### 0.8.0 — bêta publique

Première version numérotée, et ouverture d'UMBRA au public.

- **Installation** : `deploy.sh` crée `.env` depuis `.env.example` et génère `APP_KEY`, `DB_PASSWORD` et la clé d'API Headscale au premier lancement.
- **Connexion unique** : connexion OpenID Connect par ton propre serveur d'identité, sur le web et dans l'app desktop.
- **Sessions** : les sessions dont la machine n'a jamais rejoint le réseau, ou silencieuses depuis 30 minutes, se ferment automatiquement.
- **Comptes** : désactiver un compte révoque ses sessions ouvertes.
- **App desktop 0.1.5** : connexion unique par le navigateur du système ; la session survit aux redémarrages.

Historique complet : [GitHub](https://github.com/AlecInfo/umbra/commits/main).
