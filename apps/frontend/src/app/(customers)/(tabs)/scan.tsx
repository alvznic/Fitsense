import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { getLatestScan, ScanResult } from '../../../services/bodyScanner';

export default function ScanScreen() {
  const router = useRouter();
  const [latestScan, setLatestScan] = useState<ScanResult | null>(null);

  // Reload latest scan whenever user focuses this screen
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      getLatestScan().then((res) => {
        if (isMounted) setLatestScan(res);
      });
      return () => {
        isMounted = false;
      };
    }, [])
  );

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
    {
      id: 'shoulder_press',
      title: 'SHOULDER PRESS',
      category: 'Shoulders & Triceps',
      icon: 'arrow-up-circle',
      color: '#7000FF',
      description: 'Checks overhead lockout, core stability, and pressing bar path.',
    },
    {
      id: 'pushup',
      title: 'PUSH UPS',
      category: 'Chest & Core',
      icon: 'shield',
      color: '#FFB800',
      description: 'Monitors chest depth, hip sag, and elbow tuck angle.',
    },
    {
      id: 'bodyweight_squats',
      title: 'BODYWEIGHT SQUATS',
      category: 'Legs & Quads',
      icon: 'body',
      color: '#00F0FF',
      description: 'Tracks squat depth, knee valgus, and torso uprightness.',
    },
  ];

  return (
    <SafeAreaView className="flex-1 bg-[#090D1A]" edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor="#090D1A" />

      {/* Header */}
      <View className="px-6 pt-3 pb-3 bg-[#090D1A]">
        <Text className="text-cyan-400 text-[11px] font-black tracking-widest uppercase mb-1">
          FIT-SENSE COMPUTER VISION
        </Text>
        <Text className="text-3xl font-black text-white tracking-tight">
          AI Vision Hub
        </Text>
        <Text className="text-slate-400 text-xs font-medium mt-1">
          Full-body biometric scans and real-time exercise motion tracking.
        </Text>
      </View>

      <ScrollView
        className="flex-1 px-6 pt-2"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* ─── FEATURED HERO: AI BODY & POSTURE SCANNER ─── */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => router.push('/(customers)/scan/camera')}
          className="bg-gradient-to-br from-[#121A30] to-[#0A0F1D] rounded-[28px] p-6 mb-6 shadow-xl relative overflow-hidden border border-cyan-500/30"
        >
          {/* Glowing Neon Accents */}
          <View className="absolute top-0 right-0 w-44 h-44 rounded-full bg-cyan-500/10 blur-2xl -mr-10 -mt-10" />
          <View className="absolute bottom-0 left-0 w-32 h-32 rounded-full bg-purple-500/10 blur-xl -ml-8 -mb-8" />

          {/* Badge */}
          <View className="flex-row items-center justify-between mb-4 z-10">
            <View className="bg-cyan-400/20 px-3 py-1 rounded-full border border-cyan-400/40 flex-row items-center">
              <View className="w-2 h-2 rounded-full bg-cyan-400 mr-1.5 animate-pulse" />
              <Text className="text-cyan-300 text-[10px] font-black uppercase tracking-wider">
                COMPUTER VISION • 5-SEC SCAN
              </Text>
            </View>

            <Ionicons name="sparkles" size={18} color="#00F0FF" />
          </View>

          {/* Title & Description */}
          <Text className="text-white text-2xl font-black tracking-tight mb-2 z-10">
            Body & Muscle Scanner
          </Text>
          <Text className="text-slate-300 text-xs leading-5 mb-5 z-10">
            Determine your somatotype, V-taper ratio, left-vs-right muscle symmetry, and joint posture alignment with zero extra hardware.
          </Text>

          {/* If previous scan exists: show mini scorecard */}
          {latestScan ? (
            <View className="bg-slate-900/80 rounded-2xl p-3.5 mb-4 border border-white/10 flex-row items-center justify-between z-10">
              <View>
                <Text className="text-slate-400 text-[10px] font-bold uppercase">Last Scan Result</Text>
                <Text className="text-white font-black text-sm mt-0.5">
                  Posture: <Text className="text-cyan-400">{latestScan.posture.score}/100</Text> • {latestScan.muscle_metrics.somatotype.split(' ')[0]}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => router.push({
                  pathname: '/(customers)/scan/results',
                  params: { scanId: latestScan.id },
                })}
                className="bg-white/10 px-3 py-1.5 rounded-full border border-white/20"
              >
                <Text className="text-white text-xs font-bold">View Report</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View className="flex-row items-center space-x-3 mb-4 z-10">
              <View className="bg-white/5 rounded-xl px-2.5 py-1 border border-white/5">
                <Text className="text-slate-300 text-[11px] font-semibold">📏 V-Taper</Text>
              </View>
              <View className="bg-white/5 rounded-xl px-2.5 py-1 border border-white/5 ml-2">
                <Text className="text-slate-300 text-[11px] font-semibold">⚖️ Symmetry</Text>
              </View>
              <View className="bg-white/5 rounded-xl px-2.5 py-1 border border-white/5 ml-2">
                <Text className="text-slate-300 text-[11px] font-semibold">🦴 Posture</Text>
              </View>
            </View>
          )}

          {/* Launch Action Button */}
          <View className="bg-cyan-400 rounded-2xl py-3.5 items-center flex-row justify-center z-10 shadow-lg shadow-cyan-500/40">
            <Ionicons name="camera" size={18} color="#0B132B" style={{ marginRight: 6 }} />
            <Text className="text-slate-950 font-black text-xs uppercase tracking-wider">
              {latestScan ? 'Take New Monthly Scan' : 'Start 5-Second Body Scan'}
            </Text>
          </View>
        </TouchableOpacity>

        {/* ─── LIVE EXERCISE COACHING LIST ─── */}
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider">
            Live Exercise Coaching
          </Text>
          <Text className="text-slate-500 text-[11px]">Real-time Form & Reps</Text>
        </View>

        {scanExercises.map((item) => (
          <TouchableOpacity
            key={item.id}
            activeOpacity={0.85}
            onPress={() =>
              router.push({
                pathname: '/(customers)/workout/tracker',
                params: { 
                  id: item.id,
                  exerciseName: item.title,
                  targetReps: '12',
                  targetSets: '3',
                  setIndex: '0',
                },
              })
            }
            className="bg-[#0F1428] rounded-[24px] p-5 mb-3.5 shadow-md relative overflow-hidden border border-slate-800"
          >
            {/* Glowing Accent */}
            <View
              className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-15 -mr-10 -mt-10"
              style={{ backgroundColor: item.color }}
            />

            <View className="flex-row items-center justify-between mb-2.5 z-10">
              <View className="flex-row items-center flex-1">
                <View
                  className="w-10 h-10 rounded-2xl items-center justify-center mr-3 border border-white/10"
                  style={{ backgroundColor: `${item.color}20` }}
                >
                  <Ionicons name={item.icon as any} size={20} color={item.color} />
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
                  TRACK
                </Text>
                <Ionicons name="chevron-forward" size={14} color={item.color} style={{ marginLeft: 2 }} />
              </View>
            </View>

            <Text className="text-slate-400 text-xs leading-4 z-10">
              {item.description}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
