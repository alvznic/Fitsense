import { View, Text, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useOnboarding } from '../../context/OnboardingContext';
import { OnboardingProgressBar } from '../../components/OnboardingProgressBar';

export default function AvailableDaysScreen() {
  const router = useRouter();
  const { data, updateData } = useOnboarding();
  const [selected, setSelected] = useState<string[]>([]);

  const commitmentDays = data.commitmentDays || 3; // Fallback to 3 if somehow undefined

  const daysOptions = [
    'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
  ];

  const toggleSelection = (day: string) => {
    if (selected.includes(day)) {
      setSelected(selected.filter((d) => d !== day));
    } else {
      if (selected.length >= commitmentDays) {
        Alert.alert('Limit Reached', `You committed to ${commitmentDays} days a week. Please unselect a day first.`);
        return;
      }
      setSelected([...selected, day]);
    }
  };

  const handleNext = () => {
    if (selected.length !== commitmentDays) {
      Alert.alert('Incomplete', `Please select exactly ${commitmentDays} days to match your commitment.`);
      return;
    }
    updateData({ availableDays: selected });
    router.push('/(onboarding)/equipment');
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-16 flex-1">
        
        {/* Progress Bar */}
        <View className="flex-row items-center mb-10">
          <OnboardingProgressBar step={8} />
        </View>

        {/* Title */}
        <View className="items-center mb-4">
          <Text className="text-3xl font-bold text-[#990F02] mb-3 text-center tracking-tight">
            Which days are you free?
          </Text>
        </View>

        {/* Subtitle */}
        <View className="items-center mb-8">
          <Text className="text-gray-500 text-center text-base px-2">
            You committed to {commitmentDays} days a week. Select exactly {commitmentDays} days for your workouts.
          </Text>
        </View>

        {/* Days List */}
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          {daysOptions.map((day) => {
            const isSelected = selected.includes(day);
            return (
              <TouchableOpacity
                key={day}
                activeOpacity={0.8}
                onPress={() => toggleSelection(day)}
                style={{
                  backgroundColor: isSelected ? 'rgba(153, 15, 2, 0.05)' : '#F9F9F9',
                  borderWidth: 2,
                  borderColor: isSelected ? '#990F02' : '#E5E7EB',
                  borderRadius: 16,
                  marginBottom: 12,
                }}
                className="flex-row items-center justify-between p-4"
              >
                <Text 
                  className="text-lg font-semibold"
                  style={{ color: isSelected ? '#990F02' : '#4B5563' }}
                >
                  {day}
                </Text>
                <View 
                  className="w-6 h-6 rounded-full border-2 items-center justify-center"
                  style={{ borderColor: isSelected ? '#990F02' : '#D1D5DB', backgroundColor: isSelected ? '#990F02' : 'transparent' }}
                >
                  {isSelected && <Ionicons name="checkmark" size={16} color="white" />}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Bottom Navigation Buttons */}
        <View className="pt-4 pb-8 flex-row items-center">
          <TouchableOpacity 
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(onboarding)/commitment'))}
            className="w-14 h-14 bg-[#A3A3A3] rounded-full items-center justify-center mr-auto"
          >
            <Ionicons name="arrow-back" size={28} color="white" />
          </TouchableOpacity>

          <TouchableOpacity 
            onPress={handleNext}
            style={{ opacity: selected.length === commitmentDays ? 1 : 0.5 }}
            className="bg-[#990F02] rounded-full h-14 px-8 flex-row items-center justify-center"
          >
            <Text className="text-white font-bold text-xl mr-2">Next</Text>
            <Ionicons name="chevron-forward" size={24} color="white" />
          </TouchableOpacity>
        </View>

      </View>
    </SafeAreaView>
  );
}
