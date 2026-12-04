import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import type { User } from '@vpwa/shared';
import { authService, type LoginDto, type RegisterDto } from '@/services/auth.service';
import { pushNotificationsService } from '@/services/pushNotifications.service';

const currentUser = ref<User | null>(null);
const isInitialized = ref(false);

let initializationPromise: Promise<User | null> | null = null;

export async function initializeAuth(): Promise<User | null> {
  if (isInitialized.value) {
    return currentUser.value;
  }

  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = (async () => {
    try {
      const user = await authService.getCurrentUser();

      currentUser.value = user;
      isInitialized.value = true;

      return user;
    } finally {
      initializationPromise = null;
    }
  })();

  return initializationPromise;
}

export function useAuth() {
  const router = useRouter();

  const isAuthenticated = computed(() => !!currentUser.value);

  async function login(credentials: LoginDto) {
    const user = await authService.login(credentials);
    currentUser.value = user;
    isInitialized.value = true;
    await router.push('/chat');
  }

  async function register(data: RegisterDto) {
    return await authService.register(data);
  }

  async function logout() {
    try {
      await pushNotificationsService.disable();
    } catch (error) {
      console.warn('Push notification cleanup failed:', error);
    }

    await authService.logout();
    currentUser.value = null;
    isInitialized.value = true;
    await router.push('/');
  }


  return {
    currentUser,
    isAuthenticated,
    isInitialized,
    initializeAuth,
    login,
    register,
    logout,
  };
}
