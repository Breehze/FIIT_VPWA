import logger from '@adonisjs/core/services/logger'

import User from '#models/user'
import { sendPushToUser } from '#services/push_notification_service'

function containsMention(text: string, nick: string): boolean {
  const escapedNick = nick.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

  const pattern = new RegExp(`(^|[^\\w])@${escapedNick}(?![\\w-])`, 'i')

  return pattern.test(text)
}

interface ChatPushOptions {
  channelId: string
  sender: User
  text: string
}

export async function notifyChannelMembers({
  channelId,
  sender,
  text,
}: ChatPushOptions): Promise<void> {
  const members = await User.listActiveChannelMembers(channelId)

  const senderName = `${sender.name} ${sender.lastName}`.trim() || sender.nick

  await Promise.all(
    members.map(async (recipient) => {
      if (recipient.id === sender.id) return

      if (recipient.state !== 'Online') return

      if (recipient.mentionOnlyNotif && !containsMention(text, recipient.nick)) {
        return
      }

      try {
        await sendPushToUser(recipient.id, {
          title: `Lilac • ${senderName}`,
          body: text.slice(0, 100),
        })
      } catch (error) {
        logger.error(
          { err: error, recipientId: recipient.id },
          'Failed to send chat push notification'
        )
      }
    })
  )
}
