#!/bin/sh
# The two local files the API places nodes with, so that no address and no
# search ever leaves the server:
#
#   dbip-city-lite.mmdb  public IP → place      DB-IP City Lite (CC BY 4.0), monthly
#   places.tsv           name ↔ coordinates     GeoNames cities1000 (CC BY 4.0)
#
# The Dockerfile runs it at build time; for development:
#   apps/api/scripts/fetch-geodata.sh apps/api/resources/geoip
#
# A file that cannot be fetched is skipped: the API then runs without it.
# POSIX sh, busybox-compatible (the Dockerfile runs it on Alpine).
set -u
out="${1:?usage: fetch-geodata.sh <dir> [YYYY-MM]}"
month="${2:-}"
[ -n "$month" ] || month="$(date +%Y-%m)"
mkdir -p "$out" && cd "$out" || exit 1

fetch() {
  if command -v curl >/dev/null 2>&1; then curl -fsSL "$1"; else wget -qO- "$1"; fi
}

# DB-IP publishes at the start of each month; this month's may not be out yet.
y="${month%-*}"; n="${month#*-}"; n="${n#0}"
if [ "$n" -eq 1 ]; then prev="$((y - 1))-12"; else prev="$y-$(printf %02d $((n - 1)))"; fi
for v in "$month" "$prev"; do
  fetch "https://download.db-ip.com/free/dbip-city-lite-$v.mmdb.gz" | gunzip > dbip-city-lite.mmdb && break
  rm -f dbip-city-lite.mmdb
done

# Every place over 1000 inhabitants, reduced to what search needs:
#   name  ascii-name  country  region  lat  lng  population  aliases
# Aliases (other languages: Genève, München…) only for cities over 100 000:
# for all of them the file would be ten times larger.
if fetch https://download.geonames.org/export/dump/cities1000.zip > cities.zip \
  && fetch https://download.geonames.org/export/dump/admin1CodesASCII.txt > admin1.txt; then
  unzip -p cities.zip cities1000.txt | awk -F '\t' -v OFS='\t' '
    FNR == NR { region[$1] = $2; next }
    { print $2, $3, $9, region[$9 "." $11], $5, $6, $15, ($15 >= 100000 ? $4 : "") }
  ' admin1.txt - > places.tsv || rm -f places.tsv
fi
rm -f cities.zip admin1.txt

ls -l
