import vine from '@vinejs/vine'

export const subscribeValidator = vine.create({
  endpoint: vine.string().url().maxLength(2048),

  keys: vine.object({
    p256dh: vine.string().minLength(1),
    auth: vine.string().minLength(1),
  }),
})

export const unsubscribeValidator = vine.create({
  endpoint: vine.string().url().maxLength(2048),
})
