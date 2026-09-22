import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Alert, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../../services/api';

export default function WorkoutsTabScreen() {
  const router = useRouter();
  const [weeklyPlans, setWeeklyPlans] = useState<any[]>([]);
  
  // Real-world day name (e.g. 'Thursday')
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const [selectedDay, setSelectedDay] = useState<string>(todayName || 'Thursday');
  
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);

  // Available training days from the user's profile
  const [availableDays, setAvailableDays] = useState<string[]>([]);
  
  // Exercise expansion state
  const [expandedIndex, setExpandedIndex] = useState<number>(0);
  
  // Set checklist completed status
  const [completedSets, setCompletedSets] = useState<Record<string, boolean>>({});

  // Full 7-day schedule starting on Sunday — no hardcoded training flags
  const DAYS = [
    { key: 'Sunday', label: 'SUN' },
    { key: 'Monday', label: 'MON' },
    { key: 'Tuesday', label: 'TUE' },
    { key: 'Wednesday', label: 'WED' },
    { key: 'Thursday', label: 'THU' },
    { key: 'Friday', label: 'FRI' },
    { key: 'Saturday', label: 'SAT' },
  ];

  const fetchPlans = async () => {
    try {
      setIsLoading(true);
      const [plansRes, profileRes] = await Promise.all([
        api.get('/workouts'),
        api.get('/auth/profile'),
      ]);

      if (plansRes.data && plansRes.data.length > 0) {
        setWeeklyPlans(plansRes.data);
      }

      // Use the profile's availableDays as the source of truth
      const profileDays: string[] = profileRes.data?.availableDays || [];
      if (profileDays.length > 0) {
        setAvailableDays(profileDays);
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

  const handleRegenerate = async () => {
    Alert.alert(
      "Regenerate AI Plan",
      "Are you sure? This will create a fresh workout routine aligned with your fitness goals and equipment.",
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

  const toggleSet = (key: string) => {
    setCompletedSets(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // Default exercises for routine
  const defaultExercises = [
    {
      id: 1,
      name: 'Push-ups',
      sets: 4,
      reps: 15,
      weight: 'Bodyweight',
      modelId: 'bicep_curl', // Routes to vision tracker
      setList: [
        { setNumber: '01', target: '15 reps', weight: 'Bodyweight' },
        { setNumber: '02', target: '15 reps', weight: 'Bodyweight' },
        { setNumber: '03', target: '15 reps', weight: 'Bodyweight' },
        { setNumber: '04', target: '15 reps', weight: 'Bodyweight' },
      ]
    },
    {
      id: 2,
      name: 'Pike Push-ups',
      sets: 4,
      reps: 12,
      weight: 'Bodyweight',
      modelId: 'shoulder_press',
      setList: [
        { setNumber: '01', target: '12 reps', weight: 'Bodyweight' },
        { setNumber: '02', target: '12 reps', weight: 'Bodyweight' },
        { setNumber: '03', target: '12 reps', weight: 'Bodyweight' },
        { setNumber: '04', target: '12 reps', weight: 'Bodyweight' },
      ]
    }
  ];

  const currentPlan = weeklyPlans.find(p => p.day?.toLowerCase() === selectedDay.toLowerCase());
  const hasPlanForDay = Boolean(currentPlan && currentPlan.exercises && currentPlan.exercises.length > 0);

  // A day is a rest day if the user did NOT mark it as available in their profile
  // AND the AI has no plan for it
  const isTrainingDaySelected =
    availableDays.some(d => d.toLowerCase() === selectedDay.toLowerCase()) || hasPlanForDay;
  const isRestDay = !isTrainingDaySelected;

  // Next upcoming workout day from available days
  const nextWorkoutDay = availableDays.find(d => d.toLowerCase() !== selectedDay.toLowerCase());

  const exercises = hasPlanForDay 
    ? currentPlan.exercises.map((ex: any, idx: number) => ({
        id: ex.id || idx + 1,
        name: ex.name,
        sets: ex.sets || 4,
        reps: ex.reps || 15,
        weight: ex.weight || 'Bodyweight',
        modelId: ex.name?.toLowerCase().includes('lateral') 
          ? 'lateral_raise' 
          : ex.name?.toLowerCase().includes('squat') 
            ? 'bodyweight_squats' 
            : 'bicep_curl',
        setList: Array.from({ length: ex.sets || 4 }).map((_, i) => ({
          setNumber: String(i + 1).padStart(2, '0'),
          target: `${ex.reps || 15} reps`,
          weight: ex.weight || 'Bodyweight'
        }))
      }))
    : defaultExercises;

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Top Header */}
      <View className="px-6 pt-3 pb-2 bg-[#F8FAFC]">
        <Text className="text-slate-400 text-[11px] font-black tracking-widest uppercase mb-1">
          AI WORKOUT ROUTINE
        </Text>
        
        <View className="flex-row justify-between items-center mb-1">
          <Text className="text-3xl font-black text-slate-900 tracking-tight">
            Weekly Schedule
          </Text>

          <TouchableOpacity 
            activeOpacity={0.8}
            onPress={handleRegenerate}
            disabled={isGenerating}
            className="bg-white border border-slate-200 px-3.5 py-1.5 rounded-full flex-row items-center shadow-xs"
          >
            {isGenerating ? (
              <ActivityIndicator size="small" color="#E61E4D" />
            ) : (
              <>
                <Ionicons name="refresh" size={14} color="#E61E4D" style={{ marginRight: 4 }} />
                <Text className="text-[#E61E4D] font-extrabold text-xs">Reset</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Training days info — dynamic from profile */}
        <Text className="text-slate-400 text-xs font-semibold mt-0.5">
          Training days:{' '}
          <Text className="text-[#E61E4D] font-bold">
            {availableDays.length > 0 ? availableDays.join(' · ') : 'Loading...'}
          </Text>
        </Text>
      </View>

      <ScrollView 
        className="flex-1" 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* Full 7-Day Selector Ribbon with Spacious Boxes & Clean Gaps */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 14 }}
          className="overflow-visible"
        >
          {DAYS.map((item) => {
            const isSelected = selectedDay.toLowerCase() === item.key.toLowerCase();
            const isToday = todayName.toLowerCase() === item.key.toLowerCase();

            // A day is a training day if it's in the user's profile availableDays
            // OR if the AI already generated a plan for it
            const isTrainingDay =
              availableDays.some(d => d.toLowerCase() === item.key.toLowerCase()) ||
              weeklyPlans.some(p => p.day?.toLowerCase() === item.key.toLowerCase());
            
            // Determine label badge
            let statusText = '• REST';
            if (isToday) {
              statusText = 'TODAY';
            } else if (isTrainingDay) {
              statusText = 'WORKOUT';
            }

            return (
              <TouchableOpacity
                key={item.key}
                activeOpacity={0.85}
                onPress={() => setSelectedDay(item.key)}
                style={{
                  backgroundColor: isSelected ? '#E61E4D' : '#FFFFFF',
                  borderColor: isSelected ? '#E61E4D' : '#F1F5F9',
                  borderWidth: 1,
                  borderRadius: 22,
                  minWidth: 76,
                  height: 72,
                  marginRight: 12,
                  justifyContent: 'center',
                  alignItems: 'center',
                  paddingHorizontal: 10,
                  shadowColor: isSelected ? '#E61E4D' : '#000000',
                  shadowOffset: { width: 0, height: isSelected ? 4 : 2 },
                  shadowOpacity: isSelected ? 0.3 : 0.04,
                  shadowRadius: isSelected ? 8 : 4,
                  elevation: isSelected ? 5 : 1,
                }}
              >
                <Text 
                  style={{ color: isSelected ? '#FFFFFF' : '#1E293B' }}
                  className="text-xs font-black tracking-wide uppercase"
                >
                  {item.label}
                </Text>
                
                <Text 
                  style={{ 
                    color: isSelected 
                      ? '#FFFFFF' 
                      : (isTrainingDay ? '#E61E4D' : '#94A3B8'),
                  }}
                  className="text-[10px] font-extrabold mt-1.5 tracking-tight"
                >
                  {statusText}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View className="px-6">
          {/* Rest Day Message Card if user tapped a rest day */}
          {isRestDay ? (
            <View className="bg-white rounded-[28px] p-6 my-2 shadow-sm border border-slate-100">
              {/* Header */}
              <View className="items-center mb-5">
                <View className="w-16 h-16 rounded-3xl bg-amber-50 items-center justify-center mb-3 border border-amber-100">
                  <Text className="text-3xl">🧘</Text>
                </View>
                <Text className="text-slate-900 font-black text-xl mb-1">Rest & Recovery Day</Text>
                <Text className="text-slate-400 text-xs text-center font-semibold px-6">
                  Your muscles grow stronger during rest. Today is a non-training day.
                </Text>
              </View>

              {/* Recovery Tips */}
              <View className="mb-5">
                <Text className="text-slate-400 text-[10px] font-black tracking-widest uppercase mb-3">
                  RECOVERY TIPS FOR TODAY
                </Text>

                {[
                  { icon: '💧', title: 'Hydrate Well', desc: 'Aim for 2–3L of water to flush out metabolic waste from training.' },
                  { icon: '😴', title: 'Prioritize Sleep', desc: '7–9 hours of quality sleep is when muscle protein synthesis peaks.' },
                  { icon: '🥗', title: 'Eat for Recovery', desc: 'Maintain protein intake (0.8g/lb) even on rest days to support muscle repair.' },
                  { icon: '🚶', title: 'Light Walking', desc: 'A 15–20 min easy walk improves blood flow without adding fatigue.' },
                ].map((tip, i) => (
                  <View key={i} className="flex-row items-start mb-3">
                    <View className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-100 items-center justify-center mr-3 mt-0.5">
                      <Text className="text-base">{tip.icon}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-slate-900 font-extrabold text-sm">{tip.title}</Text>
                      <Text className="text-slate-400 text-xs leading-5 font-medium">{tip.desc}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Next Workout Day Banner */}
              {availableDays.length > 0 && (
                <View className="bg-[#0F1428] rounded-2xl p-4 flex-row items-center justify-between">
                  <View>
                    <Text className="text-white font-extrabold text-xs tracking-wide">
                      NEXT WORKOUT
                    </Text>
                    <Text className="text-cyan-300 text-sm font-black mt-0.5">
                      {nextWorkoutDay || availableDays[0]}
                    </Text>
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                      const nextDay = nextWorkoutDay || availableDays[0];
                      if (nextDay) setSelectedDay(nextDay);
                    }}
                    className="bg-[#00F0FF] px-4 py-2 rounded-full flex-row items-center"
                  >
                    <Text className="text-slate-950 font-black text-xs">PREVIEW</Text>
                    <Ionicons name="chevron-forward" size={13} color="#020617" style={{ marginLeft: 2 }} />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ) : (
            <>
              {/* Exercises Section Header */}
              <View className="flex-row justify-between items-center mb-3 mt-2 px-1">
                <Text className="text-slate-400 text-[11px] font-black tracking-widest uppercase">
                  EXERCISES ({exercises.length})
                </Text>
                <Text className="text-slate-400 text-xs font-medium">
                  Tap a set to complete it
                </Text>
              </View>

              {/* Exercise Accordion Cards */}
              {exercises.map((exercise: any, index: number) => {
                const isExpanded = expandedIndex === index;

                return (
                  <View 
                    key={exercise.id}
                    className="bg-white rounded-[28px] p-5 mb-4 shadow-sm border border-slate-100/90"
                  >
                    {/* Accordion Header */}
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => setExpandedIndex(isExpanded ? -1 : index)}
                      className="flex-row items-center justify-between"
                    >
                      <View className="flex-row items-center flex-1">
                        <View 
                          className={`w-10 h-10 rounded-2xl items-center justify-center mr-3.5 ${
                            index === 0 ? 'bg-[#E61E4D]' : 'bg-slate-100'
                          }`}
                        >
                          <Text 
                            className={`font-black text-base ${
                              index === 0 ? 'text-white' : 'text-slate-700'
                            }`}
                          >
                            {index + 1}
                          </Text>
                        </View>

                        <View>
                          <Text className="text-slate-900 font-extrabold text-base">
                            {exercise.name}
                          </Text>
                          <Text className="text-slate-400 text-xs font-semibold mt-0.5">
                            {exercise.sets} sets · {exercise.reps} reps
                          </Text>
                        </View>
                      </View>

                      {/* Up / Down Chevron Circle */}
                      <View className="w-8 h-8 rounded-full bg-slate-50 items-center justify-center border border-slate-100">
                        <Ionicons 
                          name={isExpanded ? 'chevron-up' : 'chevron-down'} 
                          size={18} 
                          color="#64748B" 
                        />
                      </View>
                    </TouchableOpacity>

                    {/* Expanded Content: Set Table & AI Tracker Banner */}
                    {isExpanded && (
                      <View className="mt-5 pt-3 border-t border-slate-100">
                        {/* Table Header */}
                        <View className="flex-row justify-between items-center px-1 mb-3">
                          <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider w-12">
                            SET
                          </Text>
                          <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider flex-1 text-center">
                            TARGET
                          </Text>
                          <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider flex-1 text-center">
                            WEIGHT
                          </Text>
                          <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider w-12 text-right">
                            DONE
                          </Text>
                        </View>

                        {/* Rows */}
                        {exercise.setList.map((set: any, sIdx: number) => {
                          const setKey = `${exercise.id}-${sIdx}`;
                          const isDone = completedSets[setKey] || false;

                          return (
                            <TouchableOpacity
                              key={sIdx}
                              activeOpacity={0.7}
                              onPress={() => toggleSet(setKey)}
                              className={`flex-row justify-between items-center py-3 px-1 border-b border-slate-50 ${
                                isDone ? 'opacity-50' : ''
                              }`}
                            >
                              <Text className="text-slate-700 font-bold text-sm w-12">
                                {set.setNumber}
                              </Text>
                              <Text className="text-slate-900 font-bold text-sm flex-1 text-center">
                                {set.target}
                              </Text>
                              <Text className="text-slate-500 font-medium text-xs flex-1 text-center">
                                {set.weight}
                              </Text>
                              <View className="w-12 items-end">
                                <View 
                                  className={`w-6 h-6 rounded-full items-center justify-center border ${
                                    isDone 
                                      ? 'bg-[#E61E4D] border-[#E61E4D]' 
                                      : 'border-slate-300 bg-white'
                                  }`}
                                >
                                  {isDone && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                                </View>
                              </View>
                            </TouchableOpacity>
                          );
                        })}

                        {/* AI REAL-TIME TRACKER BANNER (Inside Card) */}
                        <View className="bg-[#0F1428] rounded-2xl p-4 mt-5 flex-row items-center justify-between shadow-md">
                          <View className="flex-row items-center flex-1 pr-2">
                            <View className="w-10 h-10 rounded-xl bg-cyan-950/80 border border-cyan-500/30 items-center justify-center mr-3">
                              <Ionicons name="scan" size={20} color="#00F0FF" />
                            </View>
                            <View>
                              <Text className="text-white font-extrabold text-xs tracking-wide uppercase">
                                AI REAL-TIME TRACKER
                              </Text>
                              <Text className="text-cyan-300/80 text-[11px] font-medium mt-0.5">
                                Voice posture feedback
                              </Text>
                            </View>
                          </View>

                          <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => router.push({
                              pathname: '/(customers)/workout/tracker',
                              params: { 
                                id: exercise.modelId || 'bicep_curl',
                                planId: currentPlan?.id,
                                planName: currentPlan?.name
                              }
                            })}
                            className="bg-[#00F0FF] px-4 py-2 rounded-full flex-row items-center shadow-sm"
                          >
                            <Text className="text-slate-950 font-black text-xs tracking-wider">
                              LAUNCH
                            </Text>
                            <Ionicons name="chevron-forward" size={14} color="#020617" style={{ marginLeft: 2 }} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  </View>
                );
              })}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
