import app from '@adonisjs/core/services/app'
import { configurePush } from '#services/push_notification_service'

export default class PushProvider {
  async boot() {
    if (app.getMode() === 'run') {
      configurePush()
    }
  }
}
