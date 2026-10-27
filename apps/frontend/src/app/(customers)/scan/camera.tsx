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
import Svg, { Rect, Ellipse, Line } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';
import { performBodyScan, generateSampleScanResult } from '../../../services/bodyScanner';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

type ScanStep = 'front' | 'side' | 'analyzing';

export default function BodyScanCameraScreen() {
  const router = useRouter();
  const { hasPermission, requestPermission } = useCameraPermission();

  const [cameraPosition, setCameraPosition] = useState<'front' | 'back'>('front');
  const device = useCameraDevice(cameraPosition);
  const photoOutput = usePhotoOutput();
  const cameraOutputs = useMemo(() => [photoOutput], [photoOutput]);
  const cameraRef = useRef<any>(null);

  // Scan workflow state
  const [currentStep, setCurrentStep] = useState<ScanStep>('front');
  const [isCountingDown, setIsCountingDown] = useState(false);
  const [countdownSeconds, setCountdownSeconds] = useState(3);
  const [statusMessage, setStatusMessage] = useState('Step back 6 to 8 feet • Keep arms 2-3 in. off sides');
  const [analysisStep, setAnalysisStep] = useState('Preparing frame analysis...');
  const [showTroubleshoot, setShowTroubleshoot] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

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

  useEffect(() => {
    if (!hasPermission) {
      requestPermission();
    }
  }, [hasPermission]);

  useEffect(() => {
    const loadProfileBiometrics = async () => {
      try {
        const response = await api.get('/auth/profile');
        if (response?.data) {
          const p = response.data;
          setUserBiometrics({
            weightKg: p.weight ? Number(p.weight) : 70,
            heightCm: p.height ? Number(p.height) : 175,
            gender: p.gender ? String(p.gender).toLowerCase() : 'male',
          });
        }
      } catch {
        // Fall back gracefully if offline or unauthenticated
      }
    };
    loadProfileBiometrics();
  }, []);

  useEffect(() => {
    Speech.stop();
    Speech.speak('Step back 6 to 8 feet. Keep hands slightly away from your sides.', { rate: 1.05 });
    return () => {
      Speech.stop();
    };
  }, []);

  // Countdown timer logic
  useEffect(() => {
    if (!isCountingDown) return;

    if (countdownSeconds > 0) {
      Speech.speak(countdownSeconds.toString(), { rate: 1.15 });
      const timer = setTimeout(() => {
        setCountdownSeconds((prev) => prev - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else {
      setIsCountingDown(false);
      captureCurrentStepPhoto();
    }
  }, [isCountingDown, countdownSeconds]);

  const handleStartCountdown = () => {
    if (isCountingDown) return;
    setCountdownSeconds(3);
    setIsCountingDown(true);
    setStatusMessage('Hold still and maintain natural posture...');
  };

  const captureCurrentStepPhoto = async () => {
    try {
      const photo = await photoOutput.capturePhotoToFile({ flashMode: 'off' } as any, {});
      if (!photo?.filePath) {
        throw new Error('Camera capture did not produce a valid file.');
      }

      if (currentStep === 'front') {
        setFrontPhotoPath(photo.filePath);
        Speech.speak('Front photo captured. Turn 90 degrees to your side, or tap Complete Scan.', { rate: 1.05 });
        setCurrentStep('side');
        setStatusMessage('Turn 90 degrees to capture side profile, or tap Complete Scan');
      } else if (currentStep === 'side') {
        setSidePhotoPath(photo.filePath);
        Speech.speak('Side photo captured. Analyzing posture and prehab requirements.', { rate: 1.05 });
        submitPhotosForAnalysis(frontPhotoPath!, photo.filePath);
      }
    } catch (err: any) {
      console.error('[ScanCamera] Capture error:', err);
      Alert.alert('Capture Notice', 'Could not capture photo. Please hold steady and try again.');
    }
  };

  const handleFinishFrontOnly = () => {
    if (!frontPhotoPath) return;
    Speech.speak('Analyzing front biometrics.', { rate: 1.05 });
    submitPhotosForAnalysis(frontPhotoPath, undefined);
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

      router.replace({
        pathname: '/(customers)/scan/results',
        params: { scanId: result.id },
      });
    } catch (err: any) {
      console.error('[ScanCamera] Analysis error:', err);
      const detail =
        err.response?.data?.detail ||
        err.message ||
        'Full body was not fully detected. Ensure head and feet are visible inside the guide.';
      setErrorMessage(detail);
      setShowTroubleshoot(true);
      setCurrentStep('front');
    }
  };

  const handleUseDemoPreview = async () => {
    try {
      const sample = await generateSampleScanResult();
      router.replace({
        pathname: '/(customers)/scan/results',
        params: { scanId: sample.id },
      });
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

      {/* Precision Anatomical Alignment Guide */}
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
        </Svg>
      </View>

      {/* Top Header Overlay */}
      <SafeAreaView className="absolute top-0 left-0 right-0 px-6 pt-3 flex-row items-center justify-between z-20">
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.back()}
          className="w-11 h-11 rounded-full bg-slate-900/80 items-center justify-center border border-white/10"
        >
          <Ionicons name="close" size={20} color="white" />
        </TouchableOpacity>

        <View className="bg-slate-900/85 px-4 py-2 rounded-full border border-white/20 flex-row items-center">
          <Text className="text-white text-xs font-black tracking-widest uppercase">
            {currentStep === 'front' ? 'STEP 1 OF 2: FRONT VIEW' : 'STEP 2 OF 2: SIDE VIEW'}
          </Text>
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

      {/* Countdown Large Overlay */}
      {isCountingDown && (
        <View className="absolute inset-0 items-center justify-center z-30 bg-black/40">
          <View className="w-28 h-28 rounded-full bg-slate-900/95 items-center justify-center border-4 border-[#8B0000]">
            <Text className="text-white text-5xl font-black">{countdownSeconds}</Text>
          </View>
          <Text className="text-white text-xs font-bold mt-4 uppercase tracking-wider bg-slate-900/90 px-4 py-1.5 rounded-full border border-white/20">
            Hold steady in guide
          </Text>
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
              onPress={() => setShowTroubleshoot(false)}
              className="bg-[#8B0000] py-3.5 rounded-xl items-center mb-2.5 shadow-sm"
            >
              <Text className="text-white font-black text-xs uppercase tracking-wider">
                Try Again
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
      <SafeAreaView className="absolute bottom-0 left-0 right-0 pb-6 px-6 z-20">
        {/* Guidance Prompt Banner */}
        <View className="bg-slate-900/90 rounded-2xl py-3 px-4 mb-4 border border-white/20 items-center">
          <Text className="text-slate-100 text-xs font-semibold text-center">
            {statusMessage}
          </Text>
        </View>

        {/* Shutter / Trigger Area */}
        <View className="items-center justify-center">
          {currentStep === 'side' && frontPhotoPath ? (
            <View className="flex-row items-center justify-between w-full mb-3">
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleFinishFrontOnly}
                className="flex-1 bg-slate-900/80 py-3.5 px-4 rounded-xl items-center mr-2 border border-white/20"
              >
                <Text className="text-white font-bold text-xs">
                  Analyze Front Only
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleStartCountdown}
                className="flex-1 bg-[#8B0000] py-3.5 px-4 rounded-xl items-center ml-2 shadow-sm"
              >
                <Text className="text-white font-black text-xs uppercase tracking-wider">
                  Capture Side View
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleStartCountdown}
              disabled={isCountingDown || currentStep === 'analyzing'}
              className="w-20 h-20 rounded-full items-center justify-center border-4 border-[#8B0000] bg-[#8B0000]/25"
            >
              <View className="w-14 h-14 rounded-full bg-[#8B0000] items-center justify-center shadow-md">
                <Ionicons name="camera" size={24} color="#FFFFFF" />
              </View>
            </TouchableOpacity>
          )}

          <Text className="text-white/80 text-[11px] font-bold mt-2 uppercase tracking-widest text-center">
            {isCountingDown
              ? 'Get ready...'
              : currentStep === 'front'
              ? 'Tap to start 3-second countdown'
              : 'Capture side view or finish'}
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}
