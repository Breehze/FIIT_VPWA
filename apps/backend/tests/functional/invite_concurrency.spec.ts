import { randomUUID } from 'node:crypto'
import { test } from '@japa/runner'
import Channel from '#models/channel'
import Invite from '#models/invite'
import User from '#models/user'
import UserChannel from '#models/user_channel'
import InviteService from '#services/invite_service'

test.group('Concurrent pending invitations', () => {
  // Use committed data so concurrent requests run on separate connections.
  test('parallel invites share one pending row and preserve resolved history', async ({
    client,
    assert,
  }) => {
    const users: User[] = []
    let room: Channel | undefined
    try {
      for (const prefix of ['owner', 'inviter', 'invitee']) {
        const id = randomUUID()
        users.push(
          await User.create({
            id,
            name: prefix,
            lastName: 'Concurrency',
            nick: `${prefix}_${id.slice(0, 8)}`,
            email: `${id}@example.com`,
            password: 'password123',
            state: 'Online',
            mentionOnlyNotif: false,
          })
        )
      }
      const [owner, inviter, invitee] = users as [User, User, User]
      room = await Channel.createWithOwner(owner.id, `invite-race-${randomUUID()}`, 'public')
      const channelId = room.id
      await UserChannel.addMember(channelId, inviter.id)

      const inserts = await Promise.allSettled(
        Array.from({ length: 6 }, () => Invite.findOrCreatePending(channelId, owner.id, invitee.id))
      )
      const pending = await Invite.query().where('channelId', channelId).where('status', 'pending')
      assert.lengthOf(pending, 1)
      const first = pending[0]!
      for (const result of inserts) {
        assert.equal(result.status, 'fulfilled')
        if (result.status === 'fulfilled') assert.equal(result.value.id, first.id)
      }
      const createdAt = first.createdAt.toISO()
      const repeated = await Invite.findOrCreatePending(channelId, inviter.id, invitee.id)
      assert.equal(repeated.id, first.id)
      assert.equal(repeated.inviterId, owner.id)
      assert.equal(repeated.createdAt.toISO(), createdAt)

      await assert.rejects(
        () =>
          Invite.create({
            id: randomUUID(),
            channelId,
            inviterId: owner.id,
            inviteeId: invitee.id,
            status: 'pending',
          }),
        /invites_pending_channel_invitee_unique/
      )
      const service = new InviteService()
      await service.process(invitee.id, first.id, 'reject')

      const requests = await Promise.allSettled(
        Array.from({ length: 6 }, () =>
          client
            .post(`/channels/${channelId}/invite`)
            .withGuard('web')
            .loginAs(owner)
            .json({ nick: invitee.nick })
        )
      )
      for (const result of requests) {
        assert.equal(result.status, 'fulfilled')
        if (result.status === 'fulfilled') result.value.assertStatus(201)
      }
      const second = await Invite.query()
        .where('channelId', channelId)
        .where('status', 'pending')
        .firstOrFail()
      assert.notEqual(second.id, first.id)
      assert.lengthOf(await Invite.query().where('channelId', channelId), 2)
      await first.refresh()
      assert.equal(first.status, 'rejected')

      await service.process(invitee.id, second.id, 'accept')
      await second.refresh()
      assert.equal(second.status, 'accepted')
      // A resolved row does not conflict with a later pending invitation.
      const third = await Invite.findOrCreatePending(channelId, owner.id, invitee.id)
      assert.notEqual(third.id, second.id)
      assert.lengthOf(await Invite.query().where('channelId', channelId), 3)
      assert.lengthOf(
        await Invite.query().where('channelId', channelId).where('status', 'pending'),
        1
      )
    } finally {
      if (room) await room.deleteWithRelations()
      for (const user of users) await user.delete()
    }
  }).timeout(15_000)
})
