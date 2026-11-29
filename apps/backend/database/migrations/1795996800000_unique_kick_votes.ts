import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.defer(async (db) => {
      const kickSession = await db
        .from('vote_kicks')
        .select('channel_id', 'target_id')
        .groupBy('channel_id', 'target_id')
        .havingRaw('COUNT(*) > 1')
        .first()
      const voter = await db
        .from('vote_kick_voters')
        .select('vote_kick_id', 'user_id')
        .groupBy('vote_kick_id', 'user_id')
        .havingRaw('COUNT(*) > 1')
        .first()
      if (kickSession || voter) {
        throw new Error('Duplicate kick-vote rows found. Resolve duplicates before migrating.')
      }
    })

    this.schema.alterTable('vote_kicks', (table) => {
      table.unique(['channel_id', 'target_id'], 'vote_kicks_channel_target_unique')
    })
    this.schema.alterTable('vote_kick_voters', (table) => {
      table.unique(['vote_kick_id', 'user_id'], 'vote_kick_voters_vote_user_unique')
    })
  }

  async down() {
    this.schema.alterTable('vote_kick_voters', (table) => {
      table.dropUnique(['vote_kick_id', 'user_id'], 'vote_kick_voters_vote_user_unique')
    })
    this.schema.alterTable('vote_kicks', (table) => {
      table.dropUnique(['channel_id', 'target_id'], 'vote_kicks_channel_target_unique')
    })
  }
}
