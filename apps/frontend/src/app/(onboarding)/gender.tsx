import { View, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';

import { useOnboarding } from '../../context/OnboardingContext';
import { removeAuthToken, removeUser } from '../../services/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OnboardingProgressBar } from '../../components/OnboardingProgressBar';

export default function GenderScreen() {
  const router = useRouter();
  const { updateData } = useOnboarding();
  const [selectedGender, setSelectedGender] = useState<'Male' | 'Female' | null>(null);

  const handleNext = () => {
    if (selectedGender) {
      updateData({ gender: selectedGender });
      router.push('/(onboarding)/age');
    }
  };

  const handleLogout = async () => {
    await removeAuthToken();
    await removeUser();
    AsyncStorage.removeItem('@fitsense_body_scans_v1_guest').catch(() => {});
    AsyncStorage.removeItem('@fitsense_body_scans_v1').catch(() => {});
    router.replace('/(auth)/login');
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-16 flex-1">
        
        {/* Progress Bar & Log Out */}
        <View className="flex-row items-center mb-12">
          <View className="flex-1 mr-4">
            <OnboardingProgressBar step={1} />
          </View>
          <TouchableOpacity onPress={handleLogout}>
            <Text className="text-[#990F02] font-bold text-sm">Log Out</Text>
          </TouchableOpacity>
        </View>

        {/* Title */}
        <View className="items-center mb-16">
          <Text className="text-2xl font-bold text-[#990F02] mb-3">Tell us about yourself!</Text>
          <Text className="text-gray-500 text-sm text-center px-4">
            To give you a better experience we need to know your gender
          </Text>
        </View>

        {/* Gender Selection Buttons */}
        <View className="items-center space-y-12">
          
          {/* Male Button */}
          <TouchableOpacity 
            onPress={() => setSelectedGender('Male')}
            style={{ backgroundColor: selectedGender === 'Male' ? '#990F02' : '#6B7280' }}
            className="w-40 h-40 rounded-full items-center justify-center shadow-md"
          >
            <Ionicons name="male" size={60} color="white" />
            <Text className="text-white font-medium mt-2">Male</Text>
          </TouchableOpacity>

          {/* Female Button */}
          <TouchableOpacity 
            onPress={() => setSelectedGender('Female')}
            style={{ backgroundColor: selectedGender === 'Female' ? '#990F02' : '#6B7280' }}
            className="w-40 h-40 rounded-full items-center justify-center shadow-md"
          >
            <Ionicons name="female" size={60} color="white" />
            <Text className="text-white font-medium mt-2">Female</Text>
          </TouchableOpacity>

        </View>

        {/* Bottom Next Button */}
        <View className="flex-1 justify-end pb-8">
          <TouchableOpacity 
            disabled={!selectedGender}
            onPress={handleNext}
            style={{ backgroundColor: selectedGender ? '#990F02' : '#9CA3AF' }}
            className="rounded-full py-4 px-8 self-end flex-row items-center"
          >
            <Text className="text-white font-bold text-lg mr-2">Next</Text>
            <Ionicons name="chevron-forward" size={20} color="white" />
          </TouchableOpacity>
        </View>

      </View>
    </SafeAreaView>
  );
}
