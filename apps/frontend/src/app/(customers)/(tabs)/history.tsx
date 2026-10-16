import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../../services/api';

export default function HistoryScreen() {
  const [loading, setLoading] = useState(false);
  const [sessions, setSessions] = useState<any[]>([]);
  const [expandedSessionId, setExpandedSessionId] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<number>(3); // 3rd of September matching screenshot
  const [currentMonth, setCurrentMonth] = useState<string>('September 2026');

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const res = await api.get('/workouts/sessions');
      setSessions(res.data);
    } catch (err) {
      console.log('Failed to fetch history', err);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchHistory();
    }, [])
  );


  // Days of week
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Calendar dates representation matching the September 2026 screenshot
  // Week 1: 30, 31 (prev), 1, 2, 3 (selected), 4, 5
  // Week 2: 6, 7, 8, 9, 10, 11, 12
  // Week 3: 13, 14, 15, 16, 17, 18, 19
  // Week 4: 20, 21, 22, 23, 24, 25, 26
  // Week 5: 27, 28, 29, 30, 1, 2, 3 (next)
  const calendarRows = [
    [
      { day: 30, isPrev: true },
      { day: 31, isPrev: true },
      { day: 1 },
      { day: 2 },
      { day: 3, isSelected: true },
      { day: 4 },
      { day: 5 },
    ],
    [
      { day: 6 },
      { day: 7 },
      { day: 8 },
      { day: 9 },
      { day: 10 },
      { day: 11 },
      { day: 12 },
    ],
    [
      { day: 13 },
      { day: 14 },
      { day: 15 },
      { day: 16 },
      { day: 17 },
      { day: 18 },
      { day: 19 },
    ],
    [
      { day: 20 },
      { day: 21 },
      { day: 22 },
      { day: 23 },
      { day: 24 },
      { day: 25 },
      { day: 26 },
    ],
    [
      { day: 27 },
      { day: 28 },
      { day: 29 },
      { day: 30 },
      { day: 1, isNext: true },
      { day: 2, isNext: true },
      { day: 3, isNext: true },
    ],
  ];

  // Activity Volume bars matching screenshot 3
  const volumeData = [
    { day: 'SUN', percent: 28 },
    { day: 'MON', percent: 65 },
    { day: 'TUE', percent: 20 },
    { day: 'WED', percent: 75 },
    { day: 'THU', percent: 52 },
    { day: 'FRI', percent: 95, isPeak: true },
    { day: 'SAT', percent: 70 },
  ];

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Header */}
      <View className="px-6 pt-3 pb-3 bg-[#F8FAFC]">
        <Text className="text-slate-400 text-[11px] font-black tracking-widest uppercase mb-1">
          PERFORMANCE & LOGS
        </Text>
        <Text className="text-3xl font-black text-slate-900 tracking-tight">
          Workout History
        </Text>
      </View>

      <ScrollView 
        className="flex-1 px-6" 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* 1. CALENDAR CARD */}
        <View className="bg-white rounded-[28px] p-5 my-3 shadow-sm border border-slate-100">
          {/* Month Header with Red Arrows */}
          <View className="flex-row justify-between items-center mb-5 px-4">
            <TouchableOpacity activeOpacity={0.7} className="p-1">
              <Ionicons name="caret-back" size={16} color="#E61E4D" />
            </TouchableOpacity>
            
            <Text className="text-slate-900 font-extrabold text-base">
              {currentMonth}
            </Text>

            <TouchableOpacity activeOpacity={0.7} className="p-1">
              <Ionicons name="caret-forward" size={16} color="#E61E4D" />
            </TouchableOpacity>
          </View>

          {/* Weekday Names */}
          <View className="flex-row justify-between mb-3">
            {weekDays.map((d) => (
              <Text key={d} className="text-slate-400 text-xs font-semibold flex-1 text-center">
                {d}
              </Text>
            ))}
          </View>

          {/* Date Grid */}
          {calendarRows.map((row, rIdx) => (
            <View key={rIdx} className="flex-row justify-between items-center my-1.5">
              {row.map((col: any, cIdx) => {
                const isSelected = col.day === selectedDate && !col.isPrev && !col.isNext;
                const isDimmed = Boolean(col.isPrev || col.isNext);

                return (
                  <TouchableOpacity
                    key={cIdx}
                    activeOpacity={0.7}
                    onPress={() => !isDimmed && setSelectedDate(col.day)}
                    className={`w-9 h-9 rounded-full items-center justify-center flex-1 mx-0.5 ${
                      isSelected ? 'bg-[#E61E4D] shadow-sm shadow-red-500/30' : ''
                    }`}
                  >
                    <Text 
                      className={`text-sm font-semibold ${
                        isSelected 
                          ? 'text-white font-extrabold' 
                          : isDimmed 
                            ? 'text-slate-300' 
                            : 'text-slate-700'
                      }`}
                    >
                      {col.day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>

        {/* 2. ACTIVITY VOLUME CARD */}
        <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
          <View className="flex-row justify-between items-start mb-6">
            <View>
              <Text className="text-slate-900 text-xs font-black tracking-wider uppercase mb-0.5">
                ACTIVITY VOLUME
              </Text>
              <Text className="text-slate-400 text-xs font-medium">
                Past 7 Training Days
              </Text>
            </View>

            <View className="bg-[#FFF1F2] border border-[#FECDD3] px-3 py-1 rounded-full">
              <Text className="text-[#E61E4D] text-[10px] font-black tracking-wider uppercase">
                PEAK: FRI
              </Text>
            </View>
          </View>

          {/* Bar chart with background tracks */}
          <View className="flex-row justify-between items-end h-28 px-1">
            {volumeData.map((item, idx) => (
              <View key={idx} className="items-center flex-1 mx-1">
                <View className="w-full max-w-[32px] h-20 bg-slate-100 rounded-xl overflow-hidden justify-end">
                  <View 
                    className="w-full rounded-xl"
                    style={{
                      height: `${item.percent}%`,
                      backgroundColor: item.isPeak ? '#E61E4D' : '#FF4B72',
                      opacity: item.isPeak ? 1 : 0.85,
                    }}
                  />
                </View>
                <Text className="text-slate-400 text-[10px] font-bold mt-2">
                  {item.day}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* 3. STREAK CONSISTENCY CARD */}
        <View className="bg-[#0F1428] rounded-[28px] p-6 mb-6 relative overflow-hidden shadow-lg shadow-indigo-950/20">
          {/* Decorative Glowing Accent */}
          <View className="absolute top-0 right-0 w-44 h-44 rounded-full bg-[#E61E4D]/20 -mr-12 -mt-12" />

          {/* Header row with Trophy */}
          <View className="flex-row justify-between items-start mb-3 z-10">
            <View className="bg-[#FF2E63]/20 border border-[#FF2E63]/40 px-3 py-1 rounded-full self-start">
              <Text className="text-[#FDA4AF] text-[10px] font-black tracking-wider uppercase">
                STREAK CONSISTENCY
              </Text>
            </View>
            <Text className="text-2xl">🏆</Text>
          </View>

          {/* Score & Label */}
          <View className="flex-row items-baseline mb-3 z-10">
            <Text className="text-white text-4xl font-black tracking-tight">
              92%
            </Text>
            <Text className="text-slate-200 text-sm font-bold ml-2.5">
              Goal Adherence
            </Text>
          </View>

          {/* Description text */}
          <Text className="text-slate-300 text-xs leading-5 mb-5 z-10">
            You've completed your planned routines for 14 consecutive days. Outstanding dedication!
          </Text>

          {/* Full Width Link Button */}
          <TouchableOpacity 
            activeOpacity={0.8}
            className="border-t border-white/10 pt-3 items-center justify-center z-10"
          >
            <Text className="text-white font-black text-xs tracking-widest uppercase">
              VIEW ALL ACHIEVEMENTS
            </Text>
          </TouchableOpacity>
        </View>

        {/* 4. RECENT WORKOUTS (Restored from main) */}
        <View className="mb-8">
          <Text className="text-slate-900 text-xs font-black tracking-wider uppercase mb-4">
            RECENT WORKOUTS
          </Text>
          
          {loading ? (
            <ActivityIndicator size="small" color="#E61E4D" />
          ) : sessions.length === 0 ? (
            <Text className="text-slate-400 text-center italic text-sm py-4">No workouts logged yet.</Text>
          ) : (
            sessions.map((session: any) => {
              const date = new Date(session.completedAt);
              const dateString = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
              
              const isExpanded = expandedSessionId === session.id;

              return (
                <TouchableOpacity 
                  key={session.id} 
                  activeOpacity={0.9}
                  onPress={() => setExpandedSessionId(isExpanded ? null : session.id)}
                  className="bg-white rounded-[24px] p-5 shadow-sm border border-slate-100 mb-4 flex-col"
                >
                  
                  {/* Top Row: Icon, Title, Date, Duration/Kcal, Dropdown Arrow */}
                  <View className="flex-row items-center">
                    <View className="w-12 h-12 rounded-full bg-[#FFF1F2] items-center justify-center mr-4">
                      <Ionicons name="barbell" size={20} color="#E61E4D" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-slate-900 font-black text-base">{session.name}</Text>
                      <Text className="text-slate-400 text-[11px] font-bold mt-0.5 uppercase">{dateString}</Text>
                    </View>
                    <View className="items-end mr-3">
                      <Text className="text-[#E61E4D] font-black text-sm">{Math.floor(session.durationSecs / 60)}m</Text>
                      <Text className="text-slate-400 text-[10px] font-bold">{session.energyKcal} kcal</Text>
                    </View>
                    <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={20} color="#CBD5E1" />
                  </View>

                  {/* Expanded View: List of individual exercises completed */}
                  {isExpanded && session.exercises && session.exercises.length > 0 && (
                    <View className="mt-5 pt-4 border-t border-slate-100">
                      <Text className="text-slate-400 text-[10px] font-black tracking-wider uppercase mb-3">Exercises Performed</Text>
                      
                      {session.exercises.map((ex: any, idx: number) => (
                        <View key={idx} className="flex-row justify-between items-center mb-4">
                          <View className="flex-row items-center flex-1">
                            <View className="w-8 h-8 rounded-full bg-slate-50 items-center justify-center mr-3 border border-slate-100">
                              <Text className="text-slate-400 font-black text-xs">{idx + 1}</Text>
                            </View>
                            <Text className="text-slate-700 font-bold text-sm">{ex.exerciseName}</Text>
                          </View>
                          
                          <View className="items-end">
                            <View className="flex-row items-center">
                              <Ionicons name="checkmark-done" size={12} color="#10B981" style={{ marginRight: 4 }} />
                              <Text className="text-slate-900 font-black text-sm">{ex.repsCompleted} Reps</Text>
                            </View>
                            <View className="flex-row items-center mt-0.5">
                              <Ionicons name="analytics" size={10} color="#3B82F6" style={{ marginRight: 4 }} />
                              <Text className="text-slate-400 text-[10px] font-bold">{ex.accuracyScore}% Accuracy</Text>
                            </View>
                          </View>
                        </View>
                      ))}
                      
                      {/* Overall Average Accuracy Footer */}
                      <View className="bg-slate-50 rounded-xl p-3 mt-1 flex-row justify-between items-center border border-slate-100">
                        <Text className="text-slate-500 font-bold text-[11px] uppercase">Overall AI Accuracy</Text>
                        <Text className="text-slate-900 font-black text-xs">{session.averageAccuracy}%</Text>
                      </View>
                    </View>
                  )}
                  
                </TouchableOpacity>
              );
            })
          )}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}
