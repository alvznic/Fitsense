import React from 'react';
import { View, Text, Image, TouchableOpacity } from 'react-native';
import { UpcomingExercise } from '../../types/dashboard';
import { getExerciseImage } from '../../utils/exerciseImages';

interface Props {
  exercises: UpcomingExercise[];
}

export const UpcomingExerciseList: React.FC<Props> = ({ exercises }) => {
  return (
    <View className="mb-8">
      <View className="flex-row justify-between items-end mb-4 px-1">
        <Text className="text-gray-900 text-lg font-bold">Upcoming Exercises</Text>
        <TouchableOpacity>
          <Text className="text-[#990F02] text-xs font-bold">View All</Text>
        </TouchableOpacity>
      </View>

      {exercises.map((exercise) => (
        <TouchableOpacity 
          key={exercise.id}
          activeOpacity={0.7}
          className="bg-white rounded-2xl p-3 mb-3 flex-row items-center shadow-sm"
        >
          <Image 
            source={{ uri: exercise.imageUrl || getExerciseImage(exercise.title) }} 
            className="w-16 h-16 rounded-xl mr-4 bg-gray-200"
          />
          <View className="flex-1">
            <Text className="text-gray-900 font-bold text-base mb-1">{exercise.title}</Text>
            <View className="bg-gray-100 self-start px-2 py-1 rounded-md">
              <Text className="text-gray-500 text-[10px] font-medium">{exercise.category}</Text>
            </View>
          </View>
          <View className="items-end">
            <Text className="text-[#990F02] font-black text-sm">
              {exercise.sets} <Text className="text-[#990F02] text-xs">x</Text> {exercise.reps}
            </Text>
            <Text className="text-gray-400 text-[8px] tracking-widest font-bold mt-1">SETS/REPS</Text>
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
};
