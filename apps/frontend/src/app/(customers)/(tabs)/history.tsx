import React, { useState, useCallback, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../../services/api';

export default function HistoryScreen() {
  const [loading, setLoading] = useState(false);
  const [sessions, setSessions] = useState<any[]>([]);
  const [expandedSessionId, setExpandedSessionId] = useState<number | null>(null);

  // Dynamic calendar state
  const [viewDate, setViewDate] = useState(() => new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const res = await api.get('/workouts/sessions');
      setSessions(res.data || []);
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

  // Month navigation
  const prevMonth = () => {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const currentMonthLabel = useMemo(() => {
    return viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }, [viewDate]);

  // Days of week
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Set of date strings ("YYYY-MM-DD") where workouts occurred
  const workoutDatesSet = useMemo(() => {
    const set = new Set<string>();
    sessions.forEach((s) => {
      if (s.completedAt) {
        const d = new Date(s.completedAt);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        set.add(`${y}-${m}-${day}`);
      }
    });
    return set;
  }, [sessions]);

  // Dynamic calendar grid generation
  const calendarRows = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 (Sun) to 6 (Sat)
    const totalDays = new Date(year, month + 1, 0).getDate();
    const prevMonthTotalDays = new Date(year, month, 0).getDate();

    const cells: any[] = [];

    // Prev month trailing days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      cells.push({
        day: prevMonthTotalDays - i,
        isPrev: true,
        dateStr: null,
      });
    }

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    // Current month days
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        day: d,
        dateStr,
        isToday: dateStr === todayStr,
      });
    }

    // Next month leading days
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      cells.push({
        day: i,
        isNext: true,
        dateStr: null,
      });
    }

    // Chunk into rows of 7
    const rows = [];
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7));
    }
    return rows;
  }, [viewDate]);

  // Dynamic Activity Volume calculated from the current week
  const volumeData = useMemo(() => {
    const today = new Date();
    const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

    // 7 days of the current week (Sunday to Saturday)
    const currentDayIdx = today.getDay(); // 0 to 6
    const sunday = new Date(today);
    sunday.setDate(today.getDate() - currentDayIdx);
    sunday.setHours(0, 0, 0, 0);

    const days = dayNames.map((name, i) => {
      const d = new Date(sunday);
      d.setDate(sunday.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayNum = String(d.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${dayNum}`;

      let totalVolume = 0;
      sessions.forEach((s) => {
        if (!s.completedAt) return;
        const sDate = new Date(s.completedAt);
        const sDateStr = `${sDate.getFullYear()}-${String(sDate.getMonth() + 1).padStart(2, '0')}-${String(sDate.getDate()).padStart(2, '0')}`;
        if (sDateStr === dateStr) {
          const reps = s.exercises?.reduce((sum: number, ex: any) => sum + (ex.repsCompleted || 0), 0) || 0;
          totalVolume += reps > 0 ? reps : Math.round((s.durationSecs || 0) / 60) || s.energyKcal || 1;
        }
      });

      return {
        day: name,
        dateStr,
        volume: totalVolume,
      };
    });

    const maxVolume = Math.max(...days.map((d) => d.volume), 0);
    let peakDayName = '';
    if (maxVolume > 0) {
      const peakItem = days.find((d) => d.volume === maxVolume);
      if (peakItem) peakDayName = peakItem.day;
    }

    const bars = days.map((d) => ({
      day: d.day,
      volume: d.volume,
      percent: maxVolume > 0 && d.volume > 0 ? Math.max(15, Math.round((d.volume / maxVolume) * 100)) : 0,
      isPeak: maxVolume > 0 && d.volume === maxVolume,
    }));

    return { bars, peakDayName, maxVolume };
  }, [sessions]);

  // Streak & consistency stats
  const streakStats = useMemo(() => {
    const totalSessions = sessions.length;
    const avgAccuracy = totalSessions > 0
      ? Math.round(sessions.reduce((acc, s) => acc + (s.averageAccuracy || 0), 0) / totalSessions)
      : 0;

    // Calculate current streak of consecutive days with completed workouts
    let currentStreak = 0;
    if (totalSessions > 0) {
      const datesWithWorkouts = new Set<string>();
      sessions.forEach((s) => {
        if (s.completedAt) {
          const d = new Date(s.completedAt);
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          datesWithWorkouts.add(`${y}-${m}-${day}`);
        }
      });

      const today = new Date();
      const formatDate = (date: Date) => {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      };

      let checkDate = new Date(today);
      const todayStr = formatDate(checkDate);

      // If no workout logged yet today, check from yesterday so active streak doesn't reset mid-day
      if (!datesWithWorkouts.has(todayStr)) {
        checkDate.setDate(checkDate.getDate() - 1);
      }

      while (datesWithWorkouts.has(formatDate(checkDate))) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      }
    }

    return { totalSessions, avgAccuracy, currentStreak };
  }, [sessions]);

  // Filter sessions by selected date if a date is picked
  const filteredSessions = useMemo(() => {
    if (!selectedDateStr) return sessions;
    return sessions.filter((s) => {
      if (!s.completedAt) return false;
      const d = new Date(s.completedAt);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}` === selectedDateStr;
    });
  }, [sessions, selectedDateStr]);

  const formatSelectedDate = (dateStr: string) => {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    return dateStr;
  };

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
          {/* Month Header with Red Navigation Arrows */}
          <View className="flex-row justify-between items-center mb-5 px-3">
            <TouchableOpacity 
              activeOpacity={0.7} 
              onPress={prevMonth}
              className="p-2 -m-2 rounded-full hover:bg-slate-50"
            >
              <Ionicons name="caret-back" size={18} color="#E61E4D" />
            </TouchableOpacity>
            
            <Text className="text-slate-900 font-extrabold text-base">
              {currentMonthLabel}
            </Text>

            <TouchableOpacity 
              activeOpacity={0.7} 
              onPress={nextMonth}
              className="p-2 -m-2 rounded-full hover:bg-slate-50"
            >
              <Ionicons name="caret-forward" size={18} color="#E61E4D" />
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
              {row.map((col: any, cIdx: number) => {
                const isSelected = Boolean(col.dateStr && col.dateStr === selectedDateStr);
                const isDimmed = Boolean(col.isPrev || col.isNext);
                const hasWorkout = col.dateStr ? workoutDatesSet.has(col.dateStr) : false;
                const isHighlighted = isSelected || col.isToday;

                return (
                  <TouchableOpacity
                    key={cIdx}
                    activeOpacity={0.7}
                    disabled={isDimmed}
                    onPress={() => {
                      if (!isDimmed && col.dateStr) {
                        setSelectedDateStr(selectedDateStr === col.dateStr ? null : col.dateStr);
                      }
                    }}
                    className={`w-9 h-9 rounded-full items-center justify-center flex-1 mx-0.5 relative ${
                      isHighlighted 
                        ? isSelected && !col.isToday
                          ? 'bg-[#E61E4D] shadow-sm shadow-red-500/30 ring-2 ring-red-200'
                          : 'bg-[#E61E4D] shadow-sm shadow-red-500/30' 
                        : ''
                    }`}
                  >
                    <Text 
                      className={`text-sm ${
                        isHighlighted 
                          ? 'text-white font-extrabold' 
                          : isDimmed 
                            ? 'text-slate-300 font-medium' 
                            : 'text-slate-700 font-semibold'
                      }`}
                    >
                      {col.day}
                    </Text>

                    {/* Workout Indicator Dot */}
                    {hasWorkout && (
                      <View 
                        className={`w-1.5 h-1.5 rounded-full absolute bottom-1 ${
                          isHighlighted ? 'bg-white' : 'bg-[#E61E4D]'
                        }`} 
                      />
                    )}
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
                This Week's Training
              </Text>
            </View>

            <View className="bg-[#FFF1F2] border border-[#FECDD3] px-3 py-1 rounded-full">
              <Text className="text-[#E61E4D] text-[10px] font-black tracking-wider uppercase">
                {volumeData.peakDayName ? `PEAK: ${volumeData.peakDayName}` : 'REST WEEK'}
              </Text>
            </View>
          </View>

          {/* Bar chart with background tracks */}
          <View className="flex-row justify-between items-end h-28 px-1">
            {volumeData.bars.map((item, idx) => (
              <View key={idx} className="items-center flex-1 mx-1">
                <View className="w-full max-w-[32px] h-20 bg-slate-100 rounded-xl overflow-hidden justify-end">
                  {item.percent > 0 && (
                    <View 
                      className="w-full rounded-xl"
                      style={{
                        height: `${item.percent}%`,
                        backgroundColor: item.isPeak ? '#E61E4D' : '#FF4B72',
                        opacity: item.isPeak ? 1 : 0.85,
                      }}
                    />
                  )}
                </View>
                <Text 
                  className={`text-[10px] font-bold mt-2 ${
                    item.isPeak ? 'text-[#E61E4D]' : 'text-slate-400'
                  }`}
                >
                  {item.day}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* 3. STREAK & ACCURACY CARD */}
        <View className="bg-[#0F1428] rounded-[28px] p-6 mb-6 relative overflow-hidden shadow-lg shadow-indigo-950/20">
          {/* Decorative Glowing Accent */}
          <View 
            style={{ backgroundColor: 'rgba(230, 30, 77, 0.15)' }} 
            className="absolute top-0 right-0 w-44 h-44 rounded-full -mr-12 -mt-12" 
          />

          {/* Header row with Trophy */}
          <View className="flex-row justify-between items-start mb-4 z-10">
            <View 
              style={{ backgroundColor: 'rgba(255, 46, 99, 0.18)', borderColor: 'rgba(255, 46, 99, 0.4)' }} 
              className="border px-3 py-1 rounded-full self-start"
            >
              <Text style={{ color: '#FDA4AF' }} className="text-[10px] font-black tracking-wider uppercase">
                STREAK & ACCURACY
              </Text>
            </View>
            <Text className="text-2xl">🏆</Text>
          </View>

          {/* Dual Metrics: AI Accuracy & Streak */}
          <View className="flex-row items-center mb-4 z-10">
            {/* Accuracy */}
            <View className="flex-1">
              <Text className="text-white text-3xl font-black tracking-tight">
                {streakStats.totalSessions > 0 ? `${streakStats.avgAccuracy}%` : '0%'}
              </Text>
              <Text style={{ color: '#94A3B8' }} className="text-xs font-bold mt-0.5">
                Average AI Accuracy
              </Text>
            </View>

            {/* Vertical Divider */}
            <View style={{ width: 1, height: 38, backgroundColor: 'rgba(255,255,255,0.15)', marginHorizontal: 16 }} />

            {/* Current Streak */}
            <View className="flex-1">
              <Text className="text-white text-3xl font-black tracking-tight">
                {streakStats.currentStreak} <Text className="text-sm font-semibold text-slate-400">Days</Text>
              </Text>
              <Text style={{ color: '#94A3B8' }} className="text-xs font-bold mt-0.5">
                Current Streak
              </Text>
            </View>
          </View>

          {/* Description text */}
          <Text style={{ color: '#CBD5E1' }} className="text-xs leading-5 mb-4 z-10">
            {streakStats.totalSessions > 0
              ? `You've completed ${streakStats.totalSessions} workout session${streakStats.totalSessions > 1 ? 's' : ''} with AI posture tracking. Outstanding consistency!`
              : "Complete your first AI-guided workout session to track your consistency and accuracy scores here."}
          </Text>

          {/* Card Footer */}
          <View 
            style={{ borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.12)' }} 
            className="pt-3.5 flex-row items-center justify-between z-10"
          >
            <Text style={{ color: '#94A3B8' }} className="font-bold text-[11px] tracking-wider uppercase">
              AI PERFORMANCE METRICS
            </Text>
            <View className="flex-row items-center">
              <View 
                style={{ 
                  width: 7, 
                  height: 7, 
                  borderRadius: 3.5, 
                  backgroundColor: streakStats.totalSessions > 0 ? '#10B981' : '#F59E0B', 
                  marginRight: 6 
                }} 
              />
              <Text style={{ color: '#FFFFFF' }} className="text-[11px] font-extrabold uppercase">
                {streakStats.totalSessions > 0 ? 'Active' : 'Get Started'}
              </Text>
            </View>
          </View>
        </View>

        {/* 4. RECENT WORKOUTS */}
        <View className="mb-8">
          <View className="flex-row justify-between items-center mb-4">
            <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
              {selectedDateStr
                ? `WORKOUTS ON ${formatSelectedDate(selectedDateStr)}`
                : 'RECENT WORKOUTS'}
            </Text>
            {selectedDateStr && (
              <TouchableOpacity 
                onPress={() => setSelectedDateStr(null)} 
                activeOpacity={0.7}
                className="px-2.5 py-1 bg-slate-100 rounded-full"
              >
                <Text className="text-[#E61E4D] text-[10px] font-black uppercase">Show All</Text>
              </TouchableOpacity>
            )}
          </View>
          
          {loading ? (
            <ActivityIndicator size="small" color="#E61E4D" />
          ) : filteredSessions.length === 0 ? (
            <View className="bg-white rounded-2xl p-6 items-center justify-center border border-slate-100 shadow-2xs">
              <Ionicons name="calendar-outline" size={32} color="#CBD5E1" />
              <Text className="text-slate-500 font-bold text-xs mt-2 text-center">
                {selectedDateStr ? `No workouts logged on ${formatSelectedDate(selectedDateStr)}.` : 'No workouts logged yet.'}
              </Text>
              {selectedDateStr && (
                <TouchableOpacity 
                  onPress={() => setSelectedDateStr(null)} 
                  className="mt-3 bg-[#FFF1F2] border border-[#FECDD3] px-3.5 py-1.5 rounded-full"
                >
                  <Text className="text-[#E61E4D] text-xs font-bold">View all workouts</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            filteredSessions.map((session: any) => {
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
                      <Text className="text-[#E61E4D] font-black text-sm">{Math.floor((session.durationSecs || 0) / 60)}m</Text>
                      <Text className="text-slate-400 text-[10px] font-bold">{session.energyKcal || 0} kcal</Text>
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
