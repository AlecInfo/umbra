import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'

/** An account's identity on a single sign-on server. See migration 030. */
export default class UserIdentity extends BaseModel {
  static table = 'user_identities'

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare userId: string

  @column()
  declare issuer: string

  @column()
  declare subject: string

  @column()
  declare email: string | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime()
  declare lastLoginAt: DateTime | null

  @belongsTo(() => User, { foreignKey: 'userId' })
  declare user: BelongsTo<typeof User>
}
