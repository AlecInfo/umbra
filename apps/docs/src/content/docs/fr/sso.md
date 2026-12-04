---
title: "Connexion unique (SSO)"
description: "Se connecter avec ton propre serveur d'identité OpenID Connect."
---

UMBRA peut déléguer la connexion à un fournisseur OpenID Connect que tu fais tourner : Authentik, Keycloak, Authelia, Zitadel, Pocket ID, ou tout serveur conforme. Ça marche sur le dashboard web et dans l'app desktop, à côté des mots de passe ou à leur place.

Un fournisseur par instance, configuré dans `.env`. Le seul trafic ajouté va de l'API à ton serveur d'identité.

## Déroulement

UMBRA est un client confidentiel qui utilise le flux authorization code avec PKCE, `state` et `nonce`.

1. Le serveur du dashboard demande à l'API de démarrer une connexion. L'API renvoie l'URL d'autorisation du fournisseur et un **flux scellé** : le vérificateur PKCE, le state et le nonce, chiffrés avec `APP_KEY` et valables dix minutes.
2. Le dashboard garde le flux scellé dans un cookie HttpOnly (`umbra-oidc-flow`) et redirige le navigateur vers le fournisseur.
3. Le fournisseur redirige vers `<WEB_PUBLIC_URL>/auth/oidc/callback`. Le dashboard envoie le code et le flux scellé à l'API.
4. L'API échange le code, vérifie l'ID token, résout le compte et renvoie un jeton de session, qui devient le cookie de session du dashboard.

Rien n'est stocké côté serveur entre les deux étapes. Le cookie lie la réponse au navigateur qui a démarré le flux, ce qui empêche le login CSRF.

L'app desktop utilise la même adresse de retour. Ses connexions portent un port local dans `state`, et le callback les transmet à `http://127.0.0.1:<port>/callback` ([détails](/docs/fr/desktop-app/#connexion-unique)).

## 1. Déclarer UMBRA chez le fournisseur

Crée une application OIDC :

| Réglage | Valeur |
|---|---|
| Type de client | Confidentiel |
| Grant | Authorization code |
| Scopes | `openid profile email` |
| Redirect URI | `https://umbra.example.com/auth/oidc/callback` |

L'adresse de retour est celle du **dashboard** (`WEB_PUBLIC_URL`), pas celle de l'API.

Le secret client est envoyé en HTTP Basic (`client_secret_basic`), sauf si le document de découverte du fournisseur ne liste que `client_secret_post`. Sans secret, UMBRA agit en client public et ne s'appuie que sur PKCE.

## 2. Configurer UMBRA

```bash title=".env"
OIDC_ISSUER_URL=https://auth.example.com/application/o/umbra/
OIDC_CLIENT_ID=umbra
OIDC_CLIENT_SECRET=...
OIDC_DISPLAY_NAME=Authentik
```

Lance `./deploy.sh`. La page de connexion affiche un bouton avec le nom et le logo du fournisseur.

`OIDC_ISSUER_URL` doit correspondre à l'`issuer` du `/.well-known/openid-configuration` du fournisseur. Les deux formes, avec et sans slash final, sont essayées. Un issuer en `http://` est accepté, pour les fournisseurs sur un LAN.

Les autres options (scopes, adresse de retour, logo, inscription) sont listées dans la [Référence des variables](/docs/fr/environment/#connexion-unique).

## Rattachement des comptes

Un compte est lié au couple **(issuer, subject)**, l'identifiant permanent que le fournisseur donne à la personne. L'email ne sert jamais d'identité, car il peut être changé chez le fournisseur.

À une connexion :

1. **Une identité connue** se connecte à son compte lié, quel que soit son email actuel.
2. **Une identité inconnue dont l'email correspond à un compte** y est rattachée, seulement si le fournisseur affirme `email_verified: true`. Sinon la connexion est refusée, et la personne fait le lien elle-même : connectée avec son mot de passe, **Paramètres → Sécurité → Lier**.
3. **Une identité inconnue** obtient un nouveau compte, si `OIDC_AUTO_REGISTER` vaut true (par défaut) et que le [mode d'inscription](/docs/fr/administration/#modes-dinscription) le permet. En mode `invite_only`, l'email doit être vérifié et avoir une invitation en attente.

Le premier compte d'une instance en devient l'opérateur, qu'il se soit inscrit par mot de passe ou par le fournisseur.

Une identité se délie depuis **Paramètres → Sécurité**, sauf si c'est le seul moyen d'entrer du compte (pas de mot de passe, ou mots de passe désactivés).

## Désactiver les mots de passe

```bash title=".env"
OIDC_DISABLE_PASSWORD_LOGIN=true
```

La connexion et l'inscription par mot de passe sont refusées, et les formulaires disparaissent. Ce réglage est ignoré tant que `OIDC_ISSUER_URL` n'est pas défini : une configuration cassée se corrige toujours sans enfermer tout le monde dehors.

:::caution
Les comptes sans identité liée ne peuvent plus se connecter quand les mots de passe sont désactivés. Fais d'abord lier son identité par l'opérateur.
:::

## Notes par fournisseur

| Fournisseur | URL de l'issuer |
|---|---|
| Authentik | `https://auth.example.com/application/o/<slug>/` |
| Keycloak | `https://auth.example.com/realms/<realm>` |
| Authelia | `https://auth.example.com` |
| Zitadel | `https://<instance>.zitadel.cloud` ou ton domaine |

Certains fournisseurs renvoient `email_verified: false` par défaut. Le rattachement par email ne se fait alors pas automatiquement ; lie le compte depuis **Paramètres → Sécurité**.
