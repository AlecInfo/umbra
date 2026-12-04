<a name="readme-top"></a>

<h1 align="center">
  <br>
    <img src="apps/landing/public/favicon.svg" alt="Logo" width="128">
  <br>
</h1>

<h1 align="center">UMBRA</h1>

<p align="center">
  <a href="https://umbravpn.io"><img src="https://img.shields.io/badge/website-umbravpn.io-4fffb0?style=for-the-badge" alt="Website"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache%202.0-blue?style=for-the-badge" alt="License"></a>
  <a href="https://github.com/AlecInfo/umbra/actions"><img src="https://img.shields.io/github/actions/workflow/status/AlecInfo/umbra/deploy-landing.yml?style=for-the-badge&label=deploy" alt="Deploy"></a>
</p>

<p align="center">
  <a href="#description">Description</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#getting-started">Getting Started</a> •
  <a href="#license">License</a>
</p>

## Description

UMBRA is a self-hosted VPN manager built on **Headscale** and **Tailscale**, which run
on WireGuard. Enroll machines you already own as exit nodes, and route your traffic
through your own hardware instead of somebody else's.

- **Self-hosted, on your hardware** — the control plane runs on your infrastructure.
  Headscale, Postgres and the API are the whole server side; no third-party service is in
  the path. Images are published for amd64 and arm64, so a Raspberry Pi is as valid a
  host as a mini PC or a VPS.
- **WireGuard under the hood** — via Tailscale, so NAT traversal, key rotation and
  rekeying are handled rather than reimplemented.
- **Works behind CGNAT** — when two machines cannot reach each other directly, traffic is
  relayed through a DERP server. This is what makes a home connection usable as an exit
  node; see [DEPLOYMENT.md](DEPLOYMENT.md), it constrains how you expose Headscale.
- **One-command enrollment** — `curl … | bash` on a fresh machine installs the agent,
  installs Tailscale, enables IP forwarding and joins the mesh.
- **Three layers of access** — instance operator, team roles, and per-node permissions;
  see [ARCHITECTURE.md](ARCHITECTURE.md).
- **Web dashboard** — node metrics, connection history, teams and sharing.

**Status:** the agent is **Linux only** (systemd, amd64/arm64/armv7). The dashboard is
also the desktop app — Tauri embeds the same responsive build rather than wrapping a
second interface around it — and on desktop it connects the machine itself instead of
handing out a command. A mobile build comes from the same source and manages nodes, but
cannot yet carry traffic: a tunnel on iOS or Android means reimplementing what the
Tailscale apps already do. There, and in any browser, connecting means running the
`tailscale up` command the dashboard hands you, or pointing the official Tailscale app at
your own server.

## Architecture

```
umbra/
├── apps/
│   ├── web/             Nuxt 4 dashboard (main frontend)
│   ├── landing/         Marketing site (umbravpn.io)
│   ├── desktop/         Tauri 2 shell around apps/web — see apps/desktop/README.md
│   └── api/             AdonisJS 6 API
├── packages/
│   └── types/           Shared TypeScript types
└── agent/               Go system agent — see agent/README.md
```

### Tech stack

| Layer         | Stack                                  |
|---------------|----------------------------------------|
| **Dashboard** | Nuxt 4, Nuxt UI, Pinia, Tailwind CSS 4 |
| **Landing**   | Nuxt 4, cobe (3D globe)                |
| **API**       | AdonisJS 6                             |
| **Agent**     | Go                                     |
| **VPN**       | Headscale + Tailscale (WireGuard)      |
| **Relay**     | DERP (embedded, or a standalone derper)|
| **Apps**      | Tauri 2 shell around the same Nuxt build|

## Getting Started

UMBRA is in **public beta**. The documentation at **[umbravpn.io/docs](https://umbravpn.io/docs)**
walks through everything, from an empty Raspberry Pi to your phone connected:

- [Install the server](https://umbravpn.io/docs/install) — Docker, a domain on Cloudflare,
  two forwarded ports, about twenty minutes.
- [Add a node](https://umbravpn.io/docs/nodes) — one command on the machine.
- [Connect a device](https://umbravpn.io/docs/connect) — the desktop app, a terminal, or an
  Android phone.

In short, on the server:

```bash
git clone --branch v0.8.0 https://github.com/AlecInfo/umbra.git   # the latest release
cd umbra
./deploy.sh        # creates .env from .env.example and stops
# fill in your addresses in .env
./deploy.sh        # generates the secrets, pulls the images, starts everything
```

The docs live in this repository, in [`apps/docs`](apps/docs) (Astro Starlight, versioned with the server).
Advanced setups (Headscale behind a proxy, LAN only) are in **[DEPLOYMENT.md](DEPLOYMENT.md)**:
read it before putting Headscale behind a reverse proxy — it cannot carry the DERP relay, and
clients behind CGNAT will silently fail to connect.

### Working on UMBRA

Requires [Node.js](https://nodejs.org/) >= 22 and [pnpm](https://pnpm.io/) >= 10.

```bash
pnpm install
pnpm web       # dashboard on :3000
pnpm api       # API on :3333
pnpm landing   # the website
pnpm run docs      # the documentation
```

How the pieces fit is in [ARCHITECTURE.md](ARCHITECTURE.md).

## License

This project is licensed under the Apache License 2.0 — see the [LICENSE](LICENSE) file for details.

<p align="right">(<a href="#readme-top">Back to top</a>)</p>

---

> GitHub [@AlecInfo](https://github.com/AlecInfo) &nbsp;&middot;&nbsp; Website [umbravpn.io](https://umbravpn.io)
