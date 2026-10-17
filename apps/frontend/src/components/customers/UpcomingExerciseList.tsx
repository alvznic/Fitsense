import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { UpcomingExercise } from '../../types/dashboard';
import { getExerciseImage } from '../../utils/exerciseImages';

interface Props {
  exercises?: UpcomingExercise[];
  isLoading?: boolean;
}

// Short, concise categories and clean 1-line descriptions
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

  // Shorten any raw category if too long
  let cat = rawCategory || 'Strength';
  if (cat.includes('·')) cat = cat.split('·')[0].trim();
  if (cat.length > 15) cat = cat.split(' ')[0].trim();

  return {
    category: cat,
    description: 'Targeted strength movement with controlled tempo.',
  };
};

export const UpcomingExerciseList: React.FC<Props> = ({ exercises, isLoading }) => {
  const router = useRouter();
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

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
            <View className="w-16 h-16 rounded-2xl mr-3.5 bg-slate-100" />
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

          <TouchableOpacity 
            activeOpacity={0.7}
            onPress={() => router.push('/(customers)/(tabs)/workouts')}
          >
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
            onPress={() => router.push('/(customers)/(tabs)/workouts')}
            className="bg-slate-900 px-3.5 py-2 rounded-full"
          >
            <Text className="text-white text-xs font-bold">View Routine</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const list = exercises;

  return (
    <View className="mb-6">
      {/* Section Header */}
      <View className="flex-row justify-between items-center mb-3.5 px-1">
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-full bg-[#E61E4D] mr-2" />
          <Text className="text-slate-900 text-base font-extrabold tracking-tight">
            Today's Exercises
          </Text>
        </View>

        <TouchableOpacity 
          activeOpacity={0.7}
          onPress={() => router.push('/(customers)/(tabs)/workouts')}
        >
          <Text className="text-[#E61E4D] text-xs font-black tracking-wider uppercase">
            VIEW ROUTINE
          </Text>
        </TouchableOpacity>
      </View>

      {/* Exercise Cards */}
      {list.map((exercise) => {
        const details = getExerciseDetails(exercise.title, exercise.category);
        const hasError = imageErrors[exercise.id] || false;
        
        // Ensure clean, valid image URL (filtering out any legacy 404 IDs)
        const isBrokenLegacy = exercise.imageUrl && (
          exercise.imageUrl.includes('1581009137042') || 
          exercise.imageUrl.includes('1581009137')
        );

        const imageUri = (!hasError && exercise.imageUrl && !isBrokenLegacy)
          ? exercise.imageUrl
          : getExerciseImage(exercise.title);

        return (
          <TouchableOpacity 
            key={exercise.id}
            activeOpacity={0.8}
            onPress={() => router.push('/(customers)/(tabs)/workouts')}
            className="bg-white rounded-[24px] p-4 mb-3 flex-row items-center shadow-sm border border-slate-100"
          >
            {/* Exercise Thumbnail */}
            <Image 
              source={{ uri: imageUri }} 
              className="w-16 h-16 rounded-2xl mr-3.5 bg-slate-100"
              resizeMode="cover"
              onError={() => {
                setImageErrors(prev => ({ ...prev, [exercise.id]: true }));
              }}
            />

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
              <View className="flex-row items-center flex-wrap gap-1.5 mt-0.5">
                <View className="bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-0.5 rounded-lg">
                  <Text className="text-[#E61E4D] text-[10px] font-extrabold tracking-wide uppercase">
                    {details.category}
                  </Text>
                </View>
                {!!exercise.weight && (
                  <View className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-lg">
                    <Text className="text-slate-600 text-[10px] font-black tracking-wide">
                      {exercise.weight}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* Sets & Reps Pill Badge */}
            <View className="items-center justify-center pl-1">
              <View className="bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-1 rounded-xl">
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
