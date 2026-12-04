import { test } from '@japa/runner'
import { UMBRA_VERSION } from '#app/version'

test.group('Health', () => {
  // Public on purpose: it is how people find which documentation applies to
  // their server, before or without signing in.
  test('reports the server version', async ({ client, assert }) => {
    const res = await client.get('/api/v1/health')
    res.assertStatus(200)
    assert.deepEqual(res.body(), { status: 'ok', version: UMBRA_VERSION })
    assert.match(UMBRA_VERSION, /^\d+\.\d+\.\d+$/)
  })
})
