import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import { geoIp, type GeoLocation } from '#services/geoip'

/*
| Nodes are placed on the map from their public address, unless someone placed
| them by hand. The GeoIP file is not available in tests (GEOIP_DB_PATH is
| empty), so the lookup is stubbed with a table of documentation addresses.
*/
const PLACES: Record<string, GeoLocation> = {
  '203.0.113.5': { city: 'Onex', countryCode: 'CH', latitude: 46.184, longitude: 6.10237 },
  '198.51.100.7': { city: 'Lyon', countryCode: 'FR', latitude: 45.7485, longitude: 4.8467 },
}

function stubGeoIp() {
  const original = geoIp.locate
  geoIp.locate = async (ip) => PLACES[ip] ?? null
  return () => {
    geoIp.locate = original
  }
}

async function enrolledNode(client: any, from: string) {
  const reg = await client.post('/api/v1/auth/register').json({
    email: `geo-${Math.random().toString(36).slice(2)}@test.io`,
    password: 'supersecret',
  })
  const userToken = reg.body().token.value
  const created = await client
    .post('/api/v1/nodes')
    .header('Authorization', `Bearer ${userToken}`)
    .json({ name: 'geo-node', category: 'sbc' })
  const nodeId = created.body().node.id
  const et = await client
    .post(`/api/v1/nodes/${nodeId}/enroll-token`)
    .header('Authorization', `Bearer ${userToken}`)
  const registered = await client
    .post('/api/v1/agent/register')
    .header('X-Forwarded-For', from)
    .json({ token: et.body().enrollToken, hostname: 'geo-host' })
  return { userToken, nodeId, agentToken: registered.body().auth_token as string }
}

function heartbeat(client: any, agentToken: string, from: string) {
  return client
    .post('/api/v1/agent/heartbeat')
    .header('Authorization', `Bearer ${agentToken}`)
    .header('X-Forwarded-For', from)
    .json({ timestamp: new Date().toISOString() })
}

const location = (nodeId: string) =>
  db
    .from('nodes')
    .where('id', nodeId)
    .select('city', 'country_code', 'latitude', 'longitude', 'location_source')
    .first()

test.group('GeoIP', (group) => {
  group.each.setup(() => stubGeoIp())

  test('an enrolled node is placed from its public address', async ({ client, assert }) => {
    const { nodeId } = await enrolledNode(client, '203.0.113.5')

    const row = await location(nodeId)
    assert.equal(row.city, 'Onex')
    assert.equal(row.country_code, 'CH')
    assert.closeTo(Number(row.latitude), 46.184, 0.001)
    assert.equal(row.location_source, 'geoip')
  })

  test('a node that changes address follows it', async ({ client, assert }) => {
    const { nodeId, agentToken } = await enrolledNode(client, '203.0.113.5')

    ;(await heartbeat(client, agentToken, '198.51.100.7')).assertStatus(200)

    const row = await location(nodeId)
    assert.equal(row.city, 'Lyon')
    assert.equal(row.location_source, 'geoip')
  })

  test('a location set by hand is never overwritten by the lookup', async ({ client, assert }) => {
    const { nodeId, agentToken, userToken } = await enrolledNode(client, '203.0.113.5')

    const patched = await client
      .patch(`/api/v1/nodes/${nodeId}`)
      .header('Authorization', `Bearer ${userToken}`)
      .json({ city: 'Bernex', countryCode: 'CH', latitude: 46.176, longitude: 6.075 })
    patched.assertStatus(200)
    assert.equal(patched.body().node.locationSource, 'manual')

    await heartbeat(client, agentToken, '198.51.100.7')

    const row = await location(nodeId)
    assert.equal(row.city, 'Bernex')
    assert.equal(row.location_source, 'manual')
  })

  test('asking for automatic detection hands the location back to the lookup', async ({ client, assert }) => {
    const { nodeId, userToken } = await enrolledNode(client, '203.0.113.5')
    await client
      .patch(`/api/v1/nodes/${nodeId}`)
      .header('Authorization', `Bearer ${userToken}`)
      .json({ city: 'Bernex', countryCode: 'CH', latitude: 46.176, longitude: 6.075 })

    const res = await client
      .patch(`/api/v1/nodes/${nodeId}`)
      .header('Authorization', `Bearer ${userToken}`)
      .json({ autoLocation: true })
    res.assertStatus(200)
    assert.equal(res.body().node.city, 'Onex')
    assert.equal(res.body().node.locationSource, 'geoip')
  })

  test('an address the file does not know leaves the node unplaced', async ({ client, assert }) => {
    const { nodeId } = await enrolledNode(client, '192.0.2.44')

    const row = await location(nodeId)
    assert.isNull(row.latitude)
    assert.isNull(row.location_source)
  })
})
