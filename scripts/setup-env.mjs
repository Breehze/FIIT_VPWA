import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { parseEnv } from 'node:util'

const envFile = new URL('../apps/backend/.env', import.meta.url)
const require = createRequire(new URL('../apps/backend/package.json', import.meta.url))

try {
  const original = existsSync(envFile) ? readFileSync(envFile, 'utf8') : ''
  const values = parseEnv(original)

  if ((values.NODE_ENV && values.NODE_ENV !== 'development') || process.env.NODE_ENV === 'production') {
    throw new Error('This script only configures local development.')
  }
  if (!!values.VAPID_PUBLIC_KEY !== !!values.VAPID_PRIVATE_KEY) {
    throw new Error('Incomplete VAPID pair. Supply both keys; existing keys will not be replaced.')
  }

  const defaults = {
    NODE_ENV: 'development',
    HOST: '127.0.0.1',
    PORT: '3333',
    LOG_LEVEL: 'info',
    APP_URL: `http://localhost:${values.PORT || '3333'}`,
    SESSION_DRIVER: 'cookie',
    DB_HOST: '127.0.0.1',
    DB_PORT: '5432',
    DB_USER: 'postgres',
    DB_PASSWORD: 'dev',
    DB_DATABASE: 'postgres',
    VAPID_SUBJECT: 'mailto:dev@example.com',
  }

  if (!values.APP_KEY) defaults.APP_KEY = randomBytes(32).toString('hex')
  if (!values.VAPID_PUBLIC_KEY) {
    const { generateVAPIDKeys } = require('web-push')
    const keys = generateVAPIDKeys()
    defaults.VAPID_PUBLIC_KEY = keys.publicKey
    defaults.VAPID_PRIVATE_KEY = keys.privateKey
  }

  const missing = Object.entries(defaults).filter(([name]) => !values[name])
  if (missing.length) {
    const additions = missing.map(([name, value]) => `${name}=${JSON.stringify(value)}`).join('\n')
    writeFileSync(envFile, `${original}${original && !original.endsWith('\n') ? '\n' : ''}${additions}\n`, {
      mode: 0o600,
    })
    console.log('Added missing development settings to apps/backend/.env. Existing values preserved.')
  } else {
    console.log('Backend .env is already configured; nothing changed.')
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
