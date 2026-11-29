import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.raw(`
      CREATE UNIQUE INDEX invites_pending_channel_invitee_unique
      ON invites (channel_id, invitee_id)
      WHERE status = 'pending'
    `)
  }

  async down() {
    this.schema.raw('DROP INDEX invites_pending_channel_invitee_unique')
  }
}
