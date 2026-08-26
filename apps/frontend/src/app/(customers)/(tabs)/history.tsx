import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar } from 'react-native-calendars';
import { useFocusEffect } from 'expo-router';
import { api } from '../../../services/api';
import { Ionicons } from '@expo/vector-icons';

// Types
interface ExerciseSession {
  id: number;
  workoutSessionId: number;
  workoutExerciseId?: number;
  exerciseName: string;
  repsCompleted: number;
  accuracyScore: number;
}

interface WorkoutSession {
  id: number;
  name: string;
  durationSecs: number;
  energyKcal: number;
  averageAccuracy: number;
  completedAt: string;
  exercises: ExerciseSession[];
  workoutPlan?: {
    id: number;
    exercises: any[];
  };
}

export default function HistoryScreen() {
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);

  useFocusEffect(
    useCallback(() => {
      fetchHistory();
    }, [])
  );

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const response = await api.get('/workouts/sessions');
      setSessions(response.data);
    } catch (error) {
      console.error('Failed to fetch history:', error);
    } finally {
      setLoading(false);
    }
  };

  // Generate marked dates for the calendar based on sessions
  const getMarkedDates = () => {
    const marks: any = {};
    sessions.forEach(session => {
      const dateStr = session.completedAt.split('T')[0];
      marks[dateStr] = {
        customStyles: {
          container: {
            backgroundColor: dateStr === selectedDate ? '#b91c1c' : '#fee2e2',
            elevation: 2
          },
          text: {
            color: dateStr === selectedDate ? 'white' : '#b91c1c',
            fontWeight: 'bold'
          }
        }
      };
    });

    // Always highlight selected date even if no workout
    if (!marks[selectedDate]) {
      marks[selectedDate] = {
        customStyles: {
          container: { backgroundColor: '#b91c1c' },
          text: { color: 'white', fontWeight: 'bold' }
        }
      };
    }

    return marks;
  };

  // Activity Volume Chart (Dummy data for now, ideally derived from last 7 days of sessions)
  const activityData = [
    { day: 'SUN', value: 40 },
    { day: 'MON', value: 65 },
    { day: 'TUE', value: 20 },
    { day: 'WED', value: 80 },
    { day: 'THU', value: 50 },
    { day: 'FRI', value: 100 },
    { day: 'SAT', value: 75 },
  ];

  const formatDuration = (secs: number) => {
    const mins = Math.floor(secs / 60);
    return `${mins} min`;
  };

  const formatDateLabel = (dateString: string) => {
    const date = new Date(dateString);
    const options: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' };
    return date.toLocaleDateString('en-US', options).toUpperCase();
  };

  const getMonthHeader = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase();
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-[#F5F5F5] justify-center items-center">
        <ActivityIndicator size="large" color="#d32f2f" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]" edges={['top']}>
      <ScrollView className="flex-1 px-5 pt-4 pb-24" showsVerticalScrollIndicator={false}>
        
        {/* CALENDAR */}
        <View className="bg-white rounded-3xl p-4 shadow-sm mb-6">
          <Calendar
            current={selectedDate}
            onDayPress={(day: any) => setSelectedDate(day.dateString)}
            markingType={'custom'}
            markedDates={getMarkedDates()}
            theme={{
              backgroundColor: '#ffffff',
              calendarBackground: '#ffffff',
              textSectionTitleColor: '#b6c1cd',
              selectedDayBackgroundColor: '#d32f2f',
              selectedDayTextColor: '#ffffff',
              todayTextColor: '#d32f2f',
              dayTextColor: '#2d4150',
              textDisabledColor: '#d9e1e8',
              dotColor: '#d32f2f',
              selectedDotColor: '#ffffff',
              arrowColor: '#d32f2f',
              monthTextColor: '#2d4150',
              textDayFontWeight: '500',
              textMonthFontWeight: 'bold',
              textDayHeaderFontWeight: '600',
              textDayFontSize: 14,
              textMonthFontSize: 16,
              textDayHeaderFontSize: 12
            }}
          />
        </View>

        {/* ACTIVITY VOLUME */}
        <View className="bg-white rounded-3xl p-6 shadow-sm mb-6">
          <View className="flex-row justify-between items-center mb-6">
            <Text className="text-[14px] font-extrabold text-black tracking-[0.5px]">ACTIVITY VOLUME</Text>
            <Text className="text-[10px] font-bold text-gray-400">LAST 7 DAYS</Text>
          </View>
          
          <View className="flex-row justify-between items-end h-[100px]">
            {activityData.map((data, index) => (
              <View key={index} className="items-center w-[10%]">
                <View className="w-full h-full bg-gray-200 rounded-full overflow-hidden justify-end">
                  <View 
                    className="w-full bg-[#d32f2f] rounded-full" 
                    style={{ height: `${data.value}%` }} 
                  />
                </View>
                <Text className="text-[9px] font-bold text-gray-400 mt-2">{data.day}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* CONSISTENCY */}
        <View className="bg-[#d32f2f] rounded-3xl p-6 shadow-sm mb-8 overflow-hidden">
          <View className="absolute top-2 right-2 opacity-20">
            <Ionicons name="trending-up" size={80} color="white" />
          </View>
          
          <Text className="text-[10px] font-bold text-white/80 tracking-[1px] mb-1">CONSISTENCY</Text>
          <Text className="text-[42px] font-black text-white italic mb-2">92%</Text>
          <Text className="text-[11px] text-white/90 leading-[16px] mb-4 pr-10">
            You've hit your daily goal for 14 consecutive days. Keep pushing the limits.
          </Text>
          
          <TouchableOpacity className="bg-white/90 py-3 rounded-xl items-center">
            <Text className="text-[#d32f2f] text-[12px] font-bold tracking-[0.5px]">VIEW BADGE</Text>
          </TouchableOpacity>
        </View>

        {/* RECENT WORKOUTS */}
        <Text className="text-[16px] font-extrabold text-black tracking-[1px] mb-4">RECENT WORKOUTS</Text>
        
        {sessions.length === 0 ? (
          <Text className="text-gray-500 text-center italic mt-4 mb-20">No workouts logged yet!</Text>
        ) : (
          <View className="mb-20">
            <Text className="text-[11px] font-bold text-gray-400 tracking-[1px] mb-3">
              {getMonthHeader(sessions[0]?.completedAt || new Date().toISOString())}
            </Text>
            
            {sessions.map((session) => (
              <View key={session.id} className="bg-white rounded-3xl p-5 shadow-sm mb-4 border-l-[6px] border-l-[#8b0000]">
                
                <View className="flex-row justify-between items-start mb-1">
                  <Text className="text-[10px] font-bold text-gray-400 uppercase">
                    {formatDateLabel(session.completedAt)}
                  </Text>
                  <View className="bg-red-100 px-2 py-1 rounded-md">
                    <Text className="text-[#d32f2f] text-[9px] font-bold tracking-[0.5px]">STRENGTH</Text>
                  </View>
                </View>
                
                <Text className="text-[18px] font-bold text-black mb-4">{session.name}</Text>
                
                <View className="flex-row mb-4">
                  <View className="mr-6">
                    <Text className="text-[10px] font-bold text-gray-400 mb-1">DURATION</Text>
                    <View className="flex-row items-center">
                      <Ionicons name="time" size={14} color="#d32f2f" style={{ marginRight: 4 }} />
                      <Text className="text-[13px] font-extrabold text-black">{formatDuration(session.durationSecs)}</Text>
                    </View>
                  </View>
                  
                  <View className="mr-6">
                    <Text className="text-[10px] font-bold text-gray-400 mb-1">ENERGY</Text>
                    <View className="flex-row items-center">
                      <Ionicons name="flame" size={14} color="#d32f2f" style={{ marginRight: 4 }} />
                      <Text className="text-[13px] font-extrabold text-[#d32f2f]">{session.energyKcal} kcal</Text>
                    </View>
                  </View>

                  <View>
                    <Text className="text-[10px] font-bold text-gray-400 mb-1">COMPLETED</Text>
                    <View className="flex-row items-center">
                      <Ionicons name="checkmark-done" size={14} color="#d32f2f" style={{ marginRight: 4 }} />
                      <Text className="text-[13px] font-extrabold text-black">
                        {session.exercises?.length || 0} / {session.workoutPlan?.exercises?.length || session.exercises?.length || 0}
                      </Text>
                    </View>
                  </View>
                </View>
                
                <View>
                  <View className="flex-row justify-between mb-1">
                    <Text className="text-[10px] font-bold text-gray-400">AI ACCURACY</Text>
                    <Text className="text-[12px] font-bold text-black">{session.averageAccuracy}%</Text>
                  </View>
                  <View className="w-full h-[6px] bg-gray-200 rounded-full overflow-hidden">
                    <View className="h-full bg-[#1976D2] rounded-full" style={{ width: `${session.averageAccuracy}%` }} />
                  </View>
                </View>
                
              </View>
            ))}
          </View>
        )}
        
      </ScrollView>
    </SafeAreaView>
  );
}
