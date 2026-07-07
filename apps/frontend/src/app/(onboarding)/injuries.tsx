import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useOnboarding } from '../../context/OnboardingContext';

export default function InjuriesScreen() {
  const router = useRouter();
  const { data, updateData } = useOnboarding();
  const [selected, setSelected] = useState<string[]>([]);

  const injuriesOptions = [
    'None', 'Lower Back', 'Knees', 'Shoulders', 'Wrists', 'Ankles', 'Neck', 'Chests', 'Elbows', 'Obliques', 'Abs', 'Hips'
  ];

  const toggleSelection = (injury: string) => {
    if (injury === 'None') {
      setSelected(['None']);
      return;
    }

    let newSelected = selected.includes('None') ? [] : [...selected];

    if (newSelected.includes(injury)) {
      newSelected = newSelected.filter((i) => i !== injury);
    } else {
      newSelected.push(injury);
    }

    if (newSelected.length === 0) {
      setSelected(['None']);
    } else {
      setSelected(newSelected);
    }
  };

  const handleNext = () => {
    const finalSelection = selected.length === 0 ? ['None'] : selected;
    updateData({ injuries: finalSelection });
    router.push('/(onboarding)/workout-duration');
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
        <View className="items-center mb-4">
          <Text className="text-3xl font-bold text-[#990F02] mb-3 text-center tracking-tight">
            Any physical limitations?
          </Text>
        </View>

        {/* Subtitle */}
        <View className="items-center mb-8">
          <Text className="text-gray-500 text-center text-base px-2">
            Select any areas where you experience pain or injuries so the AI can build a safe plan for you.
          </Text>
        </View>

        {/* Injuries Grid */}
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="flex-row flex-wrap justify-between">
            {injuriesOptions.map((injury) => {
              const isSelected = selected.includes(injury) || (injury === 'None' && selected.length === 0);
              return (
                <TouchableOpacity
                  key={injury}
                  activeOpacity={0.8}
                  onPress={() => toggleSelection(injury)}
                  style={{
                    width: '48%',
                    backgroundColor: isSelected ? 'rgba(153, 15, 2, 0.05)' : '#F9F9F9',
                    borderWidth: 2,
                    borderColor: isSelected ? '#990F02' : '#E5E7EB',
                    borderRadius: 16,
                    marginBottom: 16,
                  }}
                  className="items-center justify-center p-4 py-6"
                >
                  <Text
                    className="text-center text-base font-semibold"
                    style={{ color: isSelected ? '#990F02' : '#4B5563' }}
                  >
                    {injury}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* Bottom Navigation Buttons */}
        <View className="pt-4 pb-8 flex-row items-center">
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-14 h-14 bg-[#A3A3A3] rounded-full items-center justify-center mr-auto"
          >
            <Ionicons name="arrow-back" size={28} color="white" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleNext}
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
