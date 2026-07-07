import React from 'react';
import { View, Text, ImageBackground, ScrollView, TouchableOpacity } from 'react-native';
import { RecommendedWorkout } from '../../types/dashboard';
import { getWorkoutImage } from '../../utils/exerciseImages';

interface Props {
  workouts: RecommendedWorkout[];
}

export const RecommendedWorkoutList: React.FC<Props> = ({ workouts }) => {
  return (
    <View className="mb-10">
      <View className="flex-row justify-between items-end mb-4 px-1">
        <Text className="text-gray-900 text-lg font-bold">Recommended for you</Text>
        <TouchableOpacity>
          <Text className="text-[#990F02] text-xs font-bold">View All</Text>
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="overflow-visible">
        {workouts.map((workout, index) => (
          <TouchableOpacity 
            key={workout.id} 
            activeOpacity={0.8}
            className={`w-64 mr-4 ${index === 0 ? 'ml-1' : ''}`}
          >
            <View className="w-full h-36 rounded-2xl overflow-hidden mb-3 bg-gray-200">
              <ImageBackground 
                source={{ uri: workout.imageUrl || getWorkoutImage(workout.title) }} 
                className="w-full h-full justify-end p-3"
                imageStyle={{ borderRadius: 16 }}
              >
                {/* Dark Gradient Overlay (Approximated with solid semi-transparent view) */}
                <View className="absolute inset-0 bg-black/30" />
                
                <View className="flex-row relative z-10">
                  <View className="bg-[#990F02] px-2 py-1 rounded border border-red-800 mr-2">
                    <Text className="text-white text-[8px] font-bold tracking-widest">{workout.level}</Text>
                  </View>
                  <View className="bg-black/50 px-2 py-1 rounded border border-gray-600">
                    <Text className="text-white text-[8px] font-bold tracking-widest">{workout.durationMins} MIN</Text>
                  </View>
                </View>
              </ImageBackground>
            </View>
            <Text className="text-gray-900 font-bold text-sm mb-1">{workout.title}</Text>
            <Text className="text-gray-500 text-[10px]" numberOfLines={1}>{workout.focus}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};
