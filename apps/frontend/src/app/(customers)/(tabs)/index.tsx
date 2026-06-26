import React from 'react';
import { ScrollView, View, Text, ActivityIndicator, SafeAreaView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useDashboard } from '../../../hooks/useDashboard';
import { WeeklyBurnChart } from '../../../components/customers/WeeklyBurnChart';
import { NextSessionCard } from '../../../components/customers/NextSessionCard';
import { UpcomingExerciseList } from '../../../components/customers/UpcomingExerciseList';
import { RecommendedWorkoutList } from '../../../components/customers/RecommendedWorkoutList';

export default function DashboardScreen() {
  const router = useRouter();
  const { data, isLoading, error } = useDashboard();

  if (isLoading) {
    return (
      <View className="flex-1 bg-[#F5F5F5] justify-center items-center">
        <ActivityIndicator size="large" color="#990F02" />
      </View>
    );
  }

  if (error || !data) {
    return (
      <View className="flex-1 bg-[#F5F5F5] justify-center items-center">
        <Text className="text-[#990F02] font-bold">{error || 'Failed to load dashboard'}</Text>
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      {/* Top Navigation Bar */}
      <View className="flex-row justify-between items-center px-6 pt-4 pb-6 bg-[#F5F5F5] z-10">
        <Text className="text-xl font-black text-[#990F02] tracking-tighter italic">FITSENSE</Text>
        <TouchableOpacity className="bg-red-100 p-2 rounded-full">
          <Ionicons name="notifications" size={20} color="#990F02" />
          <View className="absolute top-2 right-2 w-2 h-2 bg-red-600 rounded-full border border-white" />
        </TouchableOpacity>
      </View>

      <ScrollView 
        className="flex-1 px-6" 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }} // Space for absolute tab bar
      >
        <View className="flex-row justify-between items-end mb-4">
          <Text className="text-[#990F02] font-bold tracking-widest text-sm">WEEKLY DASHBOARD</Text>
          <TouchableOpacity>
            <Text className="text-gray-500 text-xs font-medium">View History</Text>
          </TouchableOpacity>
        </View>

        <WeeklyBurnChart 
          totalBurn={data.totalWeeklyBurn} 
          percentage={data.weeklyBurnPercentage} 
          chartData={data.weeklyBurnChart} 
        />

        <NextSessionCard session={data.nextSession} />

        <UpcomingExerciseList exercises={data.upcomingExercises} />

        <RecommendedWorkoutList workouts={data.recommendedWorkouts} />

      </ScrollView>
    </SafeAreaView>
  );
}
