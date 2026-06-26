import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

import { useOnboarding } from '../../context/OnboardingContext';
import { api } from '../../services/api';
import { getUser, saveUser } from '../../services/auth';

type EquipmentType = 'Bodyweight only' | 'Dumbbells' | 'Barbells' | 'Resistance Bands';

export default function EquipmentScreen() {
  const router = useRouter();
  const { data } = useOnboarding();
  const [selected, setSelected] = useState<EquipmentType[]>(['Bodyweight only']);

  const equipmentOptions: { label: EquipmentType; iconSet: 'ion' | 'mci'; iconName: any }[] = [
    { label: 'Bodyweight only', iconSet: 'ion', iconName: 'accessibility' },
    { label: 'Dumbbells', iconSet: 'mci', iconName: 'dumbbell' },
    { label: 'Barbells', iconSet: 'ion', iconName: 'barbell' },
    { label: 'Resistance Bands', iconSet: 'mci', iconName: 'all-inclusive' },
  ];

  const toggleSelection = (item: EquipmentType) => {
    if (selected.includes(item)) {
      setSelected(selected.filter((i) => i !== item));
    } else {
      setSelected([...selected, item]);
    }
  };

  const handleNext = async () => {
    try {
      const payload = { ...data, equipment: selected };
      await api.post('/auth/onboarding', payload);
      
      // Update local storage so the app knows onboarding is complete
      const user = await getUser();
      if (user) {
        user.hasCompletedOnboarding = true;
        await saveUser(user);
      }

      // Navigate to the main app dashboard since onboarding is fully complete!
      router.replace('/(customers)/(tabs)');
    } catch (error) {
      console.error('Error submitting onboarding:', error);
      // You could add an alert here
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-16 flex-1">
        
        {/* Progress Bar */}
        <View className="flex-row items-center mb-10">
          <View className="flex-1 h-1.5 bg-gray-300 rounded-full relative">
            {/* 100% full since it's the last step */}
            <View className="absolute left-0 top-0 bottom-0 w-full bg-[#990F02] rounded-full" />
          </View>
        </View>

        {/* Title */}
        <View className="items-center mb-4">
          <Text className="text-3xl font-bold text-[#990F02] mb-3 text-center tracking-tight">
            What's in your home{"\n"}gym?
          </Text>
        </View>

        {/* Subtitle */}
        <View className="items-center mb-8">
          <Text className="text-gray-500 text-center text-base px-2">
            Select all the equipment you have available. We'll personalize your workout plan accordingly.
          </Text>
        </View>

        {/* Equipment Grid */}
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="flex-row flex-wrap justify-between">
            {equipmentOptions.map((item) => {
              const isSelected = selected.includes(item.label);
              return (
                <TouchableOpacity
                  key={item.label}
                  activeOpacity={0.8}
                  onPress={() => toggleSelection(item.label)}
                  style={{
                    width: '48%',
                    aspectRatio: 1, // Make them perfectly square
                    backgroundColor: isSelected ? 'rgba(153, 15, 2, 0.05)' : '#F9F9F9',
                    borderWidth: 2,
                    borderColor: isSelected ? '#990F02' : '#E5E7EB',
                    borderRadius: 16,
                    marginBottom: 16,
                  }}
                  className="items-center justify-center p-4"
                >
                  <View className="mb-4">
                    {item.iconSet === 'ion' ? (
                      <Ionicons 
                        name={item.iconName} 
                        size={64} 
                        color={isSelected ? '#990F02' : '#6B7280'} 
                      />
                    ) : (
                      <MaterialCommunityIcons 
                        name={item.iconName} 
                        size={64} 
                        color={isSelected ? '#990F02' : '#6B7280'} 
                      />
                    )}
                  </View>
                  <Text 
                    className="text-center text-sm font-semibold"
                    style={{ color: isSelected ? '#990F02' : '#4B5563' }}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* Bottom Navigation Buttons */}
        <View className="pt-4 pb-8 flex-row items-center">
          {/* Back Button */}
          <TouchableOpacity 
            onPress={() => router.back()}
            className="w-14 h-14 bg-[#A3A3A3] rounded-full items-center justify-center mr-auto"
          >
            <Ionicons name="arrow-back" size={28} color="white" />
          </TouchableOpacity>

          {/* Next Button */}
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
