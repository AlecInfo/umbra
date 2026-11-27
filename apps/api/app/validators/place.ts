import vine from '@vinejs/vine'

export const searchPlacesValidator = vine.compile(
  vine.object({
    q: vine.string().trim().minLength(2).maxLength(100),
  })
)

export const nearestPlaceValidator = vine.compile(
  vine.object({
    lat: vine.number().range([-90, 90]),
    lng: vine.number().range([-180, 180]),
  })
)
