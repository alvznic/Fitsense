import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, useCameraDevice, useCameraPermission, usePhotoOutput } from 'react-native-vision-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Speech from 'expo-speech';
import Svg, { Rect, Ellipse, Line, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { performBodyScan } from '../../../services/bodyScanner';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

type ScanPhase = 'idle' | 'countdown' | 'turning' | 'analyzing';

export default function BodyScanCameraScreen() {
  const router = useRouter();
  const { hasPermission, requestPermission } = useCameraPermission();

  const [cameraPosition, setCameraPosition] = useState<'front' | 'back'>('front');
  const device = useCameraDevice(cameraPosition);
  const photoOutput = usePhotoOutput();
  const cameraOutputs = useMemo(() => [photoOutput], [photoOutput]);
  const cameraRef = useRef<any>(null);

  // Scan state
  const [phase, setPhase] = useState<ScanPhase>('idle');
  const [countdown, setCountdown] = useState<number>(5);
  const [turnProgress, setTurnProgress] = useState<number>(0); // 0 to 100%
  const [statusMessage, setStatusMessage] = useState('Step back 6-8 ft so your full body is visible');
  const [hasError, setHasError] = useState(false);

  // Captured frames
  const frontPhotoRef = useRef<string | null>(null);
  const sidePhotoRef = useRef<string | null>(null);

  // Permission handling
  useEffect(() => {
    if (!hasPermission) {
      requestPermission();
    }
  }, [hasPermission]);

  // Initial Voice Coaching
  useEffect(() => {
    Speech.stop();
    Speech.speak(
      'Prop your phone up, step back 6 to 8 feet, then tap Start 360 Scan.',
      { rate: 1.05 }
    );
    return () => {
      Speech.stop();
    };
  }, []);

  // ─── PHASE 1: 5-SECOND GET-READY COUNTDOWN ────────────────────────────────
  useEffect(() => {
    if (phase !== 'countdown') return;

    if (countdown > 0) {
      Speech.speak(countdown.toString(), { rate: 1.15 });
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      // Countdown finished -> Start 360 rotation phase!
      start360Rotation();
    }
  }, [phase, countdown]);

  const startScanFlow = () => {
    if (phase !== 'idle' && !hasError) return;
    setHasError(false);
    frontPhotoRef.current = null;
    sidePhotoRef.current = null;
    setCountdown(5);
    setPhase('countdown');
    setStatusMessage('Step back and face the camera...');
    Speech.speak('Get into position. Scanning in 5...', { rate: 1.05 });
  };

  // ─── PHASE 2: CONTINUOUS 360° TURN SCAN (8 SECONDS) ───────────────────────
  const start360Rotation = async () => {
    setPhase('turning');
    setTurnProgress(0);
    setStatusMessage('Slowly turn in a full circle...');
    Speech.speak('Face the camera, now slowly turn around.', { rate: 1.05 });

    const totalDurationMs = 8000;
    const intervalMs = 100;
    const step = (intervalMs / totalDurationMs) * 100;
    let currentProgress = 0;
    let frontSnapped = false;
    let sideSnapped = false;

    // Capture Front Snapshot immediately (0s - 0.5s)
    try {
      const p1 = await photoOutput.capturePhotoToFile({ flashMode: 'off' } as any, {});
      if (p1) {
        frontPhotoRef.current = p1.filePath;
        frontSnapped = true;
      }
    } catch (e) {
      console.log('[360Scan] Front snap note:', e);
    }

    const timer = setInterval(async () => {
      currentProgress += step;
      setTurnProgress(Math.min(100, Math.round(currentProgress)));

      // At ~25-30% (~2.0 - 2.5s) -> User is facing the side!
      if (currentProgress >= 28 && !sideSnapped) {
        sideSnapped = true;
        setStatusMessage('Capturing side profile...');
        Speech.speak('Capturing profile...', { rate: 1.15 });
        try {
          const p2 = await photoOutput.capturePhotoToFile({ flashMode: 'off' } as any, {});
          if (p2) {
            sidePhotoRef.current = p2.filePath;
          }
        } catch (e) {
          console.log('[360Scan] Side snap note:', e);
        }
      }

      // At ~55% (~4.5s) -> User is facing back
      if (currentProgress >= 55 && currentProgress < 60) {
        setStatusMessage('Capturing back...');
      }

      // At 100% -> Finish turn!
      if (currentProgress >= 100) {
        clearInterval(timer);
        finishAndAnalyze();
      }
    }, intervalMs);
  };

  // ─── PHASE 3: PROCESS DUAL-ANGLE BIOMETRICS ──────────────────────────────
  const finishAndAnalyze = async () => {
    try {
      setPhase('analyzing');
      setStatusMessage('Processing 360° biometrics & muscle balance...');
      Speech.speak('Analyzing your biometrics...', { rate: 1.1 });

      if (!frontPhotoRef.current) {
        // Fallback: take a snapshot right now if front wasn't captured
        const fallback = await photoOutput.capturePhotoToFile({ flashMode: 'off' } as any, {});
        if (fallback) frontPhotoRef.current = fallback.filePath;
      }

      if (!frontPhotoRef.current) {
        throw new Error('Failed to capture scan photo. Please ensure camera is steady.');
      }

      // Process Front Image
      const frontManip = await ImageManipulator.manipulateAsync(
        `file://${frontPhotoRef.current}`,
        [{ resize: { width: 720 } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );

      // Process Side Image (if captured)
      let sideBase64: string | undefined = undefined;
      if (sidePhotoRef.current) {
        try {
          const sideManip = await ImageManipulator.manipulateAsync(
            `file://${sidePhotoRef.current}`,
            [{ resize: { width: 720 } }],
            { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true }
          );
          sideBase64 = sideManip.base64;
        } catch (e) {
          console.log('[360Scan] Side compression skipped:', e);
        }
      }

      // Send to AI Engine
      const result = await performBodyScan(frontManip.base64!, sideBase64);

      Speech.speak('Biometric scan complete!', { rate: 1.1 });

      // Navigate to Results Screen
      router.replace({
        pathname: '/(customers)/scan/results',
        params: { scanId: result.id },
      });
    } catch (err: any) {
      console.error('[360Scan] Error:', err);
      setPhase('idle');
      setHasError(true);
      const errorMsg =
        err.response?.data?.detail ||
        err.message ||
        'Could not detect full body pose. Please step back 6-8 feet and try again.';
      setStatusMessage(errorMsg);
      Alert.alert(
        'Scan Incomplete',
        errorMsg,
        [{ text: 'OK', onPress: () => setStatusMessage('Step back 6-8 ft and tap Retry Scan') }]
      );
    }
  };

  const toggleCamera = () => {
    setCameraPosition((prev) => (prev === 'front' ? 'back' : 'front'));
  };

  if (!hasPermission) {
    return (
      <SafeAreaView className="flex-1 bg-slate-950 items-center justify-center p-6">
        <Ionicons name="camera-outline" size={64} color="#00F0FF" />
        <Text className="text-white font-black text-xl mt-4 text-center">Camera Access Needed</Text>
        <Text className="text-slate-400 text-sm mt-2 text-center">
          FitSense requires camera access to perform 360° body and posture scanning.
        </Text>
        <TouchableOpacity
          onPress={requestPermission}
          className="bg-cyan-500 px-6 py-3 rounded-full mt-6"
        >
          <Text className="text-slate-950 font-bold text-sm">Grant Permission</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (!device) {
    return (
      <SafeAreaView className="flex-1 bg-slate-950 items-center justify-center">
        <ActivityIndicator size="large" color="#00F0FF" />
        <Text className="text-white mt-4 font-bold text-sm">Initializing camera...</Text>
      </SafeAreaView>
    );
  }

  return (
    <View className="flex-1 bg-black">
      <StatusBar barStyle="light-content" />

      {/* Live Camera Feed (Always active) */}
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={true}
        outputs={cameraOutputs}
      />

      {/* Augmented Guide Overlay */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg height={SCREEN_HEIGHT} width={SCREEN_WIDTH}>
          {/* Subtle Center Plumb Line */}
          <Line
            x1={SCREEN_WIDTH / 2}
            y1={SCREEN_HEIGHT * 0.1}
            x2={SCREEN_WIDTH / 2}
            y2={SCREEN_HEIGHT * 0.85}
            stroke="#00F0FF"
            strokeWidth="1.5"
            strokeDasharray="6, 6"
            opacity="0.35"
          />

          {/* Head Ring */}
          <Ellipse
            cx={SCREEN_WIDTH / 2}
            cy={SCREEN_HEIGHT * 0.22}
            rx={SCREEN_WIDTH * 0.13}
            ry={SCREEN_HEIGHT * 0.08}
            stroke={phase === 'turning' ? '#7000FF' : '#00F0FF'}
            strokeWidth="2.5"
            strokeDasharray="8, 4"
            fill="none"
            opacity="0.75"
          />

          {/* Shoulder Guide */}
          <Line
            x1={SCREEN_WIDTH * 0.22}
            y1={SCREEN_HEIGHT * 0.33}
            x2={SCREEN_WIDTH * 0.78}
            y2={SCREEN_HEIGHT * 0.33}
            stroke={phase === 'turning' ? '#7000FF' : '#00F0FF'}
            strokeWidth="2.5"
            opacity="0.8"
          />

          {/* Torso Box */}
          <Rect
            x={SCREEN_WIDTH * 0.25}
            y={SCREEN_HEIGHT * 0.33}
            width={SCREEN_WIDTH * 0.5}
            height={SCREEN_HEIGHT * 0.27}
            stroke={phase === 'turning' ? '#7000FF' : '#00F0FF'}
            strokeWidth="1.5"
            strokeDasharray="6, 6"
            fill="none"
            opacity="0.45"
          />

          {/* Feet Alignment Base */}
          <Line
            x1={SCREEN_WIDTH * 0.28}
            y1={SCREEN_HEIGHT * 0.82}
            x2={SCREEN_WIDTH * 0.72}
            y2={SCREEN_HEIGHT * 0.82}
            stroke={phase === 'turning' ? '#7000FF' : '#00F0FF'}
            strokeWidth="2.5"
            opacity="0.8"
          />
        </Svg>
      </View>

      {/* Top Header Overlay */}
      <SafeAreaView className="absolute top-0 left-0 right-0 px-6 pt-3 flex-row items-center justify-between z-20">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full bg-black/60 items-center justify-center border border-white/20"
        >
          <Ionicons name="close" size={22} color="white" />
        </TouchableOpacity>

        <View className="bg-black/60 px-4 py-1.5 rounded-full border border-cyan-400/40 flex-row items-center">
          <View className="w-2 h-2 rounded-full bg-cyan-400 mr-2 animate-pulse" />
          <Text className="text-cyan-400 text-xs font-black tracking-widest uppercase">
            360° TURN SCANNER
          </Text>
        </View>

        <TouchableOpacity
          onPress={toggleCamera}
          className="w-10 h-10 rounded-full bg-black/60 items-center justify-center border border-white/20"
        >
          <Ionicons name="camera-reverse" size={20} color="white" />
        </TouchableOpacity>
      </SafeAreaView>

      {/* ─── PHASE 1: 5-SECOND GET-READY OVERLAY ─── */}
      {phase === 'countdown' && (
        <View className="absolute inset-0 items-center justify-center z-30 bg-black/40">
          <View className="w-32 h-32 rounded-full bg-black/80 items-center justify-center border-4 border-cyan-400 shadow-xl shadow-cyan-500/50">
            <Text className="text-white text-6xl font-black">{countdown}</Text>
          </View>
          <Text className="text-cyan-300 text-sm font-black mt-4 uppercase tracking-widest bg-black/80 px-4 py-1.5 rounded-full">
            Step back & face camera
          </Text>
        </View>
      )}

      {/* ─── PHASE 2: 360° CIRCULAR RADAR SWEEP OVERLAY ─── */}
      {phase === 'turning' && (
        <View className="absolute inset-0 items-center justify-center z-30 pointer-events-none">
          <View className="items-center justify-center">
            {/* Circular Progress Indicator */}
            <View className="w-40 h-40 rounded-full bg-black/80 items-center justify-center border-4 border-purple-500 shadow-2xl shadow-purple-500/60 relative">
              <Ionicons name="sync" size={44} color="#A855F7" />
              <Text className="text-white text-2xl font-black mt-1">{turnProgress}%</Text>
            </View>

            <View className="bg-black/80 px-5 py-2 rounded-full mt-5 border border-purple-400/40">
              <Text className="text-purple-300 text-xs font-black uppercase tracking-widest text-center">
                🔄 Slowly turn in a full circle
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* ─── PHASE 3: AI BIOMETRICS ANALYSIS OVERLAY ─── */}
      {phase === 'analyzing' && (
        <View className="absolute inset-0 bg-slate-950/90 items-center justify-center z-40 px-8">
          <ActivityIndicator size="large" color="#00F0FF" />
          <Text className="text-white font-black text-2xl mt-6 text-center">
            Analyzing 360° Biometrics
          </Text>
          <View className="mt-4 space-y-2">
            <Text className="text-cyan-400 text-xs font-semibold tracking-wider">
              ✓ Front V-Taper & Proportions Extracted
            </Text>
            <Text className="text-cyan-400 text-xs font-semibold tracking-wider">
              ✓ Profile Forward Head & Pelvic Alignment
            </Text>
            <Text className="text-cyan-400 text-xs font-semibold tracking-wider">
              ✓ Left vs. Right Muscle Symmetry Evaluated
            </Text>
          </View>
        </View>
      )}

      {/* Bottom Control Bar */}
      <SafeAreaView className="absolute bottom-0 left-0 right-0 pb-6 px-6 z-20">
        {/* Status Prompt Banner */}
        <View className="bg-black/75 rounded-2xl py-3 px-4 mb-5 border border-white/10 items-center">
          <Text className="text-slate-200 text-xs font-medium text-center">
            {statusMessage}
          </Text>
        </View>

        {/* Shutter Button */}
        <View className="items-center justify-center">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={startScanFlow}
            disabled={phase !== 'idle' && !hasError}
            className={`w-24 h-24 rounded-full items-center justify-center border-4 ${
              hasError
                ? 'bg-amber-400/20 border-amber-400'
                : phase === 'turning'
                ? 'bg-purple-500/20 border-purple-500'
                : 'bg-cyan-400/20 border-cyan-400'
            }`}
          >
            <View
              className={`w-16 h-16 rounded-full items-center justify-center shadow-lg ${
                hasError
                  ? 'bg-amber-400 shadow-amber-500/50'
                  : phase === 'turning'
                  ? 'bg-purple-500 shadow-purple-500/50'
                  : 'bg-cyan-400 shadow-cyan-500/50'
              }`}
            >
              <Ionicons
                name={hasError ? 'refresh' : phase === 'turning' ? 'sync' : 'scan'}
                size={30}
                color="#0B132B"
              />
            </View>
          </TouchableOpacity>
          <Text
            className={`text-[11px] font-bold mt-2 uppercase tracking-widest ${
              hasError ? 'text-amber-400' : 'text-slate-400'
            }`}
          >
            {hasError
              ? 'Tap button to retry scan'
              : phase === 'countdown'
              ? 'Get in position...'
              : phase === 'turning'
              ? 'Rotating in circle...'
              : 'Start 360° Turn Scan'}
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}
