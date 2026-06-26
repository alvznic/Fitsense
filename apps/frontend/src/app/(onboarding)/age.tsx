import { View, Text, TouchableOpacity, FlatList, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import React, { useState, useRef } from 'react';
import { Ionicons } from '@expo/vector-icons';

import { useOnboarding } from '../../context/OnboardingContext';

const ITEM_HEIGHT = 60;
const ages = Array.from({ length: 100 }, (_, i) => i + 14); // Ages 14 to 113

export default function AgeScreen() {
  const router = useRouter();
  const { updateData } = useOnboarding();
  const [selectedAge, setSelectedAge] = useState(36);

  const handleNext = () => {
    updateData({ age: selectedAge });
    router.push('/(onboarding)/weight');
  };

  // We add empty items at the top and bottom so the first/last items can be centered
  const data = ['', '', ...ages, '', ''];

  const handleScroll = (event: any) => {
    const offsetY = event.nativeEvent.contentOffset.y;
    const index = Math.round(offsetY / ITEM_HEIGHT);
    if (ages[index] !== undefined) {
      setSelectedAge(ages[index]);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-16 flex-1">
        
        {/* Progress Bar */}
        <View className="flex-row items-center mb-12">
          <View className="flex-1 h-1.5 bg-gray-300 rounded-full relative">
            <View className="absolute left-0 top-0 bottom-0 w-3/6 bg-[#990F02] rounded-full" />
          </View>
        </View>

        {/* Title */}
        <View className="items-center mb-12">
          <Text className="text-2xl font-bold text-[#990F02] mb-3">How old are you?</Text>
          <Text className="text-gray-500 text-sm text-center px-4">
            This helps us create your personalized plan
          </Text>
        </View>

        {/* Custom Wheel Picker */}
        <View className="flex-1 items-center justify-center">
          <View className="h-[300px] w-full items-center relative">
            
            {/* The Red Selection Lines */}
            <View className="absolute top-[120px] w-32 h-[60px] border-y-2 border-[#990F02] z-0" />

            <FlatList
              data={data}
              keyExtractor={(item, index) => index.toString()}
              showsVerticalScrollIndicator={false}
              snapToInterval={ITEM_HEIGHT}
              decelerationRate="fast"
              onMomentumScrollEnd={handleScroll}
              initialScrollIndex={ages.indexOf(36)}
              getItemLayout={(_, index) => ({
                length: ITEM_HEIGHT,
                offset: ITEM_HEIGHT * index,
                index,
              })}
              renderItem={({ item }) => {
                const isSelected = item === selectedAge;
                return (
                  <View style={{ height: ITEM_HEIGHT }} className="items-center justify-center z-10">
                    <Text style={{
                      fontSize: isSelected ? 36 : 24,
                      fontWeight: isSelected ? '800' : '500',
                      color: isSelected ? '#111827' : '#9CA3AF',
                    }}>
                      {item}
                    </Text>
                  </View>
                );
              }}
            />
          </View>
        </View>

        {/* Bottom Navigation Buttons */}
        <View className="flex-row justify-between items-end pb-8">
          {/* Back Button */}
          <TouchableOpacity 
            onPress={() => router.back()}
            className="w-12 h-12 bg-gray-400 rounded-full items-center justify-center"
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
