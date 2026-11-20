import { Stack, useRouter, usePathname } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, DeviceEventEmitter, Platform } from 'react-native';
import { ACTION_REMIND_ME_LATER, syncWorkoutReminders } from '../../services/workoutReminders';
import { useSubscriptionGuard } from '../../services/subscriptionGuard';
import RemindMeLaterModal from '../../components/customers/RemindMeLaterModal';

export default function CustomersLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const { isExpired, isLoading } = useSubscriptionGuard();
  const [snoozeModalVisible, setSnoozeModalVisible] = useState(false);
  const lastHandledResponseKeyRef = useRef<string | null>(null);
  const lastNotificationResponse = Notifications.useLastNotificationResponse();

  // Navigation lock: redirect to membership if subscription is expired
  useEffect(() => {
    if (isLoading) return;
    if (isExpired) {
      if (pathname && !pathname.includes('membership')) {
        router.replace('/(customers)/membership');
      }
    }
  }, [isExpired, isLoading, pathname, router]);

  const handleNotificationResponse = useCallback(
    (response: Notifications.NotificationResponse | null | undefined) => {
      if (!response) return;
      const responseKey = `${response.notification.request.identifier}:${response.actionIdentifier}:${response.notification.date}`;
      if (lastHandledResponseKeyRef.current === responseKey) return;
      lastHandledResponseKeyRef.current = responseKey;

      if (response.actionIdentifier === ACTION_REMIND_ME_LATER) {
        setSnoozeModalVisible(true);
        return;
      }

      const route = response.notification.request.content.data?.route;
      if (route === 'workouts') {
        router.navigate('/(customers)/(tabs)/workouts');
      }
    },
    [router]
  );

  // Handles cold-start taps from notification or "Remind Me Later" action button.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (lastNotificationResponse) {
      handleNotificationResponse(lastNotificationResponse);
    }
  }, [lastNotificationResponse, handleNotificationResponse]);

  // Keep device notifications aligned with the user's training days and logged sessions.
  useEffect(() => {
    if (Platform.OS === 'web') return;

    syncWorkoutReminders();

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncWorkoutReminders();
    });
    // A saved session cancels today's pending follow-up and snooze; a profile edit can change training days.
    const sessionSub = DeviceEventEmitter.addListener('WORKOUTS_UPDATED', () => {
      syncWorkoutReminders();
    });
    const profileSub = DeviceEventEmitter.addListener('profile_updated', () => {
      syncWorkoutReminders();
    });
    const tapSub = Notifications.addNotificationResponseReceivedListener((response) => {
      handleNotificationResponse(response);
    });

    return () => {
      appStateSub.remove();
      sessionSub.remove();
      profileSub.remove();
      tapSub.remove();
    };
  }, [handleNotificationResponse]);

  return (
    <>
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
      <RemindMeLaterModal
        visible={snoozeModalVisible}
        onClose={() => setSnoozeModalVisible(false)}
      />
    </>
  );
}
