import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { NextSession } from '../../types/dashboard';

interface Props {
  session?: NextSession;
  isLoading?: boolean;
}

export const NextSessionCard: React.FC<Props> = ({ session, isLoading }) => {
  const router = useRouter();

  if (isLoading) {
    return (
      <View 
        className="bg-[#11162B] rounded-[28px] p-6 mb-6 relative overflow-hidden shadow-lg shadow-indigo-950/20"
        style={{ minHeight: 220 }}
      >
        <View className="flex-row justify-between items-center mb-4">
          <View className="w-24 h-6 rounded-full bg-white/10" />
          <View className="w-16 h-6 rounded-full bg-white/10" />
        </View>
        <View className="w-3/4 h-7 rounded-xl bg-white/10 mb-5" />
        <View className="bg-white/5 rounded-2xl p-4 mb-5 h-16" />
        <View className="w-full h-12 rounded-2xl bg-white/10" />
      </View>
    );
  }

  const isRestDay = session?.id === 'no-session' || session?.title?.toLowerCase().includes('rest');

  const title = session?.title || (isRestDay ? 'Rest & Recovery Day' : 'Workout Routine');
  const duration = session?.durationMins || (isRestDay ? 0 : 45);
  const focus = session?.focus || (isRestDay ? 'Muscles rebuild during rest. Focus on hydration and sleep.' : 'AI Personalized Training Session');
  const intensity = session?.intensity || (isRestDay ? 'Low' : 'Medium');

  return (
    <View 
      className="bg-[#11162B] rounded-[28px] p-6 mb-6 relative overflow-hidden shadow-lg shadow-indigo-950/20"
      style={{
        backgroundColor: '#11162B',
      }}
    >
      {/* Decorative Radial Glows in Background */}
      <View 
        className="absolute -top-10 -right-10 w-44 h-44 rounded-full bg-[#E61E4D]/25"
        style={{ transform: [{ scale: 1.2 }] }}
      />
      <View className="absolute -bottom-10 -left-10 w-40 h-40 rounded-full bg-indigo-600/20" />

      {/* Top Badge Row */}
      <View className="flex-row justify-between items-center mb-4 z-10">
        <View className={`px-3.5 py-1.5 rounded-full flex-row items-center shadow-sm ${isRestDay ? 'bg-amber-500/20 border border-amber-500/30' : 'bg-[#FF2E63]'}`}>
          <Ionicons name={isRestDay ? "moon" : "sparkles"} size={12} color={isRestDay ? "#FBBF24" : "#FFFFFF"} style={{ marginRight: 4 }} />
          <Text className={`text-[10px] font-black tracking-wider uppercase ${isRestDay ? 'text-amber-300' : 'text-white'}`}>
            {isRestDay ? "RECOVERY DAY" : "TODAY'S TARGET"}
          </Text>
        </View>

        {!isRestDay && duration > 0 ? (
          <View className="bg-white/10 px-3 py-1.5 rounded-full flex-row items-center border border-white/10">
            <Ionicons name="time" size={13} color="#CBD5E1" style={{ marginRight: 4 }} />
            <Text className="text-slate-200 text-xs font-bold">
              {duration} mins
            </Text>
          </View>
        ) : (
          <View className="bg-white/10 px-3 py-1.5 rounded-full flex-row items-center border border-white/10">
            <Ionicons name="leaf-outline" size={13} color="#CBD5E1" style={{ marginRight: 4 }} />
            <Text className="text-slate-200 text-xs font-bold">
              Rest & Hydrate
            </Text>
          </View>
        )}
      </View>

      {/* Headline Title */}
      <Text className="text-white text-2xl font-black mb-5 tracking-tight leading-7 z-10">
        {title}
      </Text>

      {/* Sub-Card Box */}
      <View className="bg-white/5 border border-white/10 rounded-2xl p-4 flex-row mb-6 z-10">
        <View className="flex-1 pr-3">
          <Text className="text-slate-400 text-[10px] font-extrabold uppercase tracking-wider mb-1">
            {isRestDay ? "RECOVERY FOCUS" : "FOCUS AREA"}
          </Text>
          <Text className="text-slate-200 text-xs font-medium leading-4" numberOfLines={2}>
            {focus}
          </Text>
        </View>

        <View className="border-l border-white/10 pl-4 justify-center">
          <Text className="text-slate-400 text-[10px] font-extrabold uppercase tracking-wider mb-1">
            INTENSITY
          </Text>
          <View className="flex-row items-center">
            <Ionicons name="flash" size={13} color="#FBBF24" style={{ marginRight: 3 }} />
            <Text className="text-[#FBBF24] text-xs font-black">
              {intensity}
            </Text>
          </View>
        </View>
      </View>

      {/* Giant CTA Button */}
      <TouchableOpacity 
        activeOpacity={0.88}
        onPress={() => router.push('/(customers)/(tabs)/workouts')}
        className={`rounded-2xl py-4 flex-row items-center justify-center shadow-lg z-10 ${isRestDay ? 'bg-slate-800 border border-slate-700 shadow-black/40' : 'bg-[#E61E4D] shadow-red-500/30'}`}
        style={{
          backgroundColor: isRestDay ? '#1E293B' : '#E61E4D',
        }}
      >
        <Ionicons name={isRestDay ? "calendar" : "play"} size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
        <Text className="text-white font-black text-sm tracking-wider uppercase mr-1">
          {isRestDay ? "VIEW WEEKLY SCHEDULE" : "START SESSION NOW"}
        </Text>
        <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
};
