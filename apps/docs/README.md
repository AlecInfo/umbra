# UMBRA documentation

The user documentation at [umbravpn.io/docs](https://umbravpn.io/docs), built with
[Starlight](https://starlight.astro.build) (Astro).

```bash
pnpm run docs               # dev server on :4321/docs
pnpm --filter docs build
```

- English pages are in `src/content/docs/`, French ones in `src/content/docs/fr/` with the
  same file names. A page missing in French falls back to English.
- The sidebar is declared in `astro.config.mjs`.
- Callouts: `:::note`, `:::tip`, `:::caution`. A file name above a code block:
  ` ```bash title=".env" `.
- Diagrams are [Excalidraw](https://excalidraw.com) SVGs in `public/diagrams/`, one per
  language (`name.en.svg`, `name.fr.svg`), referenced as `![alt](/docs/diagrams/name.en.svg)`.
  Each file carries its Excalidraw scene: open it in Excalidraw (excalidraw.com works
  offline in the browser, files stay local; or the VS Code extension), edit, then export
  with **Embed scene** on, **Background** off and the **light** theme. The site inverts
  them in dark mode. The font is embedded in the file: no request at view time.
- Search is [Pagefind](https://pagefind.app), built into Starlight: the index is generated at
  build time and searched in the browser. No request leaves the visitor's machine.
- `starlight-links-validator` fails the build on a link to a missing page or heading; CI
  builds the docs on every push.

## How it is served

`deploy-landing.yml` builds this site, copies `dist/` into `apps/landing/public/docs`, then
builds the landing: Nitro serves it as static files under `/docs`. The landing is deployed by
pushing a `v*` tag.

## Releasing a version

The server version lives in one place, `apps/api/app/version.ts` (returned by
`GET /api/v1/health` and shown in **Settings → About**). The documentation describes the
latest release and follows that version.

To release `X.Y.0`:

1. **Archive the documentation of the previous minor version** — once, at the first release
   after it. The first time (when 0.9 comes out), install
   [`starlight-versions`](https://starlight-versions.vercel.app) (already a dependency), and:
   - add the plugin to `astro.config.mjs`, after the links validator:

     ```js
     import starlightVersions from 'starlight-versions'
     // …
     plugins: [
       starlightLinksValidator(),
       starlightVersions({ current: { label: 'X.Y (latest)' }, versions: [{ slug: '0.8' }] })
     ]
     ```

   - add the versions collection to `src/content.config.ts`:

     ```ts
     import { docsVersionsLoader } from 'starlight-versions/loader'
     // …
     versions: defineCollection({ loader: docsVersionsLoader() })
     ```

   - run `pnpm --filter docs build` **before** editing any page for the new version: the
     plugin copies the current pages into `src/content/docs/0.8/` and writes
     `src/content/versions/0.8.json`. Commit both.

   For later releases, add `{ slug: 'X.(Y-1)' }` at the top of `versions` and build, the same
   way. Archived pages are served at `/docs/<slug>/` (French: `/docs/fr/<slug>/`) with a version selector in the header. This procedure was tested on a throwaway archive before the first release.
2. Update the pages for the new version, and add its entry to `releases.md` (both languages).
3. Bump `UMBRA_VERSION` in `apps/api/app/version.ts` and `version` in `apps/api/package.json`,
   and the version in the install commands (`--branch vX.Y.Z` in `install.md` and the root
   `README.md`, both languages).
4. Commit, push, wait for CI to pass, then tag: `git tag vX.Y.Z` and
   `git push origin vX.Y.Z`. The tag runs:
   - `release.yml`: checks the tag matches `UMBRA_VERSION`, gives the commit's images the
     tags `X.Y.Z`, `X.Y` and `latest` (no rebuild), and creates the GitHub release with the
     `### X.Y.Z` section of `releases.md` as notes;
   - `deploy-landing.yml`: publishes the landing and this documentation.

   A patch release (`X.Y.1`) skips step 1.
