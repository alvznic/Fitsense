import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  DeviceEventEmitter,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useOnboarding, readOnboardingDraft } from '../../context/OnboardingContext';
import { api } from '../../services/api';
import { getUser, saveUser } from '../../services/auth';
import { OnboardingProgressBar } from '../../components/OnboardingProgressBar';
import { getLatestScan, ScanResult } from '../../services/bodyScanner';

export default function SomatotypeScreen() {
  const router = useRouter();
  const { data, updateData, clearData } = useOnboarding();
  const [detectedScan, setDetectedScan] = useState<ScanResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Check if the current user already took a scan (or just returned from the camera scanner)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      getLatestScan()
        .then((scan) => {
          if (!active) return;
          setDetectedScan(scan ?? null);
        })
        .catch(() => {
          if (active) setDetectedScan(null);
        });
      return () => {
        active = false;
      };
    }, [])
  );

  const getResolvedSomatotype = (scan: ScanResult | null): string => {
    // 1. Reconcile with user biometric height and weight (Heath-Carter standard matching Web Studio)
    const heightVal = data?.height ? Number(data.height) : undefined;
    const weightVal = data?.weight ? Number(data.weight) : undefined;
    if (heightVal && weightVal && heightVal > 0 && weightVal > 0) {
      const heightM = heightVal / 100;
      const bmi = weightVal / (heightM * heightM);
      const ponderalIndex = heightVal / Math.cbrt(weightVal);

      if (bmi < 19.5 || ponderalIndex >= 41.5) {
        return 'Ectomorph';
      }
      if (bmi >= 27.0 && ponderalIndex < 38.0) {
        return 'Endomorph';
      }
      if (bmi >= 19.5 && bmi < 27.0) {
        if (scan?.muscle_metrics?.somatotype?.toLowerCase().includes('ecto') && bmi < 22.0) {
          return 'Ectomorph';
        }
        return 'Mesomorph';
      }
    }

    // 2. Scan metric text if biometrics unavailable
    if (scan) {
      const raw = scan.muscle_metrics?.somatotype?.toLowerCase() || '';
      if (raw.includes('ecto')) return 'Ectomorph';
      if (raw.includes('endo')) return 'Endomorph';
      if (raw.includes('meso')) return 'Mesomorph';
    }

    return 'Mesomorph';
  };

  const handleFinishOnboarding = async (chosenType?: string, isSkippingScan = false) => {
    try {
      setIsSubmitting(true);

      const resolvedSomatotype = chosenType || getResolvedSomatotype(detectedScan);
      const postureSummary = detectedScan
        ? `Posture Score: ${detectedScan.posture.score}/100, Shoulder: ${detectedScan.posture.shoulder_status}, Pelvis: ${detectedScan.posture.pelvis_status}`
        : isSkippingScan
        ? 'Uncalibrated (Scan pending from profile)'
        : 'Optimal Alignment';

      // Re-read directly from this user's scoped draft to guarantee complete data assembly
      const storedDraft = await readOnboardingDraft();

      const merged = {
        ...storedDraft,
        ...data,
      };

      // Guarantee injuries are strictly preserved from onboarding answers
      const rawInjuries =
        (Array.isArray(data?.injuries) && data.injuries.length > 0)
          ? data.injuries
          : (Array.isArray(storedDraft?.injuries) && storedDraft.injuries.length > 0)
            ? storedDraft.injuries
            : ['None'];

      const finalInjuries = rawInjuries.filter((i: string) => i && typeof i === 'string');
      const sanitizedInjuries = finalInjuries.length > 0 ? finalInjuries : ['None'];

      // Guarantee availableDays are strictly preserved from onboarding answers
      const rawDays =
        (Array.isArray(data?.availableDays) && data.availableDays.length > 0)
          ? data.availableDays
          : (Array.isArray(storedDraft?.availableDays) && storedDraft.availableDays.length > 0)
            ? storedDraft.availableDays
            : [];
      const sanitizedDays = rawDays.filter((d: string) => d && typeof d === 'string');

      const resolvedCommitment =
        merged.commitmentDays !== undefined && merged.commitmentDays !== null
          ? Number(merged.commitmentDays)
          : sanitizedDays.length > 0
          ? sanitizedDays.length
          : 3;

      // Sanitize inputs so class-validator accepts them cleanly and stale drafts are cleared
      const payload: Record<string, any> = {
        ...merged,
        equipment: [],
        targetAreas: [],
        dislikes: [],
        pacing: null,
        workoutDuration: null,
        environment: null,
        availableDays: sanitizedDays.length > 0 ? sanitizedDays : undefined,
        commitmentDays: resolvedCommitment,
        injuries: sanitizedInjuries,
        somatotype: resolvedSomatotype,
        postureAssessment: postureSummary,
        age: merged.age !== undefined && merged.age !== null ? Number(merged.age) : undefined,
        weight: merged.weight !== undefined && merged.weight !== null ? Number(merged.weight) : undefined,
        height: merged.height !== undefined && merged.height !== null ? Number(merged.height) : undefined,
        fitnessLevel: merged.fitnessLevel !== undefined && merged.fitnessLevel !== null ? Number(merged.fitnessLevel) : undefined,
      };

      updateData({
        somatotype: resolvedSomatotype,
        postureAssessment: postureSummary,
      });

      // 1. Submit final customer profile to backend
      await api.post('/auth/onboarding', payload);

      // 2. Clear onboarding draft from device storage
      await clearData();

      // 3. Mark onboarding complete in client auth storage
      const user = await getUser();
      if (user) {
        user.hasCompletedOnboarding = true;
        await saveUser(user);
      }

      // 4. Force synthesize first AI personalized workout routine with fresh onboarding parameters
      try {
        await api.post('/workouts/generate', { forceRegenerate: true });
      } catch (aiErr) {
        console.warn('AI routine synthesis notice:', aiErr);
      }

      // 5. Notify app tabs to immediately reload profile and workouts
      DeviceEventEmitter.emit('profile_updated');
      DeviceEventEmitter.emit('WORKOUTS_UPDATED');

      // 6. Enter main app dashboard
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

  const handleSkipScanPrompt = () => {
    Alert.alert(
      'Skip AI Body Scan?',
      'FitSense uses your body scan to automatically calculate posture corrections, rep ranges, and rest intervals. You can still scan anytime from your Profile.',
      [
        { text: 'Scan Now', style: 'cancel', onPress: () => router.push({ pathname: '/(customers)/scan/camera', params: { fromOnboarding: 'true' } }) },
        {
          text: 'Continue Anyway',
          onPress: () => handleFinishOnboarding('Mesomorph', true),
        },
      ]
    );
  };

  const detectedBuildName = detectedScan?.muscle_metrics?.somatotype?.split(' ')[0] || getResolvedSomatotype(detectedScan);

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-10 flex-1">
        {/* Progress Bar (Step 16 of 16 - 100%) */}
        <View className="flex-row items-center mb-6">
          <OnboardingProgressBar step={10} totalSteps={10} />
        </View>

        {/* Title & Description */}
        <View className="items-center mb-4">
          <Text className="text-3xl font-bold text-[#990F02] mb-1.5 text-center tracking-tight">
            AI Body Scan
          </Text>
          <Text className="text-gray-500 text-center text-xs px-3 leading-4">
            {detectedScan
              ? 'Your physique biometrics and posture balance have been calibrated successfully.'
              : 'Calibrate your frame, posture alignment, and body proportions with real-time AI vision.'}
          </Text>
        </View>

        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          {detectedScan ? (
            /* Calibrated Scan Card */
            <View className="bg-white rounded-3xl p-5 mb-4 border border-emerald-200/90 shadow-xs">
              {/* Header Status */}
              <View className="flex-row items-center justify-between mb-4">
                <View className="flex-row items-center">
                  <View className="w-10 h-10 rounded-2xl bg-emerald-50 items-center justify-center border border-emerald-200 mr-3">
                    <Ionicons name="checkmark-circle" size={22} color="#059669" />
                  </View>
                  <View>
                    <Text className="text-slate-900 font-extrabold text-base">
                      Physique Calibrated
                    </Text>
                    <Text className="text-slate-400 text-xs">
                      AI Computer Vision Analysis
                    </Text>
                  </View>
                </View>

                <View className="bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200/80">
                  <Text className="text-emerald-700 text-[10px] font-black uppercase tracking-wider">
                    Ready
                  </Text>
                </View>
              </View>

              {/* Metrics Grid */}
              <View className="flex-row gap-3 mb-4">
                {/* Detected Somatotype Box */}
                <View className="flex-1 bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                  <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">
                    Detected Build
                  </Text>
                  <Text className="text-slate-900 font-black text-base">
                    {detectedBuildName}
                  </Text>
                  <Text className="text-[#990F02] text-[11px] font-semibold mt-0.5">
                    Auto-Calibrated
                  </Text>
                </View>

                {/* Posture Score Box */}
                <View className="flex-1 bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                  <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">
                    Posture Score
                  </Text>
                  <Text className="text-slate-900 font-black text-base">
                    {detectedScan.posture?.score ?? 85}/100
                  </Text>
                  <Text className="text-emerald-600 text-[11px] font-semibold mt-0.5" numberOfLines={1}>
                    {detectedScan.posture?.shoulder_status || 'Balanced'}
                  </Text>
                </View>
              </View>

              {/* Explanatory Note */}
              <View className="bg-emerald-50/60 p-3.5 rounded-2xl border border-emerald-100 mb-4">
                <Text className="text-emerald-900 text-xs leading-relaxed font-medium">
                  ✨ Your training splits, target rep brackets, and rest intervals are tailored to your {detectedBuildName} build and posture profile.
                </Text>
              </View>

              {/* Action Buttons: View Full Report & Retake */}
              <View className="flex-row items-center gap-2.5">
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => router.push({
                    pathname: '/(customers)/scan/results',
                    params: { scanId: detectedScan.id, fromOnboarding: 'true' },
                  })}
                  className="flex-1 bg-slate-900 py-3 px-3 rounded-xl flex-row items-center justify-center border border-slate-800"
                >
                  <Ionicons name="bar-chart-outline" size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text className="text-white text-xs font-bold">
                    View Diagnostic Report
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => router.push({ pathname: '/(customers)/scan/camera', params: { fromOnboarding: 'true' } })}
                  className="bg-slate-100 py-3 px-3.5 rounded-xl flex-row items-center justify-center border border-slate-200"
                >
                  <Ionicons name="refresh-outline" size={15} color="#475569" style={{ marginRight: 5 }} />
                  <Text className="text-slate-700 text-xs font-bold">
                    Retake
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            /* Mandatory Scan Invitation Hero Card */
            <View className="bg-white rounded-3xl p-5 mb-4 border border-rose-100 shadow-xs">
              <View className="flex-row items-center justify-between mb-3">
                <View className="flex-row items-center">
                  <View className="w-11 h-11 rounded-2xl bg-rose-50 items-center justify-center border border-rose-200/70 mr-3">
                    <Ionicons name="camera-outline" size={22} color="#990F02" />
                  </View>
                  <View>
                    <Text className="text-slate-900 font-extrabold text-base">
                      Body Biometric Scan
                    </Text>
                    <Text className="text-slate-400 text-xs">
                      10-Second Hands-Free Capture
                    </Text>
                  </View>
                </View>
                <View className="bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200/50">
                  <Text className="text-[#990F02] text-[10px] font-black uppercase tracking-wider">
                    Required
                  </Text>
                </View>
              </View>

              <Text className="text-slate-600 text-xs mb-4 leading-relaxed">
                FitSense uses camera vision to measure shoulder-to-waist ratios, detect forward head posture, and classify your frame structure for custom workout programming.
              </Text>

              {/* Feature Highlights */}
              <View className="gap-2.5 mb-5">
                <View className="flex-row items-center bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <Ionicons name="scan-outline" size={16} color="#990F02" style={{ marginRight: 8 }} />
                  <View className="flex-1">
                    <Text className="text-slate-800 text-xs font-bold">Posture & Alignment Diagnostic</Text>
                    <Text className="text-slate-400 text-[10px]">Identifies rounded shoulders, pelvic tilt, and balance.</Text>
                  </View>
                </View>

                <View className="flex-row items-center bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <Ionicons name="body-outline" size={16} color="#990F02" style={{ marginRight: 8 }} />
                  <View className="flex-1">
                    <Text className="text-slate-800 text-xs font-bold">Automatic Frame Calibration</Text>
                    <Text className="text-slate-400 text-[10px]">No guesswork needed. FitSense AI matches your exact build.</Text>
                  </View>
                </View>

                <View className="flex-row items-center bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <Ionicons name="shield-checkmark-outline" size={16} color="#059669" style={{ marginRight: 8 }} />
                  <View className="flex-1">
                    <Text className="text-slate-800 text-xs font-bold">100% Private & On-Device</Text>
                    <Text className="text-slate-400 text-[10px]">Raw photos never leave your device without encryption.</Text>
                  </View>
                </View>
              </View>

              {/* Primary Launch Scan CTA */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push({ pathname: '/(customers)/scan/camera', params: { fromOnboarding: 'true' } })}
                className="bg-[#990F02] py-4 px-4 rounded-2xl flex-row items-center justify-center shadow-xs"
              >
                <Ionicons name="camera" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text className="text-white font-extrabold text-xs uppercase tracking-wider">
                  Start AI Body Scan
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>

        {/* Bottom Actions */}
        <View className="pt-3 pb-4 border-t border-gray-200">
          <View className="flex-row items-center justify-between">
            <TouchableOpacity
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(onboarding)/injuries'))}
              disabled={isSubmitting}
              className="w-14 h-14 bg-[#A3A3A3] rounded-full items-center justify-center"
              style={{ opacity: isSubmitting ? 0.5 : 1 }}
            >
              <Ionicons name="arrow-back" size={28} color="white" />
            </TouchableOpacity>

            {detectedScan ? (
              <TouchableOpacity
                onPress={() => handleFinishOnboarding()}
                disabled={isSubmitting}
                className="bg-[#990F02] rounded-full h-14 px-8 flex-row items-center justify-center shadow-sm flex-1 ml-4"
                style={{ opacity: isSubmitting ? 0.5 : 1 }}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <>
                    <Text className="text-white font-bold text-lg mr-2">Complete Onboarding</Text>
                    <Ionicons name="checkmark-circle" size={22} color="white" />
                  </>
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => router.push({ pathname: '/(customers)/scan/camera', params: { fromOnboarding: 'true' } })}
                disabled={isSubmitting}
                className="bg-[#990F02] rounded-full h-14 px-8 flex-row items-center justify-center shadow-sm flex-1 ml-4"
              >
                <Text className="text-white font-bold text-lg mr-2">Scan to Complete</Text>
                <Ionicons name="camera" size={22} color="white" />
              </TouchableOpacity>
            )}
          </View>

          {/* Subtle Safety Valve: only visible if user has not yet completed scan */}
          {!detectedScan && (
            <TouchableOpacity
              onPress={handleSkipScanPrompt}
              disabled={isSubmitting}
              activeOpacity={0.7}
              className="py-2.5 mt-2 items-center justify-center"
            >
              <Text className="text-gray-400 text-xs font-medium">
                Can't scan right now? <Text className="underline font-semibold text-gray-500">Scan later in Profile</Text>
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}
