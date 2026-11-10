import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useOnboarding } from '../../context/OnboardingContext';
import { api } from '../../services/api';
import { getUser, saveUser } from '../../services/auth';
import { OnboardingProgressBar } from '../../components/OnboardingProgressBar';
import { getLatestScan, ScanResult } from '../../services/bodyScanner';

interface SomatotypeOption {
  id: 'Ectomorph' | 'Mesomorph' | 'Endomorph';
  title: string;
  tag: string;
  description: string;
  trainingBias: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const SOMATOTYPE_OPTIONS: SomatotypeOption[] = [
  {
    id: 'Ectomorph',
    title: 'Ectomorph',
    tag: 'Lean Build · Fast Metabolism',
    description: 'Slender frame with narrower shoulders and hips. Fast metabolic rate with challenges gaining muscle mass.',
    trainingBias: 'Higher rest (75-100s), heavy compound focus, controlled volume.',
    icon: 'flash-outline',
  },
  {
    id: 'Mesomorph',
    title: 'Mesomorph',
    tag: 'Athletic · Naturally Muscular',
    description: 'Medium bone structure, broad clavicles, and naturally athletic build. Rapid response to progressive resistance.',
    trainingBias: 'Classic hypertrophy (8-12 reps), balanced volume and rest (60-75s).',
    icon: 'barbell-outline',
  },
  {
    id: 'Endomorph',
    title: 'Endomorph',
    tag: 'Solid Build · High Raw Strength',
    description: 'Wider pelvis/waist structure, robust frame, high natural strength, and higher propensity for energy storage.',
    trainingBias: 'Metabolic density, shorter rest (45-60s), higher rep brackets (10-15 reps).',
    icon: 'fitness-outline',
  },
];

export default function SomatotypeScreen() {
  const router = useRouter();
  const { data, updateData } = useOnboarding();
  const [selectedSomatotype, setSelectedSomatotype] = useState<'Ectomorph' | 'Mesomorph' | 'Endomorph'>('Mesomorph');
  const [detectedScan, setDetectedScan] = useState<ScanResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Check if user already took a scan (or just came back from the camera scanner)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      getLatestScan().then((scan) => {
        if (!active || !scan) return;
        setDetectedScan(scan);
        const rawSoma = scan.muscle_metrics?.somatotype?.toLowerCase() || '';
        if (rawSoma.includes('ecto')) {
          setSelectedSomatotype('Ectomorph');
        } else if (rawSoma.includes('endo')) {
          setSelectedSomatotype('Endomorph');
        } else {
          setSelectedSomatotype('Mesomorph');
        }
      });
      return () => {
        active = false;
      };
    }, [])
  );

  const handleSelect = (id: 'Ectomorph' | 'Mesomorph' | 'Endomorph') => {
    setSelectedSomatotype(id);
  };

  const handleFinishOnboarding = async (chosenType: string = selectedSomatotype) => {
    try {
      setIsSubmitting(true);

      const postureSummary = detectedScan
        ? `Posture Score: ${detectedScan.posture.score}/100, Shoulder: ${detectedScan.posture.shoulder_status}, Pelvis: ${detectedScan.posture.pelvis_status}`
        : 'Optimal Alignment';

      const payload = {
        ...data,
        somatotype: chosenType,
        postureAssessment: postureSummary,
      };

      updateData({
        somatotype: chosenType,
        postureAssessment: postureSummary,
      });

      // 1. Submit final complete customer profile to backend
      await api.post('/auth/onboarding', payload);

      // 2. Mark onboarding complete in client auth storage
      const user = await getUser();
      if (user) {
        user.hasCompletedOnboarding = true;
        await saveUser(user);
      }

      // 3. Synthesize first AI personalized workout routine with somatotype calibration
      try {
        await api.post('/workouts/generate');
      } catch (aiErr) {
        console.warn('AI routine synthesis notice:', aiErr);
      }

      // 4. Enter main app dashboard
      router.replace('/(customers)/(tabs)');
    } catch (err: any) {
      console.error('Failed to complete onboarding:', err);
      Alert.alert(
        'Onboarding Error',
        err.response?.data?.message || 'Could not complete onboarding. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-10 flex-1">
        {/* Progress Bar (Step 16 of 16 - 100%) */}
        <View className="flex-row items-center mb-6">
          <OnboardingProgressBar step={16} totalSteps={16} />
        </View>

        {/* Title & Description */}
        <View className="items-center mb-3">
          <Text className="text-3xl font-bold text-[#990F02] mb-1.5 text-center tracking-tight">
            Biometric Baseline
          </Text>
          <Text className="text-gray-500 text-center text-xs px-2 leading-4">
            Select your body build (somatotype) or run a camera scan to calibrate your rep ranges, rest intervals, and volume.
          </Text>
        </View>

        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          {/* AI Camera Scan Action Card */}
          {detectedScan ? (
            /* Calibrated Scan Card */
            <View className="bg-white rounded-2xl p-4 mb-4 border border-emerald-200/80 shadow-xs">
              {/* Header Status */}
              <View className="flex-row items-center justify-between mb-3">
                <View className="flex-row items-center">
                  <View className="w-8 h-8 rounded-xl bg-emerald-50 items-center justify-center border border-emerald-200 mr-2.5">
                    <Ionicons name="checkmark-circle" size={18} color="#059669" />
                  </View>
                  <View>
                    <Text className="text-slate-900 font-extrabold text-sm">
                      Physique Analyzed
                    </Text>
                    <Text className="text-slate-400 text-[10px]">
                      Calibrated with AI Camera Vision
                    </Text>
                  </View>
                </View>

                <View className="bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/70">
                  <Text className="text-emerald-700 text-[10px] font-black uppercase tracking-wider">
                    Calibrated
                  </Text>
                </View>
              </View>

              {/* Metrics Grid */}
              <View className="flex-row gap-2.5 mb-3.5">
                {/* Detected Somatotype Box */}
                <View className="flex-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">
                    Detected Build
                  </Text>
                  <Text className="text-slate-900 font-black text-sm">
                    {detectedScan.muscle_metrics?.somatotype?.split(' ')[0] || selectedSomatotype}
                  </Text>
                  <Text className="text-[#990F02] text-[10px] font-semibold mt-0.5" numberOfLines={1}>
                    Auto-Matched
                  </Text>
                </View>

                {/* Posture Score Box */}
                <View className="flex-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">
                    Posture Score
                  </Text>
                  <Text className="text-slate-900 font-black text-sm">
                    {detectedScan.posture?.score ?? 85}/100
                  </Text>
                  <Text className="text-emerald-600 text-[10px] font-semibold mt-0.5" numberOfLines={1}>
                    {detectedScan.posture?.shoulder_status || 'Balanced'}
                  </Text>
                </View>
              </View>

              {/* Explanatory Note */}
              <Text className="text-slate-500 text-[11px] leading-4 mb-3.5">
                We've calibrated your training split, rest times, and rep targets based on this scan. You can still manually pick another build below.
              </Text>

              {/* Action Buttons: View Full Report & Retake */}
              <View className="flex-row items-center gap-2">
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => router.push({
                    pathname: '/(customers)/scan/results',
                    params: { scanId: detectedScan.id },
                  })}
                  className="flex-1 bg-slate-900 py-2.5 px-3 rounded-xl flex-row items-center justify-center border border-slate-800"
                >
                  <Ionicons name="bar-chart-outline" size={14} color="#FFFFFF" style={{ marginRight: 5 }} />
                  <Text className="text-white text-xs font-bold">
                    View Report
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => router.push('/(customers)/scan/camera')}
                  className="bg-slate-100 py-2.5 px-3.5 rounded-xl flex-row items-center justify-center border border-slate-200"
                >
                  <Ionicons name="refresh-outline" size={14} color="#475569" style={{ marginRight: 4 }} />
                  <Text className="text-slate-700 text-xs font-bold">
                    Retake Scan
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            /* Uncalibrated New User Scan Invitation Card */
            <View className="bg-white rounded-2xl p-4 mb-4 border border-rose-100 shadow-xs">
              <View className="flex-row items-center justify-between mb-2.5">
                <View className="flex-row items-center">
                  <View className="w-9 h-9 rounded-xl bg-rose-50 items-center justify-center border border-rose-200/70 mr-2.5">
                    <Ionicons name="camera-outline" size={18} color="#990F02" />
                  </View>
                  <View>
                    <Text className="text-slate-900 font-extrabold text-sm">
                      AI Body Scan
                    </Text>
                    <Text className="text-slate-400 text-[10px]">
                      Camera Biometric Calibration
                    </Text>
                  </View>
                </View>
                <View className="bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200/50">
                  <Text className="text-[#990F02] text-[10px] font-black uppercase tracking-wider">
                    Recommended
                  </Text>
                </View>
              </View>

              <Text className="text-slate-600 text-xs mb-3 leading-relaxed">
                Take a 10-second photo scan to detect your body frame, posture alignment, and shoulder-to-waist ratio. FitSense will tailor your routine automatically.
              </Text>

              {/* Benefit Badges */}
              <View className="flex-row flex-wrap gap-1.5 mb-3.5">
                <View className="bg-slate-50 px-2 py-1 rounded-md border border-slate-100 flex-row items-center">
                  <Text className="text-slate-600 text-[10px] font-semibold">⚡ Auto-selects build</Text>
                </View>
                <View className="bg-slate-50 px-2 py-1 rounded-md border border-slate-100 flex-row items-center">
                  <Text className="text-slate-600 text-[10px] font-semibold">🛡️ 100% Private & on-device</Text>
                </View>
              </View>

              {/* Primary Scan Button */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push('/(customers)/scan/camera')}
                className="bg-[#990F02] py-3 px-4 rounded-xl flex-row items-center justify-center shadow-xs"
              >
                <Ionicons name="camera" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text className="text-white font-extrabold text-xs uppercase tracking-wider">
                  Scan My Body with AI
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Section Divider */}
          <View className="flex-row items-center my-2">
            <View className="flex-1 h-px bg-gray-200" />
            <Text className="text-gray-400 text-[10px] font-black uppercase tracking-wider px-3">
              Or Choose Manually
            </Text>
            <View className="flex-1 h-px bg-gray-200" />
          </View>

          {/* Somatotype Cards */}
          {SOMATOTYPE_OPTIONS.map((item) => {
            const isSelected = selectedSomatotype === item.id;
            const isAiMatch =
              detectedScan &&
              detectedScan.muscle_metrics?.somatotype?.toLowerCase().includes(item.id.toLowerCase().slice(0, 4));

            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.85}
                onPress={() => handleSelect(item.id)}
                style={{
                  backgroundColor: isSelected ? 'rgba(153, 15, 2, 0.04)' : '#FFFFFF',
                  borderColor: isSelected ? '#990F02' : '#E5E7EB',
                  borderWidth: 2,
                  borderRadius: 16,
                  padding: 14,
                  marginBottom: 10,
                }}
              >
                <View className="flex-row items-center justify-between mb-1">
                  <View className="flex-row items-center">
                    <View
                      className={`w-7 h-7 rounded-lg items-center justify-center mr-2.5 ${
                        isSelected ? 'bg-rose-100' : 'bg-slate-100'
                      }`}
                    >
                      <Ionicons
                        name={item.icon}
                        size={16}
                        color={isSelected ? '#990F02' : '#64748B'}
                      />
                    </View>
                    <View className="flex-row items-center">
                      <Text className="text-slate-900 font-black text-sm">{item.title}</Text>
                      {isAiMatch && (
                        <View className="ml-2 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                          <Text className="text-emerald-700 text-[9px] font-black uppercase">
                            AI Match
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  <View
                    className={`w-5 h-5 rounded-full border items-center justify-center ${
                      isSelected ? 'border-[#990F02] bg-[#990F02]' : 'border-slate-300 bg-white'
                    }`}
                  >
                    {isSelected && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
                  </View>
                </View>

                <Text className="text-[#990F02] text-[10px] font-black uppercase tracking-wide mb-1">
                  {item.tag}
                </Text>

                <Text className="text-slate-500 text-xs leading-4 mb-2">
                  {item.description}
                </Text>

                <View className="bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
                  <Text className="text-slate-700 text-[11px] font-semibold">
                    ⚡ {item.trainingBias}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Bottom Actions */}
        <View className="flex-row items-center justify-between py-4 border-t border-gray-200">
          <TouchableOpacity
            onPress={() => router.back()}
            disabled={isSubmitting}
            className="w-14 h-14 bg-[#A3A3A3] rounded-full items-center justify-center"
            style={{ opacity: isSubmitting ? 0.5 : 1 }}
          >
            <Ionicons name="arrow-back" size={28} color="white" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleFinishOnboarding(selectedSomatotype)}
            disabled={isSubmitting}
            className="bg-[#990F02] rounded-full h-14 px-8 flex-row items-center justify-center shadow-sm"
            style={{ opacity: isSubmitting ? 0.5 : 1 }}
          >
            {isSubmitting ? (
              <ActivityIndicator color="white" />
            ) : (
              <>
                <Text className="text-white font-bold text-xl mr-2">Complete</Text>
                <Ionicons name="checkmark" size={24} color="white" />
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

