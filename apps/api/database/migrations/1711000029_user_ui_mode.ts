import { BaseSchema } from '@adonisjs/lucid/schema'

/*
| Which interface a person sees.
|
| The dashboard has two: the full one (map, metrics, alerts, API keys) and a simple
| one — one status, one connect button, a list of exits — for people who only use
| the network: a parent on a shared Pi, a colleague with "connect" rights. Which one
| used to depend on the screen width, so a parent on a laptop got the full dashboard
| and the owner on a phone lost it. It now belongs to the person.
|
| Null means automatic: simple for an account that administers no node, full
| otherwise (decided by the dashboard, which knows the permissions). 'simple' and
| 'full' are an explicit choice that follows the account across devices.
*/
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('users', (table) => {
      table.string('ui_mode', 10).nullable()
      table.check("ui_mode IN ('simple', 'full')", [], 'chk_ui_mode')
    })
  }

  async down() {
    this.schema.alterTable('users', (table) => {
      table.dropChecks(['chk_ui_mode'])
      table.dropColumn('ui_mode')
    })
  }
}
