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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import {
  getScanHistory,
  deleteScan,
  ScanResult,
  compareScans,
} from '../../../services/bodyScanner';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type ResultsTab = 'joints' | 'proportions' | 'prehab';

export default function BodyScanResultsScreen() {
  const router = useRouter();
  const { scanId } = useLocalSearchParams<{ scanId?: string }>();

  const [scan, setScan] = useState<ScanResult | null>(null);
  const [previousScan, setPreviousScan] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ResultsTab>('joints');

  useEffect(() => {
    loadScanData();
  }, [scanId]);

  const loadScanData = async () => {
    try {
      setLoading(true);
      const history = await getScanHistory();
      if (history.length === 0) {
        setScan(null);
        return;
      }

      const current = scanId
        ? history.find((s) => s.id === scanId) || history[0]
        : history[0];
      setScan(current);

      const currentIndex = history.findIndex((s) => s.id === current.id);
      if (currentIndex >= 0 && currentIndex + 1 < history.length) {
        setPreviousScan(history[currentIndex + 1]);
      }
    } catch (err) {
      console.error('[ResultsScreen] Error loading scans:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCurrentScan = () => {
    if (!scan) return;
    Alert.alert(
      'Delete Scan',
      'Are you sure you want to remove this scan record from your local history?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteScan(scan.id);
            router.replace('/(customers)/(tabs)/scan');
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-[#090D1A] items-center justify-center">
        <ActivityIndicator size="large" color="#00E5FF" />
        <Text className="text-white mt-4 font-bold text-xs uppercase tracking-wider">
          Loading Biometric Diagnostics
        </Text>
      </SafeAreaView>
    );
  }

  if (!scan) {
    return (
      <SafeAreaView className="flex-1 bg-[#090D1A] items-center justify-center p-6">
        <View className="w-16 h-16 rounded-2xl bg-rose-500/10 items-center justify-center border border-rose-500/30 mb-4">
          <Ionicons name="alert-circle-outline" size={32} color="#EF4444" />
        </View>
        <Text className="text-white font-black text-xl text-center">
          No Scan Record Found
        </Text>
        <Text className="text-slate-400 text-xs text-center mt-2 leading-5 px-4">
          Complete a full-body scan to view joint alignment, anthropometrics, and prehab routines.
        </Text>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push('/(customers)/scan/camera')}
          className="bg-cyan-400 px-6 py-3.5 rounded-xl mt-6"
        >
          <Text className="text-slate-950 font-black text-xs uppercase tracking-wider">
            Start Body Scan
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const comparison = previousScan ? compareScans(previousScan, scan) : null;
  const { posture, muscle_metrics: muscle, prescriptions, silhouette_outline, key_joints } = scan;

  const scoreStatus =
    posture.score >= 85
      ? { label: 'Optimal Alignment', color: '#10B981', bg: 'bg-emerald-500/15', border: 'border-emerald-500/30' }
      : posture.score >= 70
      ? { label: 'Mild Compensation', color: '#F59E0B', bg: 'bg-amber-500/15', border: 'border-amber-500/30' }
      : { label: 'Correction Recommended', color: '#EF4444', bg: 'bg-rose-500/15', border: 'border-rose-500/30' };

  // Calculate polygon points for silhouette preview
  const canvasWidth = SCREEN_WIDTH - 48;
  const canvasHeight = canvasWidth * 1.15;
  const polygonPoints = (silhouette_outline || [])
    .map(([x, y]) => `${(x * canvasWidth).toFixed(1)},${(y * canvasHeight).toFixed(1)}`)
    .join(' ');

  return (
    <SafeAreaView className="flex-1 bg-[#090D1A]" edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor="#090D1A" />

      {/* Screen Navigation Header */}
      <View className="px-6 py-3 flex-row items-center justify-between border-b border-slate-800 bg-[#090D1A]">
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.replace('/(customers)/(tabs)/scan')}
          className="w-10 h-10 rounded-full bg-slate-800/80 items-center justify-center border border-slate-700"
        >
          <Ionicons name="arrow-back" size={18} color="white" />
        </TouchableOpacity>

        <View className="items-center">
          <Text className="text-white font-black text-sm tracking-wide">
            Biometric Scan Diagnostic
          </Text>
          <Text className="text-slate-400 text-[10px] font-medium">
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
          className="w-10 h-10 rounded-full bg-slate-800/80 items-center justify-center border border-slate-700"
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
        <View className="bg-[#0F172A] rounded-3xl p-5 mb-5 border border-slate-800">
          <View className="flex-row items-center justify-between mb-4">
            <View className="flex-1 pr-3">
              <Text className="text-slate-400 text-[11px] font-bold uppercase tracking-wider mb-1">
                POSTURE HEALTH SCORE
              </Text>
              <View className="flex-row items-baseline">
                <Text className="text-white text-4xl font-black">
                  {posture.score}
                </Text>
                <Text className="text-slate-500 text-base font-semibold ml-1">/ 100</Text>
              </View>

              <View className={`self-start px-2.5 py-1 rounded-full border mt-2 ${scoreStatus.bg} ${scoreStatus.border}`}>
                <Text className="text-xs font-black uppercase tracking-wider" style={{ color: scoreStatus.color }}>
                  {scoreStatus.label}
                </Text>
              </View>
            </View>

            {/* Score Ring Visual */}
            <View className="w-20 h-20 rounded-full border-4 border-cyan-400 items-center justify-center bg-cyan-400/10">
              <Ionicons
                name={posture.score >= 80 ? 'shield-checkmark' : 'alert-circle'}
                size={32}
                color="#00E5FF"
              />
            </View>
          </View>

          {/* Contextual Clinical Summary */}
          <Text className="text-slate-300 text-xs leading-5">
            {posture.shoulder_status === 'OPTIMAL' && posture.pelvis_status === 'OPTIMAL'
              ? 'Shoulder horizon and pelvic balance are within optimal athletic ranges. No significant lateral compensations detected.'
              : `Observed ${posture.shoulder_tilt_degrees.toFixed(1)} degrees shoulder tilt and ${posture.pelvis_tilt_degrees.toFixed(1)} degrees pelvic angle. Corrective exercises below target bilateral symmetry.`}
          </Text>

          {/* Comparative Delta (if previous scan exists) */}
          {comparison && (
            <View className="mt-4 pt-3 border-t border-slate-800 flex-row items-center justify-between">
              <Text className="text-slate-400 text-xs font-medium">
                Progression ({comparison.daysApart} days):
              </Text>
              <Text
                className={`font-black text-xs ${
                  comparison.postureScoreDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {comparison.postureScoreDelta >= 0 ? `+${comparison.postureScoreDelta}` : comparison.postureScoreDelta} pts vs previous
              </Text>
            </View>
          )}
        </View>

        {/* ─── TAB NAVIGATION SELECTOR ─── */}
        <View className="flex-row bg-slate-900 rounded-2xl p-1 mb-5 border border-slate-800">
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setActiveTab('joints')}
            className={`flex-1 py-2.5 rounded-xl items-center ${
              activeTab === 'joints' ? 'bg-cyan-400 shadow-sm' : 'bg-transparent'
            }`}
          >
            <Text
              className={`text-xs font-black uppercase tracking-wider ${
                activeTab === 'joints' ? 'text-slate-950' : 'text-slate-400'
              }`}
            >
              Joints
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setActiveTab('proportions')}
            className={`flex-1 py-2.5 rounded-xl items-center ${
              activeTab === 'proportions' ? 'bg-cyan-400 shadow-sm' : 'bg-transparent'
            }`}
          >
            <Text
              className={`text-xs font-black uppercase tracking-wider ${
                activeTab === 'proportions' ? 'text-slate-950' : 'text-slate-400'
              }`}
            >
              Proportions
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setActiveTab('prehab')}
            className={`flex-1 py-2.5 rounded-xl items-center ${
              activeTab === 'prehab' ? 'bg-cyan-400 shadow-sm' : 'bg-transparent'
            }`}
          >
            <Text
              className={`text-xs font-black uppercase tracking-wider ${
                activeTab === 'prehab' ? 'text-slate-950' : 'text-slate-400'
              }`}
            >
              Prehab ({prescriptions.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* ─── TAB 1: SKELETAL JOINT ALIGNMENT ─── */}
        {activeTab === 'joints' && (
          <View className="space-y-3 mb-6">
            {/* Shoulders */}
            <View className="bg-[#0F172A] rounded-2xl p-4 border border-slate-800">
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center">
                  <View className="w-7 h-7 rounded-lg bg-cyan-500/10 items-center justify-center border border-cyan-500/30 mr-2.5">
                    <Ionicons name="body-outline" size={15} color="#00E5FF" />
                  </View>
                  <Text className="text-white text-sm font-black">
                    Shoulder Horizon
                  </Text>
                </View>

                <View className={`px-2.5 py-0.5 rounded-full border ${
                  posture.shoulder_status === 'OPTIMAL'
                    ? 'bg-emerald-500/15 border-emerald-500/30'
                    : 'bg-amber-500/15 border-amber-500/30'
                }`}>
                  <Text className={`text-[11px] font-bold uppercase ${
                    posture.shoulder_status === 'OPTIMAL' ? 'text-emerald-400' : 'text-amber-400'
                  }`}>
                    {posture.shoulder_status}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center justify-between mt-1">
                <Text className="text-slate-400 text-xs">
                  Lateral tilt: {posture.shoulder_tilt_degrees.toFixed(1)} degrees
                </Text>
                <Text className="text-slate-500 text-[11px]">
                  Threshold: under 2.5 degrees
                </Text>
              </View>
            </View>

            {/* Pelvis / Hips */}
            <View className="bg-[#0F172A] rounded-2xl p-4 border border-slate-800">
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center">
                  <View className="w-7 h-7 rounded-lg bg-cyan-500/10 items-center justify-center border border-cyan-500/30 mr-2.5">
                    <Ionicons name="ellipse-outline" size={15} color="#00E5FF" />
                  </View>
                  <Text className="text-white text-sm font-black">
                    Pelvic Alignment
                  </Text>
                </View>

                <View className={`px-2.5 py-0.5 rounded-full border ${
                  posture.pelvis_status === 'OPTIMAL'
                    ? 'bg-emerald-500/15 border-emerald-500/30'
                    : 'bg-amber-500/15 border-amber-500/30'
                }`}>
                  <Text className={`text-[11px] font-bold uppercase ${
                    posture.pelvis_status === 'OPTIMAL' ? 'text-emerald-400' : 'text-amber-400'
                  }`}>
                    {posture.pelvic_tilt_type || posture.pelvis_status}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center justify-between mt-1">
                <Text className="text-slate-400 text-xs">
                  Hip crest tilt: {posture.pelvis_tilt_degrees.toFixed(1)} degrees
                </Text>
                <Text className="text-slate-500 text-[11px]">
                  Threshold: under 2.5 degrees
                </Text>
              </View>
            </View>

            {/* Head & Cervical */}
            <View className="bg-[#0F172A] rounded-2xl p-4 border border-slate-800">
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center">
                  <View className="w-7 h-7 rounded-lg bg-cyan-500/10 items-center justify-center border border-cyan-500/30 mr-2.5">
                    <Ionicons name="scan-outline" size={15} color="#00E5FF" />
                  </View>
                  <Text className="text-white text-sm font-black">
                    Head & Cervical Level
                  </Text>
                </View>

                <View className={`px-2.5 py-0.5 rounded-full border ${
                  posture.head_status === 'OPTIMAL'
                    ? 'bg-emerald-500/15 border-emerald-500/30'
                    : 'bg-amber-500/15 border-amber-500/30'
                }`}>
                  <Text className={`text-[11px] font-bold uppercase ${
                    posture.head_status === 'OPTIMAL' ? 'text-emerald-400' : 'text-amber-400'
                  }`}>
                    {posture.head_status}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center justify-between mt-1">
                <Text className="text-slate-400 text-xs">
                  Lateral ear tilt: {posture.head_tilt_degrees.toFixed(1)} degrees
                </Text>
                {posture.forward_head_cm ? (
                  <Text className="text-cyan-400 text-[11px] font-semibold">
                    Profile offset: {posture.forward_head_cm.toFixed(1)} cm
                  </Text>
                ) : (
                  <Text className="text-slate-500 text-[11px]">Threshold: under 3.0 degrees</Text>
                )}
              </View>
            </View>

            {/* Knee Tracking */}
            <View className="bg-[#0F172A] rounded-2xl p-4 border border-slate-800">
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center">
                  <View className="w-7 h-7 rounded-lg bg-cyan-500/10 items-center justify-center border border-cyan-500/30 mr-2.5">
                    <Ionicons name="walk-outline" size={15} color="#00E5FF" />
                  </View>
                  <Text className="text-white text-sm font-black">
                    Knee Tracking
                  </Text>
                </View>

                <View className={`px-2.5 py-0.5 rounded-full border ${
                  posture.knee_alignment === 'OPTIMAL'
                    ? 'bg-emerald-500/15 border-emerald-500/30'
                    : 'bg-amber-500/15 border-amber-500/30'
                }`}>
                  <Text className={`text-[11px] font-bold uppercase ${
                    posture.knee_alignment === 'OPTIMAL' ? 'text-emerald-400' : 'text-amber-400'
                  }`}>
                    {posture.knee_alignment.replace('_', ' ')}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center justify-between mt-1">
                <Text className="text-slate-400 text-xs">
                  Left: {posture.left_knee_angle.toFixed(0)} degrees • Right: {posture.right_knee_angle.toFixed(0)} degrees
                </Text>
                <Text className="text-slate-500 text-[11px]">
                  Optimal: 170 to 180 degrees
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* ─── TAB 2: ANTHROPOMETRIC PROPORTIONS ─── */}
        {activeTab === 'proportions' && (
          <View className="space-y-4 mb-6">
            {/* Archetype & V-Taper */}
            <View className="bg-[#0F172A] rounded-2xl p-4 border border-slate-800">
              <View className="flex-row items-center justify-between mb-3">
                <View>
                  <Text className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                    Body Archetype
                  </Text>
                  <Text className="text-white font-black text-base mt-0.5">
                    {muscle.somatotype}
                  </Text>
                </View>

                <View className="bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-700">
                  <Text className="text-cyan-400 font-black text-sm">
                    {muscle.v_taper_ratio} SWR
                  </Text>
                </View>
              </View>

              <Text className="text-slate-400 text-xs leading-4">
                Adonis Index (Shoulder-to-Waist Ratio): {muscle.v_taper_ratio}. Ratios above 1.35 indicate athletic shoulder breadth.
              </Text>
            </View>

            {/* Bilateral Muscle Symmetry */}
            <View className="bg-[#0F172A] rounded-2xl p-4 border border-slate-800">
              <Text className="text-white font-black text-sm mb-3">
                Bilateral Muscle Symmetry
              </Text>

              <View className="mb-3">
                <View className="flex-row justify-between mb-1.5">
                  <Text className="text-slate-300 text-xs font-semibold">Arm Balance</Text>
                  <Text className="text-cyan-400 font-black text-xs">
                    {muscle.arm_symmetry_score}%
                  </Text>
                </View>
                <View className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                  <View
                    className="bg-cyan-400 h-full rounded-full"
                    style={{ width: `${Math.min(100, muscle.arm_symmetry_score)}%` }}
                  />
                </View>
              </View>

              <View>
                <View className="flex-row justify-between mb-1.5">
                  <Text className="text-slate-300 text-xs font-semibold">Leg / Quad Balance</Text>
                  <Text className="text-emerald-400 font-black text-xs">
                    {muscle.leg_symmetry_score}%
                  </Text>
                </View>
                <View className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                  <View
                    className="bg-emerald-400 h-full rounded-full"
                    style={{ width: `${Math.min(100, muscle.leg_symmetry_score)}%` }}
                  />
                </View>
              </View>
            </View>

            {/* Estimated Body Mass Composition */}
            <View className="flex-row gap-3">
              <View className="flex-1 bg-[#0F172A] rounded-2xl p-3.5 border border-slate-800">
                <Text className="text-slate-500 text-[10px] uppercase font-bold">Lean Mass</Text>
                <Text className="text-emerald-400 font-black text-lg mt-1">
                  {muscle.estimated_lean_mass_kg} kg
                </Text>
                <Text className="text-slate-500 text-[10px] mt-0.5">Skeletal & muscle</Text>
              </View>

              <View className="flex-1 bg-[#0F172A] rounded-2xl p-3.5 border border-slate-800">
                <Text className="text-slate-500 text-[10px] uppercase font-bold">Est. Body Fat</Text>
                <Text className="text-amber-400 font-black text-lg mt-1">
                  {muscle.estimated_body_fat_pct}%
                </Text>
                <Text className="text-slate-500 text-[10px] mt-0.5">~{muscle.estimated_fat_mass_kg} kg mass</Text>
              </View>

              <View className="flex-1 bg-[#0F172A] rounded-2xl p-3.5 border border-slate-800">
                <Text className="text-slate-500 text-[10px] uppercase font-bold">Waist to Hip</Text>
                <Text className="text-cyan-400 font-black text-lg mt-1">
                  {muscle.waist_to_hip_ratio}
                </Text>
                <Text className="text-slate-500 text-[10px] mt-0.5">Health benchmark</Text>
              </View>
            </View>
          </View>
        )}

        {/* ─── TAB 3: TARGETED PREHAB PRESCRIPTION ─── */}
        {activeTab === 'prehab' && (
          <View className="space-y-3 mb-6">
            <Text className="text-slate-400 text-xs mb-1">
              Exercises selected to address your specific joint tilt and symmetry scores:
            </Text>

            {prescriptions.map((rx, idx) => (
              <View
                key={idx}
                className="bg-[#0F172A] rounded-2xl p-4 border border-slate-800"
              >
                <View className="flex-row items-start justify-between mb-2">
                  <View className="flex-1 pr-3">
                    <Text className="text-white font-black text-sm tracking-wide">
                      {rx.exercise}
                    </Text>
                    <Text className="text-slate-400 text-xs mt-1 leading-4">
                      {rx.reason}
                    </Text>
                  </View>

                  <View className="bg-cyan-500/10 px-3 py-1 rounded-xl border border-cyan-400/30">
                    <Text className="text-cyan-400 text-xs font-bold">
                      {rx.reps ? `${rx.sets} x ${rx.reps}` : `${rx.sets} sets`}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* ─── DIGITAL SKELETAL VECTOR OUTLINE ─── */}
        {polygonPoints.length > 0 && (
          <View className="bg-[#0F172A] rounded-3xl p-5 mb-6 border border-slate-800 items-center justify-center">
            <Text className="text-slate-400 text-[11px] font-bold uppercase tracking-wider mb-3 self-start">
              Digital Mesh Vector
            </Text>

            <Svg height={canvasHeight * 0.75} width={canvasWidth * 0.75}>
              <Polygon
                points={polygonPoints}
                fill="rgba(0, 229, 255, 0.06)"
                stroke="#00E5FF"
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
                    fill="#00E5FF"
                  />
                ))}
            </Svg>

            <Text className="text-slate-500 text-[10px] mt-3 text-center uppercase tracking-wider">
              Anatomical coordinates recorded for monthly progress comparison
            </Text>
          </View>
        )}

        {/* Bottom Return Button */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.replace('/(customers)/(tabs)/scan')}
          className="bg-cyan-400 rounded-xl py-4 items-center shadow-sm mb-4"
        >
          <Text className="text-slate-950 font-black text-xs uppercase tracking-wider">
            Return to Vision Hub
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
