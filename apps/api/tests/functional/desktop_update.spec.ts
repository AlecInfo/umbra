import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'

/*
| Desktop updates served from the instance (desktop_controller.ts), on the
| release mirrored in tests/fixtures/desktop.
*/
test.group('Desktop updates', (group) => {
  const previous = process.env.DESKTOP_RELEASE_DIR
  group.each.teardown(() => {
    if (previous === undefined) delete process.env.DESKTOP_RELEASE_DIR
    else process.env.DESKTOP_RELEASE_DIR = previous
  })

  test('the manifest points at this instance, never at GitHub', async ({ client, assert }) => {
    process.env.DESKTOP_RELEASE_DIR = app.makePath('tests/fixtures/desktop')

    const res = await client.get('/api/v1/desktop/update')
    res.assertStatus(200)
    assert.equal(res.body().version, '0.2.0')
    for (const p of Object.values<any>(res.body().platforms)) {
      assert.notInclude(p.url, 'github.com')
      assert.match(p.url, /\/api\/v1\/desktop\/files\/UMBRA_0\.2\.0_/)
      assert.equal(p.signature, 'c2lnbmF0dXJl')
    }
  })

  test('only files the manifest lists can be downloaded', async ({ client, assert }) => {
    process.env.DESKTOP_RELEASE_DIR = app.makePath('tests/fixtures/desktop')

    const ok = await client.get('/api/v1/desktop/files/UMBRA_0.2.0_amd64.AppImage')
    ok.assertStatus(200)
    assert.equal(ok.text(), 'appimage-bytes')

    const manifest = await client.get('/api/v1/desktop/files/latest.json')
    manifest.assertStatus(404)
    const escape = await client.get('/api/v1/desktop/files/..%2F..%2F.env')
    escape.assertStatus(404)
  })

  test('an instance without a release answers 204: up to date', async ({ client }) => {
    process.env.DESKTOP_RELEASE_DIR = app.makePath('tests/fixtures/does-not-exist')
    const res = await client.get('/api/v1/desktop/update')
    res.assertStatus(204)
  })
})
