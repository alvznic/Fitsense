import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, ScrollView, Alert, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { api } from '../../../services/api';
import { removeAuthToken, removeUser } from '../../../services/auth';

export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchProfile();
    }, [])
  );

  const fetchProfile = async () => {
    try {
      setIsLoading(true);
      const response = await api.get('/auth/profile');
      setProfile(response.data);
    } catch (err: any) {
      console.error('Error fetching profile:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { 
        text: "Log Out", 
        style: "destructive",
        onPress: async () => {
          await removeAuthToken();
          await removeUser();
          router.replace('/(auth)/login');
        }
      }
    ]);
  };

  // Determine user's active training days
  const rawDays = profile?.availableDays || profile?.trainingDays;
  const trainingDaysList: string[] = (Array.isArray(rawDays) && rawDays.length > 0)
    ? rawDays
    : ['Saturday', 'Sunday', 'Thursday'];

  // Profile data from backend or fallback
  const athlete = {
    name: profile?.firstName ? `${profile.firstName} ${profile.lastName || ''}`.trim() : 'Kristine Hilario',
    initials: profile?.firstName ? `${profile.firstName[0]}${profile.lastName?.[0] || ''}`.toUpperCase() : 'KH',
    memberSince: profile?.createdAt ? new Date(profile.createdAt).getFullYear() : '2026',
    weight: profile?.weightKg ? `${profile.weightKg} kg` : (profile?.weight ? `${profile.weight} kg` : '48 kg'),
    height: profile?.heightCm ? `${profile.heightCm} cm` : (profile?.height ? `${profile.height} cm` : '142 cm'),
    age: profile?.age ? `${profile.age} yrs` : '21 yrs',
    level: profile?.fitnessLevel ? `${profile.fitnessLevel}/5` : '3/5',
    goal: profile?.primaryGoal || profile?.goal || 'I WANNA GET BULK',
    commitment: `${trainingDaysList.length} days / week`,
    duration: profile?.workoutDuration || (profile?.sessionDuration ? `< ${profile.sessionDuration} mins` : '< 20 mins'),
    environment: profile?.environment || 'OUTDOORS',
    trainingDays: trainingDaysList,
    muscleAreas: Array.isArray(profile?.targetAreas) && profile.targetAreas.length > 0 
      ? profile.targetAreas.join(' · ') 
      : (profile?.targetMuscle || 'UPPER BODY'),
    equipment: Array.isArray(profile?.equipment) && profile.equipment.length > 0
      ? profile.equipment.join(', ')
      : (profile?.equipment || 'Bodyweight only'),
    injuries: Array.isArray(profile?.injuries) && profile.injuries.length > 0
      ? profile.injuries.join(', ')
      : (profile?.injuryProtections || 'NONE'),
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Header */}
      <View className="flex-row justify-between items-center px-6 pt-3 pb-3 bg-[#F8FAFC]">
        <View>
          <Text className="text-slate-400 text-[11px] font-black tracking-widest uppercase mb-1">
            ACCOUNT & SETTINGS
          </Text>
          <Text className="text-3xl font-black text-slate-900 tracking-tight">
            Athlete Profile
          </Text>
        </View>

        <View className="flex-row items-center space-x-2">
          {/* Edit Button */}
          <TouchableOpacity 
            activeOpacity={0.8}
            onPress={() => router.push('/profile/edit')} 
            className="bg-white border border-slate-200 px-3.5 py-1.5 rounded-full flex-row items-center shadow-xs mr-2"
          >
            <Ionicons name="pencil" size={13} color="#0F172A" style={{ marginRight: 4 }} />
            <Text className="text-slate-900 font-extrabold text-xs">EDIT</Text>
          </TouchableOpacity>

          {/* Logout Button */}
          <TouchableOpacity 
            activeOpacity={0.8}
            onPress={handleLogout} 
            className="w-9 h-9 rounded-full bg-[#FFF1F2] border border-[#FECDD3] items-center justify-center"
          >
            <Ionicons name="log-out-outline" size={18} color="#E61E4D" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView 
        className="flex-1 px-6" 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* 1. HERO ATHLETE CARD */}
        <View className="bg-[#11172E] rounded-[28px] p-6 my-3 relative overflow-hidden shadow-lg shadow-indigo-950/20">
          {/* Glowing background circle */}
          <View className="absolute top-0 right-0 w-44 h-44 rounded-full bg-[#E61E4D]/25 -mr-10 -mt-10" />

          {/* User Info Row */}
          <View className="flex-row items-center mb-6 z-10">
            <View className="w-16 h-16 rounded-2xl bg-[#E61E4D] items-center justify-center mr-4 shadow-sm shadow-red-500/30">
              <Text className="text-white font-black text-2xl tracking-wider">
                {athlete.initials}
              </Text>
            </View>

            <View className="flex-1">
              <Text className="text-white text-xl font-black tracking-tight">
                {athlete.name}
              </Text>
              <Text className="text-slate-300 text-xs font-medium mt-0.5 mb-1.5">
                FitSense Member
              </Text>

              <View className="bg-white/10 px-2.5 py-0.5 rounded-full self-start border border-white/10">
                <Text className="text-white/90 text-[10px] font-extrabold tracking-wider uppercase">
                  MEMBER SINCE {athlete.memberSince}
                </Text>
              </View>
            </View>
          </View>

          {/* Metrics Strip */}
          <View className="flex-row justify-between items-center bg-white/5 border border-white/10 rounded-2xl py-3.5 px-2 z-10">
            <View className="flex-1 items-center">
              <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider mb-0.5">
                WEIGHT
              </Text>
              <Text className="text-white font-black text-xs">
                {athlete.weight}
              </Text>
            </View>

            <View className="h-6 w-px bg-white/10" />

            <View className="flex-1 items-center">
              <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider mb-0.5">
                HEIGHT
              </Text>
              <Text className="text-white font-black text-xs">
                {athlete.height}
              </Text>
            </View>

            <View className="h-6 w-px bg-white/10" />

            <View className="flex-1 items-center">
              <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider mb-0.5">
                AGE
              </Text>
              <Text className="text-white font-black text-xs">
                {athlete.age}
              </Text>
            </View>

            <View className="h-6 w-px bg-white/10" />

            <View className="flex-1 items-center">
              <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider mb-0.5">
                LEVEL
              </Text>
              <Text className="text-[#FBBF24] font-black text-xs">
                {athlete.level}
              </Text>
            </View>
          </View>
        </View>

        {/* 2. GOAL & SCHEDULE CARD */}
        <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
          <View className="flex-row items-center mb-5">
            <View className="w-10 h-10 rounded-2xl bg-[#FFF1F2] items-center justify-center mr-3 border border-[#FECDD3]/50">
              <Text className="text-lg">🏆</Text>
            </View>
            <View>
              <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
                GOAL & SCHEDULE
              </Text>
              <Text className="text-slate-400 text-xs font-medium">
                Your current training setup
              </Text>
            </View>
          </View>

          {/* Rows */}
          <View className="space-y-4">
            <View className="flex-row justify-between items-center py-2.5 border-b border-slate-100">
              <Text className="text-slate-500 font-semibold text-xs">Primary Goal</Text>
              <View className="bg-[#FFF1F2] border border-[#FECDD3] px-3 py-1 rounded-full">
                <Text className="text-[#E61E4D] font-black text-xs uppercase">
                  {athlete.goal}
                </Text>
              </View>
            </View>

            <View className="flex-row justify-between items-center py-2.5 border-b border-slate-100">
              <Text className="text-slate-500 font-semibold text-xs">Commitment</Text>
              <Text className="text-slate-900 font-bold text-xs">{athlete.commitment}</Text>
            </View>

            <View className="flex-row justify-between items-center py-2.5 border-b border-slate-100">
              <Text className="text-slate-500 font-semibold text-xs">Session Duration</Text>
              <Text className="text-slate-900 font-bold text-xs">{athlete.duration}</Text>
            </View>

            <View className="flex-row justify-between items-center py-2.5 border-b border-slate-100">
              <Text className="text-slate-500 font-semibold text-xs">Environment</Text>
              <Text className="text-slate-900 font-bold text-xs uppercase">{athlete.environment}</Text>
            </View>

            <View className="pt-2">
              <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-2">
                TRAINING DAYS
              </Text>
              <View className="flex-row flex-wrap">
                {athlete.trainingDays.map((d: string) => (
                  <View key={d} className="bg-slate-100 rounded-xl px-3.5 py-1.5 mr-2 mb-1 border border-slate-200/50">
                    <Text className="text-slate-700 font-bold text-xs">{d}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </View>

        {/* 3. TARGET FOCUS & GEAR CARD */}
        <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
          <View className="flex-row items-center mb-5">
            <View className="w-10 h-10 rounded-2xl bg-cyan-50 items-center justify-center mr-3 border border-cyan-100">
              <Text className="text-lg">🏋️</Text>
            </View>
            <View>
              <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
                TARGET FOCUS & GEAR
              </Text>
              <Text className="text-slate-400 text-xs font-medium">
                Equipment and muscle groups
              </Text>
            </View>
          </View>

          <View className="mb-4">
            <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-2">
              TARGET MUSCLE AREAS
            </Text>
            <View className="bg-[#0F172A] px-3.5 py-2 rounded-full self-start flex-row items-center">
              <Ionicons name="flash" size={13} color="#FBBF24" style={{ marginRight: 5 }} />
              <Text className="text-white font-black text-xs uppercase tracking-wide">
                {athlete.muscleAreas}
              </Text>
            </View>
          </View>

          <View>
            <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-2">
              AVAILABLE EQUIPMENT
            </Text>
            <View className="bg-slate-100 px-3.5 py-2 rounded-full self-start">
              <Text className="text-slate-700 font-bold text-xs">
                {athlete.equipment}
              </Text>
            </View>
          </View>
        </View>

        {/* 4. SAFETY & INJURY PROTECTIONS CARD */}
        <View className="bg-[#FFF5F7] border border-[#FECDD3] rounded-[28px] p-5 mb-6 shadow-sm">
          <View className="flex-row items-center mb-2">
            <Ionicons name="shield-checkmark" size={16} color="#E61E4D" style={{ marginRight: 6 }} />
            <Text className="text-[#991B1B] text-xs font-black tracking-wider uppercase">
              SAFETY & INJURY PROTECTIONS
            </Text>
          </View>

          <View className="bg-white border border-[#FECDD3] px-3.5 py-1.5 rounded-full self-start mt-2">
            <Text className="text-[#E61E4D] font-black text-xs uppercase">
              {athlete.injuries}
            </Text>
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}
