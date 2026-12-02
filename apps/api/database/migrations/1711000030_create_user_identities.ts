import { BaseSchema } from '@adonisjs/lucid/schema'

/*
| Accounts reached through a single sign-on server (OIDC).
|
| An instance can let people in through the homelab's own identity server
| (Authentik, Keycloak, Authelia, Zitadel…) instead of, or next to, a password.
| That server names a person by its issuer and a subject it never reuses; the
| email is only a label it may let them change. So the link is (issuer, subject)
| and never the email: matching on an address would hand an account to whoever
| manages to set the same one on the identity server.
|
| The email is used once, to attach an existing UMBRA account the first time,
| and only when the identity server vouches for it (email_verified). Otherwise
| the person links it themselves from their settings, signed in.
*/
export default class extends BaseSchema {
  protected tableName = 'user_identities'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuid_generate_v7()'))
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
      table.text('issuer').notNullable()
      table.text('subject').notNullable()
      // What the identity server last said, for display only.
      table.string('email', 255).nullable()
      table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(this.now())
      table.timestamp('last_login_at', { useTz: true }).nullable()
      table.unique(['issuer', 'subject'])
      // One identity per account and server: linking a second one would leave
      // two people able to sign in as the same account.
      table.unique(['user_id', 'issuer'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
