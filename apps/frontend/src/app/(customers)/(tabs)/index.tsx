import React, { useState, useEffect } from 'react';
import { ScrollView, View, Text, ActivityIndicator, TouchableOpacity, Image, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useDashboard } from '../../../hooks/useDashboard';
import { WeeklyBurnChart } from '../../../components/customers/WeeklyBurnChart';
import { NextSessionCard } from '../../../components/customers/NextSessionCard';
import { UpcomingExerciseList } from '../../../components/customers/UpcomingExerciseList';
import { RecommendedWorkoutList } from '../../../components/customers/RecommendedWorkoutList';
import { getUser } from '../../../services/auth';

export default function DashboardScreen() {
  const router = useRouter();
  const { data, isLoading } = useDashboard();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    getUser().then(setUser);
  }, []);

  const userName = user?.firstName || 'Kristine';
  const initial = (userName[0] || 'K').toUpperCase();

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Top Header Bar */}
      <View className="flex-row justify-between items-center px-6 pt-3 pb-4 bg-[#F8FAFC]">
        {/* Left: User Avatar & FitSense Image Logo */}
        <View className="flex-row items-center flex-1 pr-2">
          <TouchableOpacity 
            activeOpacity={0.85}
            onPress={() => router.push('/(customers)/(tabs)/profile')}
            className="w-12 h-12 rounded-2xl bg-[#E61E4D] items-center justify-center mr-3.5 shadow-sm shadow-red-500/25"
          >
            <Text className="text-white font-black text-xl">{initial}</Text>
          </TouchableOpacity>

          <View className="justify-center items-start">
            {/* Perfectly sized & aligned FitSense Logo */}
            <Image 
              source={require('../../../../assets/images/logo-fitsense.png')} 
              style={{ width: 120, height: 28 }}
              resizeMode="contain"
            />
            <Text className="text-slate-500 text-xs font-semibold mt-0.5">
              Hey, {userName} 👋
            </Text>
          </View>
        </View>

        {/* Right: Streak & Notification */}
        <View className="flex-row items-center space-x-2.5">
          {/* Streak Pill */}
          <View className="bg-[#FEF3C7] border border-[#FDE68A] px-3 py-1.5 rounded-full flex-row items-center shadow-2xs mr-2">
            <Text className="text-base mr-1">🔥</Text>
            <Text className="text-[#D97706] text-xs font-black">14d</Text>
          </View>

          {/* Notification Button with Red Dot */}
          <TouchableOpacity 
            activeOpacity={0.8}
            className="w-11 h-11 bg-white rounded-2xl border border-slate-100 shadow-sm items-center justify-center relative"
          >
            <Ionicons name="notifications-outline" size={20} color="#0F172A" />
            <View className="absolute top-2.5 right-2.5 w-2 h-2 bg-[#E61E4D] rounded-full border border-white" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView 
        className="flex-1 px-6 pt-2" 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 110 }}
      >
        {/* Section Header */}
        <View className="flex-row justify-between items-center mb-3 px-1">
          <Text className="text-slate-400 text-[11px] font-black tracking-widest uppercase">
            OVERVIEW & METRICS
          </Text>
          <TouchableOpacity 
            activeOpacity={0.7}
            onPress={() => router.push('/(customers)/(tabs)/history')}
            className="flex-row items-center"
          >
            <Text className="text-[#E61E4D] text-xs font-black tracking-wider uppercase mr-1">
              HISTORY
            </Text>
            <Ionicons name="arrow-forward" size={13} color="#E61E4D" />
          </TouchableOpacity>
        </View>

        {/* 1. Weekly Energy Burn Chart */}
        <WeeklyBurnChart 
          totalBurn={data?.totalWeeklyBurn || 18500} 
          percentage={data?.weeklyBurnPercentage || 6} 
          chartData={data?.weeklyBurnChart || []} 
        />

        {/* 2. Today's Target Card */}
        <NextSessionCard session={data?.nextSession} isLoading={isLoading} />

        {/* 3. Today's Exercises */}
        <UpcomingExerciseList exercises={data?.upcomingExercises} isLoading={isLoading} />

        {/* 4. Recommended Workouts / Exercises */}
        <RecommendedWorkoutList workouts={data?.recommendedWorkouts} />

      </ScrollView>
    </SafeAreaView>
  );
}
