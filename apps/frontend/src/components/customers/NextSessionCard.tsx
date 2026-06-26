import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NextSession } from '../../types/dashboard';

interface Props {
  session: NextSession;
}

export const NextSessionCard: React.FC<Props> = ({ session }) => {
  return (
    <View className="bg-black rounded-3xl p-5 mb-8 relative overflow-hidden">
      {/* Decorative gradient effect (Approximated with absolute views for tailwind) */}
      <View className="absolute top-0 right-0 w-48 h-48 bg-[#990F02] opacity-30 rounded-full blur-3xl -mr-10 -mt-10" />

      {/* Header */}
      <View className="flex-row justify-between items-center mb-4">
        <View className="bg-[#990F02] px-3 py-1 rounded-full">
          <Text className="text-white text-[10px] font-bold tracking-widest">NEXT SESSION</Text>
        </View>
        <View className="flex-row items-center">
          <Ionicons name="time-outline" size={14} color="#A3A3A3" />
          <Text className="text-gray-300 text-xs font-medium ml-1">{session.durationMins} mins</Text>
        </View>
      </View>

      {/* Title */}
      <Text className="text-white text-xl font-bold mb-6">{session.title}</Text>

      {/* Details Grid */}
      <View className="flex-row mb-6">
        <View className="mr-8">
          <Text className="text-gray-400 text-[10px] uppercase tracking-wider mb-1">Focus</Text>
          <Text className="text-white font-medium">{session.focus}</Text>
        </View>
        <View className="border-l border-gray-700 pl-8">
          <Text className="text-gray-400 text-[10px] uppercase tracking-wider mb-1">Intensity</Text>
          <Text className="text-white font-medium">{session.intensity}</Text>
        </View>
      </View>

      {/* Action Button */}
      <TouchableOpacity 
        activeOpacity={0.8}
        className="bg-[#990F02] rounded-xl py-4 flex-row items-center justify-center"
      >
        <Text className="text-white font-bold text-sm mr-2">Start Workout</Text>
        <Ionicons name="chevron-forward" size={16} color="white" />
      </TouchableOpacity>
    </View>
  );
};
