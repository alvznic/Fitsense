import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { getAuthToken } from '../services/auth';

export default function Index() {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const token = await getAuthToken();
      if (token) {
        // User is logged in. We don't have a main dashboard yet, so sending to onboarding.
        // Once tabs are built, this should probably point to '/(tabs)'
        router.replace('/(onboarding)/gender');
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
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F3F4F6' }}>
        <ActivityIndicator size="large" color="#990F02" />
      </View>
    );
  }

  // Fallback
  return null;
}
