import React, { useState } from 'react';
import { View, Text, ImageBackground, ScrollView, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { RecommendedWorkout } from '../../types/dashboard';
import { getExerciseImage, getWorkoutImage } from '../../utils/exerciseImages';

interface Props {
  workouts?: RecommendedWorkout[];
}

const DEFAULT_WORKOUTS: RecommendedWorkout[] = [
  {
    id: 'bicep_curl',
    title: 'Dumbbell Bicep Curls',
    focus: 'Biceps & Forearms',
    level: 'BEGINNER',
    durationMins: 15,
    imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=600&auto=format&fit=crop',
  },
  {
    id: 'lateral_raise',
    title: 'Dumbbell Lateral Raises',
    focus: 'Side Delts & Shoulders',
    level: 'INTERMEDIATE',
    durationMins: 15,
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?q=80&w=600&auto=format&fit=crop',
  },
  {
    id: 'bodyweight_squats',
    title: 'Bodyweight Squats',
    focus: 'Quads & Glutes',
    level: 'INTERMEDIATE',
    durationMins: 20,
    imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=600&auto=format&fit=crop',
  },
  {
    id: 'dumbbell_shoulder_press',
    title: 'Dumbbell Shoulder Press',
    focus: 'Anterior Delts & Arms',
    level: 'INTERMEDIATE',
    durationMins: 18,
    imageUrl: 'https://images.unsplash.com/photo-1574680096145-d05b474e2155?q=80&w=600&auto=format&fit=crop',
  },
];

export const RecommendedWorkoutList: React.FC<Props> = ({ workouts }) => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

  const list = workouts && workouts.length > 0 ? workouts : DEFAULT_WORKOUTS;

  // Calculate responsive card width: 72% of screen width (clamped between 260px and 320px)
  const cardWidth = Math.min(Math.max(width * 0.72, 260), 320);
  const imageHeight = Math.round(cardWidth * 0.48);

  return (
    <View className="mb-8">
      {/* Section Header */}
      <View className="flex-row justify-between items-center mb-3.5 px-1">
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-full bg-[#E61E4D] mr-2" />
          <Text className="text-slate-900 text-base font-extrabold tracking-tight">
            Recommended For You
          </Text>
        </View>

        <TouchableOpacity 
          activeOpacity={0.7}
          onPress={() => router.push('/(customers)/(tabs)/workouts')}
        >
          <Text className="text-[#E61E4D] text-xs font-black tracking-wider uppercase">
            EXPLORE ALL
          </Text>
        </TouchableOpacity>
      </View>

      {/* Horizontal Responsive Carousel */}
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false} 
        contentContainerStyle={{ paddingRight: 20, paddingLeft: 1 }}
        className="overflow-visible"
      >
        {list.map((workout, index) => {
          const hasError = imageErrors[workout.id] || false;
          const isBrokenLegacy = workout.imageUrl && workout.imageUrl.includes('1581009137042');
          
          // Use workout specific image or intelligent rotated image so each card is distinct
          const imgUrl = (!hasError && workout.imageUrl && !isBrokenLegacy)
            ? workout.imageUrl
            : getWorkoutImage(workout.title, index);

          const modelId = workout.id?.toLowerCase().includes('lateral') 
            ? 'dumbbell_lateral_raises'
            : workout.id?.toLowerCase().includes('squat')
              ? 'bodyweight_squats'
              : workout.id?.toLowerCase().includes('shoulder') || workout.title?.toLowerCase().includes('shoulder')
                ? 'dumbbell_shoulder_press'
                : workout.id?.toLowerCase().includes('deadlift') || workout.title?.toLowerCase().includes('deadlift')
                  ? 'barbell_deadlift'
                  : workout.id?.toLowerCase().includes('push') || workout.title?.toLowerCase().includes('push')
                    ? 'bodyweight_push_ups'
                    : 'dumbbell_bicep_curls';

          return (
            <TouchableOpacity
              key={workout.id}
              activeOpacity={0.88}
              onPress={() => {
                router.push({
                  pathname: '/(customers)/workout/tracker',
                  params: { 
                    id: modelId,
                    exerciseName: workout.title,
                    exerciseId: workout.id || modelId,
                    targetReps: '12',
                    targetSets: '3',
                    setIndex: '0',
                    restSecs: '60',
                  }
                });
              }}
              style={{
                width: cardWidth,
                marginRight: 14,
              }}
              className="bg-white rounded-[26px] p-3 shadow-sm border border-slate-100"
            >
              {/* Thumbnail Banner with Dark Overlay */}
              <View 
                style={{ height: imageHeight }}
                className="w-full rounded-2xl overflow-hidden mb-3 bg-slate-900 relative"
              >
                <ImageBackground
                  source={{ uri: imgUrl }}
                  className="w-full h-full justify-between p-3"
                  imageStyle={{ borderRadius: 16 }}
                  onError={() => {
                    setImageErrors(prev => ({ ...prev, [workout.id]: true }));
                  }}
                >
                  {/* Subtle Dark Gradient Overlay */}
                  <View className="absolute inset-0 bg-black/40" />

                  {/* Top Badges */}
                  <View className="flex-row justify-between items-center z-10">
                    <View className="bg-[#00F0FF] px-2.5 py-0.5 rounded-full flex-row items-center shadow-xs">
                      <Ionicons name="scan" size={10} color="#0F172A" style={{ marginRight: 3 }} />
                      <Text className="text-slate-950 text-[9px] font-black tracking-wider uppercase">
                        AI TRACK
                      </Text>
                    </View>

                    <View className="bg-black/60 px-2.5 py-0.5 rounded-full border border-white/10 flex-row items-center">
                      <Ionicons name="time" size={10} color="#CBD5E1" style={{ marginRight: 3 }} />
                      <Text className="text-slate-200 text-[9px] font-bold">
                        {workout.durationMins || 15} MIN
                      </Text>
                    </View>
                  </View>

                  {/* Bottom Level Tag */}
                  <View className="z-10 self-start bg-[#FFF1F2] px-2.5 py-0.5 rounded-lg border border-[#FECDD3]">
                    <Text className="text-[#E61E4D] font-extrabold text-[9px] uppercase tracking-wider">
                      {workout.level || 'INTERMEDIATE'}
                    </Text>
                  </View>
                </ImageBackground>
              </View>

              {/* Title & Muscle Focus */}
              <View className="px-1 pb-1">
                <Text className="text-slate-900 font-extrabold text-base mb-1" numberOfLines={1} ellipsizeMode="tail">
                  {workout.title}
                </Text>
                
                <View className="flex-row justify-between items-center mt-0.5">
                  <Text className="text-slate-400 text-xs font-semibold flex-1 mr-2" numberOfLines={1} ellipsizeMode="tail">
                    {workout.focus}
                  </Text>

                  {/* Launch button */}
                  <View className="flex-row items-center">
                    <Text className="text-[#E61E4D] font-extrabold text-xs mr-0.5">
                      START
                    </Text>
                    <Ionicons name="chevron-forward" size={12} color="#E61E4D" />
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};
