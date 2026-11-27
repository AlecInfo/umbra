import { BaseSchema } from '@adonisjs/lucid/schema'

/*
| Who placed a node on the map.
|
| The location columns existed from the start but nothing ever filled them.
| The API now fills them from the node's public address ('geoip'), and the
| dashboard lets an owner set them by hand ('manual'), which the lookup then
| leaves alone. Null: never placed.
|
| A location already in the table was typed in by someone (there was no other
| way), so it counts as manual.
*/
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('nodes', (table) => {
      table.string('location_source', 10).nullable()
      table.check("location_source IN ('geoip', 'manual')", [], 'chk_location_source')
    })
    this.defer(async (db) => {
      await db.from('nodes').whereNotNull('latitude').update({ location_source: 'manual' })
    })
  }

  async down() {
    this.schema.alterTable('nodes', (table) => {
      table.dropChecks(['chk_location_source'])
      table.dropColumn('location_source')
    })
  }
}
