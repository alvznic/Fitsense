import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StatusBar, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { api } from '../../../services/api';
import { isExerciseCompatibleWithEquipment } from '../../../utils/exerciseSwap';
import {
  getLatestScan,
  generateSampleScanResult,
  ScanResult,
} from '../../../services/bodyScanner';
import { PreScanCheckinModal, PreScanCheckinData } from '../../../components/customers/PreScanCheckinModal';
import { fetchMesocycleStatus, MesocycleStatus } from '../../../services/mesocycleProgression';

export default function ScanScreen() {
  const router = useRouter();
  const [latestScan, setLatestScan] = useState<ScanResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [userEquipment, setUserEquipment] = useState<string[] | null>(null);
  const [mesocycleStatus, setMesocycleStatus] = useState<MesocycleStatus | null>(null);
  const [checkinModalOpen, setCheckinModalOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      getLatestScan().then((res) => {
        if (isMounted) setLatestScan(res);
      });
      fetchMesocycleStatus()
        .then((res) => {
          if (isMounted) setMesocycleStatus(res);
        })
        .catch(() => {});
      api
        .get('/auth/profile')
        .then((res) => {
          if (isMounted && Array.isArray(res.data?.equipment)) {
            setUserEquipment(res.data.equipment);
          }
        })
        .catch(() => {
          // Keep safe bodyweight default if profile is temporarily unreachable
        });
      return () => {
        isMounted = false;
      };
    }, [])
  );

  const handleConfirmPreScan = async (checkinData: PreScanCheckinData) => {
    setCheckinModalOpen(false);
    try {
      await api.put('/auth/profile', {
        weight: checkinData.weight,
        weightUnit: checkinData.weightUnit,
        ...(checkinData.jointAches.length > 0 ? { injuries: checkinData.jointAches } : {}),
      });
    } catch {}
    router.push({
      pathname: '/(customers)/scan/camera',
      params: {
        is28DayRescan: 'true',
        calibratedWeight: String(checkinData.weight),
        weightUnit: checkinData.weightUnit,
        rpeRating: checkinData.rpeRating,
      },
    });
  };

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
      badgeColor: '#8B0000',
      equipment: 'Dumbbells',
    },
    {
      id: 'resistance_band_bicep_curls',
      title: 'Resistance Band Bicep Curls',
      muscleGroup: 'Arms (Biceps)',
      trackingPoints: 'Elbow pin at sides, band tension control, full range of motion',
      icon: 'barbell-outline',
      badgeColor: '#8B0000',
      equipment: 'Resistance Bands',
    },
    {
      id: 'dumbbell_lateral_raises',
      title: 'Dumbbell Lateral Raises',
      muscleGroup: 'Shoulders (Lateral Delts)',
      trackingPoints: 'Torso lean, parallel arm height, bilateral symmetry',
      icon: 'fitness-outline',
      badgeColor: '#0D9488',
      equipment: 'Dumbbells',
    },
    {
      id: 'resistance_band_lateral_raises',
      title: 'Resistance Band Lateral Raises',
      muscleGroup: 'Shoulders (Lateral Delts)',
      trackingPoints: 'Torso stability, controlled abduction height, symmetry',
      icon: 'fitness-outline',
      badgeColor: '#0D9488',
      equipment: 'Resistance Bands',
    },
    {
      id: 'dumbbell_shoulder_press',
      title: 'Dumbbell Shoulder Press',
      muscleGroup: 'Shoulders & Triceps',
      trackingPoints: 'Overhead lockout, pressing path, core stability',
      icon: 'arrow-up-circle-outline',
      badgeColor: '#6366F1',
      equipment: 'Dumbbells',
    },
    {
      id: 'kettlebell_overhead_press',
      title: 'Kettlebell Overhead Press',
      muscleGroup: 'Shoulders & Core',
      trackingPoints: 'Vertical rack path, stacked ribs, overhead lockout',
      icon: 'arrow-up-circle-outline',
      badgeColor: '#6366F1',
      equipment: 'Kettlebell',
    },
    {
      id: 'resistance_band_shoulder_press',
      title: 'Resistance Band Shoulder Press',
      muscleGroup: 'Shoulders & Triceps',
      trackingPoints: 'Constant band tension, overhead path, core bracing',
      icon: 'arrow-up-circle-outline',
      badgeColor: '#6366F1',
      equipment: 'Resistance Bands',
    },
    {
      id: 'goblet_squats_kettlebell',
      title: 'Kettlebell Goblet Squats',
      muscleGroup: 'Legs (Quads & Glutes)',
      trackingPoints: 'Chest-high bell rack, parallel squat depth, knee alignment',
      icon: 'body-outline',
      badgeColor: '#059669',
      equipment: 'Kettlebell',
    },
    {
      id: 'bodyweight_push_ups',
      title: 'Bodyweight Push-Ups',
      muscleGroup: 'Chest & Core',
      trackingPoints: 'Chest depth, hip sag, elbow tuck angle (45 degrees)',
      icon: 'shield-checkmark-outline',
      badgeColor: '#EA580C',
      equipment: 'Bodyweight',
    },
    {
      id: 'bodyweight_squats',
      title: 'Bodyweight Squats',
      muscleGroup: 'Legs (Quads & Glutes)',
      trackingPoints: 'Parallel depth, knee valgus collapse, upright torso',
      icon: 'body-outline',
      badgeColor: '#059669',
      equipment: 'Bodyweight',
    },
    {
      id: 'dumbbell_shrugs',
      title: 'Dumbbell Shrugs',
      muscleGroup: 'Upper Back & Traps',
      trackingPoints: 'Trapezius elevation, arm straightness, torso sway stability',
      icon: 'fitness-outline',
      badgeColor: '#10B981',
      equipment: 'Dumbbells',
    },
    {
      id: 'bodyweight_calf_raises',
      title: 'Bodyweight Calf Raises',
      muscleGroup: 'Lower Legs & Calves',
      trackingPoints: 'Ankle plantarflexion height, straight knee alignment, top pause',
      icon: 'walk-outline',
      badgeColor: '#14B8A6',
      equipment: 'Bodyweight',
    },
  ];

  const visibleTrackers = exerciseTrackers.filter((item) =>
    isExerciseCompatibleWithEquipment(
      item.title,
      item.equipment,
      userEquipment ?? ['Bodyweight only']
    )
  );

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Screen Header */}
      <View className="px-6 pt-3 pb-3 bg-[#F8FAFC]">
        <View className="flex-row items-center justify-between mb-1">
          <Text className="text-slate-400 text-[11px] font-black tracking-widest uppercase">
            COMPUTER VISION & BIOMETRICS
          </Text>
          <View className="bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200/70">
            <Text className="text-[#8B0000] text-[10px] font-black uppercase tracking-wider">
              AI Vision 2.0
            </Text>
          </View>
        </View>
        <Text className="text-3xl font-black text-slate-900 tracking-tight">
          AI Body & Posture Scan
        </Text>
        <Text className="text-slate-500 text-xs font-medium mt-1 leading-4">
          Skeletal alignment assessment, anthropometric proportions, and real-time exercise tracking.
        </Text>
      </View>

      <ScrollView
        className="flex-1 px-6 pt-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 110 }}
      >
        {/* ─── HERO: FULL BODY BIOMETRIC DIAGNOSTIC ─── */}
        <View className="bg-white rounded-[26px] p-5 mb-5 border border-slate-100 shadow-sm">
          <View className="flex-row items-center justify-between mb-3.5">
            <View className="flex-row items-center">
              <View className="w-9 h-9 rounded-2xl bg-rose-50 items-center justify-center border border-rose-100/70 mr-2.5">
                <Ionicons name="scan-outline" size={18} color="#8B0000" />
              </View>
              <Text className="text-slate-900 text-base font-black">
                Full-Body Diagnostic
              </Text>
            </View>

            <View className="bg-slate-50 px-2.5 py-1 rounded-full border border-slate-200/60">
              <Text className="text-slate-600 text-[10px] font-black uppercase tracking-wider">
                MediaPipe Vision
              </Text>
            </View>
          </View>

          {latestScan ? (
            /* Previous Scan Scorecard */
            <View>
              <View className="bg-slate-50 rounded-2xl p-4 border border-slate-200/70 mb-3.5">
                <View className="flex-row items-center justify-between">
                  <View>
                    <Text className="text-slate-400 text-[11px] font-bold uppercase tracking-wider">
                      Latest Posture Score
                    </Text>
                    <View className="flex-row items-baseline mt-1">
                      <Text className="text-slate-900 text-3xl font-black">
                        {latestScan.posture.score}
                      </Text>
                      <Text className="text-slate-400 text-sm font-semibold ml-1">/ 100</Text>
                    </View>
                  </View>

                  <View className="items-end">
                    <View
                      className={`px-2.5 py-1 rounded-full border ${
                        latestScan.posture.score >= 80
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-amber-50 border-amber-200'
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-black uppercase ${
                          latestScan.posture.score >= 80 ? 'text-emerald-800' : 'text-amber-800'
                        }`}
                      >
                        {latestScan.posture.score >= 80 ? 'Optimal Alignment' : 'Mild Compensation'}
                      </Text>
                    </View>
                    <Text className="text-slate-400 text-[10px] mt-1 font-mono font-medium">
                      {new Date(latestScan.scannedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </Text>
                  </View>
                </View>

                {/* Metric Summary Chips */}
                <View className="flex-row justify-between pt-3 mt-3 border-t border-slate-200/60">
                  <View>
                    <Text className="text-slate-400 text-[10px] uppercase font-bold">V-Taper</Text>
                    <Text className="text-slate-900 font-black text-xs font-mono mt-0.5">
                      {latestScan.muscle_metrics.v_taper_ratio}
                      {latestScan.muscle_metrics.v_taper_ratio >= 1.32
                        ? ' (Athletic V)'
                        : latestScan.muscle_metrics.v_taper_ratio >= 1.22
                        ? ' (Moderate)'
                        : ' (Solid)'}
                    </Text>
                  </View>
                  <View>
                    <Text className="text-slate-400 text-[10px] uppercase font-bold">Arm Balance</Text>
                    <Text className="text-emerald-700 font-black text-xs font-mono mt-0.5">
                      {latestScan.muscle_metrics.arm_symmetry_score}%
                    </Text>
                  </View>
                  <View>
                    <Text className="text-slate-400 text-[10px] uppercase font-bold">Shoulders</Text>
                    <Text className="text-slate-800 font-black text-xs mt-0.5">
                      {latestScan.posture.shoulder_status}
                    </Text>
                  </View>
                  <View>
                    <Text className="text-slate-400 text-[10px] uppercase font-bold">Archetype</Text>
                    <Text className="text-slate-800 font-black text-xs mt-0.5">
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
                  className="flex-1 bg-[#8B0000] py-3.5 px-4 rounded-xl items-center justify-center flex-row shadow-sm"
                >
                  <Ionicons name="camera" size={17} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text className="text-white font-black text-xs uppercase tracking-wider">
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
                  className="bg-slate-100 py-3.5 px-4 rounded-xl items-center justify-center border border-slate-200/80"
                >
                  <Text className="text-slate-700 font-bold text-xs">
                    View Report
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            /* First-Time Scan Onboarding Card */
            <View>
              <Text className="text-slate-600 text-xs leading-5 mb-4 font-medium">
                Measures skeletal alignment, shoulder and pelvic balance, V-taper ratio, and provides personalized prehab exercises.
              </Text>

              <View className="gap-2.5 mb-5">
                <View className="flex-row items-center">
                  <Ionicons name="checkmark-circle" size={16} color="#8B0000" style={{ marginRight: 8 }} />
                  <Text className="text-slate-700 text-xs font-semibold">
                    Joint alignment check for shoulders, pelvis, and knees
                  </Text>
                </View>
                <View className="flex-row items-center">
                  <Ionicons name="checkmark-circle" size={16} color="#8B0000" style={{ marginRight: 8 }} />
                  <Text className="text-slate-700 text-xs font-semibold">
                    Bilateral muscle symmetry and V-taper ratio
                  </Text>
                </View>
                <View className="flex-row items-center">
                  <Ionicons name="checkmark-circle" size={16} color="#8B0000" style={{ marginRight: 8 }} />
                  <Text className="text-slate-700 text-xs font-semibold">
                    Corrective exercise recommendations based on detected posture
                  </Text>
                </View>
              </View>

              <View className="flex-row gap-2.5">
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => router.push('/(customers)/scan/camera')}
                  className="flex-1 bg-[#8B0000] py-3.5 px-4 rounded-xl items-center justify-center flex-row shadow-sm"
                >
                  <Ionicons name="camera" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text className="text-white font-black text-xs uppercase tracking-wider">
                    Start Full Body Scan
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handlePreviewSample}
                  disabled={isLoading}
                  className="bg-slate-100 py-3.5 px-4 rounded-xl items-center justify-center border border-slate-200/80"
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#8B0000" />
                  ) : (
                    <Text className="text-slate-700 font-bold text-xs">
                      Demo Sample
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Always Visible 28-Day Progression Check-In Button */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setCheckinModalOpen(true)}
            className="mt-3 bg-rose-50 border border-rose-200 py-3.5 px-4 rounded-xl items-center justify-center flex-row shadow-2xs"
          >
            <Ionicons name="sparkles" size={16} color="#8B0000" style={{ marginRight: 6 }} />
            <Text className="text-[#8B0000] font-black text-xs uppercase tracking-wider">
              28-Day Progression Check-In
            </Text>
          </TouchableOpacity>
        </View>

        {/* ─── SCAN ACCURACY & PREPARATION GUIDE ─── */}
        <View className="bg-white rounded-[26px] p-5 mb-5 border border-slate-100 shadow-sm">
          <View className="flex-row items-center justify-between mb-4">
            <View className="flex-row items-center">
              <View className="w-9 h-9 rounded-2xl bg-amber-50 items-center justify-center border border-amber-200/70 mr-2.5">
                <Ionicons name="sparkles-outline" size={18} color="#D97706" />
              </View>
              <View>
                <Text className="text-slate-900 text-sm font-black">
                  Precision Scanning Guide
                </Text>
                <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                  5 rules for 95%+ diagnostic accuracy
                </Text>
              </View>
            </View>
          </View>

          <View className="gap-3.5">
            {/* Guide 1: Phone Elevation */}
            <View className="flex-row items-start">
              <View className="w-7 h-7 rounded-xl bg-slate-50 items-center justify-center border border-slate-200/60 mr-3 mt-0.5">
                <Ionicons name="phone-portrait-outline" size={14} color="#8B0000" />
              </View>
              <View className="flex-1">
                <Text className="text-slate-800 text-xs font-black">Waist-Height Camera Placement</Text>
                <Text className="text-slate-500 text-[11px] leading-4 font-medium mt-0.5">
                  Prop phone on a table or shelf ~3–4 ft high, perpendicular (0° vertical tilt). Avoid tilting up from the floor.
                </Text>
              </View>
            </View>

            {/* Guide 2: Distance */}
            <View className="flex-row items-start">
              <View className="w-7 h-7 rounded-xl bg-slate-50 items-center justify-center border border-slate-200/60 mr-3 mt-0.5">
                <Ionicons name="resize-outline" size={14} color="#8B0000" />
              </View>
              <View className="flex-1">
                <Text className="text-slate-800 text-xs font-black">Step Back 6 to 8 Feet</Text>
                <Text className="text-slate-500 text-[11px] leading-4 font-medium mt-0.5">
                  Step back until your entire body (head crown to shoe soles) fits completely inside the camera reticle with a small margin.
                </Text>
              </View>
            </View>

            {/* Guide 3: The A-Stance */}
            <View className="flex-row items-start">
              <View className="w-7 h-7 rounded-xl bg-slate-50 items-center justify-center border border-slate-200/60 mr-3 mt-0.5">
                <Ionicons name="body-outline" size={14} color="#8B0000" />
              </View>
              <View className="flex-1">
                <Text className="text-slate-800 text-xs font-black">The "A-Stance" (Arm Clearance)</Text>
                <Text className="text-slate-500 text-[11px] leading-4 font-medium mt-0.5">
                  Stand upright with hands flared 2–3 inches away from your torso. This prevents upper arms from blending into your waist mask.
                </Text>
              </View>
            </View>

            {/* Guide 4: Apparel & Lighting */}
            <View className="flex-row items-start">
              <View className="w-7 h-7 rounded-xl bg-slate-50 items-center justify-center border border-slate-200/60 mr-3 mt-0.5">
                <Ionicons name="shirt-outline" size={14} color="#8B0000" />
              </View>
              <View className="flex-1">
                <Text className="text-slate-800 text-xs font-black">Fitted Apparel & Front Light</Text>
                <Text className="text-slate-500 text-[11px] leading-4 font-medium mt-0.5">
                  Wear form-fitting athletic wear against a contrasting, plain wall. Ensure front lighting to avoid deep body shadows.
                </Text>
              </View>
            </View>

            {/* Guide 5: Dual Front + Side Mode */}
            <View className="flex-row items-start">
              <View className="w-7 h-7 rounded-xl bg-slate-50 items-center justify-center border border-slate-200/60 mr-3 mt-0.5">
                <Ionicons name="refresh-outline" size={14} color="#8B0000" />
              </View>
              <View className="flex-1">
                <Text className="text-slate-800 text-xs font-black">Complete Front + Side (360°) Views</Text>
                <Text className="text-slate-500 text-[11px] leading-4 font-medium mt-0.5">
                  After front capture, turn 90° for side profile to enable plumb-line forward head and pelvic tilt diagnostics.
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* ─── LIVE EXERCISE MOTION TRACKING LIST ─── */}
        <View className="mb-3 px-1">
          <Text className="text-slate-400 text-[11px] font-black tracking-widest uppercase">
            REAL-TIME FORM TRACKING
          </Text>
          <Text className="text-slate-500 text-xs font-medium mt-0.5">
            Live feedback on joint angles, tempo, and reps
          </Text>
        </View>

        {visibleTrackers.map((item) => (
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
                  showGuide: '1',
                },
              })
            }
            className="bg-white rounded-2xl p-4 mb-3 border border-slate-100 shadow-sm"
          >
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center flex-1 mr-3">
                <View
                  className="w-10 h-10 rounded-xl items-center justify-center mr-3 border"
                  style={{
                    backgroundColor: `${item.badgeColor}12`,
                    borderColor: `${item.badgeColor}25`,
                  }}
                >
                  <Ionicons name={item.icon as any} size={20} color={item.badgeColor} />
                </View>
                <View className="flex-1">
                  <Text className="text-slate-900 font-black text-sm tracking-tight">
                    {item.title}
                  </Text>
                  <Text className="text-slate-500 text-xs font-medium">
                    {item.muscleGroup}
                  </Text>
                </View>
              </View>

              <View className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl flex-row items-center">
                <Text className="text-slate-700 font-bold text-[11px] uppercase tracking-wider">
                  Track Form
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={12}
                  color="#64748B"
                  style={{ marginLeft: 3 }}
                />
              </View>
            </View>

            <View className="bg-slate-50 rounded-xl px-3 py-2 border border-slate-100 mt-1">
              <Text className="text-slate-500 text-[11px] leading-4 font-medium">
                Checks: {item.trackingPoints}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
      {/* 28-Day Pre-Scan Biometric Calibration Modal */}
      <PreScanCheckinModal
        visible={checkinModalOpen}
        initialWeight={mesocycleStatus?.customerWeight || 57}
        initialUnit={(mesocycleStatus?.customerWeightUnit as any) || 'kg'}
        onClose={() => setCheckinModalOpen(false)}
        onConfirm={handleConfirmPreScan}
      />
    </SafeAreaView>
  );
}
