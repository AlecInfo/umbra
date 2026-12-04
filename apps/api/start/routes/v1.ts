import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'
import { loginThrottle, registerThrottle, agentRegisterThrottle } from '#start/limiter'
import { UMBRA_VERSION } from '#app/version'

const AuthController        = () => import('#controllers/auth_controller')
const NodesController       = () => import('#controllers/nodes_controller')
const AgentController       = () => import('#controllers/agent_controller')
const ApiKeysController     = () => import('#controllers/api_keys_controller')
const AlertsController      = () => import('#controllers/alerts_controller')
const ConnectionsController = () => import('#controllers/connections_controller')
const ConnectController     = () => import('#controllers/connect_controller')
const OrgsController        = () => import('#controllers/organizations_controller')
const NodeMembersController = () => import('#controllers/node_members_controller')
const AdminController       = () => import('#controllers/admin_controller')
const PlacesController      = () => import('#controllers/places_controller')
const DesktopController     = () => import('#controllers/desktop_controller')
const OidcController        = () => import('#controllers/oidc_controller')

router
  .group(() => {
    router.get('/health', async () => ({ status: 'ok', version: UMBRA_VERSION }))

    // Desktop app updates. Public, like the agent binaries: the app checks
    // before anyone signs in, and every file is signed.
    router.get('/desktop/update', [DesktopController, 'update'])
    router.get('/desktop/files/:file', [DesktopController, 'file'])

    router
      .group(() => {
        router.post('/register', [AuthController, 'register']).use(registerThrottle)
        router.post('/login', [AuthController, 'login']).use(loginThrottle)

        // Single sign-on (services/oidc.ts). Called by the dashboard's server,
        // which holds the sealed flow in a cookie between the two legs.
        router.get('/methods', [OidcController, 'methods'])
        router.post('/oidc/start', [OidcController, 'start']).use(loginThrottle)
        router.post('/oidc/callback', [OidcController, 'callback']).use(loginThrottle)

        router
          .group(() => {
            router.post('/logout', [AuthController, 'logout'])
            router.get('/me', [AuthController, 'me'])
            router.patch('/me', [AuthController, 'updateProfile'])
            router.post('/change-password', [AuthController, 'changePassword'])
            router.get('/sessions', [AuthController, 'sessions'])
            router.delete('/sessions/:id', [AuthController, 'revokeSession'])
            router.get('/login-logs', [AuthController, 'loginLogs'])
            router.delete('/account', [AuthController, 'deleteAccount'])
            router.post('/oidc/link', [OidcController, 'linkStart'])
            router.delete('/oidc/link', [OidcController, 'unlink'])
          })
          .use(middleware.auth())
      })
      .prefix('/auth')

    router
      .group(() => {
        router.get('/nodes', [NodesController, 'index'])
        router.post('/nodes', [NodesController, 'store'])
        router.get('/nodes/:id', [NodesController, 'show'])
        router.patch('/nodes/:id', [NodesController, 'update'])
        router.delete('/nodes/:id', [NodesController, 'destroy'])
        router.get('/nodes/:id/metrics', [NodesController, 'metrics'])
        router.get('/nodes/:id/peers', [NodesController, 'peers'])
        router.get('/nodes/:id/activity', [NodesController, 'activity'])
        router.post('/nodes/:id/enroll-token', [NodesController, 'enrollToken'])
        router.post('/nodes/:id/transfer', [NodesController, 'transfer'])
        router.get('/places', [PlacesController, 'search'])
        router.get('/places/nearest', [PlacesController, 'nearest'])
        router.get('/nodes/:id/members', [NodeMembersController, 'index'])
        router.post('/nodes/:id/members', [NodeMembersController, 'store'])
        router.patch('/nodes/:id/members/:memberId', [NodeMembersController, 'update'])
        router.delete('/nodes/:id/members/:memberId', [NodeMembersController, 'destroy'])

        router.get('/api-keys', [ApiKeysController, 'index'])
        router.post('/api-keys', [ApiKeysController, 'store'])
        router.patch('/api-keys/:id/revoke', [ApiKeysController, 'revoke'])
        router.delete('/api-keys/:id', [ApiKeysController, 'destroy'])

        router.get('/alerts', [AlertsController, 'index'])
        router.get('/connections', [ConnectionsController, 'index'])

        router.get('/orgs', [OrgsController, 'index'])
        router.post('/orgs', [OrgsController, 'store'])
        // Before /orgs/:id so "invitations" is not read as an org id.
        router.post('/orgs/invitations/accept', [OrgsController, 'acceptInvitation'])
        router.get('/orgs/contacts', [OrgsController, 'contacts'])
        router.get('/orgs/:id', [OrgsController, 'show'])
        router.patch('/orgs/:id', [OrgsController, 'update'])
        router.delete('/orgs/:id', [OrgsController, 'destroy'])
        router.get('/orgs/:id/members', [OrgsController, 'members'])
        router.patch('/orgs/:id/members/:userId', [OrgsController, 'updateMember'])
        router.delete('/orgs/:id/members/:userId', [OrgsController, 'removeMember'])
        router.get('/orgs/:id/invitations', [OrgsController, 'invitations'])
        router.post('/orgs/:id/invitations', [OrgsController, 'invite'])
        router.delete('/orgs/:id/invitations/:invitationId', [OrgsController, 'revokeInvitation'])

        router.get('/connect', [ConnectController, 'status'])
        router.post('/connect', [ConnectController, 'connect'])
        router.delete('/connect', [ConnectController, 'disconnect'])
      })
      .use(middleware.auth())

    // Instance administration. Outside the node permission system on purpose:
    // an operator manages accounts, never gains access to their machines.
    router
      .group(() => {
        router.get('/overview', [AdminController, 'overview'])
        router.get('/users', [AdminController, 'users'])
        router.post('/users', [AdminController, 'createUser'])
        router.patch('/users/:id', [AdminController, 'updateUser'])
        router.delete('/users/:id', [AdminController, 'deleteUser'])
        router.post('/users/:id/reset-password', [AdminController, 'resetPassword'])
        router.get('/orgs', [AdminController, 'orgs'])
        router.patch('/orgs/:id', [AdminController, 'updateOrg'])
        router.post('/orgs/:id/members', [AdminController, 'addOrgMember'])
        router.patch('/orgs/:id/members/:userId', [AdminController, 'updateOrgMember'])
        router.delete('/orgs/:id/members/:userId', [AdminController, 'removeOrgMember'])
        router.delete('/orgs/:id', [AdminController, 'deleteOrg'])
        router.get('/settings', [AdminController, 'settings'])
        router.patch('/settings', [AdminController, 'updateSettings'])
      })
      .prefix('/admin')
      .use([middleware.auth(), middleware.operator()])

    router
      .group(() => {
        // No agent auth — register uses the enroll token, version is public
        router.post('/register', [AgentController, 'register']).use(agentRegisterThrottle)
        router.get('/version', [AgentController, 'version'])

        router
          .group(() => {
            router.post('/heartbeat', [AgentController, 'heartbeat'])
          })
          .use(middleware.agent())
      })
      .prefix('/agent')
  })
  .prefix('/api/v1')
