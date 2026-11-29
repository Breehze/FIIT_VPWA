import { randomUUID } from 'node:crypto'
import { test } from '@japa/runner'
import Channel from '#models/channel'
import User from '#models/user'
import UserChannel from '#models/user_channel'
import VoteKick from '#models/vote_kick'
import VoteKickVoter from '#models/vote_kick_voter'

test.group('Kick vote integrity', () => {
  // Committed fixtures let parallel requests use separate DB connections.
  test('parallel votes stay distinct and database constraints reject duplicate rows', async ({
    client,
    assert,
  }) => {
    const users: User[] = []
    let room: Channel | undefined
    try {
      for (const prefix of ['owner', 'voter', 'second', 'third', 'target']) {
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
      const [owner, voter, second, third, target] = users as [User, User, User, User, User]
      room = await Channel.createWithOwner(owner.id, `kick-race-${randomUUID()}`, 'public')
      const channelId = room.id
      for (const member of [voter, second, third, target]) {
        await UserChannel.addMember(channelId, member.id)
      }
      const vote = (user: User) =>
        client
          .post(`/channels/${channelId}/kick`)
          .withGuard('web')
          .loginAs(user)
          .json({ nick: target.nick })

      const repeated = await Promise.allSettled(Array.from({ length: 6 }, () => vote(voter)))
      for (const result of repeated) {
        assert.equal(result.status, 'fulfilled')
        if (result.status === 'fulfilled') {
          result.value.assertStatus(200)
          assert.deepEqual(result.value.body(), { banned: false, votes: 1 })
        }
      }
      const kickSessions = await VoteKick.query().where('channelId', channelId)
      assert.lengthOf(kickSessions, 1)
      const kickSession = kickSessions[0]!
      assert.lengthOf(await VoteKickVoter.query().where('voteKickId', kickSession.id), 1)

      await assert.rejects(
        () => VoteKick.create({ id: randomUUID(), channelId, targetId: target.id }),
        /vote_kicks_channel_target_unique/
      )
      await assert.rejects(
        () =>
          VoteKickVoter.create({
            id: randomUUID(),
            voteKickId: kickSession.id,
            userId: voter.id,
          }),
        /vote_kick_voters_vote_user_unique/
      )

      const remaining = await Promise.allSettled([vote(second), vote(third)])
      const counts: number[] = []
      for (const result of remaining) {
        assert.equal(result.status, 'fulfilled')
        if (result.status === 'fulfilled') {
          result.value.assertStatus(200)
          counts.push(result.value.body().votes)
        }
      }
      assert.deepEqual(counts.sort(), [2, 3])
      assert.isTrue((await UserChannel.findForUser(channelId, target.id))!.banned)
      assert.lengthOf(await VoteKick.query().where('channelId', channelId), 0)
      assert.lengthOf(await VoteKickVoter.query().where('voteKickId', kickSession.id), 0)
    } finally {
      if (room) await room.deleteWithRelations()
      for (const user of users) await user.delete()
    }
  }).timeout(15_000)
})
