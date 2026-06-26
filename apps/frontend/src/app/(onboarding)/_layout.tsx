import { Stack } from 'expo-router';

export default function OnboardingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="gender" />
      <Stack.Screen name="age" />
      <Stack.Screen name="weight" />
      <Stack.Screen name="height" />
      <Stack.Screen name="goal" />
      <Stack.Screen name="fitness-level" />
      <Stack.Screen name="commitment" />
      <Stack.Screen name="equipment" />
    </Stack>
  );
}
