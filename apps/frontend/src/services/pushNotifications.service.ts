import { readonly, ref } from 'vue'
import { BACKEND_URL } from '@/services/backendUrl'

const enabled = ref(false)
const loading = ref(false)

// Convert the VAPID public key to the format required by PushManager.
function urlBase64ToArrayBuffer(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')

  const rawData = atob(base64)
  const bytes = new Uint8Array(rawData.length)

  for (let i = 0; i < rawData.length; i++) {
    bytes[i] = rawData.charCodeAt(i)
  }

  return bytes.buffer
}

function isSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  )
}

// Check whether this browser already has a subscription.
async function refreshStatus(): Promise<void> {
  if (!isSupported()) {
    enabled.value = false
    return
  }

  const registration = await navigator.serviceWorker.getRegistration()
  const subscription = await registration?.pushManager.getSubscription()

  enabled.value = Notification.permission === 'granted' && !!subscription
}

// Enable push notifications.
async function enable(): Promise<void> {
  if (loading.value) return

  if (!isSupported()) {
    throw new Error('Web Push is not supported in this browser or context.')
  }

  loading.value = true

  try {
    // Must be initiated from a user click.
    const permission =
      Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()

    if (permission !== 'granted') {
      throw new Error('Notification permission was not granted.')
    }

    // Get the public VAPID key from the backend.
    const keyResponse = await fetch(`${BACKEND_URL}/push/public-key`, {
      credentials: 'include',
    })

    if (!keyResponse.ok) {
      throw new Error(`Failed to get VAPID key (${keyResponse.status}).`)
    }

    const { publicKey } = (await keyResponse.json()) as {
      publicKey: string
    }

    // Wait until Quasar's service worker is active.
    const registration = await navigator.serviceWorker.ready

    // Reuse an existing subscription if possible.
    let subscription = await registration.pushManager.getSubscription()

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToArrayBuffer(publicKey),
      })
    }

    // Extract the information required by web-push.
    const data = subscription.toJSON()

    if (!data.endpoint || !data.keys?.p256dh || !data.keys?.auth) {
      throw new Error('The browser returned an invalid push subscription.')
    }

    // Save the subscription for the authenticated user.
    const response = await fetch(`${BACKEND_URL}/push/subscribe`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        endpoint: data.endpoint,
        keys: {
          p256dh: data.keys.p256dh,
          auth: data.keys.auth,
        },
      }),
    })

    if (!response.ok) {
      throw new Error(`Failed to save push subscription (${response.status}).`)
    }

    enabled.value = true
  } finally {
    loading.value = false
  }
}

// Disable push notifications on this browser.
async function disable(): Promise<void> {
  if (loading.value) return
  if (!isSupported()) return

  loading.value = true

  try {
    const registration = await navigator.serviceWorker.getRegistration()
    const subscription = await registration?.pushManager.getSubscription()

    if (!subscription) {
      enabled.value = false
      return
    }

    const endpoint = subscription.endpoint

    // Stop browser delivery first, even if the backend is unreachable.
    const unsubscribed = await subscription.unsubscribe()

    if (!unsubscribed) {
      throw new Error('Could not unsubscribe the browser.')
    }

    enabled.value = false

    const response = await fetch(`${BACKEND_URL}/push/subscribe`, {
      method: 'DELETE',
      signal: AbortSignal.timeout(5000),
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({ endpoint }),
    })

    if (!response.ok) {
      throw new Error(`Browser unsubscribed, but server cleanup failed (${response.status}).`)
    }
  } finally {
    loading.value = false
  }
}

export const pushNotificationsService = {
  enabled: readonly(enabled),
  loading: readonly(loading),
  refreshStatus,
  enable,
  disable,
}
