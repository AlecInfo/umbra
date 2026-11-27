import { test } from '@japa/runner'

/*
| Place search for the location picker, on tests/fixtures/places.tsv
| (GEO_PLACES_PATH in .env.test): Onex, Geneva, Lausanne and a Geneva in the US.
*/
async function login(client: any) {
  const reg = await client.post('/api/v1/auth/register').json({
    email: `places-${Math.random().toString(36).slice(2)}@test.io`,
    password: 'supersecret',
  })
  return reg.body().token.value as string
}

test.group('Places', () => {
  test('a name finds its places, the largest first, accents or not', async ({ client, assert }) => {
    const token = await login(client)

    const res = await client.get('/api/v1/places').qs({ q: 'geneva' }).header('Authorization', `Bearer ${token}`)
    res.assertStatus(200)
    assert.deepEqual(
      res.body().data.map((p: any) => p.countryCode),
      ['CH', 'US']
    )

    const onex = await client.get('/api/v1/places').qs({ q: 'one' }).header('Authorization', `Bearer ${token}`)
    assert.equal(onex.body().data[0].name, 'Onex')
    assert.equal(onex.body().data[0].region, 'Geneva')
  })

  test('another name of a city is found whole, and shown as typed', async ({ client, assert }) => {
    const token = await login(client)
    const res = await client.get('/api/v1/places').qs({ q: 'Genève' }).header('Authorization', `Bearer ${token}`)

    assert.equal(res.body().data[0].name, 'Genève')
    assert.closeTo(res.body().data[0].latitude, 46.2, 0.01)
  })

  test('a point on the map stands for the town that weighs most around it', async ({ client, assert }) => {
    const token = await login(client)

    // Right on Lausanne: Geneva is larger, but 50 km away.
    const lausanne = await client
      .get('/api/v1/places/nearest')
      .qs({ lat: 46.52, lng: 6.63 })
      .header('Authorization', `Bearer ${token}`)
    assert.equal(lausanne.body().place.name, 'Lausanne')

    // Out at sea.
    const sea = await client
      .get('/api/v1/places/nearest')
      .qs({ lat: 45, lng: -30 })
      .header('Authorization', `Bearer ${token}`)
    assert.isNull(sea.body().place)
  })

  test('search needs a session', async ({ client }) => {
    const res = await client.get('/api/v1/places').qs({ q: 'onex' })
    res.assertStatus(401)
  })
})
