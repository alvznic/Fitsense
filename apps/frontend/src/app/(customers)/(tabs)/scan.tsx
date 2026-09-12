import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

export default function ScanScreen() {
  const router = useRouter();

  const scanExercises = [
    {
      id: 'bicep_curl',
      title: 'BICEP CURLS',
      category: 'Arms & Biceps',
      icon: 'barbell',
      color: '#00F0FF',
      description: 'Tracks elbow flare, body swing, and counts full extension reps.',
    },
    {
      id: 'lateral_raise',
      title: 'LATERAL RAISES',
      category: 'Shoulders & Delts',
      icon: 'fitness',
      color: '#FF0055',
      description: 'Monitors back lean, arm height, and elbow symmetry.',
    },
  ];

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Header */}
      <View className="px-6 pt-3 pb-3 bg-[#F8FAFC]">
        <Text className="text-slate-400 text-[11px] font-black tracking-widest uppercase mb-1">
          FIT-SENSE COMPUTER VISION
        </Text>
        <Text className="text-3xl font-black text-slate-900 tracking-tight">
          AI Pose Tracker
        </Text>
        <Text className="text-slate-500 text-xs font-medium mt-1">
          Select an exercise below to start live camera tracking with instant voice coaching.
        </Text>
      </View>

      <ScrollView 
        className="flex-1 px-6 pt-2" 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {scanExercises.map((item) => (
          <TouchableOpacity
            key={item.id}
            activeOpacity={0.85}
            onPress={() => router.push({
              pathname: '/(customers)/workout/tracker',
              params: { id: item.id }
            })}
            className="bg-[#0F1428] rounded-[26px] p-5 mb-4 shadow-md relative overflow-hidden border border-slate-800"
          >
            {/* Glowing Accent */}
            <View 
              className="absolute top-0 right-0 w-36 h-36 rounded-full opacity-20 -mr-10 -mt-10"
              style={{ backgroundColor: item.color }}
            />

            <View className="flex-row items-center justify-between mb-3 z-10">
              <View className="flex-row items-center flex-1">
                <View 
                  className="w-11 h-11 rounded-2xl items-center justify-center mr-3 border border-white/10"
                  style={{ backgroundColor: `${item.color}20` }}
                >
                  <Ionicons name={item.icon as any} size={22} color={item.color} />
                </View>
                <View>
                  <Text className="text-white font-black text-base tracking-wide">
                    {item.title}
                  </Text>
                  <Text className="text-slate-400 text-xs font-semibold">
                    {item.category}
                  </Text>
                </View>
              </View>

              <View 
                className="px-3 py-1.5 rounded-full flex-row items-center"
                style={{ backgroundColor: `${item.color}25` }}
              >
                <Text className="font-black text-xs" style={{ color: item.color }}>
                  START
                </Text>
                <Ionicons name="chevron-forward" size={14} color={item.color} style={{ marginLeft: 2 }} />
              </View>
            </View>

            <Text className="text-slate-300 text-xs leading-4 z-10">
              {item.description}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
