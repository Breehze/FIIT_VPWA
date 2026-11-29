import { randomUUID } from 'node:crypto'
import { mock } from 'node:test'
import { test } from '@japa/runner'
import Channel from '#models/channel'
import User from '#models/user'
import UserChannel from '#models/user_channel'

test.group('Concurrent channel creation', () => {
  test('one create succeeds and competing case-insensitive names return 409', async ({
    client,
    assert,
  }) => {
    const id = randomUUID()
    const name = `create-race-${randomUUID()}`
    const owner = await User.create({
      id,
      name: 'Owner',
      lastName: 'Concurrency',
      nick: `owner_${id.slice(0, 8)}`,
      email: `${id}@example.com`,
      password: 'password123',
      state: 'Online',
      mentionOnlyNotif: false,
    })
    const create = Channel.createWithOwner.bind(Channel)
    const gate = Promise.withResolvers<void>()
    let arrivals = 0
    // Hold inserts until every request has passed the initial name check.
    const createWithOwner = mock.method(
      Channel,
      'createWithOwner',
      async (...args: Parameters<typeof Channel.createWithOwner>) => {
        if (++arrivals === 6) gate.resolve()
        await gate.promise
        return create(...args)
      }
    )
    try {
      // No global rollback transaction: requests need separate connections.
      const results = await Promise.allSettled(
        Array.from({ length: 6 }, (_, index) =>
          client
            .post('/channels/create')
            .withGuard('web')
            .loginAs(owner)
            .json({ name: index % 2 ? name.toUpperCase() : name, type: 'public' })
        )
      )
      const statuses: number[] = []
      for (const result of results) {
        assert.equal(result.status, 'fulfilled')
        if (result.status === 'fulfilled') statuses.push(result.value.status())
      }
      assert.deepEqual(statuses.sort(), [201, 409, 409, 409, 409, 409])
      const channels = await Channel.query().whereILike('name', name)
      assert.lengthOf(channels, 1)
      const memberships = await UserChannel.query().where('userId', owner.id)
      assert.lengthOf(memberships, 1)
      assert.equal(memberships[0]!.channelId, channels[0]!.id)
      assert.equal(channels[0]!.owner, owner.id)
    } finally {
      gate.resolve()
      createWithOwner.mock.restore()
      for (const channel of await Channel.query().where('owner', owner.id)) {
        await channel.deleteWithRelations()
      }
      await owner.delete()
    }
  }).timeout(15_000)
})
