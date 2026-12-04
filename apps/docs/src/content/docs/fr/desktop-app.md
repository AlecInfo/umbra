---
title: "App desktop"
description: "Le dashboard en app native pour Linux, Windows et macOS, qui connecte en un clic."
---

L'app desktop est le dashboard UMBRA empaqueté avec [Tauri 2](https://tauri.app), pour Linux, Windows et macOS. Elle ajoute une chose que le dashboard web ne peut pas faire : elle lance `tailscale` sur la machine où elle est installée, donc se connecter tient en un clic au lieu d'un terminal.

Elle nécessite Tailscale. Elle pilote le client Tailscale ; elle ne le remplace pas.

## Téléchargements

Les builds sont attachés à la dernière release `desktop-v*` sur [GitHub](https://github.com/AlecInfo/umbra/releases).

| Plateforme | Fichier |
|---|---|
| Debian, Ubuntu | `.deb` |
| Fedora, openSUSE | `.rpm` |
| Autres Linux | `.AppImage` |
| Windows 10/11 | `.msi`, ou `-setup.exe` |
| macOS 11+, Intel et Apple Silicon | `.dmg` (universel) |

## Builds non signés

Les binaires ne sont pas encore signés.

- **Windows.** SmartScreen bloque le premier lancement : **Informations complémentaires → Exécuter quand même**.
- **macOS.** Gatekeeper refuse d'ouvrir l'app : **Réglages Système → Confidentialité et sécurité → Ouvrir quand même**, ou clic droit sur l'app puis **Ouvrir**.

C'est à faire une fois par installation.

## Se connecter à un serveur

Au premier lancement, l'app demande l'**adresse de l'API** : la valeur de `API_PUBLIC_URL`, avec ou sans `/api/v1` (par exemple `umbra-api.example.com`). Elle vérifie `/health` avant de l'enregistrer. Pour changer de serveur plus tard, utilise **Serveur : … · Changer** sur l'écran de connexion.

Contrairement au dashboard web, qui garde sa session dans un cookie HttpOnly sur son propre serveur, l'app appelle l'API directement et stocke son jeton de session en local.

### Connexion unique

Si le serveur a la [connexion unique](/docs/fr/sso/) configurée, l'app se connecte par le **navigateur du système**, jamais par une vue web intégrée (RFC 8252). Elle écoute sur un port local à usage unique (`127.0.0.1`), le callback du dashboard y transmet la réponse du serveur d'identité, et l'app termine l'échange avec le vérificateur PKCE qu'elle a gardé en mémoire. Rien d'autre n'est à déclarer sur le serveur d'identité.

## Se connecter en un clic

**Connecter** sur un nœud lance la même commande que celle affichée par le dashboard, via le binaire `tailscale` local.

- **Linux.** Changer l'état de Tailscale demande root ou l'*opérateur* Tailscale. La première connexion passe par `pkexec`, la demande d'authentification du bureau, et pose `--operator=$USER`. Les changements de nœud et déconnexions suivants ne demandent plus rien.
- **Windows et macOS.** Le service Tailscale accepte déjà les commandes de l'utilisateur connecté ; aucune demande.

L'app cherche `tailscale` aux emplacements d'installation standard, puisqu'une session de bureau n'hérite pas du `PATH` du shell.

## Mises à jour

L'app se met à jour depuis **ton serveur**, jamais depuis GitHub. L'image de l'API porte une copie de la dernière release publiée, servie sur `/api/v1/desktop/update` et `/api/v1/desktop/files/<name>`. L'app vérifie quelques secondes après le lancement puis toutes les six heures, et propose l'installation ; installer la redémarre.

Chaque mise à jour est vérifiée avec la clé publique compilée dans l'app, et la signature couvre le numéro de version. Un serveur peut retenir une mise à jour ; il ne peut ni la remplacer ni rétrograder l'app.

**Paramètres → Application** affiche la version installée et vérifie à la demande.

## Deux interfaces

L'app et le dashboard web ont deux interfaces : la **complète** (carte, métriques, réglages) et une **simple** (état, bouton de connexion, liste des nœuds de sortie) pour qui ne fait que se connecter. Par défaut, un compte dont chaque nœud lui est partagé au niveau *connexion* reçoit la simple. Chacun peut changer dans ses paramètres.
