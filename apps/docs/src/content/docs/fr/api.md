---
title: "API"
description: "URL de base, authentification, conventions, erreurs et limites de débit de l'API HTTP."
---

Le dashboard, l'app desktop et l'agent utilisent tous la même API HTTP. Tout ce qu'ils font, un script peut le faire. Cette page couvre ce qui s'applique à chaque requête ; chaque route est décrite dans [Routes de l'API](/docs/fr/api-endpoints/), et les trois requêtes de l'agent dans [Protocole de l'agent](/docs/fr/agent-protocol/).

## URL de base

```text
https://umbra-api.example.com/api/v1
```

La valeur de `API_PUBLIC_URL`. Deux chemins vivent hors de `/api/v1` : `GET /install.sh` et `GET /releases/<file>`.

## Authentification

### Jetons de session

Connecte-toi pour obtenir un jeton :

```bash
curl -s https://umbra-api.example.com/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"toi@example.com","password":"..."}'
```

```json
{
  "user": { "id": "0193…", "email": "toi@example.com", "instanceRole": "operator", "…": "…" },
  "mustChangePassword": false,
  "token": {
    "type": "auth_token",
    "value": "umbra_…",
    "expiresAt": "2027-01-01T00:00:00.000Z"
  }
}
```

Envoie `token.value` en bearer token sur chaque requête :

```bash
curl -s https://umbra-api.example.com/api/v1/nodes \
  -H "authorization: Bearer umbra_…"
```

| Propriété | Valeur |
|---|---|
| Format | `umbra_` suivi d'un secret opaque |
| Durée de vie | 30 jours |
| Stockage | Haché dans `auth_access_tokens` ; la valeur en clair n'est renvoyée qu'une fois |
| Nom | Le `User-Agent` de la requête (100 premiers caractères), ou le `X-Umbra-Client` de l'app desktop |
| Révocation | `DELETE /auth/sessions/:id`, `POST /auth/logout` (jeton courant), désactivation ou suppression du compte |

Quand `mustChangePassword` vaut `true` (compte créé ou réinitialisé par un opérateur), le dashboard impose un changement de mot de passe avant toute autre chose. L'API elle-même ne bloque pas les autres appels.

:::note
Les clés créées sur la page **Clés API** sont stockées mais pas encore acceptées par l'API. Utilise un jeton de session pour tes scripts en attendant.
:::

### Jetons d'agent

Les agents s'authentifient avec leurs propres jetons, émis à l'enregistrement. Ils ne sont valables que sur `/agent/*`. Voir [Protocole de l'agent](/docs/fr/agent-protocol/).

### Le dashboard web

Le dashboard n'expose jamais son jeton à la page. Son serveur le garde dans un cookie HttpOnly (`umbra-session`) et relaie les appels `/api/v1/*` faits sur sa propre origine, en ajoutant l'en-tête `Authorization`. Les écritures par ce relais sont refusées si elles ne viennent pas de l'origine du dashboard. C'est pourquoi le domaine du dashboard n'a pas besoin de CORS, tandis que l'API n'autorise que `WEB_PUBLIC_URL` et les origines de l'app desktop.

## Conventions

- Corps de requête et de réponse en JSON. Les champs côté utilisateur sont en `camelCase` ; le protocole de l'agent utilise `snake_case`.
- Les identifiants sont des chaînes UUIDv7.
- Les dates sont en ISO 8601, en UTC.
- `PATCH` est partiel : les champs absents ne changent pas, `null` vide un champ qui l'accepte.

### Pagination

`GET /nodes` est paginé :

| Paramètre | Défaut | Plage |
|---|---|---|
| `page` | `1` | ≥ 1 |
| `perPage` | `50` | 1–200 |

```json
{
  "meta": { "total": 3, "perPage": 50, "currentPage": 1, "lastPage": 1, "firstPage": 1 },
  "data": [ ]
}
```

Les autres listes renvoient tout, ou un nombre fixe des éléments les plus récents (précisé pour chaque route).

## Erreurs

| Statut | Sens |
|---|---|
| `400` | Requête mal formée hors validation (par exemple `email` et `orgId` à la fois) |
| `401` | Jeton absent, expiré ou révoqué |
| `403` | Authentifié, mais pas autorisé |
| `404` | Introuvable, **ou** invisible pour toi : les ressources auxquelles tu n'as pas accès sont signalées comme absentes, pour ne pas révéler leur existence |
| `409` | Conflit avec l'état actuel (email déjà utilisé, dernier opérateur) |
| `422` | Validation échouée |
| `429` | Limite de débit atteinte ; voir `Retry-After` |
| `502` | Un service en amont (Headscale, le serveur d'identité) a échoué |

Les corps d'erreur portent un `message` :

```json
{ "message": "Node introuvable" }
```

Les erreurs de validation listent chaque champ :

```json
{
  "errors": [
    { "field": "email", "rule": "email", "message": "The email field must be a valid email address" }
  ]
}
```

Les erreurs de connexion unique portent aussi un `code` exploitable par programme (`expired`, `email_unverified`, `registration_closed`…), listés dans [Connexion unique](/docs/fr/sso/).

:::caution
La plupart des `message` sont pour l'instant en français. Appuie-toi sur le code de statut et, s'il est présent, sur `code`, pas sur le texte.
:::

## Limites de débit

Par IP cliente, sur une fenêtre glissante :

| Route | Limite |
|---|---|
| `POST /auth/login`, `POST /auth/oidc/*` | 10 par minute, puis blocage 5 minutes |
| `POST /auth/register` | 5 par heure |
| `POST /agent/register` | 10 par heure |

Derrière le tunnel, l'IP cliente est lue dans `X-Forwarded-For`, prise en compte seulement quand la requête vient d'une adresse privée (Caddy, le relais du dashboard).
