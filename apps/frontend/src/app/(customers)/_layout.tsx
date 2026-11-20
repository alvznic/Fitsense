import { Stack, useRouter, usePathname } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { AppState, DeviceEventEmitter, Platform } from 'react-native';
import { syncWorkoutReminders } from '../../services/workoutReminders';
import { useSubscriptionGuard } from '../../services/subscriptionGuard';

export default function CustomersLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const { isExpired, isLoading } = useSubscriptionGuard();

  // Navigation lock: redirect to membership if subscription is expired
  useEffect(() => {
    if (isLoading) return;
    if (isExpired) {
      if (pathname && !pathname.includes('membership')) {
        router.replace('/(customers)/membership');
      }
    }
  }, [isExpired, isLoading, pathname, router]);

  // Keep device notifications aligned with the user's training days and logged sessions.
  useEffect(() => {
    if (Platform.OS === 'web') return;

    syncWorkoutReminders();

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncWorkoutReminders();
    });
    // A saved session cancels today's pending follow-up; a profile edit can change training days.
    const sessionSub = DeviceEventEmitter.addListener('WORKOUTS_UPDATED', () => {
      syncWorkoutReminders();
    });
    const profileSub = DeviceEventEmitter.addListener('profile_updated', () => {
      syncWorkoutReminders();
    });
    const tapSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const route = response.notification.request.content.data?.route;
      if (route === 'workouts') {
        router.navigate('/(customers)/(tabs)/workouts');
      }
    });

    return () => {
      appStateSub.remove();
      sessionSub.remove();
      profileSub.remove();
      tapSub.remove();
    };
  }, [router]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="membership" options={{ headerShown: false }} />
      <Stack.Screen name="profile/edit" options={{ presentation: 'modal', headerShown: false }} />
      <Stack.Screen name="workout/tracker" options={{ headerShown: false }} />
      <Stack.Screen name="workout/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="workout/details_v1" options={{ headerShown: false }} />
      <Stack.Screen name="scan/camera" options={{ headerShown: false }} />
      <Stack.Screen name="scan/results" options={{ headerShown: false }} />
      <Stack.Screen name="tracking/[id]" options={{ headerShown: false }} />
    </Stack>
  );
}
