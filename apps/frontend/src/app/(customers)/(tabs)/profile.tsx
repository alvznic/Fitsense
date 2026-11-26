import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Alert,
  StatusBar,
  RefreshControl,
  DeviceEventEmitter,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter, useFocusEffect } from 'expo-router';
import { api } from '../../../services/api';
import { clearAuthSession } from '../../../services/auth';
import { getLatestScan, performBodyScan, ScanResult } from '../../../services/bodyScanner';
import { clearWorkoutRemindersOnLogout } from '../../../services/workoutReminders';
import WorkoutReminderCard from '../../../components/customers/WorkoutReminderCard';
import { LegalModal, LegalTab } from '../../../components/ui/LegalModal';
import { INJURY_LIST, parseAndNormalizeInjuries, formatInjuriesText } from '../../../utils/injuryUtils';
import { PreScanCheckinModal, PreScanCheckinData } from '../../../components/customers/PreScanCheckinModal';
import { fetchMesocycleStatus, MesocycleStatus } from '../../../services/mesocycleProgression';

const AVATAR_STORAGE_KEY = '@fitsense_custom_avatar_uri';
const LOCAL_GYM_SAMPLE = require('../../../../assets/images/workout-hero.jpg');
const DEFAULT_FEMALE_GYM_AVATAR = 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80';
const DEFAULT_MALE_GYM_AVATAR = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80';

