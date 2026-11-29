import { randomUUID } from 'node:crypto'
import { DateTime } from 'luxon'
import { InviteSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'

import Channel from '#models/channel'
import User from '#models/user'

export default class Invite extends InviteSchema {
  @belongsTo(() => Channel, {
    foreignKey: 'channelId',
  })
  declare channel: BelongsTo<typeof Channel>

  @belongsTo(() => User, {
    foreignKey: 'inviterId',
  })
  declare inviter: BelongsTo<typeof User>

  @belongsTo(() => User, {
    foreignKey: 'inviteeId',
  })
  declare invitee: BelongsTo<typeof User>

  static async findOrCreatePending(
    channelId: string,
    inviterId: string,
    inviteeId: string
  ): Promise<Invite> {
    while (true) {
      const existing = await this.query()
        .where('channelId', channelId)
        .where('inviteeId', inviteeId)
        .where('status', 'pending')
        .first()

      if (existing) return existing

      try {
        return await this.create({
          id: randomUUID(),
          channelId,
          inviterId,
          inviteeId,
          status: 'pending',
          createdAt: DateTime.now(),
        })
      } catch (error) {
        const pendingInviteConflict =
          error instanceof Error &&
          'code' in error &&
          error.code === '23505' &&
          'constraint' in error &&
          error.constraint === 'invites_pending_channel_invitee_unique'
        if (!pendingInviteConflict) throw error
      }
    }
  }

  static async listPendingForUser(userId: string): Promise<Invite[]> {
    return this.query()
      .where('inviteeId', userId)
      .where('status', 'pending')
      .preload('channel')
      .orderBy('createdAt', 'desc')
  }

  static async findPendingForInvitee(
    inviteId: string,
    inviteeId: string,
    trx: TransactionClientContract
  ): Promise<Invite | null> {
    return this.query({ client: trx })
      .where('id', inviteId)
      .where('inviteeId', inviteeId)
      .where('status', 'pending')
      .forUpdate()
      .first()
  }

  async markStatus(status: 'accepted' | 'rejected', trx: TransactionClientContract): Promise<void> {
    this.status = status
    this.useTransaction(trx)
    await this.save()
  }
}
