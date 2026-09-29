import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Polygon, Circle, Line } from 'react-native-svg';
import {
  getScanHistory,
  ScanResult,
  compareScans,
} from '../../../services/bodyScanner';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function BodyScanResultsScreen() {
  const router = useRouter();
  const { scanId } = useLocalSearchParams<{ scanId?: string }>();

  const [scan, setScan] = useState<ScanResult | null>(null);
  const [previousScan, setPreviousScan] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(true);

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

      // Match requested scanId, or use the latest
      const current = scanId
        ? history.find((s) => s.id === scanId) || history[0]
        : history[0];
      setScan(current);

      // Find previous scan for comparison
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

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-slate-950 items-center justify-center">
        <ActivityIndicator size="large" color="#00F0FF" />
        <Text className="text-white mt-4 font-bold text-sm">Loading Biometrics...</Text>
      </SafeAreaView>
    );
  }

  if (!scan) {
    return (
      <SafeAreaView className="flex-1 bg-slate-950 items-center justify-center p-6">
        <Ionicons name="alert-circle-outline" size={60} color="#FF0055" />
        <Text className="text-white font-black text-xl mt-4">No Scan Data Found</Text>
        <TouchableOpacity
          onPress={() => router.push('/(customers)/scan/camera')}
          className="bg-cyan-500 px-6 py-3 rounded-full mt-6"
        >
          <Text className="text-slate-950 font-bold text-sm">Take a Scan</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const comparison = previousScan ? compareScans(previousScan, scan) : null;
  const { posture, muscle_metrics: muscle, prescriptions, silhouette_outline } = scan;

  // Convert normalized silhouette points into SVG string
  const svgCanvasSize = SCREEN_WIDTH - 64;
  const polygonPoints = (silhouette_outline || [])
    .map(([x, y]) => `${(x * svgCanvasSize).toFixed(1)},${(y * svgCanvasSize * 1.3).toFixed(1)}`)
    .join(' ');

  return (
    <SafeAreaView className="flex-1 bg-[#090D1A]" edges={['top']}>
      <StatusBar barStyle="light-content" />

      {/* Top Navigation */}
      <View className="px-6 py-3 flex-row items-center justify-between border-b border-white/5">
        <TouchableOpacity
          onPress={() => router.replace('/(customers)/(tabs)/scan')}
          className="w-10 h-10 rounded-full bg-white/10 items-center justify-center"
        >
          <Ionicons name="arrow-back" size={20} color="white" />
        </TouchableOpacity>

        <Text className="text-white font-black text-base tracking-wide">
          BIOMETRIC SCAN REPORT
        </Text>

        <TouchableOpacity
          onPress={() => router.push('/(customers)/scan/camera')}
          className="w-10 h-10 rounded-full bg-cyan-500/20 border border-cyan-400/40 items-center justify-center"
        >
          <Ionicons name="camera" size={18} color="#00F0FF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1 px-6 pt-4"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 60 }}
      >
        {/* Date & Scan ID Header */}
        <View className="flex-row items-center justify-between mb-4">
          <View>
            <Text className="text-slate-400 text-xs font-semibold">
              Scanned on {new Date(scan.scannedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
            </Text>
            <Text className="text-slate-500 text-[10px] uppercase font-mono">
              ID: {scan.id}
            </Text>
          </View>

          <View className="bg-cyan-500/10 px-3 py-1 rounded-full border border-cyan-400/30">
            <Text className="text-cyan-400 text-xs font-bold uppercase tracking-wider">
              {muscle.somatotype.split(' ')[0]}
            </Text>
          </View>
        </View>

        {/* ─── 1. OVERALL POSTURE HEALTH SCORE CARD ─── */}
        <View className="bg-[#0F172A] rounded-3xl p-5 mb-5 border border-slate-800 relative overflow-hidden">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-4">
              <Text className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">
                POSTURE HEALTH SCORE
              </Text>
              <Text className="text-white text-3xl font-black">
                {posture.score}
                <Text className="text-slate-500 text-base font-normal"> / 100</Text>
              </Text>
              <Text className="text-cyan-400 text-xs font-semibold mt-1">
                {posture.score >= 85 ? 'Prone to Excellent Lifting Form' : 'Mild Postural Compensation Detected'}
              </Text>
            </View>

            <View className="w-20 h-20 rounded-full border-4 border-cyan-400 items-center justify-center bg-cyan-400/10">
              <Ionicons
                name={posture.score >= 80 ? 'shield-checkmark' : 'alert-circle'}
                size={34}
                color="#00F0FF"
              />
            </View>
          </View>

          {/* Progress Delta Badge if previous scan exists */}
          {comparison && (
            <View className="mt-4 pt-3 border-t border-white/5 flex-row items-center justify-between">
              <Text className="text-slate-400 text-xs">
                vs Previous Scan ({comparison.daysApart}d ago):
              </Text>
              <Text
                className={`font-black text-xs ${
                  comparison.postureScoreDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {comparison.postureScoreDelta >= 0 ? `+${comparison.postureScoreDelta}` : comparison.postureScoreDelta} pts
              </Text>
            </View>
          )}
        </View>

        {/* ─── 2. MUSCLE HYPERTROPHY & BODY PROPORTIONS ─── */}
        <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
          Muscle & Body Archetype
        </Text>

        <View className="bg-[#0F172A] rounded-3xl p-5 mb-5 border border-slate-800">
          <View className="flex-row items-center justify-between mb-4">
            <View>
              <Text className="text-white font-black text-lg">
                {muscle.somatotype}
              </Text>
              <Text className="text-slate-400 text-xs mt-0.5">
                V-Taper Ratio: <Text className="text-cyan-400 font-bold">{muscle.v_taper_ratio}</Text>
              </Text>
            </View>
            <Ionicons name="barbell" size={24} color="#00F0FF" />
          </View>

          {/* 3 Metric Mini Cards */}
          <View className="flex-row justify-between mb-3">
            <View className="flex-1 bg-slate-900 rounded-2xl p-3 mr-2 border border-white/5">
              <Text className="text-slate-400 text-[10px] font-bold uppercase">Lean Muscle</Text>
              <Text className="text-emerald-400 font-black text-base mt-1">
                {muscle.estimated_lean_mass_kg} kg
              </Text>
              {comparison && (
                <Text className="text-emerald-400 text-[10px] font-semibold mt-0.5">
                  {comparison.leanMassDelta >= 0 ? `+${comparison.leanMassDelta.toFixed(1)}` : comparison.leanMassDelta.toFixed(1)} kg
                </Text>
              )}
            </View>

            <View className="flex-1 bg-slate-900 rounded-2xl p-3 mr-2 border border-white/5">
              <Text className="text-slate-400 text-[10px] font-bold uppercase">Est. Body Fat</Text>
              <Text className="text-amber-400 font-black text-base mt-1">
                {muscle.estimated_body_fat_pct}%
              </Text>
              <Text className="text-slate-500 text-[10px] font-medium mt-0.5">
                ~{muscle.estimated_fat_mass_kg} kg fat
              </Text>
            </View>

            <View className="flex-1 bg-slate-900 rounded-2xl p-3 border border-white/5">
              <Text className="text-slate-400 text-[10px] font-bold uppercase">WHR (Hips)</Text>
              <Text className="text-cyan-400 font-black text-base mt-1">
                {muscle.waist_to_hip_ratio}
              </Text>
              <Text className="text-slate-500 text-[10px] font-medium mt-0.5">
                {muscle.waist_to_hip_ratio <= 0.85 ? 'Healthy' : 'Moderate'}
              </Text>
            </View>
          </View>

          {/* Muscle Symmetry Breakdown */}
          <View className="bg-slate-900/60 rounded-2xl p-3 border border-white/5">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-slate-300 text-xs font-bold">Arm Symmetry</Text>
              <Text className="text-cyan-400 text-xs font-black">{muscle.arm_symmetry_score}%</Text>
            </View>
            <View className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mb-3">
              <View
                className="bg-cyan-400 h-full rounded-full"
                style={{ width: `${Math.min(100, muscle.arm_symmetry_score)}%` }}
              />
            </View>

            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-slate-300 text-xs font-bold">Leg / Quad Symmetry</Text>
              <Text className="text-cyan-400 text-xs font-black">{muscle.leg_symmetry_score}%</Text>
            </View>
            <View className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <View
                className="bg-emerald-400 h-full rounded-full"
                style={{ width: `${Math.min(100, muscle.leg_symmetry_score)}%` }}
              />
            </View>
          </View>
        </View>

        {/* ─── 3. SKELETAL JOINT ALIGNMENT MATRIX ─── */}
        <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
          Joint Alignment Inspection
        </Text>

        <View className="bg-[#0F172A] rounded-3xl p-5 mb-5 border border-slate-800">
          <View className="flex-row items-center justify-between py-2 border-b border-white/5">
            <View className="flex-row items-center">
              <Ionicons name="body" size={16} color="#00F0FF" style={{ marginRight: 8 }} />
              <Text className="text-white text-xs font-bold">Shoulder Symmetry</Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-slate-400 text-xs mr-2">{posture.shoulder_tilt_degrees}° tilt</Text>
              <Text
                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  posture.shoulder_status === 'OPTIMAL'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-amber-500/20 text-amber-400'
                }`}
              >
                {posture.shoulder_status}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center justify-between py-2 border-b border-white/5">
            <View className="flex-row items-center">
              <Ionicons name="ellipse" size={16} color="#00F0FF" style={{ marginRight: 8 }} />
              <Text className="text-white text-xs font-bold">Pelvic Alignment</Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-slate-400 text-xs mr-2">{posture.pelvis_tilt_degrees}° tilt</Text>
              <Text
                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  posture.pelvis_status === 'OPTIMAL'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-amber-500/20 text-amber-400'
                }`}
              >
                {posture.pelvic_tilt_type || posture.pelvis_status}
              </Text>
            </View>
          </View>

          {posture.forward_head_status && (
            <View className="flex-row items-center justify-between py-2 border-b border-white/5">
              <View className="flex-row items-center">
                <Ionicons name="scan-circle" size={16} color="#A855F7" style={{ marginRight: 8 }} />
                <Text className="text-white text-xs font-bold">Head Posture (Side Profile)</Text>
              </View>
              <View className="flex-row items-center">
                <Text className="text-slate-400 text-xs mr-2">{posture.forward_head_cm} cm</Text>
                <Text
                  className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    posture.forward_head_status === 'OPTIMAL'
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : 'bg-purple-500/20 text-purple-300'
                  }`}
                >
                  {posture.forward_head_status.replace('_', ' ')}
                </Text>
              </View>
            </View>
          )}

          <View className="flex-row items-center justify-between py-2">
            <View className="flex-row items-center">
              <Ionicons name="walk" size={16} color="#00F0FF" style={{ marginRight: 8 }} />
              <Text className="text-white text-xs font-bold">Knee Tracking</Text>
            </View>
            <Text
              className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                posture.knee_alignment === 'OPTIMAL'
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'bg-rose-500/20 text-rose-400'
              }`}
            >
              {posture.knee_alignment.replace('_', ' ')}
            </Text>
          </View>
        </View>

        {/* ─── 4. SILHOUETTE VECTOR OUTLINE (GHOST DISPLAY) ─── */}
        {polygonPoints.length > 0 && (
          <>
            <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
              Silhouette Vector Mesh
            </Text>

            <View className="bg-[#0F172A] rounded-3xl p-5 mb-5 border border-slate-800 items-center justify-center">
              <Svg height={svgCanvasSize * 1.3} width={svgCanvasSize}>
                <Polygon
                  points={polygonPoints}
                  fill="rgba(0, 240, 255, 0.08)"
                  stroke="#00F0FF"
                  strokeWidth="2"
                />
              </Svg>
              <Text className="text-slate-500 text-[10px] mt-2 text-center uppercase tracking-widest">
                Geometric wireframe saved for monthly before/after comparison
              </Text>
            </View>
          </>
        )}

        {/* ─── 5. CORRECTIVE EXERCISE PRESCRIPTION ─── */}
        <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
          Recommended Prehab & Correctives
        </Text>

        <View className="space-y-3 mb-6">
          {prescriptions.map((rx, idx) => (
            <View
              key={idx}
              className="bg-[#0F172A] rounded-2xl p-4 border border-slate-800 flex-row items-center justify-between"
            >
              <View className="flex-1 pr-3">
                <Text className="text-white font-black text-sm tracking-wide">
                  {rx.exercise}
                </Text>
                <Text className="text-slate-400 text-xs mt-0.5 leading-4">
                  {rx.reason}
                </Text>
              </View>

              <View className="bg-cyan-500/10 px-3 py-1.5 rounded-xl border border-cyan-400/30">
                <Text className="text-cyan-400 text-xs font-bold">
                  {rx.reps ? `${rx.sets} x ${rx.reps}` : `${rx.sets} sets`}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Done / Action Button */}
        <TouchableOpacity
          onPress={() => router.replace('/(customers)/(tabs)/scan')}
          className="bg-cyan-500 rounded-2xl py-4 items-center shadow-lg shadow-cyan-500/30 mb-4"
        >
          <Text className="text-slate-950 font-black text-sm tracking-wider uppercase">
            Return to Dashboard
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
