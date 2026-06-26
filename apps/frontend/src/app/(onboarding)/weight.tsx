import { View, Text, TouchableOpacity, FlatList, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';

import { useOnboarding } from '../../context/OnboardingContext';

const SCREEN_WIDTH = Dimensions.get('window').width;
const TICK_SPACING = 15; // Space between each tick on the ruler
const ITEM_WIDTH = TICK_SPACING;

// Create weights from 30 to 200
const weights = Array.from({ length: 171 }, (_, i) => i + 30);

export default function WeightScreen() {
  const router = useRouter();
  const { updateData } = useOnboarding();
  const [selectedWeight, setSelectedWeight] = useState(64);
  const [unit, setUnit] = useState<'kg' | 'lbs'>('kg');

  const handleNext = () => {
    // We could store unit as well, but for now we just store weight.
    updateData({ weight: selectedWeight });
    router.push('/(onboarding)/height');
  };

  // We need empty space at start and end so the first/last items can reach the center
  const emptySideItemsCount = Math.floor(SCREEN_WIDTH / 2 / ITEM_WIDTH);
  const data = [...Array(emptySideItemsCount).fill(-1), ...weights, ...Array(emptySideItemsCount).fill(-1)];

  const handleScroll = (event: any) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / ITEM_WIDTH);
    if (weights[index] !== undefined) {
      setSelectedWeight(weights[index]);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-16 flex-1">
        
        {/* Progress Bar */}
        <View className="flex-row items-center mb-12">
          <View className="flex-1 h-1.5 bg-gray-300 rounded-full relative">
            <View className="absolute left-0 top-0 bottom-0 w-4/6 bg-[#990F02] rounded-full" />
          </View>
        </View>

        {/* Title */}
        <View className="items-center mb-8">
          <Text className="text-2xl font-bold text-[#990F02] mb-3 text-center">What is your current{"\n"}weight?</Text>
          <Text className="text-gray-500 text-sm text-center px-4">
            You can always change this later
          </Text>
        </View>

        {/* Unit Toggle */}
        <View className="items-center mb-8">
          <View className="flex-row bg-[#EAEAEA] rounded-xl p-1">
            <TouchableOpacity 
              onPress={() => setUnit('kg')}
              style={{ backgroundColor: unit === 'kg' ? '#990F02' : 'transparent' }}
              className="py-2 px-6 rounded-lg"
            >
              <Text style={{ fontWeight: 'bold', color: unit === 'kg' ? 'white' : '#6B7280' }}>kg</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={() => setUnit('lbs')}
              style={{ backgroundColor: unit === 'lbs' ? '#990F02' : 'transparent' }}
              className="py-2 px-6 rounded-lg"
            >
              <Text style={{ fontWeight: 'bold', color: unit === 'lbs' ? 'white' : '#6B7280' }}>lbs</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Display Selected Weight */}
        <View className="items-center mb-8">
          <View className="flex-row items-baseline">
            <Text className="text-7xl font-bold text-gray-900 tracking-tighter">{selectedWeight}</Text>
            <Text className="text-xl text-gray-500 ml-2 font-medium">{unit}</Text>
          </View>
        </View>

        {/* Custom Horizontal Ruler Picker */}
        <View className="h-40 items-center justify-center relative">
          
          {/* Center Red Marker */}
          <View className="absolute z-20 w-3 h-24 bg-[#990F02] rounded-full border-2 border-white shadow-sm" />

          <FlatList
            horizontal
            data={data}
            keyExtractor={(item, index) => index.toString()}
            showsHorizontalScrollIndicator={false}
            snapToInterval={ITEM_WIDTH}
            decelerationRate="fast"
            onMomentumScrollEnd={handleScroll}
            initialScrollIndex={weights.indexOf(64)}
            getItemLayout={(_, index) => ({
              length: ITEM_WIDTH,
              offset: ITEM_WIDTH * index,
              index,
            })}
            renderItem={({ item }) => {
              if (item === -1) {
                return <View style={{ width: ITEM_WIDTH }} />;
              }
              const isMajorTick = item % 10 === 0;
              const isMediumTick = item % 5 === 0 && !isMajorTick;
              
              return (
                <View style={{ width: ITEM_WIDTH, alignItems: 'center', justifyContent: 'center' }}>
                  <View 
                    style={{
                      width: 2,
                      borderRadius: 9999,
                      height: isMajorTick ? 64 : isMediumTick ? 40 : 24,
                      backgroundColor: '#990F02',
                      opacity: isMajorTick ? 1 : isMediumTick ? 0.7 : 0.5,
                    }} 
                  />
                  {isMajorTick && (
                    <Text style={{ position: 'absolute', bottom: -32, fontSize: 12, color: '#9CA3AF', fontWeight: '500' }}>{item}</Text>
                  )}
                </View>
              );
            }}
          />
        </View>

        {/* Bottom Navigation Buttons */}
        <View className="flex-1 justify-end pb-8 flex-row items-end">
          {/* Back Button */}
          <TouchableOpacity 
            onPress={() => router.back()}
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
