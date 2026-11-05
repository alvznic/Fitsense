import { Stack } from 'expo-router';

export default function CustomersLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="membership" options={{ presentation: 'card', headerShown: false }} />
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
