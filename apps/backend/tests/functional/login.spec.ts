import { randomUUID } from 'node:crypto'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import User from '#models/user'

test.group('Login', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('authenticates with a hashed password', async ({ client }) => {
    const email = `login_${randomUUID()}@example.com`
    await User.create({
      id: randomUUID(),
      name: 'Login',
      lastName: 'Test',
      nick: `login_${randomUUID()}`,
      email,
      password: 'password123',
      state: 'Online',
      mentionOnlyNotif: false,
    })

    const response = await client.post('/login').json({ email, password: 'password123' })
    response.assertStatus(200)
  })

  test('POST /register requires non-empty name and lastName', async ({ client }) => {
    const unique = randomUUID().slice(0, 8)
    const missingNames = await client.post('/register').json({
      nick: `reg_${unique}`,
      email: `reg_${unique}@example.com`,
      password: 'password123',
      passwordConfirmation: 'password123',
      name: '   ',
      lastName: null as never,
    })
    missingNames.assertStatus(422)

    const valid = await client.post('/register').json({
      nick: `reg_${unique}`,
      email: `reg_${unique}@example.com`,
      password: 'password123',
      passwordConfirmation: 'password123',
      name: 'Ada',
      lastName: 'Lovelace',
    })
    valid.assertStatus(200)
  })

  test('POST /register rejects nicknames that commands and mentions cannot parse', async ({
    client,
    assert,
  }) => {
    const invalidNicks = [
      'two words',
      'Ján',
      'puhová',
      '@alice',
      'alice.bob',
      'alice/bob',
      'a\tb',
      'a\nb',
      '🌸',
    ]
    for (const nick of invalidNicks) {
      const unique = randomUUID()
      const response = await client.post('/register').json({
        nick,
        email: `${unique}@example.com`,
        password: 'password123',
        passwordConfirmation: 'password123',
        name: 'Nickname',
        lastName: 'Test',
      })

      response.assertStatus(422)
      response.assertTextIncludes(
        'Nickname may only contain ASCII letters, numbers, underscores, and hyphens.'
      )
      assert.isNull(await User.findBy('email', `${unique}@example.com`))
    }
  })

  test('POST /register accepts ASCII nicknames and trims surrounding whitespace', async ({
    client,
    assert,
  }) => {
    const nick = `  Alice_123-${randomUUID().slice(0, 8)}  `
    const email = `${randomUUID()}@example.com`
    const response = await client.post('/register').json({
      nick,
      email,
      password: 'password123',
      passwordConfirmation: 'password123',
      name: 'Nickname',
      lastName: 'Test',
    })

    response.assertStatus(200)
    const user = await User.findByOrFail('email', email)
    assert.equal(user.nick, nick.trim())
  })
})
