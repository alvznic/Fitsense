import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { UpcomingExercise } from '../../types/dashboard';
import { getExerciseImage } from '../../utils/exerciseImages';
import { estimateExerciseBurn, estimateExerciseDuration } from '../../services/exerciseCalorie';

interface Props {
  exercises?: UpcomingExercise[];
  isLoading?: boolean;
  isRestDay?: boolean;
}

// Concise category and 1-line movement description
const getExerciseDetails = (title: string, rawCategory?: string) => {
  const t = title?.toLowerCase().trim() || '';

  if (t.includes('tricep') || t.includes('extension') || t.includes('dip')) {
    return {
      category: 'Triceps',
      description: 'Elbow extension targeting the tricep long & lateral heads.',
    };
  }
  if (t.includes('push-up') && !t.includes('pike')) {
    return {
      category: 'Chest & Arms',
      description: 'Horizontal press for chest and core stability.',
    };
  }
  if (t.includes('pike')) {
    return {
      category: 'Shoulders',
      description: 'Elevated push targeting anterior and side deltoids.',
    };
  }
  if (t.includes('curl') || t.includes('bicep')) {
    return {
      category: 'Biceps',
      description: 'Strict elbow flexion focusing on bicep peak.',
    };
  }
  if (t.includes('lateral')) {
    return {
      category: 'Side Delts',
      description: 'Controlled abduction to build shoulder width.',
    };
  }
  if (t.includes('squat') || t.includes('lunge')) {
    return {
      category: 'Quads & Glutes',
      description: 'Lower-body compound movement for power and stability.',
    };
  }
  if (t.includes('calf')) {
    return {
      category: 'Calves',
      description: 'Ankle plantarflexion isolating the gastrocnemius and soleus.',
    };
  }
  if (t.includes('shrug')) {
    return {
      category: 'Upper Traps',
      description: 'Scapular elevation isolating the upper trapezius.',
    };
  }
  if (t.includes('press')) {
    return {
      category: 'Shoulders',
      description: 'Overhead vertical press for upper body power.',
    };
  }
  if (t.includes('row') || t.includes('pull')) {
    return {
      category: 'Back & Lats',
      description: 'Upper back pulling movement for posture and thickness.',
    };
  }
  if (t.includes('plank')) {
    return {
      category: 'Core',
      description: 'Isometric core hold for abdominal and spine stability.',
    };
  }
  if (t.includes('crunch') || t.includes('twist') || t.includes('ab')) {
    return {
      category: 'Abs & Core',
      description: 'Targeted core flexion for rotational and trunk strength.',
    };
  }

  let cat = rawCategory || 'Strength';
  if (cat.includes('·')) cat = cat.split('·')[0].trim();
  if (cat.length > 15) cat = cat.split(' ')[0].trim();

  return {
    category: cat,
    description: 'Targeted strength movement with controlled tempo.',
  };
};

