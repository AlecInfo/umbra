import type { HttpContext } from '@adonisjs/core/http'
import { places } from '#services/places'
import { searchPlacesValidator, nearestPlaceValidator } from '#validators/place'

// Backs the location picker of a node: searched on this server, never sent out.
export default class PlacesController {
  // GET /places?q=onex
  async search({ request }: HttpContext) {
    const { q } = await request.validateUsing(searchPlacesValidator)
    return { data: await places.search(q) }
  }

  // GET /places/nearest?lat=46.18&lng=6.10
  async nearest({ request }: HttpContext) {
    const { lat, lng } = await request.validateUsing(nearestPlaceValidator)
    return { place: await places.nearest(lat, lng) }
  }
}
