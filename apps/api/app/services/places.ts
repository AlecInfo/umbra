import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

/*
| Places by name and by position, for setting a node's location by hand.
|
| A local file — GeoNames cities1000 (CC BY 4.0), every place over 1000
| inhabitants, written by scripts/fetch-geodata.sh — rather than a geocoding
| service, for the same reason as the GeoIP lookup: what an owner types or
| where their machine sits does not leave the server. Loaded on first use
| (~170 000 rows, a few hundred ms) and kept in memory.
|
| GEO_PLACES_PATH overrides the file; set it empty to turn search off.
*/
const DEFAULT_FILE = fileURLToPath(new URL('../../resources/geoip/places.tsv', import.meta.url))

export interface Place {
  name: string
  countryCode: string
  region: string | null
  latitude: number
  longitude: number
}

interface Row extends Place {
  population: number
  // Other names (Genève, Genf…), matched whole only: as prefixes, thousands of
  // transliterations made every search noisy.
  aliases: string[]
  // Normalized: its own name and its ASCII form, matched as prefixes.
  keys: string[]
  aliasKeys: string[]
}

/** Lowercase, without accents: "Genève" and "geneve" are the same search. */
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180
  const dLat = (lat2 - lat1) * rad
  const dLng = (lng2 - lng1) * rad
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(a))
}

// A click on the map is only precise to tens of kilometres, so it does not
// snap to the nearest hamlet: a town's weight grows with its population and
// falls with the square of its distance (halved 4 km out, a ninth at 20 km).
const MAX_RADIUS_KM = 150
const weight = (population: number, km: number) => (population + 1000) / (1 + km / 10) ** 2

class Places {
  #rows: Promise<Row[]> | undefined

  async #load(): Promise<Row[]> {
    const path = process.env.GEO_PLACES_PATH ?? DEFAULT_FILE
    if (!path) return []
    let text: string
    try {
      text = await readFile(path, 'utf8')
    } catch (err: any) {
      console.warn(`Place search disabled: cannot read ${path} (${err.code ?? err.message})`)
      return []
    }
    const rows: Row[] = []
    for (const line of text.split('\n')) {
      const [name, ascii, countryCode, region, lat, lng, population, aliases] = line.split('\t')
      if (!name || !countryCode) continue
      const others = aliases ? aliases.split(',').filter(Boolean) : []
      const keys = new Set([name, ascii ?? ''].map(normalize))
      keys.delete('')
      rows.push({
        name,
        countryCode,
        region: region || null,
        latitude: Number(lat),
        longitude: Number(lng),
        population: Number(population) || 0,
        aliases: others,
        keys: [...keys],
        aliasKeys: others.map(normalize),
      })
    }
    return rows
  }

  #all(): Promise<Row[]> {
    this.#rows ??= this.#load()
    return this.#rows
  }

  /** Places whose name starts with the query; exact names first, then the largest. */
  async search(query: string, limit = 8): Promise<Place[]> {
    const q = normalize(query)
    if (q.length < 2) return []
    const hits: { row: Row; exact: boolean }[] = []
    for (const row of await this.#all()) {
      const exact = row.keys.includes(q) || row.aliasKeys.includes(q)
      if (exact || row.keys.some((k) => k.startsWith(q))) hits.push({ row, exact })
    }
    hits.sort((a, b) => Number(b.exact) - Number(a.exact) || b.row.population - a.row.population)
    // Found under another name: shown under the one typed, so "Genève" stays Genève.
    const typed = query.trim().toLowerCase()
    return hits.slice(0, limit).map(({ row }) => {
      if (row.keys.some((k) => k.startsWith(q))) return toPlace(row)
      const alias = row.aliases.find((a) => a.toLowerCase() === typed)
        ?? row.aliases.find((a) => normalize(a) === q)
      return { ...toPlace(row), name: alias ?? row.name }
    })
  }

  /** The place a point on the map stands for, or null out at sea. */
  async nearest(latitude: number, longitude: number): Promise<Place | null> {
    let best: { row: Row; w: number } | null = null
    for (const row of await this.#all()) {
      // Cheap reject before the trigonometry: 1.5° of latitude is ~165 km.
      if (Math.abs(row.latitude - latitude) > 1.5) continue
      const d = distanceKm(latitude, longitude, row.latitude, row.longitude)
      if (d > MAX_RADIUS_KM) continue
      const w = weight(row.population, d)
      if (!best || w > best.w) best = { row, w }
    }
    return best ? toPlace(best.row) : null
  }
}

function toPlace(row: Row): Place {
  return {
    name: row.name,
    countryCode: row.countryCode,
    region: row.region,
    latitude: row.latitude,
    longitude: row.longitude,
  }
}

export const places = new Places()
