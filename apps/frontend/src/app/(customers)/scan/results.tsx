import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  Dimensions,
  Alert,
  DeviceEventEmitter,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Polygon } from 'react-native-svg';
import {
  getScanHistory,
  deleteScan,
  ScanResult,
  compareScans,
} from '../../../services/bodyScanner';
import { ProgressionRecalibrationModal } from '../../../components/customers/ProgressionRecalibrationModal';
import {
  evaluateProgression,
  recalibrateMesocycle,
  ProgressionEvaluation,
} from '../../../services/mesocycleProgression';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type ResultsTab = 'joints' | 'proportions' | 'history';

export default function BodyScanResultsScreen() {
  const router = useRouter();
  const { scanId, fromOnboarding, is28DayRescan, rpeRating, calibratedWeight } =
    useLocalSearchParams<{
      scanId?: string;
      fromOnboarding?: string;
      is28DayRescan?: string;
      rpeRating?: string;
      calibratedWeight?: string;
    }>();

  const [scan, setScan] = useState<ScanResult | null>(null);
  const [previousScan, setPreviousScan] = useState<ScanResult | null>(null);
  const [allScans, setAllScans] = useState<ScanResult[]>([]);
  const [comparisonTargetId, setComparisonTargetId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ResultsTab>('joints');
  const [recalibrationModalOpen, setRecalibrationModalOpen] = useState(false);
  const [isRecalibrating, setIsRecalibrating] = useState(false);

  useEffect(() => {
    loadScanData();
  }, [scanId]);

  const loadScanData = async () => {
    try {
      setLoading(true);
      const history = await getScanHistory();
      setAllScans(history);
      if (history.length === 0) {
        setScan(null);
        return;
      }

      const current = scanId
        ? history.find((s) => s.id === scanId) || history[0]
        : history[0];
      setScan(current);

      const currentIndex = history.findIndex((s) => s.id === current.id);
      let targetScan: ScanResult | null = null;
      if (currentIndex >= 0 && currentIndex + 1 < history.length) {
        targetScan = history[currentIndex + 1];
      } else if (history.length > 1) {
        targetScan = history.find((s) => s.id !== current.id) || null;
      }
      setPreviousScan(targetScan);
      if (targetScan) {
        setComparisonTargetId(targetScan.id);
      }
    } catch (err) {
      console.error('[ResultsScreen] Error loading scans:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCompareTarget = (targetId: string) => {
    setComparisonTargetId(targetId);
    const target = allScans.find((s) => s.id === targetId) || null;
    setPreviousScan(target);
  };

  const handleSwitchActiveScan = (targetScan: ScanResult) => {
    setScan(targetScan);
    const idx = allScans.findIndex((s) => s.id === targetScan.id);
    let target: ScanResult | null = null;
    if (idx >= 0 && idx + 1 < allScans.length) {
      target = allScans[idx + 1];
    } else if (allScans.length > 1) {
      target = allScans.find((s) => s.id !== targetScan.id) || null;
    }
    setPreviousScan(target);
    if (target) setComparisonTargetId(target.id);
  };

  const handleDeleteScanRecord = (targetScanId: string) => {
    Alert.alert(
      'Delete Scan',
      'Are you sure you want to remove this scan record from your history?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const { revertedWeight, revertedUnit } = await deleteScan(targetScanId);
            const updated = allScans.filter((s) => s.id !== targetScanId);
            setAllScans(updated);
            if (targetScanId === scan?.id) {
              if (updated.length > 0) {
                setScan(updated[0]);
                const nextPrev = updated[1] || null;
                setPreviousScan(nextPrev);
                setComparisonTargetId(nextPrev?.id || null);
              } else {
                setScan(null);
              }
            } else if (targetScanId === comparisonTargetId) {
              const other = updated.find((s) => s.id !== scan?.id) || null;
              setPreviousScan(other);
              setComparisonTargetId(other?.id || null);
            }
            if (revertedWeight !== undefined) {
              Alert.alert(
                'Scan Removed',
                `Active scale weight has been restored to ${revertedWeight} ${revertedUnit}.`
              );
            }
          },
        },
      ]
    );
  };

  const handleDeleteCurrentScan = () => {
    if (!scan) return;
    handleDeleteScanRecord(scan.id);
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-[#F8FAFC] items-center justify-center">
        <ActivityIndicator size="large" color="#8B0000" />
        <Text className="text-slate-700 mt-4 font-bold text-xs uppercase tracking-wider">
          Loading Biometric Diagnostics
        </Text>
      </SafeAreaView>
    );
  }

  if (!scan) {
    return (
      <SafeAreaView className="flex-1 bg-[#F8FAFC] items-center justify-center p-6">
        <View className="w-16 h-16 rounded-2xl bg-rose-50 items-center justify-center border border-rose-200 mb-4">
          <Ionicons name="alert-circle-outline" size={32} color="#8B0000" />
        </View>
        <Text className="text-slate-900 font-black text-xl text-center">
          No Scan Record Found
        </Text>
        <Text className="text-slate-500 text-xs text-center mt-2 leading-5 px-4 font-medium">
          Complete a full-body scan to view joint alignment, anthropometrics, and prehab routines.
        </Text>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push(fromOnboarding === 'true' ? { pathname: '/(customers)/scan/camera', params: { fromOnboarding: 'true' } } : '/(customers)/scan/camera')}
          className="bg-[#8B0000] px-6 py-3.5 rounded-xl mt-6 shadow-sm"
        >
          <Text className="text-white font-black text-xs uppercase tracking-wider">
            Start Body Scan
          </Text>
        </TouchableOpacity>

        {fromOnboarding === 'true' && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.replace('/(onboarding)/somatotype')}
            className="bg-slate-200 px-6 py-3 rounded-xl mt-3"
          >
            <Text className="text-slate-700 font-bold text-xs uppercase tracking-wider">
              Return to Onboarding
            </Text>
          </TouchableOpacity>
        )}
      </SafeAreaView>
    );
  }

  // Order older and newer correctly for intuitive delta calculation
  const effectiveOlder = previousScan && scan
    ? new Date(previousScan.scannedAt).getTime() <= new Date(scan.scannedAt).getTime()
      ? previousScan
      : scan
    : null;
  const effectiveNewer = previousScan && scan
    ? effectiveOlder === previousScan
      ? scan
      : previousScan
    : null;

  const comparison = effectiveOlder && effectiveNewer ? compareScans(effectiveOlder, effectiveNewer) : null;
  const evaluation: ProgressionEvaluation | null =
    effectiveOlder && effectiveNewer ? evaluateProgression(effectiveOlder, effectiveNewer) : null;

  const scoreDelta = (effectiveNewer?.posture.score ?? 0) - (effectiveOlder?.posture.score ?? 0);
  const leanMassDelta =
    Number(((effectiveNewer?.muscle_metrics?.estimated_lean_mass_kg ?? 0) - (effectiveOlder?.muscle_metrics?.estimated_lean_mass_kg ?? 0)).toFixed(1));
  const bodyFatPctDelta =
    Number(((effectiveNewer?.muscle_metrics?.estimated_body_fat_pct ?? 0) - (effectiveOlder?.muscle_metrics?.estimated_body_fat_pct ?? 0)).toFixed(1));
  const vTaperDelta =
    Number(((effectiveNewer?.muscle_metrics?.v_taper_ratio ?? 0) - (effectiveOlder?.muscle_metrics?.v_taper_ratio ?? 0)).toFixed(2));
  const armSymDelta =
    Number(((effectiveNewer?.muscle_metrics?.arm_symmetry_score ?? 0) - (effectiveOlder?.muscle_metrics?.arm_symmetry_score ?? 0)).toFixed(1));
  const legSymDelta =
    Number(((effectiveNewer?.muscle_metrics?.leg_symmetry_score ?? 0) - (effectiveOlder?.muscle_metrics?.leg_symmetry_score ?? 0)).toFixed(1));
  const shoulderTiltDelta =
    Number(((effectiveNewer?.posture?.shoulder_tilt_degrees ?? 0) - (effectiveOlder?.posture?.shoulder_tilt_degrees ?? 0)).toFixed(1));
  const pelvisTiltDelta =
    Number(((effectiveNewer?.posture?.pelvis_tilt_degrees ?? 0) - (effectiveOlder?.posture?.pelvis_tilt_degrees ?? 0)).toFixed(1));

  const handleSelectDecision = async (
    decision: 'apply_overload' | 'deload' | 'swap_variations' | 'repeat_phase'
  ) => {
    setIsRecalibrating(true);
    try {
      const parsedWeight = calibratedWeight ? parseFloat(calibratedWeight) : undefined;
      await recalibrateMesocycle({
        progressionDecision: decision,
        weight: parsedWeight,
        rpeRating: rpeRating as any,
        scanMetrics: comparison
          ? {
              leanMassDelta: comparison.leanMassDelta,
              vTaperDelta: comparison.vTaperDelta,
              postureScoreDelta: comparison.postureScoreDelta,
              armSymmetryDelta: comparison.armSymmetryDelta,
              daysApart: comparison.daysApart,
            }
          : undefined,
      });

      DeviceEventEmitter.emit('WORKOUTS_UPDATED');
      DeviceEventEmitter.emit('profile_updated');
      setRecalibrationModalOpen(false);
      Alert.alert(
        decision === 'apply_overload'
          ? '🚀 Overload Recalibrated!'
          : decision === 'deload'
          ? '🌿 Deload Week Active!'
          : '🔄 Plan Updated!',
        decision === 'apply_overload'
          ? 'Your new Mesocycle 2 plan is live with progressive volume (+2 to +4 reps) applied to your equipment!'
          : 'Your workout plan has been updated with your selected recovery/variation strategy.',
        [
          {
            text: 'View Workouts',
            onPress: () => router.replace('/(customers)/(tabs)/workouts'),
          },
        ]
      );
    } catch {
      Alert.alert(
        'Recalibration Notice',
        'Could not sync with server. Your local scan remains safely saved.'
      );
    } finally {
      setIsRecalibrating(false);
    }
  };
  const { posture, muscle_metrics: muscle, prescriptions, silhouette_outline, key_joints } = scan;

  const scoreStatus =
    posture.score >= 85
      ? { label: 'Optimal Alignment', color: '#065F46', bg: 'bg-emerald-50', border: 'border-emerald-200' }
      : posture.score >= 70
      ? { label: 'Mild Compensation', color: '#92400E', bg: 'bg-amber-50', border: 'border-amber-200' }
      : { label: 'Correction Recommended', color: '#991B1B', bg: 'bg-rose-50', border: 'border-rose-200' };

  // Calculate polygon points for silhouette preview
  const canvasWidth = SCREEN_WIDTH - 48;
  const canvasHeight = canvasWidth * 1.15;
  const polygonPoints = (silhouette_outline || [])
    .map(([x, y]) => `${(x * canvasWidth).toFixed(1)},${(y * canvasHeight).toFixed(1)}`)
    .join(' ');

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Screen Navigation Header */}
      <View className="px-6 py-3 flex-row items-center justify-between border-b border-slate-100 bg-[#F8FAFC]">
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => (fromOnboarding === 'true' ? router.replace('/(onboarding)/somatotype') : router.canGoBack() ? router.back() : router.replace('/(customers)/(tabs)/profile'))}
          className="w-10 h-10 rounded-full bg-white items-center justify-center border border-slate-200 shadow-xs"
        >
          <Ionicons name="arrow-back" size={18} color="#1E293B" />
        </TouchableOpacity>

        <View className="items-center">
          <Text className="text-slate-900 font-black text-sm tracking-tight">
            Body & Posture Scan Results
          </Text>
          <Text className="text-slate-400 text-[10px] font-medium font-mono mt-0.5">
            {new Date(scan.scannedAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleDeleteCurrentScan}
          className="w-10 h-10 rounded-full bg-white items-center justify-center border border-slate-200 shadow-xs"
        >
          <Ionicons name="trash-outline" size={17} color="#EF4444" />
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1 px-6 pt-4"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 60 }}
      >
        {/* ─── 1. OVERALL POSTURE HEALTH SCORE CARD ─── */}
        <View className="bg-white rounded-[26px] p-5 mb-5 border border-slate-100 shadow-sm">
          <View className="flex-row items-center justify-between mb-4">
            <View className="flex-1 pr-3">
              <Text className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">
                POSTURE HEALTH SCORE
              </Text>
              <View className="flex-row items-baseline">
                <Text className="text-slate-900 text-4xl font-black">
                  {posture.score}
                </Text>
                <Text className="text-slate-400 text-base font-semibold ml-1">/ 100</Text>
              </View>

              <View className={`self-start px-2.5 py-1 rounded-full border mt-2 ${scoreStatus.bg} ${scoreStatus.border}`}>
                <Text className="text-xs font-black uppercase tracking-wider" style={{ color: scoreStatus.color }}>
                  {scoreStatus.label}
                </Text>
              </View>
            </View>

            {/* Score Shield Visual */}
            <View className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-100 items-center justify-center">
              <Ionicons
                name={posture.score >= 80 ? 'shield-checkmark' : 'alert-circle'}
                size={30}
                color="#8B0000"
              />
            </View>
          </View>

          {/* Contextual Clinical Summary */}
          <Text className="text-slate-600 text-xs leading-5 font-medium">
            {posture.shoulder_status === 'OPTIMAL' && posture.pelvis_status === 'OPTIMAL'
              ? 'Shoulder horizon and pelvic balance are within optimal athletic ranges. No significant lateral compensations detected.'
              : `Observed ${posture.shoulder_tilt_degrees.toFixed(1)}° shoulder tilt and ${posture.pelvis_tilt_degrees.toFixed(1)}° pelvic angle. Corrective exercises below target bilateral symmetry.`}
          </Text>

          {/* Comparative Delta (if previous scan exists) */}
          {comparison && (
            <View className="mt-4 pt-3 border-t border-slate-100">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-slate-500 text-xs font-medium">
                  Progression ({comparison.daysApart} days):
                </Text>
                <Text
                  className={`font-black text-xs font-mono ${
                    comparison.postureScoreDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {comparison.postureScoreDelta >= 0 ? `+${comparison.postureScoreDelta}` : comparison.postureScoreDelta} pts vs previous
                </Text>
              </View>

              {/* 28-Day Progressive Overload Banner */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setRecalibrationModalOpen(true)}
                className={`p-3.5 rounded-xl border flex-row items-center justify-between mt-1 ${
                  evaluation?.hasImprovement
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-amber-50 border-amber-200'
                }`}
              >
                <View className="flex-1 pr-2">
                  <View className="flex-row items-center mb-0.5">
                    <Ionicons
                      name={evaluation?.hasImprovement ? 'rocket' : 'refresh-circle'}
                      size={15}
                      color={evaluation?.hasImprovement ? '#059669' : '#D97706'}
                      style={{ marginRight: 5 }}
                    />
                    <Text
                      className={`font-black text-xs uppercase tracking-wider ${
                        evaluation?.hasImprovement ? 'text-emerald-800' : 'text-amber-800'
                      }`}
                    >
                      {evaluation?.hasImprovement
                        ? 'Progressive Overload Ready'
                        : 'Plateau & Recovery Review'}
                    </Text>
                  </View>
                  <Text className="text-slate-600 text-[11px] leading-4">
                    Lean Mass: {comparison.leanMassDelta >= 0 ? `+${comparison.leanMassDelta.toFixed(1)}` : comparison.leanMassDelta.toFixed(1)} kg · V-Taper: {comparison.vTaperDelta >= 0 ? `+${comparison.vTaperDelta.toFixed(2)}` : comparison.vTaperDelta.toFixed(2)}
                  </Text>
                </View>
                <View className="bg-white/90 px-2.5 py-1.5 rounded-lg border border-slate-200">
                  <Text className="text-slate-900 font-black text-[10px] uppercase">
                    Review
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* ─── TAB NAVIGATION SELECTOR ─── */}
        <View className="flex-row bg-slate-100 rounded-2xl p-1 mb-5 border border-slate-200/60">
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setActiveTab('joints')}
            className={`flex-1 py-2 rounded-xl items-center justify-center ${
              activeTab === 'joints' ? 'bg-white shadow-xs' : 'bg-transparent'
            }`}
          >
            <Text
              numberOfLines={1}
              className={`text-[11px] font-black uppercase tracking-wider ${
                activeTab === 'joints' ? 'text-slate-900' : 'text-slate-500'
              }`}
            >
              Posture
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setActiveTab('proportions')}
            className={`flex-1 py-2 rounded-xl items-center justify-center ${
              activeTab === 'proportions' ? 'bg-white shadow-xs' : 'bg-transparent'
            }`}
          >
            <Text
              numberOfLines={1}
              className={`text-[11px] font-black uppercase tracking-wider ${
                activeTab === 'proportions' ? 'text-slate-900' : 'text-slate-500'
              }`}
            >
              Body Shape
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setActiveTab('history')}
            className={`flex-1 py-2 rounded-xl items-center justify-center ${
              activeTab === 'history' ? 'bg-white shadow-xs' : 'bg-transparent'
            }`}
          >
            <Text
              numberOfLines={1}
              className={`text-[11px] font-black uppercase tracking-wider ${
                activeTab === 'history' ? 'text-slate-900' : 'text-slate-500'
              }`}
            >
              Scan History ({allScans.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* ─── TAB 1: SKELETAL JOINT ALIGNMENT (POSTURE) ─── */}
        {activeTab === 'joints' && (
          <View className="gap-3 mb-6">
            {/* Shoulders */}
            <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
              <View className="flex-row items-center justify-between mb-2 flex-wrap gap-y-1.5">
                <View className="flex-row items-center flex-1 min-w-[130px] mr-2">
                  <View className="w-7 h-7 rounded-lg bg-slate-50 items-center justify-center border border-slate-100 mr-2 shrink-0">
                    <Ionicons name="body-outline" size={15} color="#8B0000" />
                  </View>
                  <Text className="text-slate-900 text-sm font-black flex-shrink" numberOfLines={1}>
                    Shoulder Balance
                  </Text>
                </View>

                <View
                  className={`px-2 py-0.5 rounded-full border self-start ${
                    posture.shoulder_status === 'OPTIMAL'
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <Text
                    className={`text-[10px] font-extrabold uppercase ${
                      posture.shoulder_status === 'OPTIMAL' ? 'text-emerald-800' : 'text-amber-800'
                    }`}
                  >
                    {posture.shoulder_status === 'OPTIMAL' ? 'Level & Even' : 'Mild Tilt'}
                  </Text>
                </View>
              </View>

              <Text className="text-slate-500 text-xs leading-4 mb-2">
                {posture.shoulder_status === 'OPTIMAL'
                  ? 'Both shoulders are evenly balanced. Excellent foundation for overhead pressing and chest exercises.'
                  : `Left/right shoulder tilt is ${posture.shoulder_tilt_degrees.toFixed(1)}°. Focus on an even grip and symmetric bar path when lifting.`}
              </Text>

              <View className="flex-row items-center justify-between pt-2 border-t border-slate-50">
                <Text className="text-slate-400 text-[11px] font-medium">
                  Tilt angle: {posture.shoulder_tilt_degrees.toFixed(1)}°
                </Text>
                <Text className="text-slate-400 text-[11px]">
                  Safe threshold: &lt; 2.5°
                </Text>
              </View>
            </View>

            {/* Pelvis / Hips */}
            <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
              <View className="flex-row items-center justify-between mb-2 flex-wrap gap-y-1.5">
                <View className="flex-row items-center flex-1 min-w-[130px] mr-2">
                  <View className="w-7 h-7 rounded-lg bg-slate-50 items-center justify-center border border-slate-100 mr-2 shrink-0">
                    <Ionicons name="ellipse-outline" size={15} color="#8B0000" />
                  </View>
                  <Text className="text-slate-900 text-sm font-black flex-shrink" numberOfLines={1}>
                    Hip & Pelvis Level
                  </Text>
                </View>

                <View
                  className={`px-2 py-0.5 rounded-full border self-start ${
                    posture.pelvis_status === 'OPTIMAL'
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <Text
                    className={`text-[10px] font-extrabold uppercase ${
                      posture.pelvis_status === 'OPTIMAL' ? 'text-emerald-800' : 'text-amber-800'
                    }`}
                  >
                    {posture.pelvis_status === 'OPTIMAL' ? 'Neutral Hips' : (posture.pelvic_tilt_type || 'Mild Tilt')}
                  </Text>
                </View>
              </View>

              <Text className="text-slate-500 text-xs leading-4 mb-2">
                {posture.pelvis_status === 'OPTIMAL'
                  ? 'Your hips are horizontally level, providing a stable foundation to transfer power during squats and deadlifts.'
                  : `Mild tilt detected (${posture.pelvis_tilt_degrees.toFixed(1)}°). Common from prolonged sitting. Squeeze your glutes to lock your pelvis into place.`}
              </Text>

              <View className="flex-row items-center justify-between pt-2 border-t border-slate-50">
                <Text className="text-slate-400 text-[11px] font-medium">
                  Pelvic tilt: {posture.pelvis_tilt_degrees.toFixed(1)}°
                </Text>
                <Text className="text-slate-400 text-[11px]">
                  Safe threshold: &lt; 2.5°
                </Text>
              </View>
            </View>

            {/* Head & Cervical */}
            <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
              <View className="flex-row items-center justify-between mb-2 flex-wrap gap-y-1.5">
                <View className="flex-row items-center flex-1 min-w-[130px] mr-2">
                  <View className="w-7 h-7 rounded-lg bg-slate-50 items-center justify-center border border-slate-100 mr-2 shrink-0">
                    <Ionicons name="scan-outline" size={15} color="#8B0000" />
                  </View>
                  <Text className="text-slate-900 text-sm font-black flex-shrink" numberOfLines={1}>
                    Head & Neck Posture
                  </Text>
                </View>

                <View
                  className={`px-2 py-0.5 rounded-full border self-start ${
                    posture.head_status === 'OPTIMAL'
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <Text
                    className={`text-[10px] font-extrabold uppercase ${
                      posture.head_status === 'OPTIMAL' ? 'text-emerald-800' : 'text-amber-800'
                    }`}
                  >
                    {posture.head_status === 'OPTIMAL' ? 'Centered' : 'Forward Lean'}
                  </Text>
                </View>
              </View>

              <Text className="text-slate-500 text-xs leading-4 mb-2">
                {posture.head_status === 'OPTIMAL'
                  ? 'Head rests naturally aligned over your cervical spine, keeping spinal discs decompression-free.'
                  : `Head sits slightly forward (${posture.head_tilt_degrees.toFixed(1)}°). Keep chin tucked and gaze forward during lifts to prevent upper trap tension.`}
              </Text>

              <View className="flex-row items-center justify-between pt-2 border-t border-slate-50">
                <Text className="text-slate-400 text-[11px] font-medium">
                  Head tilt: {posture.head_tilt_degrees.toFixed(1)}°
                </Text>
                {posture.forward_head_cm ? (
                  <Text className="text-[#8B0000] text-[11px] font-bold font-mono">
                    Offset: {posture.forward_head_cm.toFixed(1)} cm
                  </Text>
                ) : (
                  <Text className="text-slate-400 text-[11px]">Safe threshold: &lt; 3.0°</Text>
                )}
              </View>
            </View>

            {/* Knee Tracking */}
            <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
              <View className="flex-row items-center justify-between mb-2 flex-wrap gap-y-1.5">
                <View className="flex-row items-center flex-1 min-w-[130px] mr-2">
                  <View className="w-7 h-7 rounded-lg bg-slate-50 items-center justify-center border border-slate-100 mr-2 shrink-0">
                    <Ionicons name="walk-outline" size={15} color="#8B0000" />
                  </View>
                  <Text className="text-slate-900 text-sm font-black flex-shrink" numberOfLines={1}>
                    Knee Alignment
                  </Text>
                </View>

                <View
                  className={`px-2 py-0.5 rounded-full border self-start ${
                    posture.knee_alignment === 'OPTIMAL'
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <Text
                    className={`text-[10px] font-extrabold uppercase ${
                      posture.knee_alignment === 'OPTIMAL' ? 'text-emerald-800' : 'text-amber-800'
                    }`}
                  >
                    {posture.knee_alignment === 'OPTIMAL' ? 'Straight' : 'Inward Tilt'}
                  </Text>
                </View>
              </View>

              <Text className="text-slate-500 text-xs leading-4 mb-2">
                {posture.knee_alignment === 'OPTIMAL'
                  ? 'Knees track straight in line with your ankles and hips, protecting ligaments during lower body work.'
                  : 'Slight inward/outward knee angle detected. Push knees outward over your toes when squatting.'}
              </Text>

              <View className="flex-row items-center justify-between pt-2 border-t border-slate-50">
                <Text className="text-slate-400 text-[11px] font-medium">
                  Left: {posture.left_knee_angle.toFixed(0)}° · Right: {posture.right_knee_angle.toFixed(0)}°
                </Text>
                <Text className="text-slate-400 text-[11px]">
                  Optimal: 170° to 180°
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* ─── TAB 2: ANTHROPOMETRIC PROPORTIONS (BODY SHAPE) ─── */}
        {activeTab === 'proportions' && (
          <View className="gap-3.5 mb-6">
            {/* Somatotype Phenotype */}
            <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
              <View className="flex-row items-center justify-between mb-2 flex-wrap gap-2">
                <View className="flex-1 min-w-[130px] mr-2">
                  <Text className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                    Body Build (Somatotype)
                  </Text>
                  <Text className="text-slate-900 font-black text-base mt-0.5">
                    {muscle.somatotype}
                  </Text>
                </View>

                <View className="bg-rose-50 px-2.5 py-1 rounded-xl border border-rose-100 self-start">
                  <Text className="text-[#8B0000] font-black text-[10px] uppercase tracking-wider">
                    {muscle.somatotype.toLowerCase().includes('ecto')
                      ? 'Lean Build'
                      : muscle.somatotype.toLowerCase().includes('endo')
                      ? 'Power Build'
                      : 'Athletic Build'}
                  </Text>
                </View>
              </View>

              <Text className="text-slate-500 text-xs leading-5 font-medium mt-1">
                {muscle.somatotype.toLowerCase().includes('ecto')
                  ? 'Naturally slender bone structure with a fast metabolism. Your AI workouts prioritize heavy compound lifts and longer rest intervals (75-100s) to build mass.'
                  : muscle.somatotype.toLowerCase().includes('endo')
                  ? 'Naturally robust bone structure with high raw strength. Your AI workouts utilize higher density and shorter rest periods (45-60s) to maximize caloric expenditure.'
                  : 'Naturally athletic build with broad clavicles and high muscle responsiveness. Your AI workouts follow classic progressive overload and balanced volume.'}
              </Text>
            </View>

            {/* V-Taper */}
            <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
              <View className="flex-row items-center justify-between mb-2 flex-wrap gap-2">
                <View className="flex-1 min-w-[130px] mr-2">
                  <Text className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                    V-Taper Score (Shoulders vs. Waist)
                  </Text>
                  <Text className="text-slate-900 font-black text-sm mt-0.5">
                    Upper Body Taper
                  </Text>
                </View>

                <View className="bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200 self-start">
                  <Text className="text-slate-900 font-black text-xs font-mono">
                    {muscle.v_taper_ratio} Ratio
                    {muscle.v_taper_ratio >= 1.32
                      ? ' · Athletic V'
                      : muscle.v_taper_ratio >= 1.22
                      ? ' · Moderate'
                      : ' · Solid'}
                  </Text>
                </View>
              </View>

              <Text className="text-slate-500 text-xs leading-5 font-medium mt-1">
                Measures shoulder breadth relative to your waistline. Ratios above 1.30 indicate an athletic V-shaped physique. Track this score monthly as you build lateral deltoids and lats.
              </Text>
            </View>

            {/* Bilateral Muscle Symmetry */}
            <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
              <Text className="text-slate-900 font-black text-sm mb-1">
                Left vs. Right Muscle Balance
              </Text>
              <Text className="text-slate-400 text-xs font-medium mb-3">
                Compares symmetry between your left and right sides so both sides develop equally.
              </Text>

              <View className="mb-3">
                <View className="flex-row justify-between mb-1.5">
                  <Text className="text-slate-600 text-xs font-bold">Arm Pressing Balance</Text>
                  <Text className="text-slate-900 font-black text-xs font-mono">
                    {muscle.arm_symmetry_score}% Even
                  </Text>
                </View>
                <View className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <View
                    className="bg-[#8B0000] h-full rounded-full"
                    style={{ width: `${Math.min(100, muscle.arm_symmetry_score)}%` }}
                  />
                </View>
              </View>

              <View>
                <View className="flex-row justify-between mb-1.5">
                  <Text className="text-slate-600 text-xs font-bold">Leg & Squat Balance</Text>
                  <Text className="text-emerald-700 font-black text-xs font-mono">
                    {muscle.leg_symmetry_score}% Even
                  </Text>
                </View>
                <View className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <View
                    className="bg-emerald-500 h-full rounded-full"
                    style={{ width: `${Math.min(100, muscle.leg_symmetry_score)}%` }}
                  />
                </View>
              </View>
            </View>

            {/* Estimated Body Breakdown */}
            <View className="flex-row gap-2">
              <View className="flex-1 bg-white rounded-2xl p-2.5 border border-slate-100 shadow-sm items-center">
                <Text className="text-slate-400 text-[9px] uppercase font-bold" numberOfLines={1}>Lean Muscle</Text>
                <Text className="text-emerald-700 font-black text-base font-mono mt-0.5" numberOfLines={1}>
                  {muscle.estimated_lean_mass_kg} kg
                </Text>
                <Text className="text-slate-400 text-[9px] mt-0.5" numberOfLines={1}>Muscle & bone</Text>
              </View>

              <View className="flex-1 bg-white rounded-2xl p-2.5 border border-slate-100 shadow-sm items-center">
                <Text className="text-slate-400 text-[9px] uppercase font-bold" numberOfLines={1}>Est. Body Fat</Text>
                <Text className="text-amber-700 font-black text-base font-mono mt-0.5" numberOfLines={1}>
                  {muscle.estimated_body_fat_pct}%
                </Text>
                <Text className="text-slate-400 text-[9px] mt-0.5" numberOfLines={1}>~{muscle.estimated_fat_mass_kg} kg fat</Text>
              </View>

              <View className="flex-1 bg-white rounded-2xl p-2.5 border border-slate-100 shadow-sm items-center">
                <Text className="text-slate-400 text-[9px] uppercase font-bold" numberOfLines={1}>Waist Ratio</Text>
                <Text className="text-slate-900 font-black text-base font-mono mt-0.5" numberOfLines={1}>
                  {muscle.waist_to_hip_ratio}
                </Text>
                <Text className="text-slate-400 text-[9px] mt-0.5" numberOfLines={1}>Waist index</Text>
              </View>
            </View>
          </View>
        )}

        {/* ─── TAB 3: SCAN HISTORY & USER IMPROVEMENTS COMPARISON ─── */}
        {activeTab === 'history' && (
          <View className="gap-3 mb-6">
            {/* History & Comparison Header */}
            <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center flex-1">
                  <View className="w-8 h-8 rounded-lg bg-rose-50 items-center justify-center border border-rose-100 mr-2.5">
                    <Ionicons name="trending-up-outline" size={17} color="#8B0000" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-slate-900 text-sm font-black tracking-tight">
                      Scan History & Progress
                    </Text>
                    <Text className="text-slate-500 text-[11px]">
                      {allScans.length > 1 && comparison
                        ? `Comparing 2 scans (${comparison.daysApart} days apart)`
                        : '1 scan recorded (baseline)'}
                    </Text>
                  </View>
                </View>
                <View className="bg-slate-100 px-2.5 py-1 rounded-full border border-slate-200">
                  <Text className="text-slate-700 font-extrabold text-[10px] uppercase tracking-wider">
                    {allScans.length} {allScans.length === 1 ? 'Scan' : 'Scans'}
                  </Text>
                </View>
              </View>

              <Text className="text-slate-600 text-xs leading-4">
                Track your real structural and biometric improvements across multiple scans. Compare postural balance, symmetry, and muscle accretion over time.
              </Text>
            </View>

            {/* ─── SIDE-BY-SIDE METRICS COMPARISON (IF 2+ SCANS) ─── */}
            {allScans.length > 1 && effectiveOlder && effectiveNewer ? (
              <View className="gap-2.5">
                {/* Comparison Target Selector */}
                <View className="bg-slate-50 rounded-2xl p-3 border border-slate-200/80">
                  <Text className="text-slate-500 text-[10px] font-black uppercase tracking-wider mb-2">
                    Select Baseline to Compare Against Current Scan:
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
                    {allScans
                      .filter((s) => s.id !== scan.id)
                      .map((item) => {
                        const isSelected = item.id === previousScan?.id;
                        const dStr = new Date(item.scannedAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        });
                        return (
                          <TouchableOpacity
                            key={item.id}
                            onPress={() => handleSelectCompareTarget(item.id)}
                            activeOpacity={0.8}
                            className={`mr-2 px-3 py-1.5 rounded-xl border flex-row items-center ${
                              isSelected
                                ? 'bg-[#8B0000] border-[#8B0000]'
                                : 'bg-white border-slate-200'
                            }`}
                          >
                            <Ionicons
                              name={isSelected ? 'checkmark-circle' : 'time-outline'}
                              size={13}
                              color={isSelected ? '#FFFFFF' : '#64748B'}
                              style={{ marginRight: 4 }}
                            />
                            <Text
                              className={`text-xs font-bold ${
                                isSelected ? 'text-white font-black' : 'text-slate-700'
                              }`}
                            >
                              {dStr} · {item.posture.score} pts
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                  </ScrollView>
                </View>

                {/* 1. Posture Score Improvement */}
                <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
                  <View className="flex-row items-center justify-between mb-2">
                    <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider">
                      Posture Health Score
                    </Text>
                    <View
                      className={`px-2 py-0.5 rounded-full border ${
                        scoreDelta > 0
                          ? 'bg-emerald-50 border-emerald-200'
                          : scoreDelta === 0
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-amber-50 border-amber-200'
                      }`}
                    >
                      <Text
                        className={`text-[10px] font-black uppercase ${
                          scoreDelta > 0
                            ? 'text-emerald-800'
                            : scoreDelta === 0
                            ? 'text-slate-700'
                            : 'text-amber-800'
                        }`}
                      >
                        {scoreDelta > 0 ? `▲ +${scoreDelta} pts Improved` : scoreDelta === 0 ? '= Stable' : `▼ ${scoreDelta} pts`}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between mt-1">
                    <View>
                      <Text className="text-slate-400 text-[10px]">Earlier Scan</Text>
                      <Text className="text-slate-600 font-bold text-lg font-mono">
                        {effectiveOlder.posture.score}
                        <Text className="text-xs text-slate-400">/100</Text>
                      </Text>
                    </View>
                    <Ionicons name="arrow-forward" size={16} color="#94A3B8" />
                    <View className="items-end">
                      <Text className="text-slate-400 text-[10px]">Current Scan</Text>
                      <Text className="text-slate-900 font-black text-xl font-mono">
                        {effectiveNewer.posture.score}
                        <Text className="text-xs text-slate-400">/100</Text>
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 2. Body Composition (Lean Mass & Body Fat) */}
                <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
                  <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-3">
                    Body Composition Progression
                  </Text>

                  <View className="flex-row items-center justify-between mb-3 pb-3 border-b border-slate-50">
                    <View className="flex-1 pr-2">
                      <Text className="text-slate-700 text-xs font-bold">Estimated Lean Mass</Text>
                      <Text className="text-slate-400 text-[10px]">Skeletal muscle density</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-slate-900 font-black text-sm font-mono">
                        {effectiveOlder.muscle_metrics.estimated_lean_mass_kg} kg → {effectiveNewer.muscle_metrics.estimated_lean_mass_kg} kg
                      </Text>
                      <Text
                        className={`text-[10px] font-black ${
                          leanMassDelta > 0 ? 'text-emerald-700' : leanMassDelta === 0 ? 'text-slate-500' : 'text-rose-700'
                        }`}
                      >
                        {leanMassDelta >= 0 ? `+${leanMassDelta}` : leanMassDelta} kg {leanMassDelta > 0 ? '(Hypertrophy Gain)' : ''}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between">
                    <View className="flex-1 pr-2">
                      <Text className="text-slate-700 text-xs font-bold">Estimated Body Fat</Text>
                      <Text className="text-slate-400 text-[10px]">Subcutaneous lipid ratio</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-slate-900 font-black text-sm font-mono">
                        {effectiveOlder.muscle_metrics.estimated_body_fat_pct}% → {effectiveNewer.muscle_metrics.estimated_body_fat_pct}%
                      </Text>
                      <Text
                        className={`text-[10px] font-black ${
                          bodyFatPctDelta < 0 ? 'text-emerald-700' : bodyFatPctDelta === 0 ? 'text-slate-500' : 'text-amber-700'
                        }`}
                      >
                        {bodyFatPctDelta >= 0 ? `+${bodyFatPctDelta}` : bodyFatPctDelta}% {bodyFatPctDelta < 0 ? '(Leaning Out)' : ''}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 3. V-Taper & Bilateral Symmetry */}
                <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
                  <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-3">
                    Proportions & Symmetry Delta
                  </Text>

                  <View className="flex-row items-center justify-between mb-3 pb-3 border-b border-slate-50">
                    <View className="flex-1 pr-2">
                      <Text className="text-slate-700 text-xs font-bold">V-Taper Progress</Text>
                      <Text className="text-slate-400 text-[10px]">Shoulder-to-waist ratio delta</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-slate-900 font-black text-sm font-mono">
                        {effectiveOlder.muscle_metrics.v_taper_ratio} → {effectiveNewer.muscle_metrics.v_taper_ratio}
                      </Text>
                      <Text
                        className={`text-[10px] font-black ${
                          vTaperDelta > 0 ? 'text-emerald-700' : vTaperDelta === 0 ? 'text-slate-500' : 'text-slate-600'
                        }`}
                      >
                        {vTaperDelta > 0
                          ? `▲ +${vTaperDelta} ratio pts (+${(((vTaperDelta) / Math.max(0.1, effectiveOlder.muscle_metrics.v_taper_ratio)) * 100).toFixed(1)}% wider)`
                          : vTaperDelta < 0
                          ? `▼ ${vTaperDelta} ratio pts`
                          : 'No change'}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between mb-3 pb-3 border-b border-slate-50">
                    <View className="flex-1 pr-2">
                      <Text className="text-slate-700 text-xs font-bold">Arm Symmetry</Text>
                      <Text className="text-slate-400 text-[10px]">Bilateral bicep/tricep balance</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-slate-900 font-black text-sm font-mono">
                        {effectiveOlder.muscle_metrics.arm_symmetry_score}% → {effectiveNewer.muscle_metrics.arm_symmetry_score}%
                      </Text>
                      <Text
                        className={`text-[10px] font-black ${
                          armSymDelta > 0 ? 'text-emerald-700' : armSymDelta === 0 ? 'text-slate-500' : 'text-amber-700'
                        }`}
                      >
                        {armSymDelta >= 0 ? `+${armSymDelta}` : armSymDelta}% {armSymDelta > 0 ? '(More Balanced)' : ''}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between">
                    <View className="flex-1 pr-2">
                      <Text className="text-slate-700 text-xs font-bold">Leg Symmetry</Text>
                      <Text className="text-slate-400 text-[10px]">Bilateral quad/calf balance</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-slate-900 font-black text-sm font-mono">
                        {effectiveOlder.muscle_metrics.leg_symmetry_score}% → {effectiveNewer.muscle_metrics.leg_symmetry_score}%
                      </Text>
                      <Text
                        className={`text-[10px] font-black ${
                          legSymDelta > 0 ? 'text-emerald-700' : legSymDelta === 0 ? 'text-slate-500' : 'text-amber-700'
                        }`}
                      >
                        {legSymDelta >= 0 ? `+${legSymDelta}` : legSymDelta}% {legSymDelta > 0 ? '(More Balanced)' : ''}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 4. Skeletal Horizon Tilt Adjustments */}
                <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
                  <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-3">
                    Joint Alignment Progression
                  </Text>

                  <View className="flex-row items-center justify-between mb-3 pb-3 border-b border-slate-50">
                    <View className="flex-1 pr-2">
                      <Text className="text-slate-700 text-xs font-bold">Shoulder Tilt Angle</Text>
                      <Text className="text-slate-400 text-[10px]">
                        {effectiveOlder.posture.shoulder_status} → {effectiveNewer.posture.shoulder_status}
                      </Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-slate-900 font-black text-sm font-mono">
                        {effectiveOlder.posture.shoulder_tilt_degrees.toFixed(1)}° → {effectiveNewer.posture.shoulder_tilt_degrees.toFixed(1)}°
                      </Text>
                      <Text
                        className={`text-[10px] font-black ${
                          shoulderTiltDelta <= 0 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {shoulderTiltDelta <= 0 ? `${Math.abs(shoulderTiltDelta).toFixed(1)}° Tilt Reduced` : `+${shoulderTiltDelta.toFixed(1)}° Tilt`}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between">
                    <View className="flex-1 pr-2">
                      <Text className="text-slate-700 text-xs font-bold">Pelvic Tilt Angle</Text>
                      <Text className="text-slate-400 text-[10px]">
                        {effectiveOlder.posture.pelvis_status} → {effectiveNewer.posture.pelvis_status}
                      </Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-slate-900 font-black text-sm font-mono">
                        {effectiveOlder.posture.pelvis_tilt_degrees.toFixed(1)}° → {effectiveNewer.posture.pelvis_tilt_degrees.toFixed(1)}°
                      </Text>
                      <Text
                        className={`text-[10px] font-black ${
                          pelvisTiltDelta <= 0 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {pelvisTiltDelta <= 0 ? `${Math.abs(pelvisTiltDelta).toFixed(1)}° Tilt Reduced` : `+${pelvisTiltDelta.toFixed(1)}° Tilt`}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            ) : (
              <View className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm items-center text-center">
                <View className="w-12 h-12 rounded-full bg-slate-50 items-center justify-center border border-slate-200 mb-3">
                  <Ionicons name="sparkles-outline" size={22} color="#8B0000" />
                </View>
                <Text className="text-slate-900 font-black text-sm text-center mb-1">
                  Baseline Scan Calibrated
                </Text>
                <Text className="text-slate-500 text-xs text-center leading-4 max-w-[280px]">
                  This is your initial baseline scan. Perform your next scan in 14–28 days to unlock full side-by-side progression deltas, muscle hypertrophy tracking, and postural alignment improvements.
                </Text>
              </View>
            )}

            {/* ─── CHRONOLOGICAL SCAN LOG LIST ─── */}
            <View className="mt-2">
              <Text className="text-slate-900 text-xs font-black uppercase tracking-wider mb-2.5 px-1">
                Scan Records Timeline ({allScans.length})
              </Text>

              {allScans.map((item, index) => {
                const isViewing = item.id === scan.id;
                const isComparing = item.id === previousScan?.id;
                const dateLabel = new Date(item.scannedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });
                const timeLabel = new Date(item.scannedAt).toLocaleTimeString(undefined, {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <View
                    key={item.id}
                    className={`bg-white rounded-2xl p-4 mb-2.5 border shadow-xs ${
                      isViewing ? 'border-[#8B0000]/60 bg-rose-50/20' : 'border-slate-100'
                    }`}
                  >
                    <View className="flex-row items-center justify-between mb-2">
                      <View className="flex-row items-center flex-1 pr-2">
                        <View className="w-8 h-8 rounded-lg bg-slate-50 items-center justify-center border border-slate-200 mr-2.5">
                          <Ionicons name="calendar-outline" size={15} color="#8B0000" />
                        </View>
                        <View>
                          <Text className="text-slate-900 text-xs font-black">
                            {dateLabel}
                          </Text>
                          <Text className="text-slate-400 text-[10px] font-mono">
                            {timeLabel} · Scan #{allScans.length - index}
                          </Text>
                        </View>
                      </View>

                      <View className="flex-row items-center gap-1.5">
                        <View
                          className={`px-2 py-0.5 rounded-full border ${
                            item.posture.score >= 80
                              ? 'bg-emerald-50 border-emerald-200'
                              : item.posture.score >= 70
                              ? 'bg-amber-50 border-amber-200'
                              : 'bg-rose-50 border-rose-200'
                          }`}
                        >
                          <Text
                            className={`text-[10px] font-black ${
                              item.posture.score >= 80
                                ? 'text-emerald-800'
                                : item.posture.score >= 70
                                ? 'text-amber-800'
                                : 'text-rose-800'
                            }`}
                          >
                            {item.posture.score} pts
                          </Text>
                        </View>

                        <TouchableOpacity
                          onPress={() => handleDeleteScanRecord(item.id)}
                          activeOpacity={0.7}
                          className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-200 items-center justify-center ml-1"
                        >
                          <Ionicons name="trash-outline" size={13} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Somatotype & Metrics Snippet */}
                    <View className="flex-row items-center flex-wrap gap-1 mb-3">
                      <View className="bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                        <Text className="text-slate-700 text-[10px] font-bold">
                          {item.muscle_metrics.somatotype || 'Mesomorph'}
                        </Text>
                      </View>
                      <View className="bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                        <Text className="text-slate-700 text-[10px] font-mono">
                          Lean: {item.muscle_metrics.estimated_lean_mass_kg} kg
                        </Text>
                      </View>
                      <View className="bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                        <Text className="text-slate-700 text-[10px] font-mono">
                          Fat: {item.muscle_metrics.estimated_body_fat_pct}%
                        </Text>
                      </View>
                    </View>

                    {/* Action Buttons */}
                    <View className="flex-row items-center gap-2 pt-2 border-t border-slate-50">
                      {isViewing ? (
                        <View className="flex-1 py-2 bg-[#8B0000] rounded-xl items-center justify-center">
                          <Text className="text-white text-[10px] font-black uppercase tracking-wider">
                            Viewing Now
                          </Text>
                        </View>
                      ) : (
                        <TouchableOpacity
                          onPress={() => handleSwitchActiveScan(item)}
                          activeOpacity={0.8}
                          className="flex-1 py-2 bg-slate-100 rounded-xl items-center justify-center border border-slate-200"
                        >
                          <Text className="text-slate-800 text-[10px] font-bold uppercase tracking-wider">
                            Inspect Scan
                          </Text>
                        </TouchableOpacity>
                      )}

                      {allScans.length > 1 && !isViewing && (
                        isComparing ? (
                          <View className="flex-1 py-2 bg-emerald-50 rounded-xl items-center justify-center border border-emerald-200">
                            <Text className="text-emerald-800 text-[10px] font-black uppercase tracking-wider">
                              Comparing Baseline
                            </Text>
                          </View>
                        ) : (
                          <TouchableOpacity
                            onPress={() => handleSelectCompareTarget(item.id)}
                            activeOpacity={0.8}
                            className="flex-1 py-2 bg-white rounded-xl items-center justify-center border border-slate-200"
                          >
                            <Text className="text-slate-700 text-[10px] font-bold uppercase tracking-wider">
                              Compare
                            </Text>
                          </TouchableOpacity>
                        )
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* ─── DIGITAL SKELETAL VECTOR OUTLINE ─── */}
        {polygonPoints.length > 0 && (
          <View className="bg-white rounded-[26px] p-5 mb-5 border border-slate-100 shadow-sm items-center justify-center">
            <View className="flex-row items-center justify-between w-full mb-3 px-1">
              <Text className="text-slate-400 text-[11px] font-black uppercase tracking-wider">
                Digital Mesh Vector
              </Text>
              <View className="bg-rose-50 px-2 py-0.5 rounded-full border border-rose-100">
                <Text className="text-[#8B0000] text-[10px] font-bold">33 Landmarks</Text>
              </View>
            </View>

            <Svg height={canvasHeight * 0.75} width={canvasWidth * 0.75}>
              <Polygon
                points={polygonPoints}
                fill="rgba(139, 0, 0, 0.04)"
                stroke="#8B0000"
                strokeWidth="1.5"
              />
              {/* If key joints are available, render marker nodes */}
              {key_joints &&
                Object.entries(key_joints).map(([key, [jx, jy]]) => (
                  <Circle
                    key={key}
                    cx={jx * canvasWidth * 0.75}
                    cy={jy * canvasHeight * 0.75}
                    r={3}
                    fill="#8B0000"
                  />
                ))}
            </Svg>

            <Text className="text-slate-400 text-[10px] mt-3 text-center uppercase tracking-wider font-bold">
              Anatomical coordinates recorded for monthly progress comparison
            </Text>
          </View>
        )}

        {/* Bottom Return Button */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => (fromOnboarding === 'true' ? router.replace('/(onboarding)/somatotype') : router.canGoBack() ? router.back() : router.replace('/(customers)/(tabs)/profile'))}
          className="bg-[#8B0000] rounded-xl py-4 items-center shadow-sm mb-4 flex-row justify-center"
        >
          <Text className="text-white font-black text-xs uppercase tracking-wider">
            {fromOnboarding === 'true' ? 'Accept Calibration & Complete Onboarding' : 'Done'}
          </Text>
          {fromOnboarding === 'true' && (
            <Ionicons name="arrow-forward" size={16} color="white" style={{ marginLeft: 6 }} />
          )}
        </TouchableOpacity>
      </ScrollView>
      {/* 28-Day Progression Recalibration Modal */}
      <ProgressionRecalibrationModal
        visible={recalibrationModalOpen}
        evaluation={evaluation}
        isLoading={isRecalibrating}
        onClose={() => setRecalibrationModalOpen(false)}
        onSelectDecision={handleSelectDecision}
      />
    </SafeAreaView>
  );
}