export const UpcomingExerciseList: React.FC<Props> = ({ exercises, isLoading, isRestDay }) => {
  const router = useRouter();
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

  const openRoutine = () => router.push('/(customers)/(tabs)/workouts');

  if (isRestDay) return null;

  if (isLoading) {
    return (
      <View className="mb-6">
        <View className="flex-row justify-between items-center mb-3.5 px-1">
          <View className="flex-row items-center">
            <View className="w-2.5 h-2.5 rounded-full bg-[#E61E4D] mr-2" />
            <Text className="text-slate-900 text-base font-extrabold tracking-tight">
              Today's Exercises
            </Text>
          </View>
        </View>

        {[1, 2].map((k) => (
          <View 
            key={k} 
            className="bg-white rounded-[24px] p-4 mb-3 flex-row items-center shadow-xs border border-slate-100"
          >
            <View style={{ width: 64, height: 64, borderRadius: 16 }} className="mr-3.5 bg-slate-100" />
            <View className="flex-1 pr-2">
              <View className="w-32 h-4 bg-slate-100 rounded-md mb-2" />
              <View className="w-48 h-3 bg-slate-100 rounded-md mb-2" />
              <View className="w-16 h-4 bg-slate-100 rounded-md" />
            </View>
          </View>
        ))}
      </View>
    );
  }

  if (!exercises || exercises.length === 0) {
    return (
      <View className="mb-6">
        <View className="flex-row justify-between items-center mb-3.5 px-1">
          <View className="flex-row items-center">
            <View className="w-2.5 h-2.5 rounded-full bg-[#E61E4D] mr-2" />
            <Text className="text-slate-900 text-base font-extrabold tracking-tight">
              Today's Exercises
            </Text>
          </View>

          <TouchableOpacity activeOpacity={0.7} onPress={openRoutine}>
            <Text className="text-[#E61E4D] text-xs font-black tracking-wider uppercase">
              Schedule →
            </Text>
          </TouchableOpacity>
        </View>

        <View className="bg-white rounded-2xl p-4 border border-slate-100 flex-row items-center justify-between shadow-xs">
          <View className="flex-row items-center flex-1 pr-3">
            <View className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 items-center justify-center mr-3">
              <Text className="text-lg">🧘</Text>
            </View>
            <View className="flex-1">
              <Text className="text-slate-900 font-extrabold text-sm">Active Recovery</Text>
              <Text className="text-slate-400 text-xs">No training scheduled for today</Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={openRoutine}
            className="bg-slate-900 px-3.5 py-2 rounded-full"
          >
            <Text className="text-white text-xs font-bold">View Routine</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View className="mb-6">
      {/* Section Header */}
      <View className="flex-row justify-between items-center mb-3.5 px-1">
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-full bg-[#E61E4D] mr-2" />
          <Text className="text-slate-900 text-base font-extrabold tracking-tight">
            Today's Exercises
          </Text>
          <View className="ml-2 bg-[#FFF1F2] px-2 py-0.5 rounded-full border border-[#FECDD3]">
            <Text className="text-[#E61E4D] text-[11px] font-black">{exercises.length}</Text>
          </View>
        </View>

        <TouchableOpacity 
          activeOpacity={0.7}
          onPress={openRoutine}
          className="flex-row items-center"
        >
          <Text className="text-[#E61E4D] text-xs font-black tracking-wider uppercase mr-0.5">
            VIEW ROUTINE
          </Text>
          <Ionicons name="chevron-forward" size={12} color="#E61E4D" />
        </TouchableOpacity>
      </View>

      {/* Exercise Cards */}
      {exercises.map((exercise) => {
        const details = getExerciseDetails(exercise.title, exercise.category);
        const hasError = imageErrors[exercise.id] || false;
        const isBrokenLegacy = exercise.imageUrl?.includes('1581009137042');

        const imageUri = (!hasError && exercise.imageUrl && !isBrokenLegacy)
          ? exercise.imageUrl
          : getExerciseImage(exercise.title);

        return (
          <TouchableOpacity 
            key={exercise.id}
            activeOpacity={0.8}
            onPress={openRoutine}
            className="bg-white rounded-[24px] p-4 mb-3 flex-row items-center shadow-sm border border-slate-100"
          >
            {/* Exercise Thumbnail with explicit size and expo-image */}
            <View 
              style={{ width: 64, height: 64, borderRadius: 16 }}
              className="overflow-hidden bg-slate-100 mr-3.5 border border-slate-200/50"
            >
              <Image 
                source={{ uri: imageUri }} 
                style={{ width: 64, height: 64, borderRadius: 16 }}
                contentFit="cover"
                transition={200}
                cachePolicy="memory-disk"
                onError={() => {
                  setImageErrors(prev => ({ ...prev, [exercise.id]: true }));
                }}
              />
            </View>

            {/* Exercise Info */}
            <View className="flex-1 pr-2">
              <Text className="text-slate-900 font-extrabold text-base mb-0.5" numberOfLines={1}>
                {exercise.title}
              </Text>
              
              {/* Short 1-line description */}
              <Text className="text-slate-500 text-xs leading-4 mb-2" numberOfLines={1}>
                {details.description}
              </Text>
              
              {/* Category & Target Weight Pills */}
              <View className="flex-row items-center flex-wrap" style={{ gap: 6 }}>
                <View className="bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-0.5 rounded-lg">
                  <Text className="text-[#E61E4D] text-[10px] font-extrabold tracking-wide uppercase">
                    {details.category}
                  </Text>
                </View>
                {/* Real Calorie Burn */}
                <View className="bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-lg flex-row items-center">
                  <Ionicons name="flame" size={10} color="#EA580C" style={{ marginRight: 2.5 }} />
                  <Text className="text-orange-700 text-[10px] font-extrabold">
                    ~{estimateExerciseBurn(exercise.title, exercise.sets, exercise.reps).totalKcal} kcal
                  </Text>
                </View>
                {/* Estimated Completion Time */}
                <View className="bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-lg flex-row items-center">
                  <Ionicons name="time-outline" size={10} color="#2563EB" style={{ marginRight: 2.5 }} />
                  <Text className="text-blue-700 text-[10px] font-extrabold">
                    ~{exercise.estimatedDurationMins ? `${exercise.estimatedDurationMins} mins` : estimateExerciseDuration(exercise.title, exercise.sets, exercise.reps, exercise.restSecs || 60).formattedText}
                  </Text>
                </View>
                {!!exercise.weight && (
                  <View className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-lg flex-row items-center">
                    <Ionicons name="barbell-outline" size={11} color="#64748B" style={{ marginRight: 3 }} />
                    <Text className="text-slate-600 text-[10px] font-black tracking-wide">
                      {exercise.weight}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* Sets & Reps Pill Badge */}
            <View className="items-center justify-center pl-1">
              <View className="bg-[#FFF1F2] border border-[#FECDD3] px-3 py-1.5 rounded-xl">
                <Text className="text-[#E61E4D] font-black text-xs">
                  {exercise.sets} × {exercise.reps}
                </Text>
              </View>
              <Text className="text-slate-400 text-[9px] font-bold tracking-wider mt-1 uppercase">
                sets / reps
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};
