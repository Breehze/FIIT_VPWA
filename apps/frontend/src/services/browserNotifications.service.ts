import { readonly, ref } from 'vue';

const permission = ref<NotificationPermission | 'unsupported'>('unsupported');
const requestingPermission = ref(false);

function refreshPermission(): void {
  permission.value =
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported';
}

async function requestPermission(): Promise<void> {
  refreshPermission();
  if (permission.value !== 'default' || requestingPermission.value) return;

  requestingPermission.value = true;
  try {
    await Notification.requestPermission();
  } catch (error) {
    console.error('Failed to request notification permission:', error);
  } finally {
    requestingPermission.value = false;
    refreshPermission();
  }
}

async function show(title: string, body: string): Promise<void> {
  refreshPermission();

  if (permission.value !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();

      if (registration) {
        const subscription = await registration.pushManager.getSubscription();

        if (subscription) return;
      }
    }
  } catch (error) {
    console.warn('Could not check push subscription:', error);
  }

  // Fallback for users without Web Push subscriptions.
  try {
    new Notification(title, { body });
  } catch (error) {
    console.error('Failed to display notification:', error);
  }
}


export const browserNotificationsService = {
  permission: readonly(permission),
  requestingPermission: readonly(requestingPermission),
  refreshPermission,
  requestPermission,
  show,
};
