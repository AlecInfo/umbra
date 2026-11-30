#!/usr/bin/env bash
# Mirrors the last published desktop app release into the API image.
#
# Usage: fetch-desktop-release.sh <dest>   (needs gh, jq, GH_TOKEN, GITHUB_REPOSITORY)
#
# Instances serve app updates themselves (desktop_controller.ts), so the app
# never contacts GitHub. This copies latest.json — written by tauri-action in
# desktop-release.yml — and every signed file it lists into <dest>. Drafts are
# skipped: publishing the release on GitHub is the decision to ship it.
# No published release yet is not an error: the instance answers "up to date".
set -euo pipefail

dest=${1:?destination directory}
repo=${GITHUB_REPOSITORY:?}

tag=$(gh release list --repo "$repo" --exclude-drafts --exclude-pre-releases --limit 100 \
        --json tagName --jq '[.[].tagName | select(startswith("desktop-v"))][0] // empty')
if [ -z "$tag" ]; then
  echo "No published desktop release: the image carries no app update."
  exit 0
fi

work=$(mktemp -d)
gh release download "$tag" --repo "$repo" --pattern latest.json --dir "$work"

# Each file the manifest points at, by the name the API will serve it under.
jq -r '.platforms[].url' "$work/latest.json" | sort -u | while read -r url; do
  name=$(basename "$url")
  name=$(printf '%b' "${name//%/\\x}")
  gh release download "$tag" --repo "$repo" --pattern "$name" --dir "$work" --clobber
done

find "$dest" -mindepth 1 ! -name .gitignore -delete
mv "$work"/* "$dest"/
echo "Desktop app $tag mirrored:"
ls -la "$dest"
