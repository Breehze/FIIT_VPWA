import { register } from 'register-service-worker';

register(import.meta.env.QUASAR_SERVICE_WORKER_FILE, {
  updated() {
    // Activate on the next launch rather than interrupting an active chat.
    console.info('A Lilac update is available. Close all app tabs and reopen to update.');
  },
  error(error) {
    console.error('Service worker registration failed:', error);
  },
});
