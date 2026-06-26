import { View, Text, TouchableOpacity, FlatList, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';

import { useOnboarding } from '../../context/OnboardingContext';

const ITEM_HEIGHT = 60;
const heights = Array.from({ length: 151 }, (_, i) => i + 100); // 100 cm to 250 cm

export default function HeightScreen() {
  const router = useRouter();
  const { updateData } = useOnboarding();
  const [selectedHeight, setSelectedHeight] = useState(167);

  const handleNext = () => {
    updateData({ height: selectedHeight });
    router.push('/(onboarding)/goal');
  };

  // We add empty items at the top and bottom so the first/last items can be centered
  const data = ['', '', ...heights, '', ''];

  const handleScroll = (event: any) => {
    const offsetY = event.nativeEvent.contentOffset.y;
    const index = Math.round(offsetY / ITEM_HEIGHT);
    if (heights[index] !== undefined) {
      setSelectedHeight(heights[index]);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-16 flex-1">
        
        {/* Progress Bar */}
        <View className="flex-row items-center mb-12">
          <View className="flex-1 h-1.5 bg-gray-300 rounded-full relative">
            <View className="absolute left-0 top-0 bottom-0 w-5/6 bg-[#990F02] rounded-full" />
          </View>
        </View>

        {/* Title */}
        <View className="items-center mb-12">
          <Text className="text-2xl font-bold text-[#990F02] mb-3">What's your height?</Text>
          <Text className="text-gray-500 text-sm text-center px-4">
            You can always change this later
          </Text>
        </View>

        {/* Custom Wheel Picker */}
        <View className="flex-1 items-center justify-center">
          <View className="h-[300px] w-full items-center relative">
            
            {/* The Red Selection Lines */}
            <View className="absolute top-[120px] w-40 h-[60px] border-y-2 border-[#990F02] z-0" />

            <FlatList
              data={data}
              keyExtractor={(item, index) => index.toString()}
              showsVerticalScrollIndicator={false}
              snapToInterval={ITEM_HEIGHT}
              decelerationRate="fast"
              onMomentumScrollEnd={handleScroll}
              initialScrollIndex={heights.indexOf(167)}
              getItemLayout={(_, index) => ({
                length: ITEM_HEIGHT,
                offset: ITEM_HEIGHT * index,
                index,
              })}
              renderItem={({ item }) => {
                const isSelected = item === selectedHeight;
                return (
                  <View style={{ height: ITEM_HEIGHT, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center' }} className="z-10 w-40">
                    <Text style={{
                      fontSize: isSelected ? 48 : 30,
                      fontWeight: isSelected ? '800' : '500',
                      color: isSelected ? '#111827' : '#9CA3AF',
                      letterSpacing: isSelected ? -2 : 0,
                    }}>
                      {item}
                    </Text>
                    {isSelected && (
                      <Text className="text-lg font-bold text-gray-500 ml-1">cm</Text>
                    )}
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
