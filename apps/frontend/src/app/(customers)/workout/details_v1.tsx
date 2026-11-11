import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ImageBackground, Image, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getWorkoutPlanById } from '../../../services/customers.service';

export default function WorkoutDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [plan, setPlan] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchPlan = async () => {
      try {
        setIsLoading(true);
        if (id !== 'no-session') {
            const data = await getWorkoutPlanById(id);
            setPlan(data);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchPlan();
  }, [id]);

  if (isLoading) {
    return (
      <View className="flex-1 bg-[#F5F5F5] justify-center items-center">
        <ActivityIndicator size="large" color="#990F02" />
      </View>
    );
  }

  if (!plan) {
    return (
      <View className="flex-1 bg-[#F5F5F5] justify-center items-center px-6">
        <Text className="text-gray-500 font-bold text-center">No workout plan found.</Text>
        <TouchableOpacity onPress={() => router.back()} className="mt-4 bg-[#990F02] px-6 py-3 rounded-full">
          <Text className="text-white font-bold">Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Calculate total duration (assuming 1 minute per set as rough estimate if not provided)
  const totalDuration = plan.exercises.reduce((acc: number, curr: any) => acc + (curr.durationSecs || curr.sets * 60) + (curr.restSecs || 0), 0) / 60;
  
  // Use a nice placeholder image based on the goal
  const heroImage = 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=600&auto=format&fit=crop';

  return (
    <View className="flex-1 bg-[#F5F5F5]">
      {/* Header Bar */}
      <View className="flex-row items-center justify-between px-4 pt-12 pb-4 bg-[#F5F5F5] z-10">
        <TouchableOpacity onPress={() => router.back()} className="p-2">
          <Ionicons name="arrow-back" size={24} color="#000" />
        </TouchableOpacity>
        <Text className="text-[#990F02] font-black tracking-widest text-sm">WORKOUT DETAILS</Text>
        <TouchableOpacity className="p-2">
          <Ionicons name="ellipsis-vertical" size={20} color="#666" />
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        
        {/* Hero Image Section */}
        <ImageBackground 
          source={{ uri: heroImage }} 
          className="w-full h-64 justify-end"
          imageStyle={{ resizeMode: 'cover' }}
        >
          {/* Dark Gradient Overlay */}
          <View className="absolute inset-0 bg-black/40" />
          
          <View className="p-6">
            <View className="flex-row mb-3">
              <View className="bg-[#990F02] px-3 py-1 rounded-full mr-2">
                <Text className="text-white text-xs font-bold tracking-wider">ADVANCED</Text>
              </View>
              <View className="bg-white/30 px-3 py-1 rounded-full">
                <Text className="text-white text-xs font-bold tracking-wider">{plan.day?.toUpperCase() || 'STRENGTH'}</Text>
              </View>
            </View>
            
            <Text className="text-white text-3xl font-black uppercase mb-4 w-3/4">{plan.name}</Text>
            
            <View className="flex-row items-center border-t border-white/20 pt-4">
              <View className="flex-row items-center mr-8">
                <Ionicons name="time" size={18} color="#990F02" />
                <View className="ml-2">
                  <Text className="text-white/70 text-[10px] font-bold tracking-wider">DURATION</Text>
                  <Text className="text-white text-xs font-bold">{Math.round(totalDuration)} MIN</Text>
                </View>
              </View>
              <View className="flex-row items-center">
                <Ionicons name="flame" size={18} color="#990F02" />
                <View className="ml-2">
                  <Text className="text-white/70 text-[10px] font-bold tracking-wider">CALORIES</Text>
                  <Text className="text-white text-xs font-bold">{Math.round(totalDuration * 8)} KCAL</Text>
                </View>
              </View>
            </View>
          </View>
        </ImageBackground>

        {/* Content Section */}
        <View className="p-6">
          <Text className="text-gray-900 font-black text-lg mb-2">OVERVIEW</Text>
          <Text className="text-gray-500 text-sm leading-6 mb-8">
            {plan.description || "A highly focused AI-generated routine specifically designed to help you reach your goals. Follow the sets and reps carefully for maximum results."}
          </Text>

          <View className="flex-row justify-between items-end mb-4">
            <Text className="text-gray-900 font-black text-lg">WORKOUT PLAN</Text>
            <Text className="text-gray-500 font-bold text-xs">{plan.exercises.length} EXERCISES</Text>
          </View>

          {/* Exercises List */}
          {plan.exercises.map((exercise: any, index: number) => (
            <View key={exercise.id} className="bg-white rounded-2xl p-4 mb-3 flex-row items-center shadow-sm border border-gray-100">
              {/* Exercise Image Placeholder */}
              <View className="w-16 h-16 bg-gray-200 rounded-xl overflow-hidden mr-4">
                <Image 
                  source={{ uri: `https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=150&auto=format&fit=crop&sig=${index}` }} 
                  className="w-full h-full"
                />
              </View>
              
              <View className="flex-1">
                <Text className="text-gray-900 font-bold text-base mb-1">{exercise.name}</Text>
                <View className="flex-row items-center justify-between">
                  <View className="bg-red-50 px-2 py-1 rounded border border-red-100">
                    <Text className="text-[#990F02] text-[10px] font-black uppercase">
                      {exercise.notes?.substring(0, 12) || 'TARGET'}
                    </Text>
                  </View>
                  <Text className="text-gray-500 text-xs font-medium">
                    {exercise.sets} Sets x {exercise.reps || exercise.durationSecs} {exercise.reps ? 'Reps' : 'Secs'}
                  </Text>
                </View>
              </View>

              <TouchableOpacity className="ml-3 bg-gray-100 p-2 rounded-full">
                <Ionicons name="play" size={16} color="#9ca3af" />
              </TouchableOpacity>
            </View>
          ))}
        </View>

      </ScrollView>

      {/* Sticky Bottom Button */}
      <View className="absolute bottom-0 left-0 right-0 bg-[#F5F5F5] pt-4 pb-8 px-6 border-t border-gray-200">
        <TouchableOpacity 
          className="bg-[#990F02] py-4 rounded-xl flex-row justify-center items-center"
          onPress={() => {
             const firstEx = plan.exercises?.[0];
             const rawName = firstEx?.name || 'Workout';
             const modelId = rawName.toLowerCase().includes('lateral') 
               ? 'dumbbell_lateral_raises' 
               : rawName.toLowerCase().includes('squat') 
                 ? 'bodyweight_squats' 
                 : rawName.toLowerCase().includes('shoulder') 
                   ? 'dumbbell_shoulder_press' 
                   : rawName.toLowerCase().includes('deadlift')
                     ? 'barbell_deadlift'
                     : rawName.toLowerCase().includes('push') 
                       ? 'bodyweight_push_ups' 
                       : rawName.toLowerCase().includes('shrug')
                         ? 'dumbbell_shrugs'
                         : rawName.toLowerCase().includes('calf')
                           ? 'bodyweight_calf_raises'
                           : 'dumbbell_bicep_curls';

             router.push({ 
               pathname: '/(customers)/workout/tracker', 
               params: { 
                 id: modelId,
                 exerciseId: String(firstEx?.id || '1'),
                 exerciseName: rawName,
                 targetReps: String(firstEx?.reps || 12),
                 targetSets: String(firstEx?.sets || 4),
                 setIndex: '0',
                 planId: String(plan.id),
                 planName: plan.title,
                  restSecs: String(firstEx?.restSecs || firstEx?.restTime || 60),
                 showGuide: '1',
               } 
             });
          }}
        >
          <Ionicons name="play" size={24} color="white" className="mr-2" />
          <Text className="text-white font-bold text-lg ml-2">Start Workout</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
