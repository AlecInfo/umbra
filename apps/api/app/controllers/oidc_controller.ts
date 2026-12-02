import type { HttpContext } from '@adonisjs/core/http'
import vine from '@vinejs/vine'
import User from '#models/user'
import UserIdentity from '#models/user_identity'
import AuditLog from '#models/audit_log'
import { clientLabel } from '#controllers/auth_controller'
import {
  OidcError,
  accountForIdentity,
  beginSignIn,
  completeSignIn,
  linkIdentity,
  oidcSettings,
  passwordLoginEnabled,
} from '#services/oidc'

/*
| Single sign-on endpoints (services/oidc.ts explains the flow).
|
| The browser never talks to these directly: the dashboard's server routes
| (apps/web/server/routes/auth/oidc) start the flow, keep the sealed state in a
| cookie, and relay the answer, so the session token ends up in the HttpOnly
| cookie like after a password login.
*/

// The desktop app's loopback port (services/oidc.ts, APP_STATE).
const startValidator = vine.compile(
  vine.object({
    appPort: vine.number().withoutDecimals().range([1024, 65535]).optional(),
  })
)

const callbackValidator = vine.compile(
  vine.object({
    flow: vine.string().maxLength(4096),
    query: vine.string().maxLength(8192),
  })
)

function refuse(response: HttpContext['response'], err: unknown) {
  if (err instanceof OidcError) {
    const status = err.code === 'failed' ? 502 : err.code === 'not_configured' ? 404 : 403
    return response.status(status).send({ code: err.code, message: err.message })
  }
  throw err
}

export default class OidcController {
  /** What the login page offers. Public. */
  async methods() {
    const s = oidcSettings()
    return {
      password: passwordLoginEnabled(),
      sso: s ? { name: s.displayName, icon: s.icon } : null,
    }
  }

  async start({ request, response }: HttpContext) {
    const { appPort } = await request.validateUsing(startValidator)
    try {
      return await beginSignIn({ appPort })
    } catch (err) {
      return refuse(response, err)
    }
  }

  /** Same, for a signed-in account attaching its identity. */
  async linkStart({ auth, request, response }: HttpContext) {
    const { appPort } = await request.validateUsing(startValidator)
    try {
      return await beginSignIn({ linkUserId: auth.getUserOrFail().id, appPort })
    } catch (err) {
      return refuse(response, err)
    }
  }

  async callback({ request, response }: HttpContext) {
    const { flow, query } = await request.validateUsing(callbackValidator)
    try {
      const { claims, linkUserId } = await completeSignIn(flow, query)

      if (linkUserId) {
        const user = await User.find(linkUserId)
        if (!user || !user.isActive) throw new OidcError('disabled')
        await linkIdentity(user, claims)
        return { linked: true }
      }

      const user = await accountForIdentity(claims)
      const token = await User.accessTokens.create(user, ['*'], {
        name: clientLabel(request, 100) ?? 'sso',
        expiresIn: '30 days',
      })
      await AuditLog.create({
        performedBy:  user.id,
        orgId:        null,
        resourceType: 'auth',
        resourceId:   user.id,
        action:       'login',
        oldValue:     null,
        newValue:     { method: 'oidc' },
        ipAddress:    request.ip(),
        userAgent:    clientLabel(request, 200),
      })
      return {
        user: user.serialize(),
        mustChangePassword: false,
        token: {
          type: token.type,
          value: token.value!.release(),
          expiresAt: token.expiresAt,
        },
      }
    } catch (err) {
      return refuse(response, err)
    }
  }

  /**
   * Detaches the identity. Refused when it is the only way in: an account
   * without a password, or an instance where passwords are switched off.
   */
  async unlink({ auth, response }: HttpContext) {
    const user = auth.getUserOrFail()
    if (!user.passwordHash || !passwordLoginEnabled()) {
      return response.badRequest({
        code: 'only_way_in',
        message: 'Sans mot de passe, ce lien est ta seule façon de te connecter',
      })
    }
    await UserIdentity.query().where('user_id', user.id).delete()
    return response.noContent()
  }
}
