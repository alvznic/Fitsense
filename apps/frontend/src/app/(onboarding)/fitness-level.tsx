import { View, Text, TouchableOpacity, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';

import { useOnboarding } from '../../context/OnboardingContext';
import { OnboardingProgressBar } from '../../components/OnboardingProgressBar';

export default function FitnessLevelScreen() {
  const router = useRouter();
  const { updateData } = useOnboarding();
  const [level, setLevel] = useState(3);

  const handleNext = () => {
    updateData({ fitnessLevel: level });
    router.push('/(onboarding)/commitment');
  };

  const getLevelText = () => {
    switch (level) {
      case 1: return "Beginner";
      case 2: return "Novice";
      case 3: return "Somewhat Athletic";
      case 4: return "Advanced";
      case 5: return "Elite";
      default: return "";
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-16 flex-1">

        {/* Progress Bar */}
        <View className="flex-row items-center mb-12">
          <OnboardingProgressBar step={6} />
        </View>

        {/* Title */}
        <View className="items-center mb-16">
          <Text className="text-2xl font-bold text-[#990F02] mb-3 text-center">How would you rate{"\n"}your fitness level?</Text>
        </View>

        {/* Big Number Display */}
        <View className="items-center justify-center mb-12">
          <Text className="text-[120px] font-bold text-gray-900 tracking-tighter leading-[130px]">{level}</Text>
          <Text className="text-gray-500 font-medium text-lg mt-2">{getLevelText()}</Text>
        </View>

        {/* Guide Text */}
        <View className="w-full flex-row justify-between px-2 mb-2">
          <Text className="text-[10px] text-gray-400 font-bold">BEGINNER</Text>
          <Text className="text-[10px] text-gray-400 font-bold">ELITE</Text>
        </View>

        {/* Custom Segmented Rating Bar */}
        <View className="flex-row items-center justify-between w-full h-16 bg-[#EAEAEA] rounded-2xl shadow-sm relative px-2">
          {/* We will map 5 touchable areas */}
          {[1, 2, 3, 4, 5].map((item) => {
            const isActive = level >= item;
            return (
              <TouchableOpacity
                key={item}
                onPress={() => setLevel(item)}
                activeOpacity={0.8}
                style={{ borderRadius: 12, overflow: 'hidden' }}
                className="flex-1 h-12 justify-center items-center mx-1 z-10"
              >
                <View
                  style={{
                    backgroundColor: isActive ? '#990F02' : 'transparent',
                    borderRadius: 12,
                    overflow: 'hidden',
                  }}
                  className="w-full h-full items-center justify-center"
                >
                  {isActive && <View className="w-2 h-2 bg-white rounded-full opacity-50" />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text className="text-center text-gray-400 text-xs mt-4">
          <Ionicons name="hand-left" size={12} /> Tap to adjust
        </Text>

        {/* Bottom Navigation Buttons */}
        <View className="flex-1 justify-end pb-8 flex-row items-end">
          {/* Back Button */}
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(onboarding)/goal'))}
            className="w-12 h-12 bg-gray-400 rounded-full items-center justify-center mr-auto"
          >
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>

          {/* Next Button */}
          <TouchableOpacity
            onPress={handleNext}
            className="bg-[#990F02] rounded-full py-4 px-8 flex-row items-center"
          >
            <Text className="text-white font-bold text-lg mr-2">Next</Text>
            <Ionicons name="chevron-forward" size={20} color="white" />
          </TouchableOpacity>
        </View>

      </View>
    </SafeAreaView>
  );
}
