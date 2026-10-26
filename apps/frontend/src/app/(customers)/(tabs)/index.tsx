import React from 'react';
import { ScrollView, View, Text, TouchableOpacity, Image, StatusBar, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useDashboard } from '../../../hooks/useDashboard';
import { WeeklyBurnChart } from '../../../components/customers/WeeklyBurnChart';
import { NextSessionCard } from '../../../components/customers/NextSessionCard';
import { UpcomingExerciseList } from '../../../components/customers/UpcomingExerciseList';
import { RecommendedWorkoutList } from '../../../components/customers/RecommendedWorkoutList';

export default function DashboardScreen() {
  const router = useRouter();
  const { data, isLoading, error, reload } = useDashboard();

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Top Header Bar: Centered FitSense Logo & Notification */}
      <View className="relative flex-row justify-between items-center px-6 pt-3 pb-3 bg-[#F8FAFC]">
        {/* Left balance spacer matching notification button width */}
        <View className="w-11 h-11" />

        {/* Centered FitSense Logo */}
        <View className="absolute left-0 right-0 items-center justify-center pointer-events-none">
          <Image
            source={require('../../../../assets/images/logo-fitsense.png')}
            style={{ width: 135, height: 32 }}
            resizeMode="contain"
            accessibilityLabel="FitSense"
          />
        </View>

        {/* Right Notification Button */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => Alert.alert('Notifications', 'Notifications are coming soon.')}
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          className="w-11 h-11 bg-white rounded-2xl border border-slate-100 shadow-sm items-center justify-center relative z-10"
        >
          <Ionicons name="notifications-outline" size={20} color="#0F172A" />
          <View className="absolute top-2.5 right-2.5 w-2 h-2 bg-[#E61E4D] rounded-full border border-white" />
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1 px-6 pt-2"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 110 }}
      >
        {error && !isLoading ? (
          <View className="bg-white rounded-2xl border border-slate-200 p-5 mb-6">
            <Text className="text-slate-900 font-extrabold text-base mb-1">
              Couldn't load your plan
            </Text>
            <Text className="text-slate-600 text-sm leading-5 mb-4">
              Check that you're online and the FitSense server is running, then try again.
            </Text>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={reload}
              accessibilityRole="button"
              className="self-start bg-slate-900 rounded-xl px-4 py-3"
            >
              <Text className="text-white font-bold text-sm">Try again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Section Header: OVERVIEW & METRICS */}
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
              totalBurn={data?.totalWeeklyBurn ?? 0}
              percentage={data?.weeklyBurnPercentage ?? null}
              chartData={data?.weeklyBurnChart || []}
              isLoading={isLoading}
            />

            {/* 2. Today's Target Card */}
            <NextSessionCard session={data?.nextSession} isLoading={isLoading} />

            {/* 3. Today's Exercises */}
            <UpcomingExerciseList 
              exercises={data?.upcomingExercises} 
              isLoading={isLoading} 
              isRestDay={data?.nextSession?.isRestDay}
            />

            {/* 4. Recommended Workouts / Exercises */}
            <RecommendedWorkoutList workouts={data?.recommendedWorkouts} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
