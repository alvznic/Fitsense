import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { getAuthToken, getUser, saveUser } from '../services/auth';
import { api } from '../services/api';
export default function Index() {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const token = await getAuthToken();
      if (token) {
        try {
          // Check actual backend profile to see what's missing
          const response = await api.get('/auth/profile');
          const p = response.data;

          if (!p.gender) router.replace('/(onboarding)/gender');
          else if (!p.age) router.replace('/(onboarding)/age');
          else if (!p.height) router.replace('/(onboarding)/height');
          else if (!p.weight) router.replace('/(onboarding)/weight');
          else if (!p.goal) router.replace('/(onboarding)/goal');
          else if (!p.fitnessLevel) router.replace('/(onboarding)/fitness-level');
          else if (!p.commitmentDays) router.replace('/(onboarding)/commitment');
          else if (!p.availableDays || p.availableDays.length === 0) router.replace('/(onboarding)/available-days');
          else if (!p.equipment || p.equipment.length === 0) router.replace('/(onboarding)/equipment');
          else if (!p.injuries) router.replace('/(onboarding)/injuries');
          else if (!p.workoutDuration) router.replace('/(onboarding)/workout-duration');
          else if (!p.targetAreas || p.targetAreas.length === 0) router.replace('/(onboarding)/target-areas');
          else {
            // All onboarding data exists!
            const user = await getUser();
            if (user) {
              user.hasCompletedOnboarding = true;
              await saveUser(user);
            }

            try {
              const subRes = await api.get('/subscription/status');
              const sub = subRes.data;
              const status = String(sub?.subscriptionStatus || '').toUpperCase();
              const tier = String(sub?.subscriptionTier || '').toUpperCase();
              const hasAccess = Boolean(sub?.hasFullAccess);
              const days = typeof sub?.daysRemaining === 'number' ? sub.daysRemaining : 0;
              const isExpired =
                status === 'EXPIRED' ||
                status === 'REFUNDED' ||
                (!hasAccess && days <= 0) ||
                (tier === 'FREE_TRIAL' && (status === 'EXPIRED' || days <= 0)) ||
                tier === 'NONE';

              if (isExpired) {
                router.replace('/(customers)/membership');
                return;
              }
            } catch {}

            router.replace('/(customers)/(tabs)');
          }
        } catch (error) {
          console.error("Failed to fetch profile", error);
          // Fallback to local storage if API fails
          const user = await getUser();
          if (user?.hasCompletedOnboarding) {
            router.replace('/(customers)/(tabs)');
          } else {
            router.replace('/(onboarding)/gender');
          }
        }
      } else {
        // No token, send to login
        router.replace('/(auth)/login');
      }
      setIsChecking(false);
    };

    checkAuth();
  }, []);

  if (isChecking) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0E0E10' }}>
        <ActivityIndicator size="large" color="#990F02" />
      </View>
    );
  }

  // Fallback
  return null;
}
