import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';

import { useOnboarding } from '../../context/OnboardingContext';

type GoalOption = {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const goals: GoalOption[] = [
  { label: 'I wanna lose weight', icon: 'barbell-outline' },
  { label: 'I wanna try FitSense', icon: 'body-outline' },
  { label: 'I wanna get bulks', icon: 'fitness-outline' },
  { label: 'I wanna gain endurance', icon: 'heart-outline' },
  { label: 'I wanna improve my posture', icon: 'person-outline' },
  { label: 'I wanna gain flexibility', icon: 'body-outline' },
  { label: 'I wanna get lean', icon: 'body-outline' },
  { label: 'I wanna gain strength', icon: 'body-outline' },


  { label: 'Just trying out the app!', icon: 'phone-portrait-outline' },
];

export default function GoalScreen() {
  const router = useRouter();
  const { updateData } = useOnboarding();
  const [selectedGoal, setSelectedGoal] = useState<string | null>('I wanna try FitSense');

  const handleNext = () => {
    if (selectedGoal) {
      updateData({ goal: selectedGoal });
      router.push('/(onboarding)/fitness-level');
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-16 flex-1">

        {/* Progress Bar */}
        <View className="flex-row items-center mb-10">
          <View className="flex-1 h-1.5 bg-gray-300 rounded-full relative">
            <View className="absolute left-0 top-0 bottom-0 w-[80%] bg-[#990F02] rounded-full" />
          </View>
        </View>

        {/* Title */}
        <View className="items-center mb-8">
          <Text className="text-2xl font-bold text-[#990F02] mb-3">What's your goal?</Text>
          <Text className="text-gray-500 text-sm text-center px-4 leading-5">
            FitSense will use AI to create your personalized training plan and real-time form guidance.
          </Text>
        </View>

        {/* Goal Radio Buttons */}
        <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
          {goals.map((goal) => {
            const isSelected = selectedGoal === goal.label;
            return (
              <TouchableOpacity
                key={goal.label}
                onPress={() => setSelectedGoal(goal.label)}
                activeOpacity={0.8}
                style={{
                  backgroundColor: isSelected ? '#990F02' : '#E5E7EB',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 16,
                  paddingHorizontal: 20,
                  borderRadius: 16,
                  marginBottom: 12,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ width: 24, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                    <Ionicons name={goal.icon} size={20} color={isSelected ? 'white' : '#6B7280'} />
                  </View>
                  <Text style={{ fontWeight: 'bold', fontSize: 14, color: isSelected ? 'white' : '#374151' }}>
                    {goal.label}{goal.label === 'Just trying out the app!' ? ' 👍' : ''}
                  </Text>
                </View>
                <View style={{
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  borderWidth: 2,
                  borderColor: isSelected ? 'white' : '#6B7280',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  {isSelected && (
                    <View style={{ width: 10, height: 10, backgroundColor: 'white', borderRadius: 5 }} />
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Bottom Navigation Buttons */}
        <View className="flex-row justify-between items-end pb-8 pt-4">
          {/* Back Button */}
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-12 h-12 bg-gray-400 rounded-full items-center justify-center"
          >
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>

          {/* Next Button */}
          <TouchableOpacity
            disabled={!selectedGoal}
            onPress={handleNext}
            style={{ backgroundColor: selectedGoal ? '#990F02' : '#9CA3AF' }}
            className="rounded-full py-4 px-8 flex-row items-center"
          >
            <Text className="text-white font-bold text-lg mr-2">Next</Text>
            <Ionicons name="chevron-forward" size={20} color="white" />
          </TouchableOpacity>
        </View>

      </View>
    </SafeAreaView>
  );
}
