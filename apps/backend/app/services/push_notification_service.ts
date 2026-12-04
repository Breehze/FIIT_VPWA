import * as webpush from 'web-push'
import env from '#start/env'
import logger from '@adonisjs/core/services/logger'
import PushSubscription from '#models/push_subscription'

webpush.setVapidDetails(
  env.get('VAPID_SUBJECT'),
  env.get('VAPID_PUBLIC_KEY'),
  env.get('VAPID_PRIVATE_KEY')
)

interface PushMessage {
  title: string
  body: string
}

export async function sendPushToUser(userId: string, message: PushMessage) {
  const subscriptions = await PushSubscription.query().where('userId', userId)

  const results = await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.p256Dh,
              auth: subscription.auth,
            },
          },
          JSON.stringify(message),
          {
            TTL: 60,
          }
        )

        return 'accepted' as const
      } catch (error) {
        const statusCode = (error as { statusCode?: number }).statusCode

        if (statusCode === 404 || statusCode === 410) {
          await subscription.delete()
          return 'expired' as const
        }

        logger.warn(
          { subscriptionId: subscription.id, statusCode },
          'Failed to send web push notification'
        )

        return 'failed' as const
      }
    })
  )

  return {
    subscriptions: subscriptions.length,
    accepted: results.filter((r) => r === 'accepted').length,
    expired: results.filter((r) => r === 'expired').length,
    failed: results.filter((r) => r === 'failed').length,
  }
}
