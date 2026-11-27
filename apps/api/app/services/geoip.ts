import { fileURLToPath } from 'node:url'
import maxmind, { type CityResponse, type Reader } from 'maxmind'
import type Node from '#models/node'

/*
| Where a node sits, from its public address.
|
| The lookup is a local file — DB-IP City Lite (CC BY 4.0), fetched when the
| API image is built — never a web service: a self-hosted VPN that sent every
| node's address to a third party to draw a dot on a map would break its own
| promise. Without the file (a dev machine, an offline build) nodes simply
| have no location until someone sets one.
|
| GEOIP_DB_PATH overrides the file; set it empty to turn the lookup off.
*/
const DEFAULT_DB = fileURLToPath(new URL('../../resources/geoip/dbip-city-lite.mmdb', import.meta.url))

export interface GeoLocation {
  city: string | null
  countryCode: string | null
  latitude: number
  longitude: number
}

class GeoIp {
  #reader: Promise<Reader<CityResponse> | null> | undefined

  #open(): Promise<Reader<CityResponse> | null> {
    const path = process.env.GEOIP_DB_PATH ?? DEFAULT_DB
    if (!path) return Promise.resolve(null)
    return maxmind.open<CityResponse>(path).catch((err) => {
      console.warn(`GeoIP disabled: cannot open ${path} (${err.code ?? err.message})`)
      return null
    })
  }

  async locate(ip: string): Promise<GeoLocation | null> {
    this.#reader ??= this.#open()
    const reader = await this.#reader
    const hit = reader?.get(ip)
    const loc = hit?.location
    if (!loc || loc.latitude === undefined || loc.longitude === undefined) return null
    return {
      city: hit.city?.names.en?.slice(0, 100) ?? null,
      countryCode: hit.country?.iso_code ?? null,
      latitude: loc.latitude,
      longitude: loc.longitude,
    }
  }
}

export const geoIp = new GeoIp()

/**
 * Places a node from its public address, unless someone placed it by hand.
 *
 * Called when the address changes — a laptop that travels follows along — and
 * while a node has never been placed. A location set from the dashboard is
 * 'manual' and is never overwritten; asking for automatic detection again
 * clears that.
 */
export async function locateNode(node: Node): Promise<void> {
  if (node.locationSource === 'manual' || !node.ipAddress) return
  const found = await geoIp.locate(node.ipAddress)
  if (!found) return
  node.merge({ ...found, locationSource: 'geoip' })
}
