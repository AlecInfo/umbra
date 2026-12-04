---
title: "Partage et permissions"
description: "Permissions sur les nœuds, équipes, partage et cession."
---

Chaque nœud a un propriétaire : un compte, ou une équipe. Le propriétaire décide qui d'autre peut le voir, l'utiliser ou le gérer. L'API résout les permissions à chaque requête ; l'isolation réseau entre tenants est décrite dans [Fonctionnement](/docs/fr/architecture/#comptes-et-isolation).

## Permissions sur un nœud

| Niveau | Accorde |
|---|---|
| `read` (lecture) | Voir le nœud, ses métriques, ses clients connectés et son activité |
| `connect` (connexion) | Faire passer son trafic par lui (demander une commande de connexion) |
| `manage` (gestion) | Changer ses réglages ; générer une nouvelle commande d'enrôlement |
| `admin` (administration) | Le supprimer |

Chaque niveau inclut ceux du dessus. Deux actions sont réservées à la **propriété**, quel que soit le niveau : partager le nœud, et le céder. Un compte qui a reçu `admin` fait tourner la machine mais ne peut pas transmettre l'accès : l'accès ne se propage que depuis le propriétaire, de façon visible pour lui.

## Trois niveaux

Les permissions viennent de trois niveaux et sont **additives** : la permission effective sur un nœud est la plus haute qu'accorde l'un d'eux.

| Niveau | Rôles | Effet sur les nœuds |
|---|---|---|
| Instance | `operator`, `user` | **Aucun.** Voir plus bas. |
| Équipe | `owner`, `admin`, `member` | Sur les nœuds de l'équipe : propriétaire et admin ont `admin`, membre a `connect` |
| Nœud | `read` … `admin` | Attribution explicite à un compte, ou à toute une équipe |

### L'opérateur n'a aucune permission sur les nœuds

L'opérateur administre l'instance : comptes, inscriptions, équipes. Cela ne lui donne rien sur les nœuds de qui que ce soit, par construction : les routes de l'opérateur (`/api/v1/admin/*`) vivent en dehors de la résolution des permissions de nœud. Un nœud est la connexion internet de quelqu'un, et faire tourner le serveur n'est pas une raison de passer par elle.

## Partager un nœud

Sur la page du nœud, **Partager** :

- **avec un compte** : entre l'email d'un compte existant sur ce serveur, et choisis un niveau ;
- **avec une équipe** : choisis une de tes équipes ; chaque membre reçoit le niveau choisi.

L'attribution s'applique immédiatement et se modifie ou se retire depuis la même fenêtre.

## Équipes

Crée une équipe dans **Paramètres → Équipe**. Une équipe possède des nœuds en commun et a son propre tenant.

Invite des personnes par email. Une invitation est un code (`umbra_invite_…`), valable sept jours. Avec SMTP configuré, il part par email ; sinon le dashboard l'affiche une fois, et tu le transmets. La personne le colle dans **Paramètres → Équipe → Rejoindre une organisation**.

Les propriétaires et admins d'une équipe peuvent partager et céder les nœuds de l'équipe.

## Céder un nœud

**Changer de propriétaire** sur la page du nœud le transfère à un autre compte ou à une équipe. La machine est déplacée dans le tenant du nouveau propriétaire dans Headscale. Céder à un compte te retire la propriété ; les attributions explicites existantes restent.

## L'interface simple

Un compte qui n'a accès à ses nœuds qu'au niveau `connect` (typiquement un proche sur un Pi partagé) reçoit l'interface simple par défaut. Un accès en lecture, un compte vide et l'opérateur reçoivent la complète. Le choix se règle par compte dans ses paramètres.
