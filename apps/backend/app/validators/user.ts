import vine, { SimpleMessagesProvider } from '@vinejs/vine'

/**
 * Shared rules for email and password.
 */
const email = () => vine.string().email().maxLength(254)
const password = () => vine.string().minLength(8).maxLength(32)

/**
 * Validator to use when performing self-signup
 */
export const signupValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(255),
  lastName: vine.string().trim().minLength(1).maxLength(255),
  nick: vine
    .string()
    .trim()
    .minLength(1)
    .maxLength(255)
    .regex(/^[A-Za-z0-9_-]+$/)
    .unique({ table: 'users', column: 'nick' }),
  email: email().unique({ table: 'users', column: 'email' }),
  password: password(),
  passwordConfirmation: password().sameAs('password'),
})

signupValidator.messagesProvider = new SimpleMessagesProvider({
  'nick.regex': 'Nickname may only contain ASCII letters, numbers, underscores, and hyphens.',
})

/**
 * Validator to use before validating user credentials
 * during login
 */
export const loginValidator = vine.create({
  email: email(),
  password: vine.string(),
})

/**
 * Validator for POST /user/set_status
 */
export const setStatusValidator = vine.create({
  status: vine.enum(['Online', 'DND', 'Offline'] as const),
})

/**
 * Validator for POST /user/set_mention_only_notif
 */
export const setMentionOnlyNotifValidator = vine.create({
  notif_only: vine.boolean(),
})
