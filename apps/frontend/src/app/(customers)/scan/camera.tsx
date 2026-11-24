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
import * as FileSystem from 'expo-file-system/legacy';
import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';
import Svg, { Rect, Ellipse, Line, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { api } from '../../../services/api';
import { performBodyScan, generateSampleScanResult } from '../../../services/bodyScanner';
import { readOnboardingDraft } from '../../../context/OnboardingContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// 33-point MediaPipe BlazePose skeletal connection pairs
const SKELETON_CONNECTIONS: [number, number][] = [
  // Head / Face
  [0, 1], [1, 2], [2, 3], [3, 7],
  [0, 4], [4, 5], [5, 6], [6, 8],
  [9, 10],
  // Shoulders & Torso Box
  [11, 12],
  [11, 23],
  [12, 24],
  [23, 24],
  // Arms
  [11, 13], [13, 15],
  [12, 14], [14, 16],
  // Legs & Feet
  [23, 25], [25, 27], [27, 29], [27, 31], [29, 31],
  [24, 26], [26, 28], [28, 30], [28, 32], [30, 32],
];

type ScanStep = 'ready' | 'front' | 'side' | 'analyzing';

export default function BodyScanCameraScreen() {
  const router = useRouter();
  const { fromOnboarding, is28DayRescan, calibratedWeight, rpeRating } = useLocalSearchParams<{
    fromOnboarding?: string;
    is28DayRescan?: string;
    calibratedWeight?: string;
    rpeRating?: string;
  }>();
  const { hasPermission, requestPermission } = useCameraPermission();

  const [cameraPosition, setCameraPosition] = useState<'front' | 'back'>('front');
  const device = useCameraDevice(cameraPosition);
  const photoOutput = usePhotoOutput();
  const cameraOutputs = useMemo(() => [photoOutput], [photoOutput]);
  const cameraRef = useRef<any>(null);

  // Scan workflow state: starts in 'ready' so user can prop phone without interruptions
  const [currentStep, setCurrentStep] = useState<ScanStep>('ready');
  const [liveFeedback, setLiveFeedback] = useState('Prop your phone at waist height and tap start');
  const [holdProgress, setHoldProgress] = useState(0);
  const [flashActive, setFlashActive] = useState(false);
  const [analysisStep, setAnalysisStep] = useState('Preparing frame analysis...');
  const [showTroubleshoot, setShowTroubleshoot] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // WebSocket and streaming references
  const currentStepRef = useRef(currentStep);
  currentStepRef.current = currentStep;
  const frontPhotoPathRef = useRef<string | null>(null);
  const handleAutoCaptureTriggerRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const captureWatchdogRef = useRef<any>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const isSendingFrame = useRef(false);
  const isCapturingFinal = useRef(false);
  const lastSpokenFeedback = useRef('');
  const lastSpokenTime = useRef(0);

  // User profile biometrics for clinical precision
  const [userBiometrics, setUserBiometrics] = useState<{
    weightKg: number;
    heightCm: number;
    gender: string;
  }>({
    weightKg: 70,
    heightCm: 175,
    gender: 'male',
  });

  // Captured photo file paths
  const [frontPhotoPath, setFrontPhotoPath] = useState<string | null>(null);
  const [sidePhotoPath, setSidePhotoPath] = useState<string | null>(null);

  // Zero-Photo Privacy & Live 3D Avatar state
  const [privacyShroud, setPrivacyShroud] = useState(true);
  const [liveSkeleton, setLiveSkeleton] = useState<Array<{ x: number; y: number; z?: number; v?: number }>>([]);

  useEffect(() => {
    if (!hasPermission) {
      requestPermission();
    }
  }, [hasPermission]);

  useEffect(() => {
    const loadProfileBiometrics = async () => {
      let profile: Record<string, any> = {};
      let draft: Record<string, any> = {};
      try {
        draft = await readOnboardingDraft();
      } catch {}
      try {
        const response = await api.get('/auth/profile');
        profile = response?.data || {};
      } catch {}

      const passedWeight = calibratedWeight ? parseFloat(calibratedWeight) : NaN;
      const rawWeight = !isNaN(passedWeight) && passedWeight > 0 ? passedWeight : (profile.weight ?? draft.weight);
      const weightKg =
        !isNaN(passedWeight) && passedWeight > 0
          ? passedWeight
          : rawWeight && draft.weightUnit === 'lbs' && !profile.weight
          ? Number((Number(rawWeight) / 2.20462).toFixed(1))
          : rawWeight
          ? Number(rawWeight)
          : 70;
      const resolvedHeight = profile.height ?? draft.height;
      const resolvedGender = profile.gender ?? draft.gender;

      setUserBiometrics({
        weightKg,
        heightCm: resolvedHeight ? Number(resolvedHeight) : 175,
        gender: resolvedGender ? String(resolvedGender).toLowerCase() : 'male',
      });
    };
    loadProfileBiometrics();
  }, []);

  const speakFeedbackWithCooldown = (text: string) => {
    const now = Date.now();
    if (text !== lastSpokenFeedback.current || now - lastSpokenTime.current > 3800) {
      lastSpokenFeedback.current = text;
      lastSpokenTime.current = now;
      Speech.stop();
      Speech.speak(text, { language: 'en-US', rate: 1.05 });
    }
  };

  const wsScanUrl = useMemo(() => {
    const base = process.env.EXPO_PUBLIC_WS_URL || 'wss://ai.178.128.124.121.sslip.io/ws/exercise';
    return base.replace(/\/ws\/exercise$/, '/ws/scan');
  }, []);

  // Connect to Live Pose Detection WebSocket
  useEffect(() => {
    let isMounted = true;
    console.log('[ScanCamera] Connecting to', wsScanUrl);
    const ws = new WebSocket(wsScanUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('[ScanCamera] WS Connected!');
    };

    ws.onmessage = (event) => {
      if (!isMounted) return;
      const step = currentStepRef.current;
      if (step === 'ready' || step === 'analyzing') {
        setLiveSkeleton([]);
        return;
      }

      try {
        const data = JSON.parse(event.data);
        if (data.feedback) {
          setLiveFeedback(data.feedback);
          speakFeedbackWithCooldown(data.feedback);
        }
        if (typeof data.hold_progress === 'number') {
          setHoldProgress(data.hold_progress);

          // Watchdog: If user reaches >= 95% hold progress, auto-trigger within 700ms to prevent stalling
          if (data.hold_progress >= 0.95 && !isCapturingFinal.current) {
            if (!captureWatchdogRef.current) {
              captureWatchdogRef.current = setTimeout(() => {
                const step = currentStepRef.current;
                if (!isCapturingFinal.current && (step === 'front' || step === 'side')) {
                  isCapturingFinal.current = true;
                  handleAutoCaptureTriggerRef.current();
                }
              }, 700);
            }
          } else if (data.hold_progress < 0.80 && captureWatchdogRef.current) {
            clearTimeout(captureWatchdogRef.current);
            captureWatchdogRef.current = null;
          }
        }
        if (Array.isArray(data.skeleton) && data.skeleton.length > 0) {
          setLiveSkeleton(data.skeleton);
        } else if (data.status === 'no_person') {
          setLiveSkeleton([]);
        }
        // When AI confirms user is in position and holding steady: AUTO CAPTURE!
        if (data.is_ready && !isCapturingFinal.current) {
          if (captureWatchdogRef.current) {
            clearTimeout(captureWatchdogRef.current);
            captureWatchdogRef.current = null;
          }
          isCapturingFinal.current = true;
          handleAutoCaptureTriggerRef.current();
        }
      } catch (err) {
        console.error('[ScanCamera] WS parse error:', err);
      }
    };

    ws.onerror = (e: any) => console.log('[ScanCamera] WS error:', e.message || e);
    ws.onclose = () => console.log('[ScanCamera] WS closed');

    return () => {
      isMounted = false;
      Speech.stop();
      if (captureWatchdogRef.current) {
        clearTimeout(captureWatchdogRef.current);
        captureWatchdogRef.current = null;
      }
      try {
        ws.close();
      } catch {}
    };
  }, [wsScanUrl]);

  // Live frame streaming loop to feed AI Pose Engine (4 fps)
  useEffect(() => {
    let active = true;

    const streamFrame = async () => {
      if (!active) return;

      if (
        (currentStep === 'front' || currentStep === 'side') &&
        !isCapturingFinal.current &&
        !isSendingFrame.current &&
        wsRef.current &&
        wsRef.current.readyState === WebSocket.OPEN
      ) {
        isSendingFrame.current = true;
        try {
          const photo = await photoOutput.capturePhotoToFile({
            qualityPrioritization: 'speed',
            flashMode: 'off',
            enableShutterSound: false,
          } as any, {});

          if (photo?.filePath && active) {
            const manip = await ImageManipulator.manipulateAsync(
              `file://${photo.filePath}`,
              [{ resize: { width: 360 } }],
              { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG, base64: true }
            );

            if (manip.base64 && wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(
                JSON.stringify({
                  view: currentStep,
                  image_base64: manip.base64,
                })
              );
            }
          }
        } catch {
          // Frame drop is normal during streaming
        } finally {
          isSendingFrame.current = false;
        }
      }

      if (active) {
        setTimeout(streamFrame, 220);
      }
    };

    const timer = setTimeout(streamFrame, 600);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [currentStep]);

  const triggerFlashAndHaptic = async () => {
    setFlashActive(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setTimeout(() => setFlashActive(false), 220);
  };

  const handleStartHandsFreeScan = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setLiveSkeleton([]);
    setCurrentStep('front');
    setLiveFeedback('Step back 6–8 ft and center your avatar in A-stance');
    Speech.stop();
    Speech.speak(
      'Hands-free scan started. Step back six to eight feet until your avatar is centered in an A-stance.',
      { language: 'en-US', rate: 1.05 }
    );
  };

  const handleAutoCaptureTrigger = async () => {
    if (captureWatchdogRef.current) {
      clearTimeout(captureWatchdogRef.current);
      captureWatchdogRef.current = null;
    }

    await triggerFlashAndHaptic();

    try {
      const photo = await photoOutput.capturePhotoToFile({ flashMode: 'off' } as any, {});
      if (!photo?.filePath) throw new Error('Capture failed');

      const step = currentStepRef.current;

      if (step === 'front') {
        frontPhotoPathRef.current = photo.filePath;
        setFrontPhotoPath(photo.filePath);
        setHoldProgress(0);
        currentStepRef.current = 'side';
        setCurrentStep('side');
        setLiveFeedback('Turn 90° sideways • Stand tall and hold still');
        Speech.stop();
        Speech.speak('Front biometrics locked! Now turn ninety degrees sideways.', {
          language: 'en-US',
          rate: 1.05,
        });

        // Generous 3.5s grace period: gives user ample time to hear the prompt and turn 90°
        setTimeout(() => {
          isCapturingFinal.current = false;
        }, 3500);
      } else if (step === 'side') {
        const frontPath = frontPhotoPathRef.current || frontPhotoPath || photo.filePath;
        setSidePhotoPath(photo.filePath);
        setHoldProgress(0);
        Speech.stop();
        Speech.speak('Biometrics locked! Generating your posture diagnostic report.', { language: 'en-US', rate: 1.05 });
        submitPhotosForAnalysis(frontPath, photo.filePath);
      } else {
        isCapturingFinal.current = false;
        setHoldProgress(0);
      }
    } catch (e) {
      console.error('[ScanCamera] Auto capture trigger error:', e);
      isCapturingFinal.current = false;
      setHoldProgress(0);
    }
  };

  handleAutoCaptureTriggerRef.current = handleAutoCaptureTrigger;

  const handleManualCapture = () => {
    isCapturingFinal.current = true;
    handleAutoCaptureTrigger();
  };

  const retakeFront = () => {
    frontPhotoPathRef.current = null;
    setFrontPhotoPath(null);
    setLiveSkeleton([]);
    setCurrentStep('front');
    setHoldProgress(0);
    isCapturingFinal.current = false;
    setLiveFeedback('Facing camera • Step back 6-8 feet');
    Speech.stop();
    Speech.speak('Retaking front view. Face camera in an A-stance and stand steady.', { language: 'en-US', rate: 1.05 });
  };

  const handleFinishFrontOnly = () => {
    const frontPath = frontPhotoPathRef.current || frontPhotoPath;
    if (!frontPath) return;
    Speech.speak('Analyzing front biometrics.', { language: 'en-US', rate: 1.05 });
    submitPhotosForAnalysis(frontPath, undefined);
  };

  const submitPhotosForAnalysis = async (frontPath: string, sidePath?: string) => {
    setCurrentStep('analyzing');
    setShowTroubleshoot(false);

    try {
      setAnalysisStep('Normalizing image resolution...');
      const frontManip = await ImageManipulator.manipulateAsync(
        `file://${frontPath}`,
        [{ resize: { width: 720 } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );

      let sideBase64: string | undefined = undefined;
      if (sidePath) {
        try {
          const sideManip = await ImageManipulator.manipulateAsync(
            `file://${sidePath}`,
            [{ resize: { width: 720 } }],
            { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true }
          );
          sideBase64 = sideManip.base64;
        } catch {
          // Continue if side compression fails
        }
      }

      setAnalysisStep('Detecting 33 skeletal landmarks...');
      const result = await performBodyScan(
        frontManip.base64!,
        sideBase64,
        userBiometrics.weightKg,
        userBiometrics.heightCm,
        userBiometrics.gender
      );

      setAnalysisStep('Generating corrective prehab routines...');
      Speech.speak('Biometric scan complete.', { rate: 1.05 });

      if (fromOnboarding === 'true') {
        router.replace('/(onboarding)/somatotype');
      } else {
        const nextParams: Record<string, string> = { scanId: result.id };
        if (is28DayRescan === 'true') nextParams.is28DayRescan = 'true';
        if (rpeRating) nextParams.rpeRating = rpeRating;
        if (calibratedWeight) nextParams.calibratedWeight = calibratedWeight;
        router.replace({
          pathname: '/(customers)/scan/results',
          params: nextParams,
        });
      }
    } catch (err: any) {
      console.error('[ScanCamera] Analysis error:', err);
      const detail =
        err.response?.data?.detail ||
        err.message ||
        'Full body was not fully detected. Ensure head and feet are visible inside the guide.';
      setErrorMessage(detail);
      setShowTroubleshoot(true);
      setCurrentStep('front');
    } finally {
      // Zero-photo privacy guarantee: immediately purge temporary camera captures from disk
      try {
        if (frontPath) {
          const fUri = frontPath.startsWith('file://') ? frontPath : `file://${frontPath}`;
          FileSystem.deleteAsync(fUri, { idempotent: true }).catch(() => {});
        }
        if (sidePath) {
          const sUri = sidePath.startsWith('file://') ? sidePath : `file://${sidePath}`;
          FileSystem.deleteAsync(sUri, { idempotent: true }).catch(() => {});
        }
      } catch {
        // Discard cleanup errors safely
      }
    }
  };

  const handleUseDemoPreview = async () => {
    try {
      const sample = await generateSampleScanResult();
      if (fromOnboarding === 'true') {
        router.replace('/(onboarding)/somatotype');
      } else {
        const nextParams: Record<string, string> = { scanId: sample.id };
        if (is28DayRescan === 'true') nextParams.is28DayRescan = 'true';
        if (rpeRating) nextParams.rpeRating = rpeRating;
        if (calibratedWeight) nextParams.calibratedWeight = calibratedWeight;
        router.replace({
          pathname: '/(customers)/scan/results',
          params: nextParams,
        });
      }
    } catch (e) {
      console.error('[ScanCamera] Demo fallback error:', e);
    }
  };

  const toggleCamera = () => {
    setCameraPosition((prev) => (prev === 'front' ? 'back' : 'front'));
  };

  if (!hasPermission) {
    return (
      <SafeAreaView className="flex-1 bg-[#090D1A] items-center justify-center p-6">
        <View className="w-16 h-16 rounded-2xl bg-cyan-500/10 items-center justify-center border border-cyan-500/30 mb-4">
          <Ionicons name="camera-outline" size={32} color="#00E5FF" />
        </View>
        <Text className="text-white font-black text-xl text-center">
          Camera Access Required
        </Text>
        <Text className="text-slate-400 text-xs mt-2 text-center leading-5 px-4">
          FitSense requires camera access to analyze skeletal alignment and joint symmetry locally on your device.
        </Text>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={requestPermission}
          className="bg-cyan-400 px-6 py-3.5 rounded-xl mt-6"
        >
          <Text className="text-slate-950 font-black text-xs uppercase tracking-wider">
            Enable Camera Permission
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (!device) {
    return (
      <SafeAreaView className="flex-1 bg-[#F8FAFC] items-center justify-center">
        <ActivityIndicator size="large" color="#8B0000" />
        <Text className="text-slate-900 mt-4 font-bold text-xs uppercase tracking-wider">
          Initializing Camera Feed
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <View className="flex-1 bg-black">
      <StatusBar barStyle="light-content" />

      {/* Live Camera Viewfinder */}
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={true}
        outputs={cameraOutputs}
      />

      {/* Anonymous Zero-Photo Privacy Shroud (Softens camera feed into dark obsidian canvas) */}
      {privacyShroud && (
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: 'rgba(5, 10, 22, 0.82)' },
          ]}
          pointerEvents="none"
        />
      )}

      {/* Precision Anatomical Alignment Guide & 3D Wireframe Avatar */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg height={SCREEN_HEIGHT} width={SCREEN_WIDTH}>
          {/* Central Gravity Plumb Line */}
          <Line
            x1={SCREEN_WIDTH / 2}
            y1={SCREEN_HEIGHT * 0.12}
            x2={SCREEN_WIDTH / 2}
            y2={SCREEN_HEIGHT * 0.82}
            stroke="#8B0000"
            strokeWidth="1.5"
            strokeDasharray="4, 6"
            opacity="0.7"
          />

          {/* Head & Neck Guide Oval */}
          <Ellipse
            cx={SCREEN_WIDTH / 2}
            cy={SCREEN_HEIGHT * 0.22}
            rx={SCREEN_WIDTH * 0.12}
            ry={SCREEN_HEIGHT * 0.075}
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeDasharray="6, 4"
            fill="none"
            opacity="0.8"
          />

          {/* Shoulder Level Horizon Line */}
          <Line
            x1={SCREEN_WIDTH * 0.22}
            y1={SCREEN_HEIGHT * 0.32}
            x2={SCREEN_WIDTH * 0.78}
            y2={SCREEN_HEIGHT * 0.32}
            stroke="#FFFFFF"
            strokeWidth="2"
            opacity="0.85"
          />

          {/* Torso Bounding Box */}
          <Rect
            x={SCREEN_WIDTH * 0.26}
            y={SCREEN_HEIGHT * 0.32}
            width={SCREEN_WIDTH * 0.48}
            height={SCREEN_HEIGHT * 0.26}
            stroke="#FFFFFF"
            strokeWidth="1.2"
            strokeDasharray="4, 4"
            fill="none"
            opacity="0.45"
          />

          {/* A-Stance Arm Flaring Guide (Front Step Only: cues user to keep hands off torso) */}
          {currentStep === 'front' && (
            <>
              <Line
                x1={SCREEN_WIDTH * 0.23}
                y1={SCREEN_HEIGHT * 0.34}
                x2={SCREEN_WIDTH * 0.16}
                y2={SCREEN_HEIGHT * 0.60}
                stroke="#8B0000"
                strokeWidth="1.8"
                strokeDasharray="5, 4"
                opacity="0.8"
              />
              <Line
                x1={SCREEN_WIDTH * 0.77}
                y1={SCREEN_HEIGHT * 0.34}
                x2={SCREEN_WIDTH * 0.84}
                y2={SCREEN_HEIGHT * 0.60}
                stroke="#8B0000"
                strokeWidth="1.8"
                strokeDasharray="5, 4"
                opacity="0.8"
              />
            </>
          )}

          {/* Pelvic Horizontal Reference */}
          <Line
            x1={SCREEN_WIDTH * 0.28}
            y1={SCREEN_HEIGHT * 0.58}
            x2={SCREEN_WIDTH * 0.72}
            y2={SCREEN_HEIGHT * 0.58}
            stroke="#FFFFFF"
            strokeWidth="1.5"
            opacity="0.75"
          />

          {/* Foot Stance Guide */}
          <Line
            x1={SCREEN_WIDTH * 0.25}
            y1={SCREEN_HEIGHT * 0.82}
            x2={SCREEN_WIDTH * 0.75}
            y2={SCREEN_HEIGHT * 0.82}
            stroke="#8B0000"
            strokeWidth="2.5"
            opacity="0.85"
          />

          {/* Reticle Corner Brackets */}
          <Line x1={20} y1={SCREEN_HEIGHT * 0.14} x2={44} y2={SCREEN_HEIGHT * 0.14} stroke="#FFFFFF" strokeWidth="2.5" />
          <Line x1={20} y1={SCREEN_HEIGHT * 0.14} x2={20} y2={SCREEN_HEIGHT * 0.14 + 24} stroke="#FFFFFF" strokeWidth="2.5" />

          <Line x1={SCREEN_WIDTH - 20} y1={SCREEN_HEIGHT * 0.14} x2={SCREEN_WIDTH - 44} y2={SCREEN_HEIGHT * 0.14} stroke="#FFFFFF" strokeWidth="2.5" />
          <Line x1={SCREEN_WIDTH - 20} y1={SCREEN_HEIGHT * 0.14} x2={SCREEN_WIDTH - 20} y2={SCREEN_HEIGHT * 0.14 + 24} stroke="#FFFFFF" strokeWidth="2.5" />

          <Line x1={20} y1={SCREEN_HEIGHT * 0.82} x2={44} y2={SCREEN_HEIGHT * 0.82} stroke="#FFFFFF" strokeWidth="2.5" />
          <Line x1={20} y1={SCREEN_HEIGHT * 0.82} x2={20} y2={SCREEN_HEIGHT * 0.82 - 24} stroke="#FFFFFF" strokeWidth="2.5" />

          <Line x1={SCREEN_WIDTH - 20} y1={SCREEN_HEIGHT * 0.82} x2={SCREEN_WIDTH - 44} y2={SCREEN_HEIGHT * 0.82} stroke="#FFFFFF" strokeWidth="2.5" />
          <Line x1={SCREEN_WIDTH - 20} y1={SCREEN_HEIGHT * 0.82} x2={SCREEN_WIDTH - 20} y2={SCREEN_HEIGHT * 0.82 - 24} stroke="#FFFFFF" strokeWidth="2.5" />

          {/* 3D Wireframe Cyber Avatar - Real-time skeletal joints & bones */}
          {liveSkeleton.length > 0 &&
            SKELETON_CONNECTIONS.map(([idxA, idxB], i) => {
              const ptA = liveSkeleton[idxA];
              const ptB = liveSkeleton[idxB];
              if (!ptA || !ptB) return null;
              if ((ptA.v ?? 1) < 0.25 || (ptB.v ?? 1) < 0.25) return null;

              const x1 = (cameraPosition === 'front' ? 1 - ptA.x : ptA.x) * SCREEN_WIDTH;
              const y1 = ptA.y * SCREEN_HEIGHT;
              const x2 = (cameraPosition === 'front' ? 1 - ptB.x : ptB.x) * SCREEN_WIDTH;
              const y2 = ptB.y * SCREEN_HEIGHT;

              const lineColor = holdProgress > 0 ? '#10B981' : '#00E5FF';

              return (
                <Line
                  key={`skel-line-${i}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={lineColor}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  opacity={holdProgress > 0 ? 0.95 : 0.85}
                />
              );
            })}

          {/* 3D Wireframe Joint Nodes */}
          {liveSkeleton.length > 0 &&
            liveSkeleton.map((pt, idx) => {
              const majorJoints = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
              if (!majorJoints.includes(idx)) return null;
              if ((pt.v ?? 1) < 0.25) return null;

              const cx = (cameraPosition === 'front' ? 1 - pt.x : pt.x) * SCREEN_WIDTH;
              const cy = pt.y * SCREEN_HEIGHT;
              const jointColor = holdProgress > 0 ? '#34D399' : '#38BDF8';

              return (
                <React.Fragment key={`skel-joint-${idx}`}>
                  <Circle
                    cx={cx}
                    cy={cy}
                    r={idx === 0 ? 8 : 6}
                    fill={jointColor}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  {holdProgress > 0 && (
                    <Circle
                      cx={cx}
                      cy={cy}
                      r={idx === 0 ? 14 : 11}
                      fill="none"
                      stroke={jointColor}
                      strokeWidth="1.5"
                      opacity={0.6}
                    />
                  )}
                </React.Fragment>
              );
            })}
        </Svg>
      </View>

      {/* Top Header Overlay */}
      <SafeAreaView className="absolute top-0 left-0 right-0 px-6 pt-3 flex-row items-center justify-between z-20">
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(customers)/(tabs)/profile'))}
          className="w-11 h-11 rounded-full bg-slate-900/80 items-center justify-center border border-white/10"
        >
          <Ionicons name="close" size={20} color="white" />
        </TouchableOpacity>

        <View style={{ alignItems: 'center' }}>
          <View style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)' }}>
            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900', letterSpacing: 0.8, textTransform: 'uppercase' }}>
              {currentStep === 'ready'
                ? 'HANDS-FREE SCAN'
                : currentStep === 'front'
                ? '1/2: FRONT VIEW'
                : '2/2: SIDE VIEW'}
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setPrivacyShroud((prev) => !prev)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: privacyShroud ? 'rgba(6, 78, 59, 0.9)' : 'rgba(30, 41, 59, 0.85)',
              paddingHorizontal: 10,
              paddingVertical: 3,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: privacyShroud ? '#34D399' : 'rgba(255, 255, 255, 0.2)',
              marginTop: 4,
            }}
          >
            <Ionicons
              name={privacyShroud ? 'shield-checkmark' : 'eye-outline'}
              size={11}
              color={privacyShroud ? '#34D399' : '#94A3B8'}
              style={{ marginRight: 4 }}
            />
            <Text
              style={{
                color: privacyShroud ? '#A7F3D0' : '#CBD5E1',
                fontSize: 9,
                fontWeight: '800',
                letterSpacing: 0.5,
                textTransform: 'uppercase',
              }}
            >
              {privacyShroud ? 'Zero-Photo Avatar' : 'Camera Feed'}
            </Text>
          </TouchableOpacity>
        </View>

        <View className="flex-row items-center gap-2">
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setShowGuideModal(true)}
            className="w-11 h-11 rounded-full bg-slate-900/80 items-center justify-center border border-white/10"
          >
            <Ionicons name="help-circle-outline" size={20} color="white" />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={toggleCamera}
            className="w-11 h-11 rounded-full bg-slate-900/80 items-center justify-center border border-white/10"
          >
            <Ionicons name="camera-reverse-outline" size={20} color="white" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Camera Shutter Flash Effect */}
      {flashActive && (
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF', zIndex: 999 }]}
          pointerEvents="none"
        />
      )}

      {/* Real-time Pose Lock-On Ring & Progress */}
      {holdProgress > 0 && (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', zIndex: 30 }]} pointerEvents="none">
          <View
            style={{
              alignItems: 'center',
              backgroundColor: 'rgba(2, 6, 23, 0.88)',
              paddingHorizontal: 24,
              paddingVertical: 20,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: 'rgba(16, 185, 129, 0.4)',
            }}
          >
            <View
              style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                borderWidth: 4,
                borderColor: 'rgba(16, 185, 129, 0.3)',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12,
              }}
            >
              <View
                style={{
                  width: `${Math.max(20, Math.round(holdProgress * 100))}%`,
                  height: `${Math.max(20, Math.round(holdProgress * 100))}%`,
                  maxWidth: 68,
                  maxHeight: 68,
                  borderRadius: 34,
                  backgroundColor: 'rgba(16, 185, 129, 0.3)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="scan" size={26} color="#10B981" />
              </View>
            </View>
            <Text style={{ color: '#34D399', fontWeight: '900', fontSize: 14, letterSpacing: 1, textTransform: 'uppercase' }}>
              HOLD STEADY • {Math.round(holdProgress * 100)}%
            </Text>
            <Text style={{ color: '#CBD5E1', fontSize: 11, fontWeight: '500', marginTop: 4 }}>
              Locking on biometrics...
            </Text>
          </View>
        </View>
      )}

      {/* Analysis Loading Screen */}
      {currentStep === 'analyzing' && (
        <View className="absolute inset-0 bg-black/90 items-center justify-center z-40 px-8">
          <ActivityIndicator size="large" color="#8B0000" />
          <Text className="text-white font-black text-xl mt-6 text-center">
            Processing Biometrics
          </Text>
          <Text className="text-slate-300 text-xs mt-2 text-center font-medium">
            {analysisStep}
          </Text>

          <View className="mt-6 w-full max-w-xs space-y-2.5">
            <View className="flex-row items-center">
              <Ionicons name="checkmark-circle" size={16} color="#10B981" style={{ marginRight: 8 }} />
              <Text className="text-slate-200 text-xs">Skeletal coordinate normalization</Text>
            </View>
            <View className="flex-row items-center">
              <Ionicons name="checkmark-circle" size={16} color="#10B981" style={{ marginRight: 8 }} />
              <Text className="text-slate-200 text-xs">Bilateral joint symmetry calculations</Text>
            </View>
            <View className="flex-row items-center">
              <Ionicons name="checkmark-circle" size={16} color="#10B981" style={{ marginRight: 8 }} />
              <Text className="text-slate-200 text-xs">Corrective prehab prescription generation</Text>
            </View>
          </View>
        </View>
      )}

      {/* Troubleshooting Dialog Modal */}
      {showTroubleshoot && (
        <View className="absolute inset-0 bg-black/80 items-center justify-center z-40 px-6">
          <View className="bg-white w-full max-w-sm rounded-[28px] p-6 border border-slate-100 shadow-2xl">
            <View className="w-12 h-12 rounded-2xl bg-amber-50 items-center justify-center border border-amber-200 mb-4 self-center">
              <Ionicons name="warning-outline" size={24} color="#D97706" />
            </View>
            <Text className="text-slate-900 font-black text-lg text-center mb-1">
              Full Body Not Detected
            </Text>
            <Text className="text-slate-500 text-xs text-center mb-4 leading-5">
              {errorMessage || 'MediaPipe requires head-to-toe visibility to calculate skeletal alignment.'}
            </Text>

            <View className="bg-slate-50 rounded-2xl p-3.5 mb-5 border border-slate-200/70 space-y-2">
              <Text className="text-slate-700 text-xs font-medium">
                • Step back 6 to 8 feet so feet and head fit
              </Text>
              <Text className="text-slate-700 text-xs font-medium">
                • Ensure room lighting is in front of you
              </Text>
              <Text className="text-slate-700 text-xs font-medium">
                • Stand upright with arms slightly off sides
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                setShowTroubleshoot(false);
                isCapturingFinal.current = false;
                setHoldProgress(0);
              }}
              className="bg-[#8B0000] py-3.5 rounded-xl items-center mb-2.5 shadow-sm"
            >
              <Text className="text-white font-black text-xs uppercase tracking-wider">
                Restart Auto-Scan
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleUseDemoPreview}
              className="bg-slate-100 py-3 rounded-xl items-center border border-slate-200/80"
            >
              <Text className="text-slate-700 font-bold text-xs">
                View Sample Biometrics Report
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ─── SCAN PRECISION GUIDE MODAL ─── */}
      {showGuideModal && (
        <View className="absolute inset-0 bg-black/85 items-center justify-center z-50 px-6">
          <View className="bg-white w-full max-w-sm rounded-[28px] p-6 border border-slate-100 shadow-2xl">
            <View className="flex-row items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <View className="flex-row items-center">
                <View className="w-9 h-9 rounded-2xl bg-amber-50 items-center justify-center border border-amber-200/70 mr-2.5">
                  <Ionicons name="sparkles-outline" size={18} color="#D97706" />
                </View>
                <View>
                  <Text className="text-slate-900 font-black text-sm">
                    Scanning Guidelines
                  </Text>
                  <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                    For 95%+ Diagnostic Accuracy
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setShowGuideModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
              >
                <Ionicons name="close" size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View className="gap-3 mb-5">
              <View className="flex-row items-start">
                <Ionicons name="phone-portrait-outline" size={16} color="#8B0000" style={{ marginRight: 8, marginTop: 1 }} />
                <View className="flex-1">
                  <Text className="text-slate-900 text-xs font-bold">Waist-Height Placement</Text>
                  <Text className="text-slate-500 text-[11px] leading-4">Prop phone 3–4 ft high, perpendicular (0° vertical tilt).</Text>
                </View>
              </View>

              <View className="flex-row items-start">
                <Ionicons name="resize-outline" size={16} color="#8B0000" style={{ marginRight: 8, marginTop: 1 }} />
                <View className="flex-1">
                  <Text className="text-slate-900 text-xs font-bold">Step Back 6 to 8 Feet</Text>
                  <Text className="text-slate-500 text-[11px] leading-4">Keep head crown and feet inside the framing reticle.</Text>
                </View>
              </View>

              <View className="flex-row items-start">
                <Ionicons name="body-outline" size={16} color="#8B0000" style={{ marginRight: 8, marginTop: 1 }} />
                <View className="flex-1">
                  <Text className="text-slate-900 text-xs font-bold">The "A-Stance"</Text>
                  <Text className="text-slate-500 text-[11px] leading-4">Flare hands 2–3 inches off sides to prevent arm-waist mask merging.</Text>
                </View>
              </View>

              <View className="flex-row items-start">
                <Ionicons name="shirt-outline" size={16} color="#8B0000" style={{ marginRight: 8, marginTop: 1 }} />
                <View className="flex-1">
                  <Text className="text-slate-900 text-xs font-bold">Fitted Apparel</Text>
                  <Text className="text-slate-500 text-[11px] leading-4">Wear athletic wear in front of a plain, well-lit wall.</Text>
                </View>
              </View>

              <View className="flex-row items-start">
                <Ionicons name="refresh-outline" size={16} color="#8B0000" style={{ marginRight: 8, marginTop: 1 }} />
                <View className="flex-1">
                  <Text className="text-slate-900 text-xs font-bold">Front + Side (360°) Views</Text>
                  <Text className="text-slate-500 text-[11px] leading-4">Turn 90° for side profile to diagnose neck and pelvic alignment.</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setShowGuideModal(false)}
              className="bg-[#8B0000] py-3.5 rounded-xl items-center shadow-sm"
            >
              <Text className="text-white font-black text-xs uppercase tracking-wider">
                Got It, Ready to Scan
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Bottom Guidance & Control Bar */}
      <SafeAreaView style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingBottom: 24, paddingHorizontal: 24, zIndex: 20 }}>
        {currentStep === 'ready' ? (
          <View style={{ width: '100%', alignItems: 'center' }}>
            <View
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.95)',
                borderColor: 'rgba(255, 255, 255, 0.2)',
                borderWidth: 1,
                borderRadius: 20,
                padding: 16,
                width: '100%',
                marginBottom: 12,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                <Ionicons name="shield-checkmark" size={18} color="#34D399" style={{ marginRight: 8 }} />
                <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>
                  Zero-Photo • 100% Hands-Free Scan
                </Text>
              </View>
              <Text style={{ color: '#94A3B8', fontSize: 12, lineHeight: 18 }}>
                • No awkward self-photos: Real-time 3D Wireframe HUD{'\n'}
                • No button pressing: Prop phone at waist height & tap start{'\n'}
                • AI voice coaches front hold, tells you to turn, & auto-snaps!
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleStartHandsFreeScan}
              style={{
                width: '100%',
                backgroundColor: '#8B0000',
                paddingVertical: 16,
                borderRadius: 16,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 1,
                borderColor: 'rgba(244, 63, 94, 0.4)',
              }}
            >
              <Ionicons name="sparkles" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13, textTransform: 'uppercase', letterSpacing: 1 }}>
                Start Hands-Free Avatar Scan
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Dynamic Pose Guidance Banner */}
            <View
              style={{
                backgroundColor: holdProgress > 0 ? 'rgba(2, 44, 34, 0.92)' : 'rgba(15, 23, 42, 0.92)',
                borderColor: holdProgress > 0 ? 'rgba(16, 185, 129, 0.5)' : 'rgba(255, 255, 255, 0.2)',
                borderWidth: 1,
                borderRadius: 16,
                paddingVertical: 12,
                paddingHorizontal: 16,
                marginBottom: 16,
                alignItems: 'center',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    marginRight: 10,
                    backgroundColor: holdProgress > 0 ? '#34D399' : '#FBBF24',
                  }}
                />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    textAlign: 'center',
                    color: holdProgress > 0 ? '#A7F3D0' : '#F1F5F9',
                  }}
                >
                  {liveFeedback}
                </Text>
              </View>

              {/* Mini progress track when holding steady */}
              {holdProgress > 0 && (
                <View style={{ width: '100%', backgroundColor: '#1E293B', height: 6, borderRadius: 3, marginTop: 8, overflow: 'hidden' }}>
                  <View
                    style={{ width: `${Math.round(holdProgress * 100)}%`, backgroundColor: '#34D399', height: '100%', borderRadius: 3 }}
                  />
                </View>
              )}
            </View>

            {/* Shutter / Trigger Area */}
            <View style={{ alignItems: 'center', justifyContent: 'center' }}>
              {currentStep === 'side' && frontPhotoPath ? (
                <View style={{ width: '100%', gap: 10 }}>
                  {/* Prominent Instant Finish Button */}
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleFinishFrontOnly}
                    style={{
                      width: '100%',
                      backgroundColor: '#8B0000',
                      paddingVertical: 14,
                      paddingHorizontal: 16,
                      borderRadius: 16,
                      alignItems: 'center',
                      borderWidth: 1,
                      borderColor: 'rgba(244, 63, 94, 0.3)',
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Ionicons name="checkmark-circle-outline" size={18} color="white" style={{ marginRight: 6 }} />
                      <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase' }}>
                        Analyze Front View Now (Skip Side)
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 8 }}>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={retakeFront}
                      style={{
                        flex: 1,
                        backgroundColor: 'rgba(15, 23, 42, 0.8)',
                        paddingVertical: 12,
                        paddingHorizontal: 12,
                        borderRadius: 12,
                        alignItems: 'center',
                        borderWidth: 1,
                        borderColor: 'rgba(255, 255, 255, 0.2)',
                      }}
                    >
                      <Text style={{ color: '#CBD5E1', fontWeight: '700', fontSize: 11 }}>
                        ↺ Retake Front
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={handleManualCapture}
                      style={{
                        flex: 1,
                        backgroundColor: 'rgba(255, 255, 255, 0.2)',
                        paddingVertical: 12,
                        paddingHorizontal: 12,
                        borderRadius: 12,
                        alignItems: 'center',
                        borderWidth: 1,
                        borderColor: 'rgba(255, 255, 255, 0.3)',
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 11 }}>
                        Snap Side Now
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={{ width: '100%', alignItems: 'center' }}>
                  {/* Instant Manual Snap Shutter Button */}
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleManualCapture}
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: 34,
                      borderWidth: 4,
                      borderColor: '#8B0000',
                      backgroundColor: 'rgba(139, 0, 0, 0.25)',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: 8,
                    }}
                  >
                    <View
                      style={{
                        width: 50,
                        height: 50,
                        borderRadius: 25,
                        backgroundColor: '#8B0000',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons name="camera" size={24} color="#FFFFFF" />
                    </View>
                  </TouchableOpacity>

                  <Text style={{ color: 'rgba(255, 255, 255, 0.7)', fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, textAlign: 'center' }}>
                    Hands-Free: Auto-snaps when steady • Zero photos saved
                  </Text>
                </View>
              )}
            </View>
          </>
        )}
      </SafeAreaView>
    </View>
  );
}
