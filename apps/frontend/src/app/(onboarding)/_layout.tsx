import { Stack } from 'expo-router';
import { OnboardingProvider } from '../../context/OnboardingContext';

export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <Stack.Screen name="gender" />
        <Stack.Screen name="age" />
        <Stack.Screen name="weight" />
        <Stack.Screen name="height" />
        <Stack.Screen name="goal" />
        <Stack.Screen name="fitness-level" />
        <Stack.Screen name="commitment" />
        <Stack.Screen name="equipment" />
        <Stack.Screen name="available-days" />
        <Stack.Screen name="injuries" />
        <Stack.Screen name="workout-duration" />
        <Stack.Screen name="workout-environment" />
        <Stack.Screen name="dislikes" />
        <Stack.Screen name="pacing" />
        <Stack.Screen name="target-areas" />
        <Stack.Screen name="somatotype" />
      </Stack>
    </OnboardingProvider>
  );
}
