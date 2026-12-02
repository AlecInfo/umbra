# UMBRA app shell

The native shell around the dashboard. Desktop today, phone and tablet from the
same build.

## What is in here

Almost nothing, and that is the point. There is no interface in this directory:
the app **is** `apps/web`, built client-side and embedded. One responsive
codebase serves the browser, the desktop window and the phone, so a screen fixed
in one place is fixed everywhere and there is no second UI drifting behind the
first.

What the shell adds is the one thing a webview cannot do: **drive the
`tailscale` CLI installed on the machine**. UMBRA has no data plane of its own —
Headscale and Tailscale are the VPN — so the connect button here runs the
commands the web dashboard can only hand out as copy-paste.

Tailscale must therefore be present. The connect modal says so when it is not,
instead of failing with a command-not-found.

On Linux, joining the network needs root, so it goes through `pkexec`: the
desktop shows its own authentication dialog, and the app never asks for your
password itself, which is precisely what a VPN client should not teach people
to do. That join names you tailscale's operator, so switching exit node or
cutting afterwards happens without any prompt. On macOS and Windows the
Tailscale app already runs the daemon for the logged-in user and nothing asks
for a password.

## How the two halves meet

`apps/web` never imports anything from Tauri. It reads the bridge off the
window (`useDesktop()`), which is absent in a browser — there, the modal falls
back to the copy-paste commands. So the web build carries no native code and the
app build needs no separate frontend.

The instance address cannot be baked in: one build is shipped to everyone and
each person runs their own server. It is asked for once, on `/server`, checked
against `/health`, and kept in `localStorage`.

## Running it

```bash
pnpm --filter web build:app   # the embedded frontend, no system libraries needed
pnpm --filter desktop dev     # the actual app
pnpm --filter desktop build   # a bundle
```

The Rust side needs GTK and WebKit development packages:

```bash
sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
```

## Releasing

`.github/workflows/desktop-release.yml` builds the installers for Linux (deb,
rpm, AppImage), Windows (msi, exe) and macOS (universal dmg) and attaches them
to a draft GitHub release. Bump `version` in `src-tauri/tauri.conf.json` and
`Cargo.toml`, then push the tag `desktop-v<version>`. The builds are not signed
yet. The CI lints the Rust shell on every push.

## Single sign-on

When the instance has an identity server (OIDC, see DEPLOYMENT.md), the app
signs in through the **system browser**, never an embedded page (RFC 8252):
that is where people are already signed in and where their password manager
is. `src/sso.rs` opens a one-shot listener on `127.0.0.1`, the instance puts
its port in the OIDC state, and the dashboard's callback forwards the answer
there. The app then finishes the exchange with the PKCE verifier it kept in
memory. The browser is opened with the system's own tool (`xdg-open`, `open`,
the Windows URL handler), with no extra dependency.

## Updates

The app updates itself from **the instance it is connected to**, never from
GitHub, so the promise that nothing leaves your server holds for the app too.

- `desktop-release.yml` signs every bundle with the updater key and attaches a
  `latest.json` manifest to the release.
- When the API image is built, the CI copies the last **published** (not
  draft) release into `apps/api/resources/desktop/`
  (`scripts/fetch-desktop-release.sh`), in a layer of its own.
- Publishing a release reruns that build on `main` (`desktop-ship.yml`), so
  shipping an update is: publish the draft, wait for the CI run (about six
  minutes), then `./deploy.sh` on the server.
- The instance serves it at `/api/v1/desktop/update` and
  `/api/v1/desktop/files/<name>` (`desktop_controller.ts`), links rewritten to
  itself.
- The app checks a few seconds after launch and every six hours, and offers the
  update in a corner; installing restarts it.

Each file is verified against the public key in `tauri.conf.json`, and the
signature binds the version (`requireSignedVersion`): an instance can withhold
an update, never substitute one or roll the app back. The private key lives in
the `TAURI_SIGNING_PRIVATE_KEY` secret; lose it and installed apps can no longer
be updated.

## Mobile

The interface is ready — the simple interface (`/simple`) is what someone who
only connects lands on, whatever the screen. Carrying traffic is
the part that is not: on iOS and Android there is no `tailscale` binary to drive,
and a tunnel means implementing `NEPacketTunnelProvider` or `VpnService` as
native plugins — rebuilding what the Tailscale apps already do.

Until that exists, the mobile build is the dashboard: it manages nodes, and
connecting is done by pointing the official Tailscale app at your Headscale
server.
