import '../global.css';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { NavigationBar } from 'expo-navigation-bar';
import * as SystemUI from 'expo-system-ui';
import { configureReanimatedLogger, ReanimatedLogLevel } from 'react-native-reanimated';
import AnimatedSplashScreen from '../components/AnimatedSplashScreen';

SystemUI.setBackgroundColorAsync('#0E0E10').catch(() => {});

// Disable strict mode warning for reading shared values during render
configureReanimatedLogger({
  level: ReanimatedLogLevel.warn,
  strict: false,
});

import { GoogleSignin } from '@react-native-google-signin/google-signin';

export default function RootLayout() {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    if (Platform.OS === 'android') {
      NavigationBar.setHidden(true);
    }

    // Initialize Google Sign-In
    GoogleSignin.configure({
      webClientId: '54139438380-o3vi4n5g9m2frpj2b67ps1qm647t3je8.apps.googleusercontent.com',
      offlineAccess: true, // required for backend validation
    });
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: '#0E0E10' }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0E0E10' } }}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
        <Stack.Screen name="(customers)" options={{ headerShown: false }} />
      </Stack>
      {showSplash && (
        <AnimatedSplashScreen onFinish={() => setShowSplash(false)} />
      )}
      <StatusBar hidden={true} />
    </View>
  );
}
