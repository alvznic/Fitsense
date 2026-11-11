import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, LayoutAnimation, UIManager, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getWorkoutPlanById } from '../../../services/customers.service';
import { resolveExerciseWeight } from '../../../services/exerciseWeight';

// Enable layout animation for Android
if (Platform.OS === 'android') {
  if (UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }
}

export default function WorkoutDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [plan, setPlan] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Track expanded state for each exercise by its index
  const [expandedIndex, setExpandedIndex] = useState<number>(0); // First one expanded by default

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
      <View className="flex-1 bg-[#0a0a0a] justify-center items-center">
        <ActivityIndicator size="large" color="#cfff04" />
      </View>
    );
  }

  if (!plan) {
    return (
      <View className="flex-1 bg-[#0a0a0a] justify-center items-center px-6">
        <Text className="text-gray-500 font-bold text-center">No workout plan found.</Text>
        <TouchableOpacity onPress={() => router.back()} className="mt-4 bg-[#cfff04] px-6 py-3 rounded-full">
          <Text className="text-black font-bold">Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const toggleExpand = (index: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedIndex(expandedIndex === index ? -1 : index);
  };

  const totalExercises = plan.exercises.length;
  const totalSets = plan.exercises.reduce((acc: number, curr: any) => acc + curr.sets, 0);
  const totalDuration = plan.exercises.reduce((acc: number, curr: any) => acc + (curr.durationSecs || curr.sets * 60) + (curr.restSecs || 0), 0) / 60;
  
  return (
    <View className="flex-1 bg-[#0a0a0a]">
      {/* Top Header */}
      <View className="flex-row items-center justify-between px-6 pt-16 pb-4 z-10">
        <View>
          <Text className="text-gray-400 text-[10px] font-bold tracking-widest uppercase">
            {plan.day || 'TODAY'} • {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </Text>
          <Text className="text-white text-4xl font-black uppercase mt-1 tracking-tight" style={{ fontFamily: 'impact', fontWeight: '900' }}>
            {plan.name}
          </Text>
        </View>
        <View className="bg-[#1a1a1a] rounded-full px-3 py-1.5 flex-row items-center border border-white/5">
          <Ionicons name="time-outline" size={12} color="#888" />
          <Text className="text-gray-400 text-xs ml-1 font-medium">00:00</Text>
        </View>
      </View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        
        {/* Stats Row */}
        <View className="px-6 flex-row items-center mb-6">
          <View className="flex-row items-center mr-4">
            <Ionicons name="flash" size={14} color="#cfff04" />
            <Text className="text-gray-400 text-xs ml-1 font-medium">{totalExercises} exercises</Text>
          </View>
          <View className="flex-row items-center mr-4">
            <Ionicons name="flame" size={14} color="#ff8800" />
            <Text className="text-gray-400 text-xs ml-1 font-medium">{totalSets} sets total</Text>
          </View>
          <View className="flex-row items-center">
            <Ionicons name="time" size={14} color="#00c3ff" />
            <Text className="text-gray-400 text-xs ml-1 font-medium">~{Math.round(totalDuration)} min</Text>
          </View>
        </View>

        {/* Progress Bar Area */}
        <View className="px-6 mb-8">
          <View className="flex-row justify-between items-end mb-2">
            <Text className="text-gray-400 text-xs font-medium">0/{totalSets} sets</Text>
            <Text className="text-[#cfff04] text-[10px] font-black">0%</Text>
          </View>
          <View className="w-full h-1.5 bg-[#1a1a1a] rounded-full overflow-hidden border border-white/5">
            <View className="h-full bg-[#cfff04] rounded-full" style={{ width: '0%' }} />
          </View>
        </View>

        {/* Exercises Accordion List */}
        <View className="px-4">
          {plan.exercises.map((exercise: any, index: number) => {
            const isExpanded = expandedIndex === index;
            
            return (
              <View 
                key={exercise.id} 
                className="bg-[#1a1a1a] rounded-[24px] mb-3 overflow-hidden border border-white/5"
              >
                {/* Accordion Header */}
                <TouchableOpacity 
                  activeOpacity={0.8}
                  onPress={() => toggleExpand(index)}
                  className="p-5 flex-row items-center"
                >
                  <View className="w-12 h-12 rounded-2xl bg-[#0a0a0a] items-center justify-center mr-4 border border-white/5">
                    <Text className="text-gray-400 font-bold text-sm">{index + 1}</Text>
                  </View>
                  
                  <View className="flex-1">
                    <Text className="text-white font-bold text-lg mb-0.5 tracking-tight">{exercise.name}</Text>
                    <Text className="text-gray-500 text-xs">
                      0/{exercise.sets} sets • {exercise.notes || 'Target'}
                    </Text>
                  </View>

                  <View className="ml-2 w-8 h-8 items-center justify-center">
                    <Ionicons 
                      name={isExpanded ? "chevron-up" : "chevron-down"} 
                      size={20} 
                      color="#666" 
                    />
                  </View>
                </TouchableOpacity>

                {/* Accordion Body (Table) */}
                {isExpanded && (
                  <View className="px-6 pb-6 pt-2">
                    {/* Table Header */}
                    <View className="flex-row mb-4 px-2">
                      <Text className="flex-1 text-gray-500 text-[10px] font-bold tracking-wider">SET</Text>
                      <Text className="flex-1 text-gray-500 text-[10px] font-bold tracking-wider text-center">REPS</Text>
                      <Text className="flex-1 text-gray-500 text-[10px] font-bold tracking-wider text-center">WEIGHT</Text>
                      <Text className="w-10 text-gray-500 text-[10px] font-bold tracking-wider text-right">DONE</Text>
                    </View>

                    {/* Table Rows (Sets) */}
                    {Array.from({ length: exercise.sets }).map((_, setIndex) => {
                      const resolvedWeight = resolveExerciseWeight(exercise.name, exercise.targetWeight || exercise.weight);
                      return (
                        <View 
                          key={setIndex} 
                          className={`flex-row items-center px-2 py-3 ${setIndex !== exercise.sets - 1 ? 'border-b border-[#2a2a2a]' : ''}`}
                        >
                          <Text className="flex-1 text-gray-400 text-sm font-medium">
                            {(setIndex + 1).toString().padStart(2, '0')}
                          </Text>
                          <Text className="flex-1 text-white text-base font-black text-center">
                            {exercise.reps || '-'}
                          </Text>
                          <Text className="flex-1 text-[#00c3ff] text-xs font-black text-center" numberOfLines={1}>
                            {resolvedWeight}
                          </Text>
                          <View className="w-10 items-end justify-center">
                            <View className="w-6 h-6 rounded-full border-2 border-[#333] items-center justify-center">
                              {/* Checkmark goes here when done */}
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Sticky Bottom Button */}
      <View className="absolute bottom-0 left-0 right-0 pt-4 pb-8 px-6 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a] to-transparent">
        <TouchableOpacity 
          className="bg-[#cfff04] py-4 rounded-2xl flex-row justify-center items-center shadow-lg shadow-[#cfff04]/20"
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
          <Ionicons name="play" size={24} color="black" className="mr-2" />
          <Text className="text-black font-black text-lg ml-2 uppercase tracking-wide">Start Workout</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
