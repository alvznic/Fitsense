import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StatusBar, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  getLatestScan,
  generateSampleScanResult,
  ScanResult,
} from '../../../services/bodyScanner';

export default function ScanScreen() {
  const router = useRouter();
  const [latestScan, setLatestScan] = useState<ScanResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);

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

  const handlePreviewSample = async () => {
    setIsLoading(true);
    try {
      const sample = await generateSampleScanResult();
      setLatestScan(sample);
      router.push({
        pathname: '/(customers)/scan/results',
        params: { scanId: sample.id },
      });
    } finally {
      setIsLoading(false);
    }
  };

  const exerciseTrackers = [
    {
      id: 'dumbbell_bicep_curls',
      title: 'Dumbbell Bicep Curls',
      muscleGroup: 'Arms (Biceps)',
      trackingPoints: 'Elbow flare, arm swing, full flexion and extension',
      icon: 'barbell-outline',
      badgeColor: '#0284C7',
    },
    {
      id: 'dumbbell_lateral_raises',
      title: 'Dumbbell Lateral Raises',
      muscleGroup: 'Shoulders (Lateral Delts)',
      trackingPoints: 'Torso lean, parallel arm height, bilateral symmetry',
      icon: 'fitness-outline',
      badgeColor: '#0D9488',
    },
    {
      id: 'dumbbell_shoulder_press',
      title: 'Dumbbell Shoulder Press',
      muscleGroup: 'Shoulders & Triceps',
      trackingPoints: 'Overhead lockout, pressing path, core stability',
      icon: 'arrow-up-circle-outline',
      badgeColor: '#6366F1',
    },
    {
      id: 'bodyweight_push_ups',
      title: 'Bodyweight Push-Ups',
      muscleGroup: 'Chest & Core',
      trackingPoints: 'Chest depth, hip sag, elbow tuck angle (45 degrees)',
      icon: 'shield-checkmark-outline',
      badgeColor: '#D97706',
    },
    {
      id: 'bodyweight_squats',
      title: 'Bodyweight Squats',
      muscleGroup: 'Legs (Quads & Glutes)',
      trackingPoints: 'Parallel depth, knee valgus collapse, upright torso',
      icon: 'body-outline',
      badgeColor: '#059669',
    },
  ];

  return (
    <SafeAreaView className="flex-1 bg-[#090D1A]" edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor="#090D1A" />

      {/* Screen Header */}
      <View className="px-6 pt-3 pb-4 bg-[#090D1A]">
        <Text className="text-cyan-400 text-xs font-bold tracking-wider uppercase mb-1">
          COMPUTER VISION & BIOMETRICS
        </Text>
        <Text className="text-3xl font-black text-white tracking-tight">
          AI Body & Posture Scan
        </Text>
        <Text className="text-slate-400 text-xs font-medium mt-1 leading-4">
          Skeletal alignment assessment, anthropometric proportions, and real-time exercise tracking.
        </Text>
      </View>

      <ScrollView
        className="flex-1 px-6 pt-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 110 }}
      >
        {/* ─── HERO: FULL BODY BIOMETRIC DIAGNOSTIC ─── */}
        <View className="bg-[#0F172A] rounded-3xl p-5 mb-6 border border-slate-800">
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-row items-center">
              <View className="w-8 h-8 rounded-xl bg-cyan-500/10 items-center justify-center border border-cyan-500/30 mr-2.5">
                <Ionicons name="scan-outline" size={18} color="#00E5FF" />
              </View>
              <Text className="text-white text-base font-black">
                Full-Body Diagnostic
              </Text>
            </View>

            <View className="bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-700">
              <Text className="text-cyan-400 text-[10px] font-bold uppercase tracking-wider">
                MediaPipe Vision
              </Text>
            </View>
          </View>

          {latestScan ? (
            /* Previous Scan Scorecard */
            <View className="mb-4">
              <View className="bg-slate-900/90 rounded-2xl p-4 border border-slate-800 mb-3">
                <View className="flex-row items-center justify-between">
                  <View>
                    <Text className="text-slate-400 text-[11px] font-bold uppercase tracking-wider">
                      Latest Posture Score
                    </Text>
                    <View className="flex-row items-baseline mt-1">
                      <Text className="text-white text-3xl font-black">
                        {latestScan.posture.score}
                      </Text>
                      <Text className="text-slate-500 text-sm font-semibold ml-1">/ 100</Text>
                    </View>
                  </View>

                  <View className="items-end">
                    <View className={`px-2.5 py-1 rounded-full border ${
                      latestScan.posture.score >= 80
                        ? 'bg-emerald-500/15 border-emerald-500/30'
                        : 'bg-amber-500/15 border-amber-500/30'
                    }`}>
                      <Text className={`text-[11px] font-black uppercase ${
                        latestScan.posture.score >= 80 ? 'text-emerald-400' : 'text-amber-400'
                      }`}>
                        {latestScan.posture.score >= 80 ? 'Optimal Alignment' : 'Mild Compensation'}
                      </Text>
                    </View>
                    <Text className="text-slate-500 text-[10px] mt-1 font-medium">
                      {new Date(latestScan.scannedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </Text>
                  </View>
                </View>

                {/* Metric Summary Chips */}
                <View className="flex-row justify-between pt-3 mt-3 border-t border-slate-800/80">
                  <View>
                    <Text className="text-slate-500 text-[10px] uppercase font-bold">V-Taper</Text>
                    <Text className="text-cyan-400 font-black text-xs mt-0.5">
                      {latestScan.muscle_metrics.v_taper_ratio}
                    </Text>
                  </View>
                  <View>
                    <Text className="text-slate-500 text-[10px] uppercase font-bold">Arm Balance</Text>
                    <Text className="text-emerald-400 font-black text-xs mt-0.5">
                      {latestScan.muscle_metrics.arm_symmetry_score}%
                    </Text>
                  </View>
                  <View>
                    <Text className="text-slate-500 text-[10px] uppercase font-bold">Shoulders</Text>
                    <Text className="text-slate-300 font-black text-xs mt-0.5">
                      {latestScan.posture.shoulder_status}
                    </Text>
                  </View>
                  <View>
                    <Text className="text-slate-500 text-[10px] uppercase font-bold">Archetype</Text>
                    <Text className="text-slate-300 font-black text-xs mt-0.5">
                      {latestScan.muscle_metrics.somatotype.split(' ')[0]}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Action Buttons */}
              <View className="flex-row gap-2.5">
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => router.push('/(customers)/scan/camera')}
                  className="flex-1 bg-cyan-400 py-3.5 px-4 rounded-xl items-center justify-center flex-row shadow-sm"
                >
                  <Ionicons name="camera" size={17} color="#090D1A" style={{ marginRight: 6 }} />
                  <Text className="text-slate-950 font-black text-xs uppercase tracking-wider">
                    Take New Scan
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() =>
                    router.push({
                      pathname: '/(customers)/scan/results',
                      params: { scanId: latestScan.id },
                    })
                  }
                  className="bg-slate-800 py-3.5 px-4 rounded-xl items-center justify-center border border-slate-700"
                >
                  <Text className="text-white font-bold text-xs">
                    View Report
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            /* First-Time Scan Onboarding Card */
            <View>
              <Text className="text-slate-300 text-xs leading-5 mb-4">
                Measures skeletal alignment, shoulder and pelvic balance, V-taper ratio, and provides personalized prehab exercises.
              </Text>

              {/* 3 Structured Benefit Points */}
              <View className="space-y-2 mb-5">
                <View className="flex-row items-center">
                  <Ionicons name="checkmark-circle" size={15} color="#00E5FF" style={{ marginRight: 8 }} />
                  <Text className="text-slate-300 text-xs font-medium">
                    Joint alignment check for shoulders, pelvis, and knees
                  </Text>
                </View>
                <View className="flex-row items-center">
                  <Ionicons name="checkmark-circle" size={15} color="#00E5FF" style={{ marginRight: 8 }} />
                  <Text className="text-slate-300 text-xs font-medium">
                    Bilateral muscle symmetry and V-taper ratio
                  </Text>
                </View>
                <View className="flex-row items-center">
                  <Ionicons name="checkmark-circle" size={15} color="#00E5FF" style={{ marginRight: 8 }} />
                  <Text className="text-slate-300 text-xs font-medium">
                    Corrective exercise recommendations based on detected posture
                  </Text>
                </View>
              </View>

              <View className="flex-row gap-2.5">
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => router.push('/(customers)/scan/camera')}
                  className="flex-1 bg-cyan-400 py-3.5 px-4 rounded-xl items-center justify-center flex-row shadow-sm"
                >
                  <Ionicons name="camera" size={18} color="#090D1A" style={{ marginRight: 6 }} />
                  <Text className="text-slate-950 font-black text-xs uppercase tracking-wider">
                    Start Full Body Scan
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handlePreviewSample}
                  disabled={isLoading}
                  className="bg-slate-800 py-3.5 px-4 rounded-xl items-center justify-center border border-slate-700"
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#00E5FF" />
                  ) : (
                    <Text className="text-slate-300 font-bold text-xs">
                      Demo Sample
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* ─── LIVE EXERCISE MOTION TRACKING LIST ─── */}
        <View className="flex-row items-center justify-between mb-3">
          <View>
            <Text className="text-white text-base font-black tracking-tight">
              Real-Time Form Tracking
            </Text>
            <Text className="text-slate-400 text-xs font-medium">
              Live feedback on joint angles, tempo, and reps
            </Text>
          </View>
        </View>

        {exerciseTrackers.map((item) => (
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
                  restSecs: '60',
                },
              })
            }
            className="bg-[#0F172A] rounded-2xl p-4 mb-3 border border-slate-800"
          >
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center flex-1 mr-3">
                <View
                  className="w-10 h-10 rounded-xl items-center justify-center mr-3 border border-slate-700"
                  style={{ backgroundColor: `${item.badgeColor}20` }}
                >
                  <Ionicons name={item.icon as any} size={20} color={item.badgeColor} />
                </View>
                <View className="flex-1">
                  <Text className="text-white font-black text-sm tracking-wide">
                    {item.title}
                  </Text>
                  <Text className="text-slate-400 text-xs font-medium">
                    {item.muscleGroup}
                  </Text>
                </View>
              </View>

              <View
                className="px-3 py-1.5 rounded-lg flex-row items-center border"
                style={{
                  backgroundColor: `${item.badgeColor}15`,
                  borderColor: `${item.badgeColor}40`,
                }}
              >
                <Text className="font-bold text-[11px] uppercase tracking-wider" style={{ color: item.badgeColor }}>
                  Track Reps
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={13}
                  color={item.badgeColor}
                  style={{ marginLeft: 3 }}
                />
              </View>
            </View>

            <View className="bg-slate-900/60 rounded-xl px-3 py-2 border border-slate-800/80">
              <Text className="text-slate-400 text-[11px] leading-4">
                Checks: {item.trackingPoints}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
