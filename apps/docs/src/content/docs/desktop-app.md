---
title: "Desktop app"
description: "The dashboard as a native app for Linux, Windows and macOS, connecting in one click."
---

The desktop app is the UMBRA dashboard packaged with [Tauri 2](https://tauri.app), for Linux, Windows and macOS. It adds one thing the web dashboard cannot do: it runs `tailscale` on the machine it is installed on, so connecting takes one click instead of a terminal.

It requires Tailscale to be installed. It drives the Tailscale client; it does not replace it.

## Downloads

Builds are attached to the latest `desktop-v*` release on [GitHub](https://github.com/AlecInfo/umbra/releases).

| Platform | Artifact |
|---|---|
| Debian, Ubuntu | `.deb` |
| Fedora, openSUSE | `.rpm` |
| Other Linux | `.AppImage` |
| Windows 10/11 | `.msi`, or `-setup.exe` |
| macOS 11+, Intel and Apple Silicon | `.dmg` (universal) |

## Unsigned builds

The binaries are not code-signed yet.

- **Windows.** SmartScreen blocks the first launch: **More info → Run anyway**.
- **macOS.** Gatekeeper refuses to open the app: **System Settings → Privacy & Security → Open Anyway**, or right-click the app and choose **Open**.

This is needed once per installation.

## Connecting to a server

On first launch, the app asks for the **API address**: the value of `API_PUBLIC_URL`, with or without `/api/v1` (for example `umbra-api.example.com`). It checks `/health` before saving it. To change server later, use **Server: … · Change** on the sign-in screen.

Unlike the web dashboard, which keeps its session in an HttpOnly cookie on its own server, the app calls the API directly and stores its session token locally.

### Single sign-on

If the server has [single sign-on](/docs/sso/) configured, the app signs in through the **system browser**, never an embedded web view (RFC 8252). It listens on a one-shot loopback port (`127.0.0.1`), the dashboard's callback forwards the identity server's answer there, and the app completes the exchange with the PKCE verifier it kept in memory. Nothing else needs to be declared on the identity server.

## Connecting in one click

**Connect** on a node runs the same command the dashboard shows, through the local `tailscale` binary.

- **Linux.** Changing Tailscale's state requires root or the Tailscale *operator*. The first connection goes through `pkexec`, the desktop's own authentication prompt, and sets `--operator=$USER`. Later switches and disconnections need no prompt.
- **Windows and macOS.** The Tailscale service already accepts commands from the logged-in user; no prompt.

The app looks for `tailscale` in the standard install locations, since a desktop session does not get the shell's `PATH`.

## Updates

The app updates itself from **your server**, never from GitHub. The API image carries a copy of the latest published release, served at `/api/v1/desktop/update` and `/api/v1/desktop/files/<name>`. The app checks a few seconds after launch and every six hours, and offers to install; installing restarts it.

Each update is verified against the public key compiled into the app, and the signature covers the version number. A server can withhold an update; it cannot substitute or downgrade one.

**Settings → Application** shows the installed version and checks on demand.

## Two interfaces

The app and the web dashboard have two interfaces: the **full** one (map, metrics, settings) and a **simple** one (status, connect button, list of exit nodes) for people who only connect. By default, an account whose every node is shared with it at the *connect* level gets the simple one. Anyone can switch in their settings.
