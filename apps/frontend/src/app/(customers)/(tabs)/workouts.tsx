import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../../services/api';
import { useCallback } from 'react';

// Color Palette (Matching Home Dashboard)
const COLORS = {
  background: '#F5F5F5',
  cardBg: '#FFFFFF',
  primary: '#990F02',
  primaryLight: '#FEE2E2', // equivalent to bg-red-100
  textMain: '#111827', // gray-900
  textSecondary: '#6B7280', // gray-500
  border: '#E5E7EB', // gray-200
};

export default function WorkoutsTabScreen() {
  const router = useRouter();
  const [plan, setPlan] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  
  const [weeklyPlans, setWeeklyPlans] = useState<any[]>([]);
  const [expandedIndex, setExpandedIndex] = useState<number>(0);
  const [expandedScheduleDay, setExpandedScheduleDay] = useState<string | null>(null);

  const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  const fetchPlans = async () => {
    try {
      setIsLoading(true);
      const response = await api.get('/workouts');
      const plans = response.data;
      if (plans && plans.length > 0) {
          setWeeklyPlans(plans);
          const todaysPlan = plans.find((p: any) => p.day === todayName);
          
          if (todaysPlan) {
              setPlan(todaysPlan);
          } else {
              setPlan({ isRestDay: true, todayName: todayName });
          }
      } else {
          setPlan(null);
          setWeeklyPlans([]);
      }
    } catch (error) {
      console.error('Error fetching plans:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchPlans();
    }, [])
  );

  const handleGenerate = async () => {
    Alert.alert(
      "Regenerate AI Plan",
      "Are you sure? This will replace your current workouts with a fresh plan based on your latest equipment.",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Regenerate", 
          style: "destructive",
          onPress: async () => {
            try {
              setIsGenerating(true);
              await api.post('/workouts/generate');
              await fetchPlans();
            } catch (e) {
              console.error("Failed to generate plan:", e);
            } finally {
              setIsGenerating(false);
            }
          }
        }
      ]
    );
  };

  const renderWeeklySchedule = () => (
    <View className="px-6 mt-4 mb-8 w-full">
      {/* Header */}
      <View className="flex-row items-center justify-between px-6 pt-4 pb-2 bg-[#F5F5F5]">
        <View>
          <Text className="text-2xl font-black text-gray-900 tracking-tight">Your AI Plan</Text>
          <Text className="text-gray-500 font-medium mt-1">Generated for your goals</Text>
        </View>
        <TouchableOpacity 
          onPress={handleGenerate}
          className="bg-white px-3 py-2 rounded-xl shadow-sm border border-gray-200 flex-row items-center"
        >
          <Ionicons name="refresh-outline" size={16} color="#990F02" />
          <Text className="text-[#990F02] font-bold text-xs ml-1">Regenerate</Text>
        </TouchableOpacity>
      </View>
      <Text style={{ color: COLORS.textMain }} className="font-bold text-lg mb-4">Your Weekly Schedule</Text>
      {DAYS_OF_WEEK.map((day) => {
        const dayPlan = weeklyPlans.find(p => p.day === day);
        const isToday = day === todayName;
        const isExpanded = expandedScheduleDay === day;

        return (
          <View key={day} className="mb-2 shadow-sm shadow-black/5">
            <TouchableOpacity 
              activeOpacity={dayPlan ? 0.7 : 1}
              onPress={() => dayPlan && setExpandedScheduleDay(isExpanded ? null : day)}
              style={{ 
                backgroundColor: isToday ? COLORS.primaryLight : COLORS.cardBg,
                borderColor: isToday ? COLORS.primary : COLORS.border,
                borderBottomLeftRadius: (isExpanded && dayPlan) ? 0 : 16,
                borderBottomRightRadius: (isExpanded && dayPlan) ? 0 : 16,
                borderBottomWidth: (isExpanded && dayPlan) ? 0 : (isToday ? 2 : 1)
              }}
              className={`flex-row items-center justify-between p-4 rounded-2xl border ${isToday ? 'border-2' : ''}`}
            >
              <View className="flex-1 mr-2">
                <Text style={{ color: isToday ? COLORS.primary : COLORS.textSecondary }} className="font-bold text-xs uppercase tracking-wider mb-1">
                  {day} {isToday ? '(Today)' : ''}
                </Text>
                <Text style={{ color: COLORS.textMain }} className="font-bold text-base" numberOfLines={1}>
                  {dayPlan ? dayPlan.name : 'Rest Day'}
                </Text>
              </View>
              <View className="flex-row items-center justify-end min-w-[40px]">
                <Ionicons 
                  name={dayPlan ? "barbell" : "cafe-outline"} 
                  size={20} 
                  color={isToday ? COLORS.primary : COLORS.textSecondary} 
                  style={{ opacity: dayPlan ? 1 : 0.5 }}
                />
                {dayPlan && (
                  <Ionicons 
                    name={isExpanded ? "chevron-up" : "chevron-down"} 
                    size={16} 
                    color={isToday ? COLORS.primary : COLORS.textSecondary} 
                    style={{ marginLeft: 6 }}
                  />
                )}
              </View>
            </TouchableOpacity>
            
            {/* Dropdown Content */}
            {isExpanded && dayPlan && (
              <View 
                style={{ backgroundColor: COLORS.cardBg, borderColor: isToday ? COLORS.primary : COLORS.border }}
                className={`px-4 py-3 border border-t-0 rounded-b-2xl ${isToday ? 'border-2 border-t-0' : ''}`}
              >
                {dayPlan.exercises?.map((ex: any, i: number) => {
                  // Determine if the exercise has an AI Tracking model
                  const nameLower = ex.name.toLowerCase();
                  let supportedModelId = null;
                  if (nameLower.includes('bicep curl')) {
                    supportedModelId = 'bicep_curl';
                  } else if (nameLower.includes('lateral raise')) {
                    supportedModelId = 'lateral_raise';
                  }

                  return (
                    <View key={i} className="flex-row items-center mb-2 justify-between">
                      <View className="flex-row items-center flex-1 pr-2">
                        <View style={{ backgroundColor: COLORS.primaryLight }} className="w-1.5 h-1.5 rounded-full mr-2" />
                        <Text style={{ color: COLORS.textSecondary }} className="text-sm font-medium flex-1" numberOfLines={1}>
                          <Text style={{ color: COLORS.textMain, fontWeight: 'bold' }}>{ex.name}</Text> • {ex.sets} sets
                        </Text>
                      </View>
                      
                      {supportedModelId && (
                        <TouchableOpacity 
                          onPress={() => router.push({ pathname: '/(customers)/workout/tracker', params: { id: supportedModelId } })}
                          className="bg-black px-3 py-1.5 rounded-full flex-row items-center shadow-sm"
                        >
                          <Ionicons name="scan-outline" size={12} color="#00F0FF" className="mr-1" />
                          <Text className="text-white text-xs font-bold tracking-wider">AI TRACK</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );

  if (isLoading) {
    return (
      <View className="flex-1 justify-center items-center" style={{ backgroundColor: COLORS.background }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!plan) {
    return (
      <View className="flex-1 justify-center items-center px-6" style={{ backgroundColor: COLORS.background }}>
        <Text style={{ color: COLORS.primary }} className="font-black text-center text-2xl mb-2">No Workout Found</Text>
        <Text style={{ color: COLORS.textSecondary }} className="text-center text-base mb-8 font-medium">You haven't generated your personalized AI workout plan yet.</Text>
        <TouchableOpacity 
            onPress={handleGenerate} 
            disabled={isGenerating}
            style={{ backgroundColor: COLORS.primary, opacity: isGenerating ? 0.7 : 1 }}
            className="px-8 py-4 rounded-full flex-row items-center shadow-sm"
        >
          {isGenerating ? <ActivityIndicator color="#FFF" className="mr-2" /> : <Ionicons name="sparkles" size={20} color="#FFF" className="mr-2" />}
          <Text className="text-white font-bold uppercase tracking-wider">
              {isGenerating ? 'Generating...' : 'Generate AI Plan'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (plan.isRestDay) {
    return (
      <ScrollView className="flex-1" style={{ backgroundColor: COLORS.background }} contentContainerStyle={{ paddingBottom: 100 }}>
        <View className="px-6 pt-16 pb-8 items-center">
          <Ionicons name="cafe" size={64} color={COLORS.textSecondary} className="mb-4" />
          <Text style={{ color: COLORS.textMain }} className="font-black text-center text-3xl mb-2 tracking-tight uppercase">Rest Day</Text>
          <Text style={{ color: COLORS.textSecondary }} className="text-center text-base mb-4 font-medium">
            Today is {plan.todayName}. Your muscles are recovering today!
          </Text>
        </View>

        {renderWeeklySchedule()}
        
        <View className="px-4">
          <TouchableOpacity 
              onPress={handleGenerate} 
              disabled={isGenerating}
              style={{ backgroundColor: COLORS.cardBg, borderColor: COLORS.border, opacity: isGenerating ? 0.7 : 1 }}
              className="py-4 rounded-2xl flex-row items-center justify-center border border-dashed shadow-sm"
          >
            {isGenerating ? <ActivityIndicator color={COLORS.primary} className="mr-2" /> : <Ionicons name="refresh" size={20} color={COLORS.primary} className="mr-2" />}
            <Text style={{ color: COLORS.primary }} className="font-bold text-sm tracking-widest uppercase">
                {isGenerating ? 'Generating...' : 'Regenerate Weekly Plan'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  const toggleExpand = (index: number) => {
    setExpandedIndex(expandedIndex === index ? -1 : index);
  };

  const totalExercises = plan.exercises?.length || 0;
  const totalSets = plan.exercises?.reduce((acc: number, curr: any) => acc + curr.sets, 0) || 0;
  const totalDuration = plan.exercises?.reduce((acc: number, curr: any) => acc + (curr.durationSecs || curr.sets * 60) + (curr.restSecs || 0), 0) / 60 || 0;
  
  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: COLORS.background }}>
      {/* Top Header */}
      <View className="flex-row items-center justify-between px-6 pt-6 pb-4 z-10">
        <View>
          <Text style={{ color: COLORS.textSecondary }} className="text-[10px] font-bold tracking-widest uppercase">
            {plan.day || 'TODAY'} • {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </Text>
          <Text style={{ color: COLORS.primary }} className="text-4xl font-black uppercase mt-1 tracking-tight">
            {plan.name}
          </Text>
        </View>
        <View style={{ backgroundColor: COLORS.primaryLight }} className="rounded-full px-3 py-1.5 flex-row items-center">
          <Ionicons name="time-outline" size={12} color={COLORS.primary} />
          <Text style={{ color: COLORS.primary }} className="text-xs ml-1 font-bold">00:00</Text>
        </View>
      </View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        
        {/* Stats Row */}
        <View className="px-6 flex-row items-center mb-6 mt-4">
          <View className="flex-row items-center mr-4">
            <Ionicons name="flash" size={14} color={COLORS.primary} />
            <Text style={{ color: COLORS.textMain }} className="text-xs ml-1 font-bold">{totalExercises} exercises</Text>
          </View>
          <View className="flex-row items-center mr-4">
            <Ionicons name="flame" size={14} color={COLORS.primary} />
            <Text style={{ color: COLORS.textMain }} className="text-xs ml-1 font-bold">{totalSets} sets total</Text>
          </View>
          <View className="flex-row items-center">
            <Ionicons name="time" size={14} color={COLORS.primary} />
            <Text style={{ color: COLORS.textMain }} className="text-xs ml-1 font-bold">~{Math.round(totalDuration)} min</Text>
          </View>
        </View>

        {/* Progress Bar Area */}
        <View className="px-6 mb-8">
          <View className="flex-row justify-between items-end mb-2">
            <Text style={{ color: COLORS.textSecondary }} className="text-xs font-bold">0/{totalSets} sets</Text>
            <Text style={{ color: COLORS.primary }} className="text-[10px] font-black">0%</Text>
          </View>
          <View style={{ backgroundColor: COLORS.border }} className="w-full h-2 rounded-full overflow-hidden">
            <View style={{ backgroundColor: COLORS.primary, width: '0%' }} className="h-full rounded-full" />
          </View>
        </View>

        {/* Exercises Accordion List */}
        <View className="px-4">
          {plan.exercises?.map((exercise: any, index: number) => {
            const isExpanded = expandedIndex === index;
            
            return (
              <View 
                key={exercise.id} 
                style={{ backgroundColor: COLORS.cardBg, borderColor: COLORS.border }}
                className="rounded-3xl mb-4 overflow-hidden border shadow-sm shadow-black/5"
              >
                {/* Accordion Header */}
                <TouchableOpacity 
                  activeOpacity={0.8}
                  onPress={() => toggleExpand(index)}
                  className="p-5 flex-row items-center"
                >
                  <View style={{ backgroundColor: COLORS.primaryLight }} className="w-12 h-12 rounded-2xl items-center justify-center mr-4">
                    <Text style={{ color: COLORS.primary }} className="font-black text-lg">{index + 1}</Text>
                  </View>
                  
                  <View className="flex-1">
                    <Text style={{ color: COLORS.textMain }} className="font-bold text-lg mb-0.5 tracking-tight">{exercise.name}</Text>
                    <Text style={{ color: COLORS.textSecondary }} className="text-xs font-medium">
                      0/{exercise.sets} sets • {exercise.notes || 'Target'}
                    </Text>
                  </View>

                  <View className="ml-2 w-8 h-8 items-center justify-center bg-gray-50 rounded-full border border-gray-100">
                    <Ionicons 
                      name={isExpanded ? "chevron-up" : "chevron-down"} 
                      size={16} 
                      color={COLORS.textSecondary} 
                    />
                  </View>
                </TouchableOpacity>

                {/* Accordion Body (Table) */}
                {isExpanded && (
                  <View className="px-6 pb-6 pt-2">
                    {/* Table Header */}
                    <View className="flex-row mb-4 px-2">
                      <Text style={{ color: COLORS.textSecondary }} className="flex-1 text-[10px] font-bold tracking-wider">SET</Text>
                      <Text style={{ color: COLORS.textSecondary }} className="flex-1 text-[10px] font-bold tracking-wider text-center">REPS/TIME</Text>
                      <Text style={{ color: COLORS.textSecondary }} className="flex-1 text-[10px] font-bold tracking-wider text-center">WEIGHT</Text>
                      <Text style={{ color: COLORS.textSecondary }} className="w-10 text-[10px] font-bold tracking-wider text-right">DONE</Text>
                    </View>

                    {/* Table Rows (Sets) */}
                    {Array.from({ length: exercise.sets }).map((_, setIndex) => (
                      <View 
                        key={setIndex} 
                        style={{ borderBottomColor: setIndex !== exercise.sets - 1 ? COLORS.border : 'transparent', borderBottomWidth: setIndex !== exercise.sets - 1 ? 1 : 0 }}
                        className="flex-row items-center px-2 py-3"
                      >
                        <Text style={{ color: COLORS.textSecondary }} className="flex-1 text-sm font-bold">
                          {(setIndex + 1).toString().padStart(2, '0')}
                        </Text>
                        <Text style={{ color: COLORS.textMain }} className="flex-1 text-base font-black text-center">
                          {exercise.reps ? exercise.reps : (exercise.durationSecs ? `${exercise.durationSecs}s` : '-')}
                        </Text>
                        <Text style={{ color: COLORS.textSecondary }} className="flex-1 text-base font-medium text-center">
                          {(!exercise.targetWeight || exercise.targetWeight === 'null') ? 'Bodyweight' : exercise.targetWeight}
                        </Text>
                        <View className="w-10 items-end justify-center">
                          <View style={{ borderColor: COLORS.border }} className="w-6 h-6 rounded-full border-2 items-center justify-center bg-gray-50">
                            {/* Checkmark goes here when done */}
                          </View>
                        </View>
                      </View>
                    ))}

                    {/* Individual Start Tracking Button inside each exercise */}
                    {(() => {
                      const nameLower = exercise.name.toLowerCase();
                      let supportedModelId = null;
                      if (nameLower.includes('bicep curl')) {
                        supportedModelId = 'bicep_curl';
                      } else if (nameLower.includes('lateral raise')) {
                        supportedModelId = 'lateral_raise';
                      }
                      
                      if (!supportedModelId) return null;
                      
                      return (
                        <TouchableOpacity 
                          style={{ backgroundColor: COLORS.primary }}
                          className="mt-6 py-4 rounded-xl flex-row justify-center items-center shadow-md shadow-red-900/20"
                          onPress={() => {
                             router.push({ pathname: '/(customers)/workout/tracker', params: { id: supportedModelId } });
                          }}
                        >
                          <Ionicons name="scan-outline" size={20} color="#FFF" className="mr-2" />
                          <Text className="text-white font-bold text-base uppercase tracking-widest">
                            Start AI Tracking
                          </Text>
                        </TouchableOpacity>
                      );
                    })()}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* Weekly Schedule Section */}
        {renderWeeklySchedule()}

        {/* Regenerate Plan Button */}
        <View className="px-4 mt-2 mb-12">
          <TouchableOpacity 
            onPress={handleGenerate}
            disabled={isGenerating}
            style={{ backgroundColor: COLORS.cardBg, borderColor: COLORS.border, opacity: isGenerating ? 0.7 : 1 }}
            className="py-4 rounded-2xl flex-row justify-center items-center border border-dashed shadow-sm"
          >
            {isGenerating ? (
              <ActivityIndicator color={COLORS.primary} className="mr-2" />
            ) : (
              <Ionicons name="refresh" size={20} color={COLORS.primary} className="mr-2" />
            )}
            <Text style={{ color: COLORS.primary }} className="font-bold text-sm tracking-widest uppercase">
              {isGenerating ? 'Generating New Plan...' : 'Regenerate Weekly Plan'}
            </Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}
