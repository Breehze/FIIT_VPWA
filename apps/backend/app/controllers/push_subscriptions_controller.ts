import type { HttpContext } from '@adonisjs/core/http'
import env from '#start/env'
import PushSubscription from '#models/push_subscription'
import { subscribeValidator, unsubscribeValidator } from '#validators/push_subscription'

export default class PushSubscriptionsController {
  // GET /push/public-key
  async publicKey({ auth }: HttpContext) {
    auth.getUserOrFail()

    return {
      publicKey: env.get('VAPID_PUBLIC_KEY'),
    }
  }

  // POST /push/subscribe
  async subscribe({ auth, request, response }: HttpContext) {
    const user = auth.getUserOrFail()

    const { endpoint, keys } = await request.validateUsing(subscribeValidator)

    if (new URL(endpoint).protocol !== 'https:') {
      return response.badRequest({
        message: 'Push endpoint must use HTTPS',
      })
    }

    await PushSubscription.updateOrCreate(
      { endpoint },
      {
        endpoint,
        userId: user.id,
        p256Dh: keys.p256dh,
        auth: keys.auth,
      }
    )

    return {
      message: 'Push subscription saved successfully',
    }
  }

  // DELETE /push/subscribe
  async unsubscribe({ auth, request }: HttpContext) {
    const user = auth.getUserOrFail()

    const { endpoint } = await request.validateUsing(unsubscribeValidator)

    await PushSubscription.query().where('endpoint', endpoint).where('userId', user.id).delete()

    return {
      message: 'Push subscription removed successfully',
    }
  }
}
