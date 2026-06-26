import '../global.css';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { NavigationBar } from 'expo-navigation-bar';

import { GoogleSignin } from '@react-native-google-signin/google-signin';

export default function RootLayout() {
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
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
        {/* We will add (tabs) here later when the user is authenticated */}
      </Stack>
      <StatusBar hidden={true} />
    </>
  );
}
