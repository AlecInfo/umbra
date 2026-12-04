---
title: "Connecting clients"
description: "Join the network from a computer or an Android phone, and route through a node."
---

A client is any machine that joins the network to use a node: a laptop, a desktop, a phone. Clients run the official Tailscale client pointed at your Headscale server. They need no UMBRA software.

Install Tailscale first: [tailscale.com/download](https://tailscale.com/download). You do not need a Tailscale account.

| Client | Method |
|---|---|
| Linux, Windows, macOS | The [desktop app](/docs/desktop-app/) (one click), or the command below |
| Android | The Tailscale app, with a custom server and an auth key |
| iOS | Not validated yet |

## From the command line

Click **Connect** on a node in the dashboard. The API prepares the node's tenant, enables its exit routes if needed, and returns two commands.

**First connection**, for a machine that has never joined this server:

```bash
sudo tailscale up \
  --login-server=https://hs.example.com \
  --authkey=<pre-auth key> \
  --exit-node=100.64.0.1 \
  --exit-node-allow-lan-access \
  --accept-routes \
  --accept-dns=false \
  --reset
```

**Already on the network**, to switch exit node without a new key:

```bash
sudo tailscale set --exit-node=100.64.0.1 --exit-node-allow-lan-access
```

**Disconnect**, staying on the network but no longer routing through a node:

```bash
sudo tailscale set --exit-node=
```

The dashboard marks the session *active* once the node reports a handshake or traffic from your machine.

On Windows, run the commands without `sudo` from an elevated terminal. On macOS, the CLI is available from the standalone Tailscale package; the desktop app is simpler.

### Why these flags

| Flag | Reason |
|---|---|
| `--exit-node-allow-lan-access` | Keeps the local network reachable (printer, router, NAS). Without it, the LAN disappears into the tunnel, and with `--accept-dns=false` the local resolver goes with it. |
| `--accept-dns=false` | Leaves the system resolver alone. MagicDNS is not used. |
| `--reset` | Clears settings left by a previous Tailscale configuration, which `tailscale up` otherwise refuses to override. |

### The pre-auth key

The key belongs to the node's tenant. It is reused until redeemed rather than minted on every click, and stale keys are expired. It lets any machine join that tenant: treat it as a secret.

## On Android

The Tailscale app for Android supports custom control servers. This path has been validated on mobile data, behind carrier-grade NAT.

1. Install Tailscale from the Play Store. Do not sign in.
2. From the app's menu, change the server to `https://hs.example.com`.
3. Sign in with an **auth key**. Take it from the first-connection command in the dashboard: the value of `--authkey=`.
4. Select your node as exit node in the app, and enable *Allow LAN access* if you need your local network.

## On iOS

Not validated with UMBRA yet. The iOS app accepts a custom control server from the system Settings app, but its sign-in flow with an auth key has not been tested. A native UMBRA mobile app is planned.

## Verifying

```bash
tailscale status
curl https://ifconfig.me
```

`tailscale status` lists the node marked as `exit node`; `ifconfig.me` returns the public IP of the node's connection. In the dashboard, **Connections** lists the session with its device, duration and traffic.

Sessions are closed when you disconnect from the dashboard, when you connect to another node, or automatically: after 30 minutes for a session whose machine never showed up, and 30 minutes after the last handshake for one whose machine went away.

## See also

- [Desktop app](/docs/desktop-app/)
- [Troubleshooting](/docs/troubleshooting/#connected-but-no-internet)
