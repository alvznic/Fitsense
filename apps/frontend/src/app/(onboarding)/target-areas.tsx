import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useOnboarding } from '../../context/OnboardingContext';
import { api } from '../../services/api';
import { getUser, saveUser } from '../../services/auth';

export default function TargetAreasScreen() {
  const router = useRouter();
  const { data } = useOnboarding();
  const [selected, setSelected] = useState<string[]>(['Full Body']);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const targetOptions = [
    'Full Body', 'Upper Body', 'Core', 'Lower Body', 'Glutes',
    'Chest', 'Back', 'Arms', 'Shoulders'
  ];

  const toggleSelection = (area: string) => {
    if (area === 'Full Body') {
      setSelected(['Full Body']);
      return;
    }
    
    let newSelected = selected.includes('Full Body') ? [] : [...selected];
    
    if (newSelected.includes(area)) {
      newSelected = newSelected.filter((i) => i !== area);
    } else {
      newSelected.push(area);
    }
    
    if (newSelected.length === 0) {
      setSelected(['Full Body']);
    } else {
      setSelected(newSelected);
    }
  };

  const handleFinish = async () => {
    try {
      setIsSubmitting(true);
      const finalSelection = selected.length === 0 ? ['Full Body'] : selected;
      const payload = { ...data, targetAreas: finalSelection };
      
      await api.post('/auth/onboarding', payload);
      
      // Update local storage so the app knows onboarding is complete
      const user = await getUser();
      if (user) {
        user.hasCompletedOnboarding = true;
        await saveUser(user);
      }

      // Trigger AI workout generation!
      try {
        await api.post('/workouts/generate');
      } catch (aiError) {
        console.error('Error generating AI plan:', aiError);
      }

      // Navigate to the main app dashboard since onboarding is fully complete!
      router.replace('/(customers)/(tabs)');
    } catch (error) {
      console.error('Error submitting onboarding:', error);
      // You could add an alert here
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-16 flex-1">
        
        {/* Progress Bar */}
        <View className="flex-row items-center mb-10">
          <View className="flex-1 h-1.5 bg-gray-300 rounded-full relative">
            <View className="absolute left-0 top-0 bottom-0 w-full bg-[#990F02] rounded-full" />
          </View>
        </View>

        {/* Title */}
        <View className="items-center mb-4">
          <Text className="text-3xl font-bold text-[#990F02] mb-3 text-center tracking-tight">
            What's your target?
          </Text>
        </View>

        {/* Subtitle */}
        <View className="items-center mb-8">
          <Text className="text-gray-500 text-center text-base px-2">
            Select the body areas you want to prioritize in your training plan.
          </Text>
        </View>

        {/* Areas Grid */}
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="flex-row flex-wrap justify-between">
            {targetOptions.map((area) => {
              const isSelected = selected.includes(area);
              return (
                <TouchableOpacity
                  key={area}
                  activeOpacity={0.8}
                  onPress={() => toggleSelection(area)}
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
                    {area}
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
            disabled={isSubmitting}
            className="w-14 h-14 bg-[#A3A3A3] rounded-full items-center justify-center mr-auto"
            style={{ opacity: isSubmitting ? 0.5 : 1 }}
          >
            <Ionicons name="arrow-back" size={28} color="white" />
          </TouchableOpacity>

          <TouchableOpacity 
            onPress={handleFinish}
            disabled={isSubmitting}
            className="bg-[#990F02] rounded-full h-14 px-8 flex-row items-center justify-center"
            style={{ opacity: isSubmitting ? 0.5 : 1 }}
          >
            {isSubmitting ? (
              <ActivityIndicator color="white" />
            ) : (
              <>
                <Text className="text-white font-bold text-xl mr-2">Finish</Text>
                <Ionicons name="checkmark" size={24} color="white" />
              </>
            )}
          </TouchableOpacity>
        </View>

      </View>
    </SafeAreaView>
  );
}
