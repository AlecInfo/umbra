---
title: "Administration"
description: "Le rôle d'opérateur, les modes d'inscription et la gestion des comptes."
---

Le premier compte créé sur un serveur en devient l'**opérateur**. Les opérateurs administrent l'instance depuis **Paramètres → Instance**, qui s'appuie sur les routes `/api/v1/admin/*`. Ils n'ont aucune permission sur les nœuds qui ne leur appartiennent pas ([pourquoi](/docs/fr/sharing/#lopérateur-na-aucune-permission-sur-les-nœuds)).

## Modes d'inscription

| Mode | Qui peut créer un compte |
|---|---|
| `open` (ouvert) | Toute personne qui atteint le dashboard. Par défaut. |
| `invite_only` (sur invitation) | Les personnes avec une invitation en attente et non expirée pour leur email |
| `closed` (fermé) | Personne ; c'est l'opérateur qui crée les comptes |

Le premier compte peut toujours être créé, quel que soit le mode, pour qu'une installation neuve n'enferme pas dehors la personne qui la déploie. Les comptes créés par [connexion unique](/docs/fr/sso/) suivent le même mode.

## Gérer les comptes

L'opérateur voit chaque compte avec son nombre de nœuds, et peut :

| Action | Effet |
|---|---|
| Créer un compte | Avec un mot de passe temporaire, que la personne doit changer avant toute autre chose. |
| Réinitialiser un mot de passe | Même mécanisme, pour quelqu'un qui n'arrive plus à entrer |
| Modifier un compte | Changer son nom ou son email. |
| Désactiver un compte | Il ne peut plus se connecter, et ses sessions ouvertes sont révoquées. Ses nœuds et machines restent sur le réseau. Un opérateur ne peut pas désactiver son propre compte. |
| Supprimer un compte | Son tenant est supprimé de Headscale : ses nœuds et clients quittent le réseau. |
| Promouvoir ou rétrograder | Faire d'un autre compte un opérateur, ou le lui retirer. Le dernier opérateur ne peut pas être rétrogradé. |

Sans SMTP, les mots de passe temporaires s'affichent une fois dans le dashboard. Avec SMTP, ils partent par email.

## Gérer les équipes

L'opérateur peut lister toutes les équipes, changer leurs membres et leurs rôles, et supprimer une équipe. Supprimer une équipe supprime son tenant : ses nœuds et les clients qui y sont connectés quittent le réseau.

## Traçabilité

Les connexions et déconnexions sont enregistrées avec leur adresse IP et leur user agent. Chacun voit les siennes dans **Paramètres → Sécurité → Logs de connexion**, ainsi que ses sessions actives, qu'il peut révoquer une par une.

## Voir aussi

- [Connexion unique (SSO)](/docs/fr/sso/)
- [Données et vie privée](/docs/fr/data/)