export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [subscription, setSubscription] = useState<any>(null);
  const [latestScan, setLatestScan] = useState<ScanResult | null>(null);
  const [isRecalibrating, setIsRecalibrating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [customAvatarUri, setCustomAvatarUri] = useState<string | null>(null);
  const [legalModalVisible, setLegalModalVisible] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab>('terms');
  const [checkinModalOpen, setCheckinModalOpen] = useState(false);
  const [mesocycleStatus, setMesocycleStatus] = useState<MesocycleStatus | null>(null);
  const [uploadModalVisible, setUploadModalVisible] = useState(false);
  const [isScanningPhoto, setIsScanningPhoto] = useState(false);
  const [scanUploadStep, setScanUploadStep] = useState('');

  const handlePickPhotos = async (withSide: boolean, customWeight?: number, customUnit?: string) => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Photos Access Required',
          'Please allow FitSense photo library access to upload your full-body photo for posture and somatotype analysis.'
        );
        return;
      }

      // Step 1: Select Front View photo
      const frontResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.85,
      });

      if (frontResult.canceled || !frontResult.assets || frontResult.assets.length === 0) {
        return;
      }

      const frontUri = frontResult.assets[0].uri;
      let sideUri: string | undefined = undefined;

      if (withSide) {
        // Step 2: Select Side View photo
        const sideResult = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: false,
          quality: 0.85,
        });

        if (!sideResult.canceled && sideResult.assets && sideResult.assets.length > 0) {
          sideUri = sideResult.assets[0].uri;
        }
      }

      setIsScanningPhoto(true);
      setScanUploadStep('Normalizing image resolution...');

      try {
        const frontManip = await ImageManipulator.manipulateAsync(
          frontUri,
          [{ resize: { width: 720 } }],
          { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true }
        );

        if (!frontManip.base64) {
          throw new Error('Could not process front photo data');
        }

        let sideBase64: string | undefined = undefined;
        if (sideUri) {
          try {
            const sideManip = await ImageManipulator.manipulateAsync(
              sideUri,
              [{ resize: { width: 720 } }],
              { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true }
            );
            sideBase64 = sideManip.base64;
          } catch {
            // Non-blocking if side view compression encounters format issues
          }
        }

        setScanUploadStep(
          sideBase64
            ? 'Analyzing 360° skeletal alignment (Front + Side)...'
            : 'Detecting 33 skeletal landmarks (Front view)...'
        );

        let weightKg = customWeight || resolvedCurrentWeight || 70;
        if (customUnit === 'lbs' && customWeight) {
          weightKg = Number((customWeight / 2.20462).toFixed(1));
        }
        const heightCm = profile?.heightCm ? Number(profile.heightCm) : (profile?.height ? Number(profile.height) : 175);
        const gender = profile?.gender ? String(profile.gender).toLowerCase() : 'male';

        const scanResult = await performBodyScan(
          frontManip.base64,
          sideBase64,
          weightKg,
          heightCm,
          gender
        );

        setScanUploadStep('Calibrating biometrics...');
        setLatestScan(scanResult);

        if (scanResult.muscle_metrics?.somatotype) {
          const shortSoma = scanResult.muscle_metrics.somatotype.split(' ')[0];
          await api.post('/auth/onboarding', { somatotype: shortSoma }).catch(async () => {
            await api.put('/auth/profile', { somatotype: shortSoma }).catch(() => {});
          });
          setProfile((prev: any) => ({ ...prev, somatotype: shortSoma }));
        }

        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {}

        const hasSide = Boolean(sideBase64);
        Alert.alert(
          hasSide ? '360° Biometric Scan Complete' : 'Biometric Scan Complete',
          `Posture Score: ${scanResult.posture?.score ?? 85}/100\nSomatotype: ${scanResult.muscle_metrics?.somatotype ?? 'Mesomorph'}\n` +
          (hasSide
            ? `Forward Head: ${scanResult.posture?.forward_head_status ?? 'Optimal'}\nPelvic Tilt: ${scanResult.posture?.pelvic_tilt_type ?? 'Neutral'}\n\n`
            : '\n') +
          'Your skeletal alignment and anthropometrics have been calibrated.',
          [
            { text: 'Done', style: 'cancel' },
            {
              text: 'View Full Report',
              onPress: () => {
                router.push({
                  pathname: '/(customers)/scan/results',
                  params: { scanId: scanResult.id },
                });
              },
            },
          ]
        );
      } catch (err: any) {
        console.error('[Profile] Upload body photo error:', err);
        const msg =
          err.response?.data?.detail ||
          err.response?.data?.error ||
          err.message ||
          'Full body was not detected. Please upload an uncropped, well-lit photo showing your full body from head to feet in an upright posture.';
        Alert.alert('Scan Analysis Failed', msg);
      } finally {
        setIsScanningPhoto(false);
        setScanUploadStep('');
      }
    } catch (err: any) {
      console.error('[Profile] Upload picker error:', err);
      Alert.alert('Upload Error', 'Could not open photo library.');
    }
  };

  const [calibratedCheckinData, setCalibratedCheckinData] = useState<PreScanCheckinData | null>(null);

  const handleConfirmPreScan = async (checkinData: PreScanCheckinData, method: 'camera' | 'upload' = 'camera') => {
    setCheckinModalOpen(false);

    const targetWeight = Number(checkinData.weight);
    const targetUnit = checkinData.weightUnit || 'kg';

    // Record baseline biometrics before overwriting so deleting the scan can cleanly revert back to it
    try {
      const baseKey = `@fitsense_baseline_biometrics_${profile?.userid || 'default'}`;
      const existing = await AsyncStorage.getItem(baseKey);
      if (!existing && resolvedCurrentWeight) {
        await AsyncStorage.setItem(
          baseKey,
          JSON.stringify({
            weight: resolvedCurrentWeight,
            weightUnit: profile?.weightUnit || 'kg',
            somatotype: profile?.somatotype || 'Mesomorph',
          })
        );
      }
    } catch {}

    // 1. Immediately update local profile state so the weight tile and UI update instantaneously
    setProfile((prev: any) => ({
      ...prev,
      weight: targetWeight,
      weightKg: targetUnit === 'lbs' ? Number((targetWeight / 2.20462).toFixed(1)) : targetWeight,
      weightUnit: targetUnit,
      ...(checkinData.jointAches.length > 0 ? { injuries: checkinData.jointAches } : {}),
    }));

    // 2. Persist updated weight to backend customer record via canonical /auth/onboarding endpoint
    const payload: any = {
      weight: targetWeight,
      weightUnit: targetUnit,
    };
    if (checkinData.jointAches.length > 0) {
      payload.injuries = checkinData.jointAches;
    }

    try {
      await api.post('/auth/onboarding', payload).catch(async () => {
        await api.put('/auth/profile', payload).catch(() => {});
      });
      // Emit profile updated event so across tabs (e.g. workouts, home) new weight reflects
      DeviceEventEmitter.emit('profile_updated');
    } catch (e) {
      console.error('[Profile] Failed to persist weight to backend:', e);
    }

    if (method === 'upload') {
      setCalibratedCheckinData(checkinData);
      setUploadModalVisible(true);
    } else {
      router.push({
        pathname: '/(customers)/scan/camera',
        params: {
          is28DayRescan: 'true',
          calibratedWeight: String(targetWeight),
          weightUnit: targetUnit,
          rpeRating: checkinData.rpeRating,
        },
      });
    }
  };

  const openLegalModal = (tab: LegalTab) => {
    Haptics.selectionAsync().catch(() => { });
    setLegalModalTab(tab);
    setLegalModalVisible(true);
  };

  useEffect(() => {
    AsyncStorage.getItem(AVATAR_STORAGE_KEY)
      .then((saved) => {
        if (saved) setCustomAvatarUri(saved);
      })
      .catch(() => { });
  }, []);

  // Dynamic real-time subscription update listener
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('subscription_updated', () => {
      fetchProfile(true);
    });
    const subProfile = DeviceEventEmitter.addListener('profile_updated', (payload?: any) => {
      if (payload?.weight !== undefined) {
        const numWeight = Number(payload.weight);
        const unit = payload.weightUnit || 'kg';
        setProfile((prev: any) => ({
          ...prev,
          weight: numWeight,
          weightKg: unit === 'lbs' ? Number((numWeight / 2.20462).toFixed(1)) : numWeight,
          weightUnit: unit,
          ...(payload.somatotype ? { somatotype: payload.somatotype } : {}),
        }));
      }
      fetchProfile(true);
    });
    const subWorkouts = DeviceEventEmitter.addListener('WORKOUTS_UPDATED', (payload: any) => {
      if (payload?.injuries) {
        setProfile((prev: any) => (prev ? { ...prev, injuries: payload.injuries } : prev));
      }
      fetchProfile(true);
    });
    return () => {
      sub.remove();
      subProfile.remove();
      subWorkouts.remove();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchProfile();
    }, [])
  );

  const fetchProfile = async (refresh = false) => {
    try {
      if (refresh) {
        setIsRefreshing(true);
        // Automatically sync latest PayMongo transactions on refresh
        await api.post('/subscription/paymongo/sync', {}).catch(() => { });
      } else {
        setIsLoading(true);
      }
      const [profileRes, subRes, localScan] = await Promise.allSettled([
        api.get('/auth/profile'),
        api.get('/subscription/status'),
        getLatestScan(),
      ]);
      if (profileRes.status === 'fulfilled') {
        const fetchedProfile = profileRes.value.data;
        const hasScan = localScan.status === 'fulfilled' && localScan.value !== null;
        
        // Self-healing: If user has NO body scans in history, but profile still has Endomorph or 100kg from a deleted scan:
        const somaLower = (fetchedProfile?.somatotype || '').toLowerCase();
        const isEndo = somaLower.includes('endo');
        if (!hasScan && (isEndo || Number(fetchedProfile?.weight) >= 95)) {
          let baseWeight = 57;
          let baseUnit = 'kg';
          let baseSoma = 'Mesomorph';

          try {
            const rawBase = await AsyncStorage.getItem(`@fitsense_baseline_biometrics_${fetchedProfile?.userid || 'default'}`);
            if (rawBase) {
              const parsed = JSON.parse(rawBase);
              if (parsed.weight) baseWeight = Number(parsed.weight);
              if (parsed.weightUnit) baseUnit = parsed.weightUnit;
              if (parsed.somatotype) baseSoma = parsed.somatotype;
            }
          } catch {}

          fetchedProfile.weight = baseWeight;
          fetchedProfile.weightUnit = baseUnit;
          fetchedProfile.somatotype = baseSoma;

          // Reconcile database so stale scan values never linger
          api.post('/auth/onboarding', {
            weight: baseWeight,
            weightUnit: baseUnit,
            somatotype: baseSoma,
          }).catch(() => {});
        }

        setProfile(fetchedProfile);
      }
      if (subRes.status === 'fulfilled') {
        setSubscription(subRes.value.data);
      }
      if (localScan.status === 'fulfilled') {
        setLatestScan(localScan.value ?? null);
      }
      fetchMesocycleStatus().then(setMesocycleStatus).catch(() => {});
    } catch (err: any) {
      console.error('Error fetching profile:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: async () => {
          await clearWorkoutRemindersOnLogout();
          await clearAuthSession();
          router.replace('/(auth)/login');
        }
      }
    ]);
  };

  const handleRecalibratePlan = async () => {
    const soma = currentDisplaySomatotype;
    Alert.alert(
      "Recalibrate Workout Plan",
      `Would you like FitSense AI to generate a fresh weekly training routine calibrated to your ${soma} baseline? Your past workout history and records are 100% preserved.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Recalibrate Now",
          style: "default",
          onPress: async () => {
            try {
              setIsRecalibrating(true);
              await api.post('/workouts/generate', { forceRegenerate: true });
              Alert.alert("Plan Recalibrated!", `Your workout routines have been successfully updated for your ${soma} profile. Completed and in-progress exercises for today have been preserved.`);
            } catch (err: any) {
              Alert.alert("Update Notice", err.response?.data?.message || "Could not re-generate workout plan right now.");
            } finally {
              setIsRecalibrating(false);
            }
          }
        }
      ]
    );
  };

  const handleTakePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Camera Access Required',
          'Please allow FitSense camera access to capture your profile photo.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        setCustomAvatarUri(uri);
        await AsyncStorage.setItem(AVATAR_STORAGE_KEY, uri);
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch { }
      }
    } catch (err) {
      console.error('Error taking photo:', err);
      Alert.alert('Camera Error', 'Could not open the camera on this device.');
    }
  };

  const handlePickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Photos Access Required',
          'Please allow FitSense photo library access to choose your profile photo.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        setCustomAvatarUri(uri);
        await AsyncStorage.setItem(AVATAR_STORAGE_KEY, uri);
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch { }
      }
    } catch (err) {
      console.error('Error picking image:', err);
      Alert.alert('Photos Error', 'Could not open photo library.');
    }
  };

  const handleResetAvatar = async () => {
    try {
      await AsyncStorage.removeItem(AVATAR_STORAGE_KEY);
      setCustomAvatarUri(null);
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch { }
    } catch (err) {
      console.error('Error resetting avatar:', err);
    }
  };

  const handleAvatarPress = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch { }

    Alert.alert(
      'Athlete Profile Photo',
      'Personalize your athlete profile photo',
      [
        { text: 'Take Photo', onPress: handleTakePhoto },
        { text: 'Choose from Camera Roll', onPress: handlePickImage },
        { text: 'Use Gym Sample Photo', onPress: handleResetAvatar },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const isMale = String(profile?.gender || '').toLowerCase() === 'male';
  const defaultGymSampleUrl = isMale ? DEFAULT_MALE_GYM_AVATAR : DEFAULT_FEMALE_GYM_AVATAR;
  const avatarSource = customAvatarUri
    ? { uri: customAvatarUri }
    : { uri: defaultGymSampleUrl };

  // Determine user's active training days
  const rawDays = profile?.availableDays || profile?.trainingDays;
  const trainingDaysList: string[] = (Array.isArray(rawDays) && rawDays.length > 0)
    ? rawDays
    : ['Saturday', 'Sunday', 'Thursday'];

  const activeInjuries = parseAndNormalizeInjuries(profile?.injuries || profile?.injuryProtections);
  const displayInjuries = activeInjuries.length > 0 && !activeInjuries.includes('None')
    ? formatInjuriesText(activeInjuries)
    : 'NONE';

  const resolvedCurrentWeight =
    latestScan?.calibratedWeight !== undefined && latestScan?.calibratedWeight !== null
      ? Number(latestScan.calibratedWeight)
      : profile?.weight !== undefined && profile?.weight !== null && (latestScan !== null || Number(profile.weight) < 95)
      ? Number(profile.weight)
      : profile?.weightKg !== undefined && profile?.weightKg !== null && (latestScan !== null || Number(profile.weightKg) < 95)
      ? Number(profile.weightKg)
      : 57;

  const currentDisplaySomatotype = latestScan?.muscle_metrics?.somatotype
    ? latestScan.muscle_metrics.somatotype.split(' ')[0]
    : profile?.somatotype && (!profile.somatotype.toLowerCase().includes('endo') || resolvedCurrentWeight > 75)
    ? profile.somatotype.split(' ')[0]
    : resolvedCurrentWeight <= 63
    ? 'Ectomorph'
    : resolvedCurrentWeight >= 88
    ? 'Endomorph'
    : 'Mesomorph';

  // Profile data from backend or fallback
  const athlete = {
    name: profile?.firstName ? `${profile.firstName} ${profile.lastName || ''}`.trim() : 'Athlete',
    initials: profile?.firstName ? `${profile.firstName[0]}${profile.lastName?.[0] || ''}`.toUpperCase() : 'FS',
    memberSince: profile?.createdAt ? new Date(profile.createdAt).getFullYear() : '2026',
    weight: `${resolvedCurrentWeight} ${profile?.weightUnit || 'kg'}`,
    height: profile?.heightCm ? `${profile.heightCm} cm` : (profile?.height ? `${profile.height} cm` : '170 cm'),
    age: profile?.age ? `${profile.age} yrs` : '21 yrs',
    level: profile?.fitnessLevel ? `${profile.fitnessLevel}/5` : '3/5',
    goal: profile?.primaryGoal || profile?.goal || 'I WANNA GET BULK',
    commitment: `${trainingDaysList.length} days / week`,
    duration: profile?.workoutDuration || (profile?.sessionDuration ? `< ${profile.sessionDuration} mins` : '< 20 mins'),
    environment: profile?.environment || 'OUTDOORS',
    trainingDays: trainingDaysList,
    injuries: displayInjuries,
  };

  // Plan & Subscription resolution
  const getPlanDetails = () => {
    const rawTier = (subscription?.subscriptionTier || profile?.subscriptionTier || 'FREE_TRIAL').toUpperCase();
    const rawStatus = (subscription?.subscriptionStatus || profile?.subscriptionStatus || 'TRIALING').toUpperCase();
    const isPaid = rawTier === 'MONTHLY' || rawTier === 'YEARLY';

    let daysRemaining = 0;
    if (typeof subscription?.daysRemaining === 'number') {
      daysRemaining = subscription.daysRemaining;
    } else if (typeof profile?.daysRemaining === 'number') {
      daysRemaining = profile.daysRemaining;
    } else {
      daysRemaining = rawTier === 'YEARLY' ? 365 : rawTier === 'MONTHLY' ? 30 : 14;
    }

    const endDateRaw = isPaid
      ? (subscription?.subscriptionEndDate || profile?.subscriptionEndDate)
      : (subscription?.trialEndDate || profile?.trialEndDate);

    let formattedEndDate: string | null = null;
    if (endDateRaw) {
      try {
        const d = new Date(endDateRaw);
        if (!isNaN(d.getTime())) {
          formattedEndDate = d.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          });
        }
      } catch { }
    }

    if (rawTier === 'YEARLY') {
      const isExp = rawStatus === 'EXPIRED';
      return {
        tier: 'YEARLY',
        name: 'FitSense Pro Yearly',
        badge: 'PRO YEARLY',
        billingCycle: '₱2,388 / year · Billed annually (Save 33%)',
        status: rawStatus === 'CANCELLED' ? 'CANCELLED' : isExp ? 'EXPIRED' : 'ACTIVE',
        isPaid: true,
        daysRemaining,
        formattedEndDate,
        heroBadgeBg: 'bg-emerald-500/20',
        heroBadgeBorder: 'border-emerald-400/40',
        heroBadgeText: 'text-emerald-300',
        heroIconColor: '#6EE7B7',
        planBannerBg: 'bg-emerald-50/80',
        planBannerBorder: 'border-emerald-200',
        cardBadgeBg: 'bg-emerald-100',
        cardBadgeBorder: 'border-emerald-300',
        cardBadgeText: 'text-emerald-800',
        statusDotBg: isExp ? 'bg-rose-500' : 'bg-emerald-500',
        statusColorBg: isExp ? 'bg-rose-50' : 'bg-emerald-50',
        statusColorBorder: isExp ? 'border-rose-200' : 'border-emerald-200',
        statusColorText: isExp ? 'text-rose-700' : 'text-emerald-700',
        durationText: `${daysRemaining} days remaining in cycle`,
      };
    }

    if (rawTier === 'MONTHLY') {
      const isExp = rawStatus === 'EXPIRED';
      return {
        tier: 'MONTHLY',
        name: 'FitSense Pro Monthly',
        badge: 'PRO MONTHLY',
        billingCycle: '₱299 / month · Billed monthly',
        status: rawStatus === 'CANCELLED' ? 'CANCELLED' : isExp ? 'EXPIRED' : 'ACTIVE',
        isPaid: true,
        daysRemaining,
        formattedEndDate,
        heroBadgeBg: 'bg-indigo-500/20',
        heroBadgeBorder: 'border-indigo-400/40',
        heroBadgeText: 'text-indigo-300',
        heroIconColor: '#A5B4FC',
        planBannerBg: 'bg-indigo-50/80',
        planBannerBorder: 'border-indigo-200',
        cardBadgeBg: 'bg-indigo-100',
        cardBadgeBorder: 'border-indigo-300',
        cardBadgeText: 'text-indigo-800',
        statusDotBg: isExp ? 'bg-rose-500' : 'bg-emerald-500',
        statusColorBg: isExp ? 'bg-rose-50' : 'bg-emerald-50',
        statusColorBorder: isExp ? 'border-rose-200' : 'border-emerald-200',
        statusColorText: isExp ? 'text-rose-700' : 'text-emerald-700',
        durationText: `${daysRemaining} days remaining in cycle`,
      };
    }

    const isExpired = rawStatus === 'EXPIRED' || daysRemaining <= 0;
    if (isExpired) {
      return {
        tier: 'FREE_TRIAL',
        name: 'Free Athlete',
        badge: 'TRIAL EXPIRED',
        billingCycle: 'Trial ended · Upgrade via FitSense Web to continue',
        status: 'EXPIRED',
        isPaid: false,
        daysRemaining: 0,
        formattedEndDate,
        heroBadgeBg: 'bg-amber-500/20',
        heroBadgeBorder: 'border-amber-400/40',
        heroBadgeText: 'text-amber-300',
        heroIconColor: '#FCD34D',
        planBannerBg: 'bg-amber-50/80',
        planBannerBorder: 'border-amber-200',
        cardBadgeBg: 'bg-amber-100',
        cardBadgeBorder: 'border-amber-300',
        cardBadgeText: 'text-amber-800',
        statusDotBg: 'bg-amber-500',
        statusColorBg: 'bg-amber-50',
        statusColorBorder: 'border-amber-200',
        statusColorText: 'text-amber-700',
        durationText: 'Trial period has ended',
      };
    }

    return {
      tier: 'FREE_TRIAL',
      name: '14-Day Free Trial',
      badge: '14-DAY TRIAL',
      billingCycle: 'Full Pro access · Zero commitment',
      status: 'TRIALING',
      isPaid: false,
      daysRemaining,
      formattedEndDate,
      heroBadgeBg: 'bg-blue-500/20',
      heroBadgeBorder: 'border-blue-400/40',
      heroBadgeText: 'text-blue-300',
      heroIconColor: '#93C5FD',
      planBannerBg: 'bg-blue-50/80',
      planBannerBorder: 'border-blue-200',
      cardBadgeBg: 'bg-blue-100',
      cardBadgeBorder: 'border-blue-300',
      cardBadgeText: 'text-blue-800',
      statusDotBg: 'bg-blue-500',
      statusColorBg: 'bg-blue-50',
      statusColorBorder: 'border-blue-200',
      statusColorText: 'text-blue-700',
      durationText: `${daysRemaining} days left in trial`,
    };
  };

  const plan = getPlanDetails();

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Header */}
      <View className="flex-row justify-between items-center px-6 pt-3 pb-3 bg-[#F8FAFC]">
        <View>
          <Text className="text-slate-400 text-[11px] font-black tracking-widest uppercase mb-1">
            ACCOUNT & SETTINGS
          </Text>
          <Text className="text-3xl font-black text-slate-900 tracking-tight">
            Athlete Profile
          </Text>
        </View>

        <View className="flex-row items-center space-x-2">
          {/* Edit Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push('/profile/edit')}
            className="bg-white border border-slate-200 px-3.5 py-1.5 rounded-full flex-row items-center shadow-xs mr-2"
          >
            <Ionicons name="pencil" size={13} color="#0F172A" style={{ marginRight: 4 }} />
            <Text className="text-slate-900 font-extrabold text-xs">EDIT</Text>
          </TouchableOpacity>

          {/* Logout Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleLogout}
            className="w-9 h-9 rounded-full bg-[#FFF1F2] border border-[#FECDD3] items-center justify-center"
          >
            <Ionicons name="log-out-outline" size={18} color="#E61E4D" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        className="flex-1 px-6"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchProfile(true)}
            tintColor="#E61E4D"
            colors={['#E61E4D']}
          />
        }
      >
        {/* 1. HERO ATHLETE CARD - Professionally Appealing Gym Athlete ID */}
        <View className="bg-[#0B0F19] rounded-[28px] p-5 my-3 relative overflow-hidden shadow-xl shadow-slate-950/40 border border-slate-800/80">
          {/* Subtle Ambient Radial Lighting Accents */}
          <View className="absolute top-0 right-0 w-48 h-48 rounded-full bg-[#E61E4D]/20 -mr-16 -mt-16 pointer-events-none" />
          <View className="absolute bottom-0 left-0 w-36 h-36 rounded-full bg-cyan-500/10 -ml-12 -mb-12 pointer-events-none" />

          {/* Top Status & Verification Ribbon */}
          <View className="flex-row items-center justify-between mb-4 z-10">
            <View className="bg-white/[0.08] border border-white/10 px-2.5 py-1 rounded-full flex-row items-center">
              <Ionicons name="shield-checkmark" size={11} color="#38BDF8" style={{ marginRight: 4 }} />
              <Text className="text-slate-200 text-[9px] font-black tracking-wider uppercase">
                VERIFIED ATHLETE
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push('/(customers)/membership')}
              className={`${plan.heroBadgeBg} ${plan.heroBadgeBorder} px-3 py-1 rounded-full border flex-row items-center`}
            >
              <Ionicons
                name={plan.isPaid ? 'sparkles' : 'time-outline'}
                size={10}
                color={plan.heroIconColor}
                style={{ marginRight: 4 }}
              />
              <Text className={`${plan.heroBadgeText} text-[10px] font-extrabold tracking-wider uppercase`}>
                {plan.badge}
              </Text>
              <Ionicons name="chevron-forward" size={10} color={plan.heroIconColor} style={{ marginLeft: 2 }} />
            </TouchableOpacity>
          </View>

          {/* User Info Row with Interactive Gym Sample Avatar */}
          <View className="flex-row items-center mb-5 z-10">
            {/* Avatar Container with Camera Overlay Badge */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleAvatarPress}
              className="relative mr-4"
              accessibilityLabel="Change athlete profile picture"
            >
              <View
                style={{ width: 80, height: 80, borderRadius: 40, overflow: 'hidden' }}
                className="border-2 border-[#E61E4D] bg-slate-900 shadow-md shadow-red-500/25"
              >
                <Image
                  source={avatarSource}
                  placeholder={LOCAL_GYM_SAMPLE}
                  placeholderContentFit="cover"
                  style={{ width: '100%', height: '100%' }}
                  contentFit="cover"
                  transition={200}
                />
              </View>
              {/* Floating Camera Edit Badge */}
              <View className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#E61E4D] border-2 border-[#0B0F19] items-center justify-center shadow-sm">
                <Ionicons name="camera" size={13} color="#FFFFFF" />
              </View>
            </TouchableOpacity>

            {/* Athlete Details & Specialty */}
            <View className="flex-1 min-w-0">
              <Text className="text-white text-xl font-black tracking-tight" numberOfLines={1}>
                {athlete.name}
              </Text>

              <Text className="text-slate-400 text-xs font-semibold mt-0.5 mb-2" numberOfLines={1}>
                {currentDisplaySomatotype} · Level {athlete.level.split('/')[0]}
              </Text>

              <View className="flex-row items-center flex-wrap gap-1.5">
                <View className="bg-[#E61E4D]/20 border border-[#E61E4D]/40 px-2.5 py-0.5 rounded-full flex-row items-center">
                  <Ionicons name="flame" size={10} color="#E61E4D" style={{ marginRight: 3 }} />
                  <Text className="text-rose-200 text-[10px] font-extrabold uppercase tracking-wide" numberOfLines={1}>
                    {athlete.goal}
                  </Text>
                </View>

                <View className="bg-white/[0.06] border border-white/10 px-2 py-0.5 rounded-full flex-row items-center">
                  <Ionicons name="calendar-outline" size={10} color="#94A3B8" style={{ marginRight: 3 }} />
                  <Text className="text-slate-400 text-[9px] font-bold uppercase tracking-wider">
                    EST. {athlete.memberSince}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Telemetry Biometrics Strip (3 Sleek Modern Glass Tiles) */}
          <View className="flex-row gap-2 z-10">
            {/* Weight */}
            <View className="flex-1 bg-white/[0.05] border border-white/10 rounded-2xl py-2.5 px-1 items-center">
              <View className="flex-row items-center mb-0.5">
                <Ionicons name="scale-outline" size={11} color="#94A3B8" style={{ marginRight: 3 }} />
                <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider">
                  WEIGHT
                </Text>
              </View>
              <Text className="text-white font-black text-xs">
                {athlete.weight}
              </Text>
            </View>

            {/* Height */}
            <View className="flex-1 bg-white/[0.05] border border-white/10 rounded-2xl py-2.5 px-1 items-center">
              <View className="flex-row items-center mb-0.5">
                <Ionicons name="resize-outline" size={11} color="#94A3B8" style={{ marginRight: 3 }} />
                <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider">
                  HEIGHT
                </Text>
              </View>
              <Text className="text-white font-black text-xs">
                {athlete.height}
              </Text>
            </View>

            {/* Age */}
            <View className="flex-1 bg-white/[0.05] border border-white/10 rounded-2xl py-2.5 px-1 items-center">
              <View className="flex-row items-center mb-0.5">
                <Ionicons name="person-outline" size={11} color="#94A3B8" style={{ marginRight: 3 }} />
                <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider">
                  AGE
                </Text>
              </View>
              <Text className="text-white font-black text-xs">
                {athlete.age}
              </Text>
            </View>
          </View>
        </View>

        {/* 2. BIOMETRIC & SOMATOTYPE SCAN CARD */}
        <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
          <View className="flex-row items-center justify-between mb-3.5">
            <View className="flex-row items-center">
              <View className="w-10 h-10 rounded-2xl bg-rose-50 items-center justify-center mr-3 border border-rose-100">
                <Ionicons name="scan-outline" size={19} color="#E61E4D" />
              </View>
              <View>
                <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
                  BIOMETRIC & SOMATOTYPE SCAN
                </Text>
                <Text className="text-slate-400 text-xs font-medium">
                  Skeletal alignment & body build baseline
                </Text>
              </View>
            </View>

            <View className="bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200/60">
              <Text className="text-[#E61E4D] text-[10px] font-black uppercase tracking-wider">
                AI Vision
              </Text>
            </View>
          </View>

          {/* Somatotype & Posture Diagnostics Interactive Overview Card */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              if (latestScan) {
                router.push({
                  pathname: '/(customers)/scan/results',
                  params: { scanId: latestScan.id },
                });
              } else {
                router.push('/(customers)/(tabs)/scan');
              }
            }}
            className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 mb-3.5"
          >
            <View className="flex-row items-center justify-between gap-2 mb-1.5">
              <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider flex-1" numberOfLines={1}>
                SOMATOTYPE PHENOTYPE
              </Text>
              <View className="bg-white border border-slate-200 px-2.5 py-0.5 rounded-full shrink-0">
                <Text className="text-slate-700 text-[10px] font-extrabold uppercase">
                  {latestScan ? `Score: ${latestScan.posture.score}/100` : 'Baseline Active'}
                </Text>
              </View>
            </View>

            <Text className="text-slate-900 font-black text-base leading-snug tracking-tight mb-1">
              {currentDisplaySomatotype}
            </Text>

            <Text className="text-slate-500 text-xs leading-4 mb-3">
              {latestScan
                ? `Alignment: ${latestScan.posture.shoulder_status} · V-Taper: ${latestScan.muscle_metrics.v_taper_ratio} (${latestScan.muscle_metrics.v_taper_ratio >= 1.32 ? 'Athletic V' : latestScan.muscle_metrics.v_taper_ratio >= 1.22 ? 'Moderate' : 'Solid'}) · Symmetry: ${latestScan.muscle_metrics.arm_symmetry_score}%`
                : 'Scanned somatotype automatically calibrates your volume, rep brackets, and rest periods in AI routines.'}
            </Text>

            {/* Diagnostics Link Bar */}
            <View className="pt-2.5 border-t border-slate-200/70 flex-row items-center justify-between">
              <View className="flex-row items-center">
                <Ionicons name="analytics-outline" size={13} color="#475569" style={{ marginRight: 5 }} />
                <Text className="text-slate-700 font-extrabold text-[11px] uppercase tracking-wider">
                  {latestScan ? 'View Diagnostics & History' : 'Explore Biometric Scanner'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color="#64748B" />
            </View>
          </TouchableOpacity>

          {/* Active Photo Analysis Progress Banner */}
          {isScanningPhoto && (
            <View className="mb-3 p-3.5 rounded-2xl bg-slate-900 flex-row items-center border border-slate-700">
              <ActivityIndicator size="small" color="#E61E4D" style={{ marginRight: 10 }} />
              <View className="flex-1">
                <Text className="text-white font-extrabold text-xs">
                  Analyzing Biometrics...
                </Text>
                <Text className="text-slate-400 text-[10px] font-medium mt-0.5">
                  {scanUploadStep || 'Detecting 33 skeletal landmarks via MediaPipe AI'}
                </Text>
              </View>
            </View>
          )}

          {/* Routine Calibration & Overload Progression Stack */}
          <View className="gap-2.5">
            {/* Primary Action: Pre-Scan Calibration Check-In (contains Camera & Upload Photo options) */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setCheckinModalOpen(true)}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#8B0000] flex-row items-center justify-center shadow-xs active:bg-[#700000]"
            >
              <Ionicons name="sparkles" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text className="text-white font-extrabold text-xs uppercase tracking-wider">
                {latestScan ? '28-Day Progression Overload Check-In' : 'Start Pre-Scan Biometric Calibration'}
              </Text>
            </TouchableOpacity>

            {/* Secondary Action: Recalibrate AI Routine */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleRecalibratePlan}
              disabled={isRecalibrating}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-50 border border-slate-200/80 flex-row items-center justify-center active:bg-slate-100"
            >
              {isRecalibrating ? (
                <ActivityIndicator size="small" color="#E61E4D" />
              ) : (
                <>
                  <Ionicons name="refresh-outline" size={14} color="#64748B" style={{ marginRight: 6 }} />
                  <Text className="text-slate-700 font-bold text-xs">
                    Recalibrate Workout Plan to Scan
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. MEMBERSHIP & CURRENT PLAN CARD */}
        <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
          <View className="flex-row items-center justify-between mb-4">
            <View className="flex-row items-center">
              <View className="w-10 h-10 rounded-2xl bg-emerald-50 items-center justify-center mr-3 border border-emerald-100">
                <Ionicons name="card-outline" size={18} color="#059669" />
              </View>
              <View>
                <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
                  CURRENT MEMBERSHIP
                </Text>
                <Text className="text-slate-400 text-xs font-medium">
                  Subscription & plan details
                </Text>
              </View>
            </View>

            {/* Status Badge */}
            <View className={`px-2.5 py-1 rounded-full border ${plan.statusColorBg} ${plan.statusColorBorder} flex-row items-center`}>
              <View className={`w-1.5 h-1.5 rounded-full mr-1.5 ${plan.statusDotBg}`} />
              <Text className={`text-[10px] font-black tracking-wider uppercase ${plan.statusColorText}`}>
                {plan.status}
              </Text>
            </View>
          </View>

          {/* Plan Highlight Box */}
          <View className={`rounded-2xl p-4 mb-3.5 border ${plan.planBannerBg} ${plan.planBannerBorder}`}>
            <View className="flex-row justify-between items-start">
              <View className="flex-1 mr-2">
                <Text className="text-slate-900 font-black text-base tracking-tight mb-0.5">
                  {plan.name}
                </Text>
                <Text className="text-slate-600 text-xs font-medium">
                  {plan.billingCycle}
                </Text>
              </View>
              <View className={`px-2.5 py-1 rounded-full border ${plan.cardBadgeBg} ${plan.cardBadgeBorder}`}>
                <Text className={`text-[10px] font-extrabold uppercase ${plan.cardBadgeText}`}>
                  {plan.badge}
                </Text>
              </View>
            </View>

            <View className="mt-3 pt-3 border-t border-slate-200/60 flex-row items-center justify-between flex-wrap gap-1">
              <View className="flex-row items-center">
                <Ionicons name="time-outline" size={13} color="#475569" style={{ marginRight: 5 }} />
                <Text className="text-slate-700 text-xs font-bold">
                  {plan.durationText}
                </Text>
              </View>
              {plan.formattedEndDate && (
                <Text className="text-slate-500 text-[11px] font-semibold">
                  {plan.isPaid ? 'Renews ' : 'Ends '} {plan.formattedEndDate}
                </Text>
              )}
            </View>
          </View>

          {/* Feature Checklist */}
          <View className="space-y-1.5 pt-1">
            <View className="flex-row items-center py-1">
              <Ionicons name="checkmark-circle" size={15} color="#10B981" style={{ marginRight: 8 }} />
              <Text className="text-slate-700 text-xs font-semibold">
                33-Point AI Camera Pose & Form Tracking
              </Text>
            </View>
            <View className="flex-row items-center py-1">
              <Ionicons name="checkmark-circle" size={15} color="#10B981" style={{ marginRight: 8 }} />
              <Text className="text-slate-700 text-xs font-semibold">
                Personalized Adaptive 7-Day Workout Routine
              </Text>
            </View>
            <View className="flex-row items-center py-1">
              <Ionicons name="checkmark-circle" size={15} color="#10B981" style={{ marginRight: 8 }} />
              <Text className="text-slate-700 text-xs font-semibold">
                Real-Time Voice Coaching & Auto Rep Counting
              </Text>
            </View>
          </View>

          {/* Upgrade / Change Plan Action Button */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(customers)/membership')}
            className="mt-4 w-full py-3.5 px-4 rounded-2xl bg-[#E61E4D] active:bg-[#BE123C] flex-row items-center justify-center shadow-sm shadow-red-500/20"
          >
            <Ionicons
              name={plan.tier === 'YEARLY' ? 'swap-horizontal' : 'sparkles'}
              size={16}
              color="#FFFFFF"
              style={{ marginRight: 6 }}
            />
            <Text className="text-white text-xs font-black tracking-wider uppercase">
              {plan.tier === 'YEARLY'
                ? 'Manage / Change Subscription'
                : plan.tier === 'MONTHLY'
                  ? 'Upgrade to Yearly (Save 33%)'
                  : 'Upgrade to FitSense Pro'}
            </Text>
            <Ionicons name="chevron-forward" size={14} color="#FFFFFF" style={{ marginLeft: 6 }} />
          </TouchableOpacity>
        </View>

        {/* 3. GOAL & SCHEDULE CARD */}
        <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
          <View className="flex-row items-center mb-5">
            <View className="w-10 h-10 rounded-2xl bg-[#FFF1F2] items-center justify-center mr-3 border border-[#FECDD3]/50">
              <Text className="text-lg">🏆</Text>
            </View>
            <View>
              <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
                GOAL & SCHEDULE
              </Text>
              <Text className="text-slate-400 text-xs font-medium">
                Your current training setup
              </Text>
            </View>
          </View>

          {/* Rows */}
          <View className="space-y-4">
            <View className="flex-row justify-between items-center py-2.5 border-b border-slate-100">
              <Text className="text-slate-500 font-semibold text-xs">Primary Goal</Text>
              <View className="bg-[#FFF1F2] border border-[#FECDD3] px-3 py-1 rounded-full">
                <Text className="text-[#E61E4D] font-black text-xs uppercase">
                  {athlete.goal}
                </Text>
              </View>
            </View>

            <View className="flex-row justify-between items-center py-2.5 border-b border-slate-100">
              <Text className="text-slate-500 font-semibold text-xs">Commitment</Text>
              <Text className="text-slate-900 font-bold text-xs">{athlete.commitment}</Text>
            </View>

            <View className="pt-2">
              <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-2">
                TRAINING DAYS
              </Text>
              <View className="flex-row flex-wrap">
                {athlete.trainingDays.map((d: string) => (
                  <View key={d} className="bg-slate-100 rounded-xl px-3.5 py-1.5 mr-2 mb-1 border border-slate-200/50">
                    <Text className="text-slate-700 font-bold text-xs">{d}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </View>

        {/* WORKOUT REMINDERS */}
        <WorkoutReminderCard />

        {/* 4. SAFETY & INJURY PROTECTIONS CARD */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => router.push('/(customers)/profile/edit')}
          className="bg-[#FFF5F7] border border-[#FECDD3] rounded-[28px] p-5 mb-6 shadow-sm"
        >
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center">
              <Ionicons name="shield-checkmark" size={16} color="#E61E4D" style={{ marginRight: 6 }} />
              <Text className="text-[#991B1B] text-xs font-black tracking-wider uppercase">
                SAFETY & INJURY PROTECTIONS
              </Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-[#E61E4D] font-extrabold text-[11px] mr-1">EDIT</Text>
              <Ionicons name="chevron-forward" size={14} color="#E61E4D" />
            </View>
          </View>

          {activeInjuries.length > 0 && !activeInjuries.includes('None') ? (
            <View className="flex-row flex-wrap gap-2 mt-2">
              {activeInjuries.map((inj) => {
                const matched = INJURY_LIST.find((item) => item.id.toLowerCase() === inj.toLowerCase());
                const label = matched?.label || inj;
                return (
                  <View
                    key={inj}
                    className="bg-white border border-[#FECDD3] px-3.5 py-1.5 rounded-full flex-row items-center shadow-xs"
                  >
                    <Ionicons name="shield-checkmark" size={12} color="#E61E4D" style={{ marginRight: 4 }} />
                    <Text className="text-[#E61E4D] font-extrabold text-xs">
                      {label}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <View className="flex-row flex-wrap gap-2 mt-2">
              <View className="bg-white border border-slate-200 px-3.5 py-1.5 rounded-full flex-row items-center">
                <Ionicons name="checkmark-circle" size={12} color="#10B981" style={{ marginRight: 4 }} />
                <Text className="text-slate-600 font-extrabold text-xs">
                  None / Full Health
                </Text>
              </View>
            </View>
          )}
        </TouchableOpacity>

        {/* 6. LEGAL & POLICIES CARD */}
        <View className="bg-white rounded-[28px] p-5 mb-6 shadow-sm border border-slate-100">
          <View className="flex-row items-center mb-4">
            <View className="w-10 h-10 rounded-2xl bg-slate-100 items-center justify-center mr-3 border border-slate-200">
              <Ionicons name="document-text-outline" size={20} color="#475569" />
            </View>
            <View>
              <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
                LEGAL & POLICIES
              </Text>
              <Text className="text-slate-400 text-xs font-medium">
                FitSense terms, privacy &amp; refund policy
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => openLegalModal('terms')}
            activeOpacity={0.7}
            className="flex-row items-center justify-between py-3 border-b border-slate-100"
            accessibilityRole="button"
            accessibilityLabel="Open Terms of Service"
          >
            <View className="flex-row items-center">
              <Ionicons name="newspaper-outline" size={17} color="#64748B" style={{ marginRight: 10 }} />
              <Text className="text-slate-700 font-bold text-xs">Terms of Service</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => openLegalModal('privacy')}
            activeOpacity={0.7}
            className="flex-row items-center justify-between py-3 border-b border-slate-100"
            accessibilityRole="button"
            accessibilityLabel="Open Privacy Policy"
          >
            <View className="flex-row items-center">
              <Ionicons name="shield-outline" size={17} color="#64748B" style={{ marginRight: 10 }} />
              <Text className="text-slate-700 font-bold text-xs">Privacy Policy</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => openLegalModal('refund')}
            activeOpacity={0.7}
            className="flex-row items-center justify-between pt-3"
            accessibilityRole="button"
            accessibilityLabel="Open Refund Policy"
          >
            <View className="flex-row items-center">
              <Ionicons name="receipt-outline" size={17} color="#64748B" style={{ marginRight: 10 }} />
              <Text className="text-slate-700 font-bold text-xs">Refund Policy</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
          </TouchableOpacity>
        </View>

      </ScrollView>

      {/* Terms of Service & Privacy Policy Modal */}
      <LegalModal
        visible={legalModalVisible}
        initialTab={legalModalTab}
        onClose={() => setLegalModalVisible(false)}
        showAcceptButton={false}
      />

      {/* 28-Day Pre-Scan Biometric Calibration Modal */}
      <PreScanCheckinModal
        visible={checkinModalOpen}
        initialWeight={resolvedCurrentWeight}
        initialUnit={(profile?.weightUnit as any) || 'kg'}
        allowUpload={true}
        onClose={() => setCheckinModalOpen(false)}
        onConfirm={handleConfirmPreScan}
      />

      {/* Upload Biometric Photos Modal */}
      <Modal
        visible={uploadModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setUploadModalVisible(false)}
      >
        <View className="flex-1 bg-black/75 items-center justify-center px-6">
          <View className="bg-white w-full max-w-sm rounded-[28px] p-6 shadow-2xl border border-slate-100">
            {/* Header */}
            <View className="flex-row items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <View className="flex-row items-center">
                <View className="w-10 h-10 rounded-2xl bg-rose-50 items-center justify-center border border-rose-100 mr-3">
                  <Ionicons name="cloud-upload-outline" size={20} color="#8B0000" />
                </View>
                <View>
                  <Text className="text-slate-900 font-black text-sm">
                    Upload Scan Photos
                  </Text>
                  <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                    Select Precision Mode
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setUploadModalVisible(false)}
                className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
              >
                <Ionicons name="close" size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Options */}
            <View className="gap-3 mb-4">
              {/* Option 1: Front + Side (360 Diagnostic) */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setUploadModalVisible(false);
                  handlePickPhotos(true, calibratedCheckinData?.weight, calibratedCheckinData?.weightUnit);
                }}
                className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 active:bg-slate-100"
              >
                <View className="flex-row items-center justify-between mb-1.5">
                  <View className="flex-row items-center">
                    <Ionicons name="scan-circle-outline" size={18} color="#8B0000" style={{ marginRight: 6 }} />
                    <Text className="text-slate-900 font-extrabold text-xs">
                      Front & Side Views
                    </Text>
                  </View>
                  <View className="bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                    <Text className="text-[#8B0000] text-[9px] font-black uppercase">
                      360° Diagnostic
                    </Text>
                  </View>
                </View>
                <Text className="text-slate-500 text-[11px] leading-4">
                  Analyzes somatotype, bilateral muscle balance, forward head shift, and sagittal pelvic tilt.
                </Text>
              </TouchableOpacity>

              {/* Option 2: Front View Only (Quick Baseline) */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setUploadModalVisible(false);
                  handlePickPhotos(false, calibratedCheckinData?.weight, calibratedCheckinData?.weightUnit);
                }}
                className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 active:bg-slate-100"
              >
                <View className="flex-row items-center justify-between mb-1.5">
                  <View className="flex-row items-center">
                    <Ionicons name="image-outline" size={18} color="#475569" style={{ marginRight: 6 }} />
                    <Text className="text-slate-900 font-extrabold text-xs">
                      Front View Only
                    </Text>
                  </View>
                  <View className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                    <Text className="text-slate-600 text-[9px] font-black uppercase">
                      Quick Baseline
                    </Text>
                  </View>
                </View>
                <Text className="text-slate-500 text-[11px] leading-4">
                  Fast calibration for somatotype phenotype, V-taper ratio, and bilateral arm/leg symmetry.
                </Text>
              </TouchableOpacity>
            </View>

            {/* Practical Guidelines Tip */}
            <View className="bg-amber-50/70 border border-amber-200/60 rounded-xl p-3 mb-2 flex-row items-start">
              <Ionicons name="information-circle-outline" size={15} color="#D97706" style={{ marginRight: 6, marginTop: 1 }} />
              <Text className="text-slate-600 text-[10px] leading-4 flex-1">
                For accurate landmark detection, upload an uncropped, head-to-toe photo in fitted athletic wear with good lighting.
              </Text>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
