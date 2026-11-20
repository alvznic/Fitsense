import { View, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';

import { useOnboarding } from '../../context/OnboardingContext';
import { OnboardingProgressBar } from '../../components/OnboardingProgressBar';

export default function CommitmentScreen() {
  const router = useRouter();
  const { updateData, data } = useOnboarding();
  const [days, setDays] = useState(5);

  const daysArray = [1, 2, 3, 4, 5];

  const handleFinish = () => {
    const payload = { ...data, commitmentDays: days };
    updateData(payload);
    router.push('/(onboarding)/available-days');
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-16 flex-1">
        
        {/* Progress Bar */}
        <View className="flex-row items-center mb-12">
          <OnboardingProgressBar step={7} />
        </View>

        {/* Title */}
        <View className="items-center mb-12">
          <Text className="text-2xl font-bold text-[#990F02] mb-3 text-center">How many days per{"\n"}week do you want to{"\n"}commit?</Text>
        </View>

        {/* Big Display */}
        <View className="items-center mb-12">
          <Text className="text-[100px] font-bold text-gray-900 tracking-tighter">{days}x</Text>
        </View>

        {/* Days Selector Pill */}
        <View className="items-center mb-6">
          <View className="flex-row bg-[#EAEAEA] rounded-2xl overflow-hidden w-full h-16 shadow-sm">
            {daysArray.map((num) => {
              const isSelected = days === num;
              return (
                <TouchableOpacity
                  key={num}
                  onPress={() => setDays(num)}
                  style={{
                    backgroundColor: isSelected ? '#990F02' : 'transparent',
                    borderRadius: isSelected ? 16 : 0,
                  }}
                  className="flex-1 items-center justify-center"
                >
                  <Text style={{ fontWeight: 'bold', fontSize: 18, color: isSelected ? 'white' : '#6B7280' }}>
                    {num}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Dynamic Commitment Text */}
        <View className="items-center mb-12">
          <Text className="text-gray-500 text-sm font-medium">
            I'm committed to exercising {days}x weekly
          </Text>
        </View>

        {/* Bottom Navigation Buttons */}
        <View className="flex-1 justify-end pb-8 flex-row items-end">
          {/* Back Button */}
          <TouchableOpacity 
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(onboarding)/fitness-level'))}
            className="w-12 h-12 bg-gray-400 rounded-full items-center justify-center mr-auto"
          >
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>

          {/* Next Button */}
          <TouchableOpacity 
            onPress={handleFinish}
            className="bg-[#990F02] rounded-full py-4 px-8 flex-row items-center"
          >
            <Text className="text-white font-bold text-lg mr-2">Finish</Text>
            <Ionicons name="checkmark" size={20} color="white" />
          </TouchableOpacity>
        </View>

      </View>
    </SafeAreaView>
  );
}
