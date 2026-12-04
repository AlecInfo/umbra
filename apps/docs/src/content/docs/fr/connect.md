---
title: "Connecter des clients"
description: "Rejoindre le réseau depuis un ordinateur ou un téléphone Android, et sortir par un nœud."
---

Un client est une machine qui rejoint le réseau pour utiliser un nœud : un laptop, un poste fixe, un téléphone. Les clients font tourner le client Tailscale officiel, dirigé vers ton serveur Headscale. Ils n'ont besoin d'aucun logiciel UMBRA.

Installe d'abord Tailscale : [tailscale.com/download](https://tailscale.com/download). Pas besoin de compte Tailscale.

| Client | Méthode |
|---|---|
| Linux, Windows, macOS | L'[app desktop](/docs/fr/desktop-app/) (un clic), ou la commande ci-dessous |
| Android | L'app Tailscale, avec un serveur personnalisé et une clé d'authentification |
| iOS | Pas encore validé |

## En ligne de commande

Clique sur **Connecter** sur un nœud dans le dashboard. L'API prépare le tenant du nœud, active ses routes de sortie si besoin, et renvoie deux commandes.

**Première connexion**, pour une machine qui n'a jamais rejoint ce serveur :

```bash
sudo tailscale up \
  --login-server=https://hs.example.com \
  --authkey=<clé pré-autorisée> \
  --exit-node=100.64.0.1 \
  --exit-node-allow-lan-access \
  --accept-routes \
  --accept-dns=false \
  --reset
```

**Déjà sur le réseau**, pour changer de nœud de sortie sans nouvelle clé :

```bash
sudo tailscale set --exit-node=100.64.0.1 --exit-node-allow-lan-access
```

**Se déconnecter**, en restant sur le réseau mais sans plus sortir par un nœud :

```bash
sudo tailscale set --exit-node=
```

Le dashboard marque la session *active* dès que le nœud rapporte un handshake ou du trafic venant de ta machine.

Sous Windows, lance les commandes sans `sudo`, depuis un terminal en administrateur. Sous macOS, le CLI vient avec le paquet Tailscale autonome ; l'app desktop est plus simple.

### Pourquoi ces options

| Option | Raison |
|---|---|
| `--exit-node-allow-lan-access` | Garde le réseau local joignable (imprimante, box, NAS). Sans elle, le LAN disparaît dans le tunnel, et avec `--accept-dns=false` le résolveur local part avec. |
| `--accept-dns=false` | Laisse le résolveur du système tranquille. MagicDNS n'est pas utilisé. |
| `--reset` | Efface les réglages laissés par une configuration Tailscale précédente, que `tailscale up` refuse sinon d'écraser. |

### La clé pré-autorisée

La clé appartient au tenant du nœud. Elle est réutilisée tant qu'elle n'a pas servi plutôt que recréée à chaque clic, et les clés périmées sont expirées. Elle permet à n'importe quelle machine de rejoindre ce tenant : traite-la comme un secret.

## Sur Android

L'app Tailscale pour Android accepte un serveur de contrôle personnalisé. Ce chemin est validé en données mobiles, derrière un CGNAT d'opérateur.

1. Installe Tailscale depuis le Play Store. Ne te connecte pas.
2. Depuis le menu de l'app, change le serveur pour `https://hs.example.com`.
3. Connecte-toi avec une **clé d'authentification** (*auth key*). Prends-la dans la commande de première connexion du dashboard : la valeur de `--authkey=`.
4. Choisis ton nœud comme nœud de sortie dans l'app, et active *Allow LAN access* si tu as besoin de ton réseau local.

## Sur iOS

Pas encore validé avec UMBRA. L'app iOS accepte un serveur de contrôle personnalisé depuis l'app Réglages du système, mais la connexion avec une clé n'a pas été testée. Une app mobile UMBRA native est prévue.

## Vérifier

```bash
tailscale status
curl https://ifconfig.me
```

`tailscale status` liste le nœud marqué `exit node` ; `ifconfig.me` renvoie l'IP publique de la connexion du nœud. Dans le dashboard, **Connexions** liste la session avec son appareil, sa durée et son trafic.

Une session se ferme quand tu te déconnectes depuis le dashboard, quand tu te connectes à un autre nœud, ou automatiquement : après 30 minutes pour une session dont la machine ne s'est jamais présentée, et 30 minutes après le dernier handshake pour une session dont la machine est partie.

## Voir aussi

- [App desktop](/docs/fr/desktop-app/)
- [Dépannage](/docs/fr/troubleshooting/#connecté-mais-pas-dinternet)
