import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Alert, StatusBar, DeviceEventEmitter, Modal, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { api } from '../../../services/api';
import { getCompletedSets, markSetCompleted } from '../../../services/workoutChecklist';
import {
  getExerciseDetails,
  fetchReferenceVideos,
  subscribeReferenceVideos,
  fetchExerciseImages,
  subscribeExerciseImages,
  resolveTrackerModelId,
  ExerciseDetail
} from '../../../services/exerciseCatalog';
import { ExerciseDetailModal } from '../../../components/workout/ExerciseDetailModal';
import { resolveExerciseWeight } from '../../../services/exerciseWeight';
import { estimateExerciseBurn, estimateExerciseDuration } from '../../../services/exerciseCalorie';
import {
  resolveSwapModalResult,
  selectClientSwapAlternatives,
  SwapAlternativeItem,
  SwapCandidate,
} from '../../../utils/exerciseSwap';
import {
  INJURY_LIST,
  parseAndNormalizeInjuries,
  normalizeInjury,
  formatInjuriesText,
  getJointProtectionBadge,
} from '../../../utils/injuryUtils';

const EQUIPMENT_LIST = [
  { id: 'Bodyweight only', label: 'Bodyweight Only', desc: 'No equipment needed · Calisthenics & core' },
  { id: 'Dumbbells', label: 'Dumbbells', desc: 'Adjustable or fixed pairs for full-body strength' },
  { id: 'Barbells', label: 'Barbells', desc: 'Olympic or standard barbell with weight plates' },
  { id: 'Resistance Bands', label: 'Resistance Bands', desc: 'Loop or tube bands for progressive tension' },
  { id: 'Kettlebells', label: 'Kettlebells', desc: 'Kettlebells for ballistic & compound strength' },
  { id: 'Pull-up Bar', label: 'Pull-up Bar', desc: 'Doorway or wall-mounted pull-up bar' },
  { id: 'Bench', label: 'Workout Bench', desc: 'Flat, incline, or adjustable exercise bench' },
];

const DUMBBELL_SIZES_KG = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22.5, 25, 27.5, 30, 35, 40];
const DUMBBELL_SIZES_LBS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 90, 100];
const KETTLEBELL_SIZES_KG = [4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 36, 40];
const KETTLEBELL_SIZES_LBS = [9, 13, 18, 22, 26, 31, 35, 44, 53, 62, 70, 79, 88];

const WEEK_DAYS_LIST = [
  { key: 'Monday', label: 'Monday', short: 'Mon' },
  { key: 'Tuesday', label: 'Tuesday', short: 'Tue' },
  { key: 'Wednesday', label: 'Wednesday', short: 'Wed' },
  { key: 'Thursday', label: 'Thursday', short: 'Thu' },
  { key: 'Friday', label: 'Friday', short: 'Fri' },
  { key: 'Saturday', label: 'Saturday', short: 'Sat' },
  { key: 'Sunday', label: 'Sunday', short: 'Sun' },
];

const CLOUDINARY_WORKOUT_BANNERS = {
  hero: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1793368057/fitsense_assets/workout_hero.jpg',
  upper: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1793368143/fitsense_assets/workout_upper_push.jpg',
  lower: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1793368144/fitsense_assets/workout_lower_legs.jpg',
  pull: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1793368171/fitsense_assets/workout_pull_back.jpg',
  hiit: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1793368171/fitsense_assets/workout_hiit_cardio.jpg',
  recovery: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1793368172/fitsense_assets/workout_recovery.jpg',
};

const FALLBACK_WORKOUT_HERO = require('../../../../assets/images/workout-hero.jpg');

const WEEKDAY_NAMES_TITLE = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const ISO_DAY_ORDER: Record<string, number> = {
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
  sunday: 7,
};

function getTodayIsoWeekday(): number {
  const dayNum = new Date().getDay();
  return dayNum === 0 ? 7 : dayNum;
}

function getDayTiming(dayKey: string, todayIso = getTodayIsoWeekday()) {
  const itemIso = ISO_DAY_ORDER[(dayKey || '').trim().toLowerCase()] ?? 8;
  return {
    isPastDay: itemIso < todayIso,
    isToday: itemIso === todayIso,
    isUpcomingDay: itemIso > todayIso,
  };
}

function parseInjuries(raw: any): string[] {
  return parseAndNormalizeInjuries(raw);
}

export default function WorkoutsTabScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ targetDay?: string; day?: string }>();
  const [weeklyPlans, setWeeklyPlans] = useState<any[]>([]);
  const [bannerImgError, setBannerImgError] = useState(false);

  // Real-world day name (e.g. 'Thursday' or 'Sunday')
  const todayName = WEEKDAY_NAMES_TITLE[new Date().getDay()] || 'Thursday';
  const [selectedDay, setSelectedDay] = useState<string>(todayName);
  const ribbonScrollRef = useRef<ScrollView>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);

  // Available training days from the user's profile
  const [availableDays, setAvailableDays] = useState<string[]>([]);

  // User profile data, injuries & equipment for quick routine adaptation
  const [userProfileData, setUserProfileData] = useState<any>(null);
  const [userInjuries, setUserInjuries] = useState<string[]>(['None']);
  const [userEquipment, setUserEquipment] = useState<string[]>(['Bodyweight only']);

  // Routine Hub Modal & Quick Adjusters State
  const [isRoutineModalVisible, setIsRoutineModalVisible] = useState(false);
  const [routineModalView, setRoutineModalView] = useState<'menu' | 'schedule' | 'injuries' | 'equipment'>('menu');
  const [tempSelectedDays, setTempSelectedDays] = useState<string[]>([]);
  const [tempSelectedInjuries, setTempSelectedInjuries] = useState<string[]>([]);
  const [tempSelectedEquipment, setTempSelectedEquipment] = useState<string[]>([]);
  const [selectedDumbbells, setSelectedDumbbells] = useState<number[]>([]);
  const [selectedKettlebells, setSelectedKettlebells] = useState<number[]>([]);
  const [equipWeightUnit, setEquipWeightUnit] = useState<'kg' | 'lbs'>('kg');
  const [isSavingPreferences, setIsSavingPreferences] = useState(false);

  // Exercise expansion state
  const [expandedIndex, setExpandedIndex] = useState<number>(0);

  // Set checklist completed status (persisted in AsyncStorage)
  const [completedSets, setCompletedSets] = useState<Record<string, boolean>>({});

  // Full Guide Exercise Details Modal State
  const [selectedDetailExercise, setSelectedDetailExercise] = useState<ExerciseDetail | null>(null);
  const [isDetailModalVisible, setIsDetailModalVisible] = useState(false);
  const [, setRefVideosTick] = useState<number>(0);
  const [completedWeekDays, setCompletedWeekDays] = useState<string[]>([]);

  // 1-Tap Exercise Swapper State
  const [isSwapModalVisible, setIsSwapModalVisible] = useState(false);
  const [selectedExerciseForSwap, setSelectedExerciseForSwap] = useState<any>(null);
  const [swapAlternatives, setSwapAlternatives] = useState<SwapAlternativeItem[]>([]);
  const [swapMeta, setSwapMeta] = useState<{
    currentMuscleLabel: string;
    somatotypeLabel?: string | null;
    hasStrictMatches: boolean;
  } | null>(null);
  const [swapLoadError, setSwapLoadError] = useState<string | null>(null);
  const [isLoadingAlternatives, setIsLoadingAlternatives] = useState(false);
  const [isSwappingExercise, setIsSwappingExercise] = useState(false);
  const dbExerciseCatalogRef = useRef<SwapCandidate[] | null>(null);

  // Full 7-day schedule starting on Sunday - no hardcoded training flags
  const DAYS = [
    { key: 'Sunday', label: 'SUN' },
    { key: 'Monday', label: 'MON' },
    { key: 'Tuesday', label: 'TUE' },
    { key: 'Wednesday', label: 'WED' },
    { key: 'Thursday', label: 'THU' },
    { key: 'Friday', label: 'FRI' },
    { key: 'Saturday', label: 'SAT' },
  ];

  const [weekSessions, setWeekSessions] = useState<any[]>([]);

  // Calculate day completion & in-progress status reactively from weekly plans, sessions, and checklists
  const dayCompletionStatus = useMemo(() => {
    const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const now = new Date();
    const dayOfWeek = now.getDay();
    const diffToMonday = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek;
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() + diffToMonday);
    startOfWeek.setHours(0, 0, 0, 0);

    const completed: string[] = [];
    const inProgress: string[] = [];
    const progressMap: Record<string, { done: number; total: number }> = {};

    DAYS.forEach((dayItem) => {
      const dayKey = dayItem.key.toLowerCase();
      const plan = weeklyPlans.find((p) => (p.day || '').trim().toLowerCase() === dayKey);
      const prescribed = plan?.exercises || [];
      const total = prescribed.length;

      if (total === 0) {
        progressMap[dayKey] = { done: 0, total: 0 };
        return;
      }

      // Sessions this week belonging to this day
      const daySessions = weekSessions.filter((s) => {
        if (!s.completedAt || new Date(s.completedAt) < startOfWeek) return false;
        if (s.workoutPlanId && plan?.id && s.workoutPlanId === plan.id) return true;
        if (s.workoutPlan?.day && s.workoutPlan.day.trim().toLowerCase() === dayKey) return true;
        const sDate = new Date(s.completedAt);
        return WEEKDAY_NAMES[sDate.getDay()].toLowerCase() === dayKey;
      });

      let doneCount = 0;
      prescribed.forEach((pex: any) => {
        const pexName = (pex.name || '').trim().toLowerCase();
        const setsRequired = pex.sets || 3;
        const targetReps = pex.reps || 10;
        const minRepsPerSet = Math.max(1, Math.ceil(targetReps * 0.8));
        const targetTotalReps = setsRequired * targetReps;

        const setsDoneInSessions = daySessions.reduce((count, s) => {
          const matching = (s.exercises || []).filter(
            (e: any) =>
              (e.exerciseName || '').trim().toLowerCase() === pexName &&
              (e.repsCompleted || 0) >= minRepsPerSet
          );
          return count + matching.length;
        }, 0);

        const allSetsChecked = Array.from({ length: setsRequired }).every(
          (_, sIdx) => {
            const explicit = completedSets[`${pex.id}-${sIdx}`] ?? completedSets[`${pex.name}-${sIdx}`] ?? (pex.modelId && completedSets[`${pex.modelId}-${sIdx}`]);
            if (explicit === false) return false;
            if (explicit === true) return true;
            return sIdx < setsDoneInSessions;
          }
        );
        const fullRepsInSession = daySessions.some((s) =>
          (s.exercises || []).some(
            (e: any) =>
              (e.exerciseName || '').trim().toLowerCase() === pexName &&
              (e.repsCompleted || 0) >= targetTotalReps * 0.8
          )
        ) || setsDoneInSessions >= setsRequired;

        if (allSetsChecked || fullRepsInSession) {
          doneCount++;
        }
      });

      progressMap[dayKey] = { done: doneCount, total };

      if (doneCount === total && total > 0) {
        completed.push(dayKey);
      } else if (doneCount > 0) {
        inProgress.push(dayKey);
      }
    });

    return { completed, inProgress, progressMap };
  }, [weeklyPlans, weekSessions, completedSets, DAYS]);

  const liveTodayName = WEEKDAY_NAMES_TITLE[new Date().getDay()] || todayName || 'Monday';
  const displaySelectedDay = (selectedDay || liveTodayName).trim();
  const selectedDayKey = displaySelectedDay.toLowerCase();
  const selectedDayTiming = getDayTiming(selectedDayKey);
  const selectedDayProgress = dayCompletionStatus.progressMap[selectedDayKey] || { done: 0, total: 0 };
  const isSelectedDayCompleted = dayCompletionStatus.completed.includes(selectedDayKey);
  const isSelectedDayInProgress = dayCompletionStatus.inProgress.includes(selectedDayKey);
  const isSelectedDayLocked = selectedDayTiming.isPastDay || isSelectedDayCompleted;
  const canTrackSelectedDay = selectedDayTiming.isToday && !isSelectedDayCompleted;

  const trackingLockedLabel = selectedDayTiming.isPastDay
    ? 'Past Day · Tracking Locked'
    : isSelectedDayCompleted
      ? 'Routine Completed · Locked'
      : `Available on ${displaySelectedDay}`;

  const showTrackingBlockedAlert = () => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } catch { }

    if (selectedDayTiming.isPastDay) {
      Alert.alert(
        'Past Day Locked',
        `${selectedDay}'s workout has already passed and is locked to protect your weekly history. Switch to today (${liveTodayName}) to track.`
      );
      return;
    }

    if (isSelectedDayCompleted) {
      Alert.alert(
        'Routine Completed & Locked',
        `You already completed all prescribed exercises for ${selectedDay}. This routine is locked to preserve your training history.`
      );
      return;
    }

    Alert.alert(
      'Available Only Today',
      `AI tracking is only allowed on today's scheduled workout (${liveTodayName}). Come back on ${selectedDay} to start this session.`
    );
  };

  // Immediate synchronization when workout routines or schedule are updated from profile
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('WORKOUTS_UPDATED', (payload: any) => {
      if (payload?.plans && Array.isArray(payload.plans) && payload.plans.length > 0) {
        setWeeklyPlans(payload.plans);
      }
      if (payload?.availableDays && Array.isArray(payload.availableDays) && payload.availableDays.length > 0) {
        setAvailableDays(payload.availableDays);
      }
      if (payload?.injuries && (Array.isArray(payload.injuries) || typeof payload.injuries === 'string')) {
        setUserInjuries(parseAndNormalizeInjuries(payload.injuries));
      }
      if (payload?.targetDay) {
        setSelectedDay(payload.targetDay);
      }
      fetchPlans();
    });
    return () => sub.remove();
  }, []);

  // Real-time synchronization of admin-assigned reference videos and uploaded exercise images
  useEffect(() => {
    fetchReferenceVideos().catch(() => { });
    fetchExerciseImages().catch(() => { });
    const unsubVideos = subscribeReferenceVideos(() => {
      setRefVideosTick((t) => t + 1);
    });
    const unsubImages = subscribeExerciseImages(() => {
      setRefVideosTick((t) => t + 1);
    });
    return () => {
      unsubVideos();
      unsubImages();
    };
  }, []);

  // Poll reference videos and images every 2.5s while the guide modal is open for zero-refresh reflection
  useEffect(() => {
    if (!isDetailModalVisible) return;
    const interval = setInterval(() => {
      Promise.all([
        fetchReferenceVideos().catch(() => { }),
        fetchExerciseImages().catch(() => { }),
      ]).then(() => {
        if (selectedDetailExercise) {
          const id = selectedDetailExercise.name || selectedDetailExercise.id;
          const fresh = safeGetExerciseDetail(id);
          setSelectedDetailExercise((prev) => {
            if (!prev) return fresh;
            if (prev.videoUrl === fresh.videoUrl && prev.imageUrl === fresh.imageUrl) return prev;
            return {
              ...prev,
              imageUrl: fresh.imageUrl || prev.imageUrl,
              videoUrl: fresh.videoUrl,
              referenceVideo: fresh.referenceVideo,
            };
          });
        }
      }).catch(() => { });
    }, 2500);
    return () => clearInterval(interval);
  }, [isDetailModalVisible, selectedDetailExercise?.name, selectedDetailExercise?.id]);

  // Auto-scroll the 7-day ribbon to keep the selected day clearly in view
  useEffect(() => {
    const dayIndex = DAYS.findIndex((d) => d.key.toLowerCase() === selectedDay.toLowerCase());
    if (dayIndex >= 0 && ribbonScrollRef.current) {
      setTimeout(() => {
        ribbonScrollRef.current?.scrollTo({ x: Math.max(0, dayIndex * 88 - 24), animated: true });
      }, 100);
    }
  }, [selectedDay]);

  const fetchPlans = async () => {
    try {
      setIsLoading(true);
      const [plansRes, profileRes, sessionsRes] = await Promise.all([
        api.get('/workouts').catch((e) => {
          console.warn('Fetch workouts warning:', e);
          return { data: [] };
        }),
        api.get('/auth/profile').catch((e) => {
          console.warn('Fetch profile in workouts warning:', e);
          return { data: null };
        }),
        api.get('/workouts/sessions').catch(() => ({ data: [] })),
      ]);

      if (plansRes.data && plansRes.data.length > 0) {
        setWeeklyPlans(plansRes.data);
      } else {
        // Automatically generate AI workout plan if user has no routines yet
        try {
          setIsGenerating(true);
          const inFlightData = getTodayInProgressPayload();
          const genRes = await callGeneratePlan(inFlightData);
          if (genRes.data && Array.isArray(genRes.data) && genRes.data.length > 0) {
            setWeeklyPlans(genRes.data);
          } else if (genRes.data?.data && genRes.data.data.length > 0) {
            setWeeklyPlans(genRes.data.data);
          }
        } catch (e) {
          console.error('Auto plan generation failed:', e);
        } finally {
          setIsGenerating(false);
        }
      }

      if (sessionsRes.data && Array.isArray(sessionsRes.data)) {
        setWeekSessions(sessionsRes.data);

        // Sync sets completed in database sessions to local checklist so tracker & checklist are always 100% in sync
        const currentPlans = (plansRes.data && plansRes.data.length > 0)
          ? plansRes.data
          : (weeklyPlans || []);

        const syncedSets: Record<string, boolean> = {};
        for (const p of currentPlans) {
          const pDayKey = (p.day || '').trim().toLowerCase();
          const dayMatchingSessions = sessionsRes.data.filter((s: any) => {
            if (!s.completedAt) return false;
            if (s.workoutPlanId && p.id && s.workoutPlanId === p.id) return true;
            if (s.workoutPlan?.day && s.workoutPlan.day.trim().toLowerCase() === pDayKey) return true;
            const sDate = new Date(s.completedAt);
            const WEEKDAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
            return WEEKDAY_NAMES[sDate.getDay()] === pDayKey;
          });

          for (const ex of (p.exercises || [])) {
            const exName = (ex.name || '').trim().toLowerCase();
            const minReps = Math.max(1, Math.ceil((ex.reps || 10) * 0.8));
            let doneCount = 0;
            for (const sess of dayMatchingSessions) {
              const matched = (sess.exercises || []).filter(
                (e: any) => (e.exerciseName || '').trim().toLowerCase() === exName && (e.repsCompleted || 0) >= minReps
              );
              doneCount += matched.length;
            }
            for (let i = 0; i < doneCount; i++) {
              syncedSets[`${ex.id}-${i}`] = true;
              if (ex.name) syncedSets[`${ex.name}-${i}`] = true;
              markSetCompleted(`${ex.id}-${i}`).catch(() => { });
              if (ex.name) markSetCompleted(`${ex.name}-${i}`).catch(() => { });
            }
          }
        }

        if (Object.keys(syncedSets).length > 0) {
          setCompletedSets(prev => ({ ...prev, ...syncedSets }));
        }
      }

      if (profileRes.data) {
        setUserProfileData(profileRes.data);
        const profileDays: string[] = profileRes.data?.availableDays || [];
        if (profileDays.length > 0) {
          setAvailableDays(profileDays);
        }
        const activeInjuries = parseAndNormalizeInjuries(profileRes.data?.injuries || profileRes.data?.injuryProtections);
        setUserInjuries(activeInjuries);
        const rawEquip = profileRes.data?.equipment;
        const profileUnit: 'kg' | 'lbs' = profileRes.data?.weightUnit === 'lbs' ? 'lbs' : 'kg';
        setEquipWeightUnit(profileUnit);
        if (Array.isArray(rawEquip) && rawEquip.length > 0) {
          setUserEquipment(rawEquip);
          const parsed = parseEquipmentData(rawEquip, profileUnit);
          setSelectedDumbbells(parsed.parsedDumbbells);
          setSelectedKettlebells(parsed.parsedKettlebells);
        } else if (typeof rawEquip === 'string' && rawEquip.trim()) {
          const arr = rawEquip.split(',').map((s: string) => s.trim()).filter(Boolean);
          setUserEquipment(arr);
          const parsed = parseEquipmentData(arr, profileUnit);
          setSelectedDumbbells(parsed.parsedDumbbells);
          setSelectedKettlebells(parsed.parsedKettlebells);
        } else {
          setUserEquipment(['Bodyweight only']);
          setSelectedDumbbells([]);
          setSelectedKettlebells([]);
        }
      }
    } catch (error) {
      console.error('Error fetching plans:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const parseEquipmentData = (equipList: string[], fallbackUnit: 'kg' | 'lbs' = 'kg') => {
    let parsedDumbbells: number[] = [];
    let parsedKettlebells: number[] = [];
    let cleanEquipment: string[] = [];
    let unit: 'kg' | 'lbs' = fallbackUnit;

    (equipList || []).forEach((eq: string) => {
      if (eq.startsWith('Dumbbells (Pairs of')) {
        cleanEquipment.push('Dumbbells');
        const match = eq.match(/\(Pairs of ([\d, .]+) (kg|lbs)\)/);
        if (match) {
          parsedDumbbells = match[1].split(',').map((s) => Number(s.trim())).filter((n) => !isNaN(n));
          if (match[2] === 'kg' || match[2] === 'lbs') {
            unit = match[2];
          }
        }
      } else if (eq.startsWith('Kettlebells (Sizes:')) {
        cleanEquipment.push('Kettlebells');
        const match = eq.match(/\(Sizes: ([\d, .]+) (kg|lbs)\)/);
        if (match) {
          parsedKettlebells = match[1].split(',').map((s) => Number(s.trim())).filter((n) => !isNaN(n));
          if (match[2] === 'kg' || match[2] === 'lbs') {
            unit = match[2];
          }
        }
      } else if (eq.toLowerCase() === 'dumbbells') {
        cleanEquipment.push('Dumbbells');
      } else if (eq.toLowerCase() === 'kettlebells') {
        cleanEquipment.push('Kettlebells');
      } else {
        cleanEquipment.push(eq);
      }
    });

    return {
      cleanEquipment: cleanEquipment.length > 0 ? Array.from(new Set(cleanEquipment)) : ['Bodyweight only'],
      parsedDumbbells,
      parsedKettlebells,
      unit,
    };
  };

  const handleOpenEquipmentManager = () => {
    const profileUnit: 'kg' | 'lbs' = userProfileData?.weightUnit === 'lbs' ? 'lbs' : 'kg';
    const parsed = parseEquipmentData(userEquipment, profileUnit);
    setTempSelectedEquipment(parsed.cleanEquipment);
    setSelectedDumbbells(parsed.parsedDumbbells);
    setSelectedKettlebells(parsed.parsedKettlebells);
    setEquipWeightUnit(parsed.unit);
    setRoutineModalView('equipment');
  };

  const toggleDumbbellWeight = (w: number) => {
    try { Haptics.selectionAsync(); } catch { }
    setSelectedDumbbells((prev) =>
      prev.includes(w) ? prev.filter((x) => x !== w) : [...prev, w].sort((a, b) => a - b)
    );
  };

  const toggleKettlebellWeight = (w: number) => {
    try { Haptics.selectionAsync(); } catch { }
    setSelectedKettlebells((prev) =>
      prev.includes(w) ? prev.filter((x) => x !== w) : [...prev, w].sort((a, b) => a - b)
    );
  };

  useFocusEffect(
    useCallback(() => {
      const currentToday = WEEKDAY_NAMES_TITLE[new Date().getDay()] || 'Monday';
      // Automatically show today's workout when navigating to the workouts tab
      const targetDay = ((params?.targetDay || params?.day || currentToday) as string).trim() || currentToday;
      setSelectedDay(targetDay);
      setExpandedIndex(0);
      fetchPlans();
      // Fetch latest admin-assigned reference exercise videos
      fetchReferenceVideos().catch(() => { });
      // Sync completed sets checklist when returning from tracker or other screens
      getCompletedSets().then((sets) => {
        if (sets) setCompletedSets(sets);
      });
    }, [params?.targetDay, params?.day])
  );

  const getTodayInProgressPayload = () => {
    const currentTodayPlan = weeklyPlans.find(
      (p) => (p.day || '').trim().toLowerCase() === liveTodayName.toLowerCase()
    );
    const completedExerciseIds: number[] = [];
    const inProgressExerciseNames: string[] = [];

    if (currentTodayPlan) {
      for (const ex of currentTodayPlan.exercises || []) {
        const setsRequired = ex.sets || 3;
        const hasCheckedSet = Array.from({ length: setsRequired }).some((_, sIdx) => {
          return (
            completedSets[`${ex.id}-${sIdx}`] === true ||
            completedSets[`${ex.name}-${sIdx}`] === true ||
            (ex.modelId && completedSets[`${ex.modelId}-${sIdx}`] === true)
          );
        });

        const hasSession = weekSessions.some((s) => {
          if (!s.completedAt) return false;
          const sDate = new Date(s.completedAt);
          const isToday = sDate.toDateString() === new Date().toDateString();
          if (!isToday) return false;
          return (s.exercises || []).some(
            (e: any) =>
              ((e.workoutExerciseId && e.workoutExerciseId === ex.id) ||
                (e.exerciseName || '').trim().toLowerCase() === (ex.name || '').trim().toLowerCase()) &&
              (e.repsCompleted || 0) > 0
          );
        });

        if (hasCheckedSet || hasSession) {
          const numId = Number(ex.id);
          if (Number.isInteger(numId) && numId > 0) {
            completedExerciseIds.push(numId);
          }
          if (ex.name && typeof ex.name === 'string' && ex.name.trim().length > 0) {
            inProgressExerciseNames.push(ex.name.trim());
          }
        }
      }
    }

    return { completedExerciseIds, inProgressExerciseNames };
  };

  const callGeneratePlan = async (inFlightData: Record<string, any> = {}) => {
    const hasInFlight =
      (Array.isArray(inFlightData.completedExerciseIds) && inFlightData.completedExerciseIds.length > 0) ||
      (Array.isArray(inFlightData.inProgressExerciseNames) && inFlightData.inProgressExerciseNames.length > 0);

    const payload = hasInFlight
      ? { forceRegenerate: true, ...inFlightData }
      : { forceRegenerate: true };

    try {
      return await api.post('/workouts/generate', payload);
    } catch (err: any) {
      const isWhitelistError =
        err?.response?.status === 400 &&
        (Array.isArray(err?.response?.data?.message)
          ? err.response.data.message.some((m: string) => m.includes('should not exist'))
          : String(err?.response?.data?.message || '').includes('should not exist'));

      if (isWhitelistError) {
        console.warn('Backend schema mismatch for inFlightData; falling back to forceRegenerate');
        return await api.post('/workouts/generate', { forceRegenerate: true });
      }
      throw err;
    }
  };

  const handleRegenerate = async () => {
    Alert.alert(
      "Regenerate AI Plan",
      "This will update remaining exercises for today and future days based on your profile (injuries, equipment, schedule). Any exercises you already completed today will be kept safe.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Regenerate",
          style: "destructive",
          onPress: async () => {
            try {
              setIsGenerating(true);
              const inFlightData = getTodayInProgressPayload();
              await callGeneratePlan(inFlightData);
              await fetchPlans();
            } catch (e: any) {
              console.error("Failed to generate plan:", e?.response?.data || e);
              Alert.alert(
                "Workout Generation",
                e?.response?.data?.message || "Failed to generate workout plan. Please try again."
              );
            } finally {
              setIsGenerating(false);
            }
          }
        }
      ]
    );
  };

  const handleOpenRoutineMenu = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch { }
    setRoutineModalView('menu');
    setIsRoutineModalVisible(true);
  };

  const handleSaveSchedule = async () => {
    if (tempSelectedDays.length === 0) {
      Alert.alert("Schedule Selection", "Please select at least 1 training day.");
      return;
    }
    try {
      setIsSavingPreferences(true);
      try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch { }

      // Preserve all locked past and completed days to safeguard data integrity
      const todayIso = getTodayIsoWeekday();

      const lockedDaysToKeep = availableDays.filter((d) => {
        const { isPastDay: isPast } = getDayTiming(d, todayIso);
        const isDone = dayCompletionStatus.completed.includes(d.toLowerCase());
        return isPast || isDone;
      });

      const finalDays = Array.from(new Set([...tempSelectedDays, ...lockedDaysToKeep]));

      const payload = {
        gender: userProfileData?.gender,
        age: typeof userProfileData?.age === 'number' ? userProfileData.age : undefined,
        weight: typeof userProfileData?.weight === 'number' ? userProfileData.weight : undefined,
        weightUnit: userProfileData?.weightUnit || 'kg',
        height: typeof userProfileData?.height === 'number' ? userProfileData.height : undefined,
        goal: userProfileData?.goal || undefined,
        fitnessLevel: typeof userProfileData?.fitnessLevel === 'number' ? userProfileData.fitnessLevel : undefined,
        commitmentDays: finalDays.length,
        equipment: Array.isArray(userProfileData?.equipment) ? userProfileData.equipment : [],
        availableDays: finalDays,
        injuries: userInjuries.length > 0 ? userInjuries : ['None'],
        workoutDuration: userProfileData?.workoutDuration || undefined,
        targetAreas: Array.isArray(userProfileData?.targetAreas) ? userProfileData.targetAreas : [],
        environment: userProfileData?.environment || undefined,
        dislikes: Array.isArray(userProfileData?.dislikes) ? userProfileData.dislikes : [],
        pacing: userProfileData?.pacing || undefined,
      };
      await api.post('/auth/onboarding', payload);

      const inFlightData = getTodayInProgressPayload();
      const genRes = await callGeneratePlan(inFlightData);
      let updatedPlans: any[] = [];
      if (Array.isArray(genRes.data)) {
        updatedPlans = genRes.data;
      } else if (genRes.data?.data && Array.isArray(genRes.data.data)) {
        updatedPlans = genRes.data.data;
      }

      setAvailableDays(finalDays);
      if (updatedPlans.length > 0) {
        setWeeklyPlans(updatedPlans);
      }

      if (!finalDays.some(d => d.toLowerCase() === selectedDay.toLowerCase())) {
        setSelectedDay(finalDays[0] || 'Monday');
      }

      DeviceEventEmitter.emit('WORKOUTS_UPDATED', {
        availableDays: finalDays,
        plans: updatedPlans,
        targetDay: tempSelectedDays[0] || finalDays[0],
      });

      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch { }
      setIsRoutineModalVisible(false);
      setRoutineModalView('menu');
      await fetchPlans();
    } catch (error: any) {
      console.error("Failed to update training schedule:", error?.response?.data || error);
      const msg = error?.response?.data?.message;
      const formattedMsg = Array.isArray(msg) ? msg.join(', ') : (msg || "Could not update training schedule. Please try again.");
      Alert.alert("Update Failed", formattedMsg);
    } finally {
      setIsSavingPreferences(false);
    }
  };

  const handleSaveInjuries = async () => {
    try {
      setIsSavingPreferences(true);
      try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch { }

      const normalizedInjuries = parseAndNormalizeInjuries(tempSelectedInjuries);
      const finalInjuries = normalizedInjuries.length > 0 ? normalizedInjuries : ['None'];

      const payload = {
        gender: userProfileData?.gender,
        age: typeof userProfileData?.age === 'number' ? userProfileData.age : undefined,
        weight: typeof userProfileData?.weight === 'number' ? userProfileData.weight : undefined,
        weightUnit: userProfileData?.weightUnit || 'kg',
        height: typeof userProfileData?.height === 'number' ? userProfileData.height : undefined,
        goal: userProfileData?.goal || undefined,
        fitnessLevel: typeof userProfileData?.fitnessLevel === 'number' ? userProfileData.fitnessLevel : undefined,
        commitmentDays: availableDays.length,
        equipment: Array.isArray(userProfileData?.equipment) ? userProfileData.equipment : [],
        availableDays: availableDays,
        injuries: finalInjuries,
        workoutDuration: userProfileData?.workoutDuration || undefined,
        targetAreas: Array.isArray(userProfileData?.targetAreas) ? userProfileData.targetAreas : [],
        environment: userProfileData?.environment || undefined,
        dislikes: Array.isArray(userProfileData?.dislikes) ? userProfileData.dislikes : [],
        pacing: userProfileData?.pacing || undefined,
      };
      await api.post('/auth/onboarding', payload);

      const inFlightData = getTodayInProgressPayload();
      const genRes = await callGeneratePlan(inFlightData);
      let updatedPlans: any[] = [];
      if (Array.isArray(genRes.data)) {
        updatedPlans = genRes.data;
      } else if (genRes.data?.data && Array.isArray(genRes.data.data)) {
        updatedPlans = genRes.data.data;
      }

      setUserInjuries(finalInjuries);
      if (updatedPlans.length > 0) {
        setWeeklyPlans(updatedPlans);
      }

      DeviceEventEmitter.emit('WORKOUTS_UPDATED', {
        availableDays: availableDays,
        plans: updatedPlans,
        targetDay: selectedDay,
        injuries: finalInjuries,
      });
      DeviceEventEmitter.emit('profile_updated');

      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch { }
      setIsRoutineModalVisible(false);
      setRoutineModalView('menu');
      await fetchPlans();

      if (!finalInjuries.includes('None')) {
        Alert.alert(
          "Routines Adapted",
          `Your workouts for today and remaining days have been automatically adapted to avoid ${formatInjuriesText(finalInjuries)} strain. Any exercises already completed today have been preserved.`
        );
      }
    } catch (error: any) {
      console.error("Failed to update injuries:", error?.response?.data || error);
      const msg = error?.response?.data?.message;
      const formattedMsg = Array.isArray(msg) ? msg.join(', ') : (msg || "Could not update injury protections. Please try again.");
      Alert.alert("Update Failed", formattedMsg);
    } finally {
      setIsSavingPreferences(false);
    }
  };

  const handleSaveEquipment = async () => {
    if (tempSelectedEquipment.includes('Kettlebells') && selectedKettlebells.length === 0) {
      Alert.alert(
        'Kettlebell Weight Required',
        'Please select at least one kettlebell weight you have available so your AI workout plan uses realistic loads.'
      );
      return;
    }

    try {
      setIsSavingPreferences(true);
      try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch { }

      const selectedBase = tempSelectedEquipment.length === 0 ? ['Bodyweight only'] : tempSelectedEquipment;
      const finalEquipment = selectedBase.map((eq: string) => {
        if (eq === 'Dumbbells') {
          if (selectedDumbbells.length > 0) {
            const sorted = [...selectedDumbbells].sort((a, b) => a - b);
            return `Dumbbells (Pairs of ${sorted.join(', ')} ${equipWeightUnit})`;
          }
          return 'Dumbbells';
        }
        if (eq === 'Kettlebells') {
          if (selectedKettlebells.length > 0) {
            const sorted = [...selectedKettlebells].sort((a, b) => a - b);
            return `Kettlebells (Sizes: ${sorted.join(', ')} ${equipWeightUnit})`;
          }
          return 'Kettlebells';
        }
        return eq;
      });

      const parsedWeight = typeof userProfileData?.weight === 'number'
        ? userProfileData.weight
        : parseFloat(userProfileData?.weight) || undefined;
      const parsedHeight = typeof userProfileData?.height === 'number'
        ? userProfileData.height
        : parseFloat(userProfileData?.height) || undefined;
      const parsedAge = typeof userProfileData?.age === 'number'
        ? userProfileData.age
        : parseInt(userProfileData?.age, 10) || undefined;
      const parsedFitness = typeof userProfileData?.fitnessLevel === 'number'
        ? userProfileData.fitnessLevel
        : parseInt(userProfileData?.fitnessLevel, 10) || 3;

      const validDays = Array.isArray(availableDays) && availableDays.length > 0
        ? availableDays
        : (Array.isArray(userProfileData?.availableDays) && userProfileData.availableDays.length > 0
          ? userProfileData.availableDays
          : ['Monday', 'Wednesday', 'Friday']);

      const payload: Record<string, any> = {
        equipment: finalEquipment,
        weightUnit: equipWeightUnit || 'kg',
        commitmentDays: validDays.length,
        availableDays: validDays,
        injuries: Array.isArray(userInjuries) && userInjuries.length > 0 ? userInjuries : ['None'],
      };

      if (userProfileData?.gender && typeof userProfileData.gender === 'string') payload.gender = userProfileData.gender;
      if (typeof parsedAge === 'number' && !isNaN(parsedAge)) payload.age = parsedAge;
      if (typeof parsedWeight === 'number' && !isNaN(parsedWeight)) payload.weight = parsedWeight;
      if (typeof parsedHeight === 'number' && !isNaN(parsedHeight)) payload.height = parsedHeight;
      if (userProfileData?.goal && typeof userProfileData.goal === 'string') payload.goal = userProfileData.goal;
      if (typeof parsedFitness === 'number' && !isNaN(parsedFitness)) payload.fitnessLevel = parsedFitness;
      if (userProfileData?.workoutDuration && typeof userProfileData.workoutDuration === 'string') payload.workoutDuration = userProfileData.workoutDuration;
      if (Array.isArray(userProfileData?.targetAreas) && userProfileData.targetAreas.length > 0) payload.targetAreas = userProfileData.targetAreas;
      if (userProfileData?.environment && typeof userProfileData.environment === 'string') payload.environment = userProfileData.environment;
      if (Array.isArray(userProfileData?.dislikes) && userProfileData.dislikes.length > 0) payload.dislikes = userProfileData.dislikes;
      if (userProfileData?.pacing && typeof userProfileData.pacing === 'string') payload.pacing = userProfileData.pacing;

      await api.post('/auth/onboarding', payload);

      setUserEquipment(finalEquipment);
      if (userProfileData) {
        setUserProfileData({ ...userProfileData, equipment: finalEquipment, weightUnit: equipWeightUnit });
      }

      let updatedPlans: any[] = [];
      try {
        const inFlightData = getTodayInProgressPayload();
        const genRes = await callGeneratePlan(inFlightData);
        if (Array.isArray(genRes.data)) {
          updatedPlans = genRes.data;
        } else if (genRes.data?.data && Array.isArray(genRes.data.data)) {
          updatedPlans = genRes.data.data;
        }
      } catch (genErr) {
        console.warn('AI routine generation notice:', genErr);
      }

      if (updatedPlans.length > 0) {
        setWeeklyPlans(updatedPlans);
      }

      DeviceEventEmitter.emit('WORKOUTS_UPDATED', {
        availableDays: validDays,
        plans: updatedPlans,
        targetDay: selectedDay,
      });
      DeviceEventEmitter.emit('profile_updated');

      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch { }
      setIsRoutineModalVisible(false);
      setRoutineModalView('menu');
      fetchPlans().catch(() => { });

      Alert.alert(
        "Equipment Updated",
        `Your gear has been updated (${finalEquipment.join(', ')}). Remaining days this week have been tailored to your equipment!`
      );
    } catch (error: any) {
      console.error("Failed to update equipment:", error?.response?.data || error);
      const msg = error?.response?.data?.message;
      const formattedMsg = Array.isArray(msg) ? msg.join(', ') : (msg || "Could not update equipment. Please try again.");
      Alert.alert("Update Failed", formattedMsg);
    } finally {
      setIsSavingPreferences(false);
    }
  };

  const handleSetCheckboxPress = (exercise: any, sIdx: number, isDone: boolean) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch { }

    if (isDone) {
      Alert.alert(
        'Set Verified',
        `Set ${sIdx + 1} has already been verified and completed with AI Camera Tracking.`,
        [
          { text: 'OK', style: 'cancel' },
          {
            text: 'Re-track Set',
            onPress: () => {
              if (!canTrackSelectedDay) {
                showTrackingBlockedAlert();
                return;
              }
              launchTrackerForExercise(exercise, sIdx);
            },
          },
        ]
      );
      return;
    }

    if (!canTrackSelectedDay) {
      showTrackingBlockedAlert();
      return;
    }

    const firstUnfinishedIdx = exercise?.setList?.findIndex((_: any, idx: number) => {
      if (idx >= sIdx) return false;
      const pKey = `${exercise.id}-${idx}`;
      const pKeyName = exercise.name ? `${exercise.name}-${idx}` : '';
      const pKeyModel = exercise.modelId ? `${exercise.modelId}-${idx}` : '';
      return !completedSets[pKey] && !completedSets[pKeyName] && !completedSets[pKeyModel];
    });
    if (firstUnfinishedIdx !== -1 && firstUnfinishedIdx < sIdx) {
      Alert.alert(
        'Incomplete Preceding Set',
        `Please complete Set ${firstUnfinishedIdx + 1} before starting Set ${sIdx + 1}.`,
        [{ text: 'OK' }]
      );
      return;
    }

    Alert.alert(
      'AI Tracking Required',
      'Sets cannot be manually checked off. You must track and complete your reps using the AI Camera Tracker.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Track with Camera',
          onPress: () => launchTrackerForExercise(exercise, sIdx),
        },
      ]
    );
  };

  const safeGetExerciseDetail = (nameOrId: string = ''): ExerciseDetail => {
    try {
      if (typeof getExerciseDetails === 'function') {
        const d = getExerciseDetails(nameOrId);
        if (d && d.name) return d;
      }
    } catch { }
    const safeName = String(nameOrId || 'Exercise');
    return {
      id: safeName.toLowerCase().replace(/[^a-z0-9]/g, '_'),
      name: safeName,
      category: 'Strength',
      equipment: 'Bodyweight',
      difficulty: 'Intermediate',
      targetMuscle: 'Target Musculature',
      primaryMuscles: 'Agonist Muscle Group',
      secondaryMuscles: 'Stabilizers & Core',
      imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=80',
      description: 'Athletic exercise focusing on muscular control and form.',
      instructions: [
        'Position yourself with grounded posture and engaged core.',
        'Execute the movement through full range of motion.',
        'Lower smoothly under controlled eccentric tempo.'
      ],
      formCues: [
        'Keep spine neutral throughout the movement',
        'Control the descent with zero momentum'
      ],
      commonMistakes: [],
      trackingPoints: 'Range of motion, repetition tempo',
      modelId: 'bodyweight_push_ups',
      themeColor: '#00F0FF'
    };
  };

  const openExerciseDetails = (ex: any) => {
    try {
      Haptics.selectionAsync();
    } catch { }
    const identifier = ex?.name || ex?.id || ex?.detail?.name || ex?.detail?.id;
    const detail = safeGetExerciseDetail(identifier);
    setSelectedDetailExercise(detail);
    setIsDetailModalVisible(true);

    // Concurrently refresh reference videos in background to immediately reflect any admin change
    fetchReferenceVideos().then(() => {
      const refreshed = safeGetExerciseDetail(identifier);
      setSelectedDetailExercise((prev) => {
        if (!prev) return refreshed;
        return {
          ...prev,
          videoUrl: refreshed.videoUrl,
          referenceVideo: refreshed.referenceVideo,
        };
      });
    }).catch(() => { });
  };

  const launchTrackerForExercise = (
    exerciseObj: any,
    targetSetIndex: number,
    detail?: ExerciseDetail,
    showGuideOnEntry: boolean = true
  ) => {
    if (!canTrackSelectedDay) {
      showTrackingBlockedAlert();
      return false;
    }

    router.push({
      pathname: '/(customers)/workout/tracker',
      params: {
        id: resolveTrackerModelId(exerciseObj?.name || detail?.modelId || exerciseObj?.modelId),
        exerciseId: String(exerciseObj?.id || 1),
        exerciseName: exerciseObj?.name || detail?.name || 'Exercise',
        targetReps: String(exerciseObj?.reps || 15),
        targetSets: String(exerciseObj?.sets || 4),
        setIndex: String(targetSetIndex),
        planId: currentPlan?.id ? String(currentPlan.id) : undefined,
        planName: currentPlan?.name || 'Workout Routine',
        restSecs: String(exerciseObj?.restSecs || exerciseObj?.restTime || 60),
        showGuide: showGuideOnEntry ? '1' : '0',
      },
    });
    return true;
  };

  const handleLaunchTrackerFromModal = (detail: ExerciseDetail) => {
    if (!canTrackSelectedDay) {
      showTrackingBlockedAlert();
      return;
    }
    const match = exercises.find((e: any) => e.name.toLowerCase() === detail.name.toLowerCase()) || exercises[0];
    const sIdx = match?.setList?.findIndex((_: any, idx: number) => !completedSets[`${match.id}-${idx}`]);
    const activeIdx = sIdx !== -1 && sIdx !== undefined ? sIdx : 0;

    setIsDetailModalVisible(false);
    launchTrackerForExercise(match, activeIdx, detail, false);
  };

  const fetchDbCatalogIfNeeded = async (): Promise<SwapCandidate[]> => {
    if (dbExerciseCatalogRef.current && dbExerciseCatalogRef.current.length > 0) {
      return dbExerciseCatalogRef.current;
    }
    try {
      const catRes = await api.get('/workouts/catalog');
      if (catRes.data?.source === 'database' && Array.isArray(catRes.data?.exercises)) {
        dbExerciseCatalogRef.current = catRes.data.exercises;
        return catRes.data.exercises;
      }
    } catch (catErr) {
      console.warn('Could not load /workouts/catalog from database:', catErr);
    }
    return [];
  };

  const openSwapModal = async (exercise: any) => {
    if (isSelectedDayLocked) {
      showTrackingBlockedAlert();
      return;
    }
    try {
      Haptics.selectionAsync();
    } catch { }
    setSelectedExerciseForSwap(exercise);
    setIsSwapModalVisible(true);
    setIsLoadingAlternatives(true);
    setSwapAlternatives([]);
    setSwapMeta(null);
    setSwapLoadError(null);

    const effectiveEquipment =
      userEquipment.length > 0
        ? userEquipment
        : Array.isArray(userProfileData?.equipment)
          ? userProfileData.equipment
          : [];
    const detail = safeGetExerciseDetail(exercise.name);
    const swapFallbackParams = {
      currentExercise: {
        name: exercise.name,
        primaryMuscles: detail.primaryMuscles,
        category: detail.category,
      },
      existingExercises: exercises,
      userEquipment: effectiveEquipment,
      activeInjuries: userInjuries,
      somatotype: userProfileData?.somatotype || null,
      dislikes: Array.isArray(userProfileData?.dislikes) ? userProfileData.dislikes : [],
      environment: userProfileData?.environment || null,
      fitnessLevel:
        typeof userProfileData?.fitnessLevel === 'number'
          ? userProfileData.fitnessLevel
          : parseInt(userProfileData?.fitnessLevel, 10) || null,
    };

    // 1. Fetch database-verified alternatives from backend
    try {
      const res = await api.get(`/workouts/exercises/${exercise.id}/alternatives`);
      if (Array.isArray(res.data?.alternatives)) {
        const verifiedDbCatalog =
          res.data?.source === 'database' ? [] : await fetchDbCatalogIfNeeded();
        const result = resolveSwapModalResult(res.data, {
          ...swapFallbackParams,
          databaseCatalog: verifiedDbCatalog,
        });
        setSwapAlternatives(result.alternatives);
        setSwapMeta({
          currentMuscleLabel: result.currentMuscleLabel,
          somatotypeLabel: result.somatotypeLabel,
          hasStrictMatches: result.hasStrictMatches,
        });
        setIsLoadingAlternatives(false);
        return;
      }
    } catch (err) {
      console.warn('Backend alternatives endpoint unavailable, checking DB catalog fallback:', err);
    }

    // 2. Database-only fallback from /workouts/catalog (never injects unverified static exercises)
    const verifiedDbCatalog = await fetchDbCatalogIfNeeded();
    if (verifiedDbCatalog.length > 0) {
      const fallbackResult = selectClientSwapAlternatives({
        ...swapFallbackParams,
        databaseCatalog: verifiedDbCatalog,
      });
      setSwapAlternatives(fallbackResult.alternatives);
      setSwapMeta({
        currentMuscleLabel: fallbackResult.currentMuscleLabel,
        somatotypeLabel: fallbackResult.somatotypeLabel,
        hasStrictMatches: fallbackResult.hasStrictMatches,
      });
      setIsLoadingAlternatives(false);
      return;
    }

    setSwapLoadError(
      'Unable to load verified exercises from the database. Check your connection and try again.'
    );
    setIsLoadingAlternatives(false);
  };

  const handleSelectSwap = async (alt: any) => {
    if (!selectedExerciseForSwap) return;
    try {
      setIsSwappingExercise(true);
      try {
        Haptics.selectionAsync();
      } catch { }

      const res = await api.post(`/workouts/exercises/${selectedExerciseForSwap.id}/swap`, {
        newExerciseName: alt.name,
        targetWeight: alt.targetWeight,
      });

      if (res.data?.data) {
        const updatedPlan = res.data.data;
        setWeeklyPlans((prev) =>
          prev.map((p) => (p.id === updatedPlan.id ? { ...p, exercises: updatedPlan.exercises } : p))
        );
      } else {
        setWeeklyPlans((prev) =>
          prev.map((p) => {
            const hasEx = p.exercises?.some(
              (e: any) => e.id === selectedExerciseForSwap.id || e.name === selectedExerciseForSwap.name
            );
            if (!hasEx) return p;
            return {
              ...p,
              exercises: p.exercises.map((e: any) => {
                if (e.id === selectedExerciseForSwap.id || e.name === selectedExerciseForSwap.name) {
                  return {
                    ...e,
                    name: alt.name,
                    targetWeight: alt.targetWeight || e.targetWeight,
                  };
                }
                return e;
              }),
            };
          })
        );
      }

      await fetchPlans();

      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch { }
      setIsSwapModalVisible(false);
      Alert.alert('Exercise Swapped', `Replaced with ${alt.name}. Your routine has been updated.`);
    } catch (err: any) {
      console.error('Failed to swap exercise:', err);
      const serverMsg = err?.response?.data?.message;
      Alert.alert('Swap Failed', serverMsg || 'Could not save swap to server. Please ensure backend is updated.');
      if (err?.response?.status === 400 && selectedExerciseForSwap) {
        dbExerciseCatalogRef.current = null;
        openSwapModal(selectedExerciseForSwap);
      }
    } finally {
      setIsSwappingExercise(false);
    }
  };

  const getModelId = (name: string) => {
    return resolveTrackerModelId(name) || safeGetExerciseDetail(name).modelId || 'bodyweight_push_ups';
  };

  // Strictly match the workout plan by the selected day
  const currentPlan = weeklyPlans.find(p => p.day?.trim().toLowerCase() === selectedDay.trim().toLowerCase());
  const hasPlanForDay = Boolean(currentPlan && currentPlan.exercises && currentPlan.exercises.length > 0);

  // Priority: 1. User profile's active currentProgramName, 2. Plan's programName, 3. Fallback
  const weeklyProgramName =
    userProfileData?.currentProgramName ||
    weeklyPlans.find((p: any) => p.programName)?.programName ||
    weeklyPlans[0]?.programName ||
    'Full-Body Strength & Conditioning Split';

  const isOverloadMesocycle =
    weeklyProgramName.toLowerCase().includes('overload') ||
    weeklyProgramName.toLowerCase().includes('mesocycle');

  // A day is a rest day if the user did NOT mark it as available in their profile
  const isTrainingDaySelected =
    availableDays.length > 0
      ? availableDays.some(d => d.toLowerCase() === selectedDay.toLowerCase())
      : hasPlanForDay;
  const isRestDay = !isTrainingDaySelected;

  // Chronologically next upcoming workout day from available days
  const DAY_ORDER: Record<string, number> = {
    sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6
  };
  const currentIdx = DAY_ORDER[selectedDay.toLowerCase()] ?? 0;
  const sortedUpcomingDays = [...availableDays].sort((a, b) => {
    const diffA = (DAY_ORDER[a.toLowerCase()] - currentIdx + 7) % 7 || 7;
    const diffB = (DAY_ORDER[b.toLowerCase()] - currentIdx + 7) % 7 || 7;
    return diffA - diffB;
  });
  const nextWorkoutDay = sortedUpcomingDays[0] || availableDays[0];

  const exercises = (!isRestDay && hasPlanForDay)
    ? currentPlan.exercises.map((ex: any, idx: number) => {
      const detail = safeGetExerciseDetail(ex.name);
      const resolvedWeight = resolveExerciseWeight(ex.name, ex.targetWeight || ex.weight, userEquipment, equipWeightUnit);
      const burn = estimateExerciseBurn(ex.name, ex.sets || 4, ex.reps || 15);
      const duration = estimateExerciseDuration(ex.name, ex.sets || 4, ex.reps || 15, ex.restSecs || ex.restTime || 60);
      return {
        id: ex.id || idx + 1,
        name: ex.name,
        sets: ex.sets || 4,
        reps: ex.reps || 15,
        notes: ex.notes || null,
        restSecs: ex.restSecs || ex.restTime || 60,
        weight: resolvedWeight,
        modelId: detail.modelId || getModelId(ex.name),
        detail,
        burn,
        duration,
        setList: Array.from({ length: ex.sets || 4 }).map((_, i) => ({
          setNumber: String(i + 1).padStart(2, '0'),
          target: `${ex.reps || 15} reps`,
          weight: resolvedWeight
        }))
      };
    })
    : [];

  // Day Routine Metrics: Total Calories, Estimated Time Completion, Sets Done/Total, and Completed Exercises
  const dayRoutineSummary = useMemo(() => {
    if (!exercises || exercises.length === 0) {
      return { totalKcal: 0, totalMinutes: 0, totalSets: 0, completedSetsCount: 0, completedExercisesCount: 0 };
    }
    const totalKcal = exercises.reduce((acc: number, e: any) => acc + (e.burn?.totalKcal || 0), 0);
    const totalMinutes = exercises.reduce((acc: number, e: any) => acc + (e.duration?.minutes || 0), 0);
    const totalSeconds = exercises.reduce((acc: number, e: any) => acc + (e.duration?.totalSeconds || 0), 0);
    const totalSets = exercises.reduce((acc: number, e: any) => acc + (e.sets || 4), 0);

    const selectedDayKey = (selectedDay || '').toLowerCase();
    const plan = weeklyPlans.find((p) => (p.day || '').trim().toLowerCase() === selectedDayKey);
    const daySessions = weekSessions.filter((s) => {
      if (!s.completedAt) return false;
      if (s.workoutPlanId && plan?.id && s.workoutPlanId === plan.id) return true;
      if (s.workoutPlan?.day && s.workoutPlan.day.trim().toLowerCase() === selectedDayKey) return true;
      const sDate = new Date(s.completedAt);
      const WEEKDAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      return WEEKDAY_NAMES[sDate.getDay()] === selectedDayKey;
    });

    let completedCount = 0;
    let completedSetsTotal = 0;

    for (const exercise of exercises) {
      const exName = (exercise.name || '').trim().toLowerCase();
      const totalSetsCount = exercise.setList ? exercise.setList.length : (exercise.sets || 4);
      const targetReps = exercise.reps || 10;
      const minRepsPerSet = Math.max(1, Math.ceil(targetReps * 0.8));
      const targetTotalReps = totalSetsCount * targetReps;

      // Count sets completed in daySessions with >= 80% reps
      const setsDoneInSessions = daySessions.reduce((count, s) => {
        const matching = (s.exercises || []).filter(
          (e: any) =>
            (e.exerciseName || '').trim().toLowerCase() === exName &&
            (e.repsCompleted || 0) >= minRepsPerSet
        );
        return count + matching.length;
      }, 0);

      const fullRepsInSession = daySessions.some((s) =>
        (s.exercises || []).some(
          (e: any) =>
            (e.exerciseName || '').trim().toLowerCase() === exName &&
            (e.repsCompleted || 0) >= targetTotalReps * 0.8
        )
      ) || setsDoneInSessions >= totalSetsCount;

      const checkIsSetDone = (sIdx: number): boolean => {
        const explicit = completedSets[`${exercise.id}-${sIdx}`];
        if (explicit === false) return false;
        if (explicit === true) return true;
        if (completedSets[`${exercise.name}-${sIdx}`] === true) return true;
        if (exercise.modelId && completedSets[`${exercise.modelId}-${sIdx}`] === true) return true;
        if (sIdx < setsDoneInSessions) return true;
        return fullRepsInSession;
      };

      const numCompletedSets = Array.from({ length: totalSetsCount }).filter((_, sIdx) => checkIsSetDone(sIdx)).length;
      completedSetsTotal += numCompletedSets;

      // Strictly count ONLY when all sets of that exercise are completed
      if (numCompletedSets === totalSetsCount && totalSetsCount > 0) {
        completedCount++;
      } else if (numCompletedSets === 0 && fullRepsInSession) {
        completedCount++;
        completedSetsTotal += totalSetsCount;
      }
    }

    return {
      totalKcal,
      totalMinutes,
      totalSets,
      completedSetsCount: completedSetsTotal,
      completedExercisesCount: completedCount,
    };
  }, [exercises, selectedDay, weeklyPlans, weekSessions, completedSets]);

  const weeklyExerciseStats = useMemo(() => {
    let done = 0;
    let total = 0;
    let totalBurn = 0;

    DAYS.forEach((dayItem) => {
      const dayKey = dayItem.key.toLowerCase();
      const progress = dayCompletionStatus.progressMap[dayKey];
      if (progress) {
        done += progress.done;
        total += progress.total;
      }
    });

    if (total === 0) {
      weeklyPlans.forEach((plan) => {
        const pExercises = plan.exercises || [];
        total += pExercises.length;
      });
    }

    // Cumulative calorie expenditure across all prescribed movements
    weeklyPlans.forEach((plan) => {
      (plan.exercises || []).forEach((pex: any) => {
        const b = estimateExerciseBurn(pex.name, pex.sets || 4, pex.reps || 12);
        totalBurn += b.totalKcal;
      });
    });

    if (totalBurn === 0 && total > 0) {
      totalBurn = total * 35;
    }

    return { done, total, estimatedKcal: totalBurn || 1200 };
  }, [dayCompletionStatus, weeklyPlans, DAYS]);

  const headerBannerSource = useMemo(() => {
    if (bannerImgError) return FALLBACK_WORKOUT_HERO;

    // Depend directly on weeklyProgramName, and fallback to current routine
    const targetText = ((weeklyProgramName || '') + ' ' + (currentPlan?.name || '')).toLowerCase();

    if (targetText.includes('upper') || targetText.includes('push') || targetText.includes('chest') || targetText.includes('shoulder')) {
      return { uri: CLOUDINARY_WORKOUT_BANNERS.upper };
    }
    if (targetText.includes('lower') || targetText.includes('squat') || targetText.includes('leg') || targetText.includes('glute')) {
      return { uri: CLOUDINARY_WORKOUT_BANNERS.lower };
    }
    if (targetText.includes('pull') || targetText.includes('back') || targetText.includes('row') || targetText.includes('deadlift')) {
      return { uri: CLOUDINARY_WORKOUT_BANNERS.pull };
    }
    if (targetText.includes('hiit') || targetText.includes('burn') || targetText.includes('cardio') || targetText.includes('endurance')) {
      return { uri: CLOUDINARY_WORKOUT_BANNERS.hiit };
    }
    if (isRestDay && !weeklyProgramName) {
      return { uri: CLOUDINARY_WORKOUT_BANNERS.recovery };
    }
    return { uri: CLOUDINARY_WORKOUT_BANNERS.hero };
  }, [bannerImgError, weeklyProgramName, currentPlan?.name, isRestDay]);

  const statusBarHeight = Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : insets.top;
  const headerTopPadding = Math.max(statusBarHeight, insets.top || 0, 24) + 14;

  return (
    <View className="flex-1 bg-[#F8FAFC]">
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Option B: Edge-to-Edge Hero Header (Straight bottom, no rounded corners) */}
      <View
        className="relative w-full overflow-hidden bg-slate-900 shadow-sm"
        style={{ paddingTop: headerTopPadding, paddingBottom: 16 }}
      >
        {/* Background Hero Image */}
        <Image
          source={headerBannerSource}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          onError={() => setBannerImgError(true)}
        />
        {/* Ambient Dark Gradient Vignette for Readability & Contrast */}
        <View style={StyleSheet.absoluteFill} className="bg-black/65" />

        {/* Content Container */}
        <View className="px-6 relative z-10">
          {/* Eyebrow & Action Menu Button Row */}
          <View className="flex-row items-center justify-between mb-3">
            <View className="h-8 bg-black/55 px-3.5 rounded-full flex-row items-center border border-white/20">
              <View className="w-2 h-2 rounded-full bg-[#E61E4D] mr-2" />
              <Text
                style={{ includeFontPadding: false }}
                className="text-white text-[11px] font-black tracking-widest uppercase"
              >
                AI WORKOUT PLAN
              </Text>
            </View>

            {/* Glassmorphic 3-Dots Action Menu Button */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleOpenRoutineMenu}
              disabled={isGenerating}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              className="w-8 h-8 rounded-full bg-black/55 border border-white/20 items-center justify-center shadow-xs"
            >
              {isGenerating ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="ellipsis-horizontal" size={16} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>

          {/* Weekly Plan Name: 100% Full-Width, Unclipped & Breathable */}
          <Text className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight mb-2.5">
            {weeklyProgramName || 'Weekly Workout Schedule'}
          </Text>

          {/* Interactive Schedule & Telemetry Pill Strip (Glassmorphic) */}
          <View className="flex-row items-center flex-wrap">
            {/* 1. Schedule Pill */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                setTempSelectedDays([...availableDays]);
                setRoutineModalView('schedule');
                setIsRoutineModalVisible(true);
              }}
              className="flex-row items-center bg-black/50 px-3.5 py-1.5 rounded-full border border-white/20 shadow-xs mr-2 mb-2"
            >
              <Ionicons name="calendar-outline" size={13} color="#E61E4D" style={{ marginRight: 6 }} />
              <Text style={{ includeFontPadding: false }} className="text-slate-300 text-xs font-semibold">
                Schedule:{' '}
                <Text className="text-white font-bold">
                  {availableDays.length > 0 ? availableDays.join(' · ') : 'Configure Days'}
                </Text>
              </Text>
              <Ionicons name="pencil" size={11} color="#CBD5E1" style={{ marginLeft: 6 }} />
            </TouchableOpacity>

            {/* 2. Total Exercises Progress Pill (e.g. 1/25 Exercises) */}
            <View className="flex-row items-center bg-black/50 px-3.5 py-1.5 rounded-full border border-white/20 shadow-xs mr-2 mb-2">
              <Ionicons name="barbell-outline" size={13} color="#38BDF8" style={{ marginRight: 6 }} />
              <Text style={{ includeFontPadding: false }} className="text-slate-300 text-xs font-semibold">
                Progress:{' '}
                <Text className="text-white font-bold">
                  {weeklyExerciseStats.done}/{weeklyExerciseStats.total} Exercises
                </Text>
              </Text>
            </View>

            {/* 3. Total Estimated Calories Pill (e.g. ~1,500 kcal) */}
            <View className="flex-row items-center bg-black/50 px-3.5 py-1.5 rounded-full border border-white/20 shadow-xs mr-2 mb-2">
              <Ionicons name="flame-outline" size={13} color="#FB923C" style={{ marginRight: 6 }} />
              <Text style={{ includeFontPadding: false }} className="text-slate-300 text-xs font-semibold">
                Estimated:{' '}
                <Text className="text-white font-bold">
                  ~{weeklyExerciseStats.estimatedKcal.toLocaleString()} kcal
                </Text>
              </Text>
            </View>

            {/* 4. Quick Injury Tag indicator if any */}
            {userInjuries.length > 0 && !userInjuries.includes('None') && (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  setTempSelectedInjuries([...userInjuries]);
                  setRoutineModalView('injuries');
                  setIsRoutineModalVisible(true);
                }}
                className="flex-row items-center bg-amber-500/25 px-3 py-1.5 rounded-full border border-amber-400/40 shadow-xs mr-2 mb-2"
              >
                <Ionicons name="shield-checkmark" size={13} color="#FBBF24" style={{ marginRight: 5 }} />
                <Text style={{ includeFontPadding: false }} className="text-amber-300 text-[11px] font-extrabold">
                  {getJointProtectionBadge(userInjuries).label}
                </Text>
                <Ionicons name="pencil" size={11} color="#FDE68A" style={{ marginLeft: 5 }} />
              </TouchableOpacity>
            )}
          </View>

          {/* Mesocycle Progressive Overload Active Banner */}
          {isOverloadMesocycle && (
            <View className="mt-2.5 bg-amber-500/20 border border-amber-400/40 rounded-2xl p-3.5 shadow-xs">
              <View className="flex-row items-center justify-between mb-1.5">
                <View className="flex-row items-center">
                  <Ionicons name="flash" size={15} color="#FBBF24" style={{ marginRight: 6 }} />
                  <Text className="text-amber-300 text-xs font-black uppercase tracking-wider">
                    Progressive Overload Active
                  </Text>
                </View>
                <View className="bg-amber-400/25 px-2.5 py-0.5 rounded-full border border-amber-300/30">
                  <Text className="text-amber-200 text-[10px] font-black uppercase tracking-tight">
                    +2 to +4 Reps Volume
                  </Text>
                </View>
              </View>
              <Text className="text-amber-100/90 text-xs leading-4 font-medium">
                Volume Overload prescribed (+2 to +4 reps per set). Because your dumbbell weight is capped at 10 lbs, progressive overload is stimulated through repetition volume to drive muscle hypertrophy without risking joint strain.
              </Text>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setTempSelectedEquipment([...userEquipment]);
                  setRoutineModalView('equipment');
                  setIsRoutineModalVisible(true);
                }}
                className="mt-2 pt-2 border-t border-amber-400/20 flex-row items-center justify-between"
              >
                <Text className="text-amber-300 text-[11px] font-bold">
                  💡 Have heavier dumbbells (15+ lbs)? Tap to Update Equipment
                </Text>
                <Ionicons name="chevron-forward" size={12} color="#FBBF24" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* Full 7-Day Selector Ribbon with Spacious Boxes & Clean Gaps */}
        <ScrollView
          ref={ribbonScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 14 }}
          className="overflow-visible"
        >
          {DAYS.map((item) => {
            const isSelected = selectedDay.toLowerCase() === item.key.toLowerCase();
            const isToday = todayName.toLowerCase() === item.key.toLowerCase();

            // A day is a training day if it's in the user's profile availableDays
            const isTrainingDay =
              availableDays.length > 0
                ? availableDays.some(d => d.toLowerCase() === item.key.toLowerCase())
                : weeklyPlans.some(p => p.day?.toLowerCase() === item.key.toLowerCase());

            const todayIso = getTodayIsoWeekday();
            const { isPastDay } = getDayTiming(item.key, todayIso);

            const dayKey = item.key.toLowerCase();
            const isCompletedDay = dayCompletionStatus.completed.includes(dayKey);
            const isInProgressDay = dayCompletionStatus.inProgress.includes(dayKey);
            const progress = dayCompletionStatus.progressMap[dayKey] || { done: 0, total: 0 };

            // Determine label badge
            let statusText = '• REST';
            if (isCompletedDay) {
              statusText = '✓ DONE';
            } else if (isInProgressDay) {
              statusText = `${progress.done}/${progress.total} DONE`;
            } else if (isToday) {
              statusText = isTrainingDay ? 'TODAY' : '• REST';
            } else if (isTrainingDay) {
              statusText = isPastDay ? 'LOCKED' : 'WORKOUT';
            }

            const isPastLockedTraining = isTrainingDay && isPastDay && !isCompletedDay && !isInProgressDay;

            return (
              <TouchableOpacity
                key={item.key}
                activeOpacity={0.85}
                onPress={() => setSelectedDay(item.key)}
                style={{
                  backgroundColor: isSelected ? '#E61E4D' : '#FFFFFF',
                  borderColor: isSelected ? '#E61E4D' : '#F1F5F9',
                  borderWidth: 1,
                  borderRadius: 22,
                  minWidth: 76,
                  height: 72,
                  marginRight: 12,
                  justifyContent: 'center',
                  alignItems: 'center',
                  paddingHorizontal: 10,
                  shadowColor: isSelected ? '#E61E4D' : '#000000',
                  shadowOffset: { width: 0, height: isSelected ? 4 : 2 },
                  shadowOpacity: isSelected ? 0.3 : 0.04,
                  shadowRadius: isSelected ? 8 : 4,
                  elevation: isSelected ? 5 : 1,
                }}
              >
                <Text
                  style={{ color: isSelected ? '#FFFFFF' : '#1E293B' }}
                  className="text-xs font-black tracking-wide uppercase"
                >
                  {item.label}
                </Text>

                <Text
                  style={{
                    color: isSelected
                      ? '#FFFFFF'
                      : (isPastLockedTraining ? '#475569' : (isTrainingDay ? '#E61E4D' : '#64748B')),
                  }}
                  className="text-[10px] font-extrabold mt-1.5 tracking-tight"
                >
                  {statusText}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View className="px-6">
          {/* Rest Day Message Card if user tapped a rest day */}
          {isRestDay ? (
            <View className="bg-white rounded-[28px] p-6 my-2 border border-slate-100">
              {/* Progressive Overload Alert on Rest Days */}
              {isOverloadMesocycle && (
                <View className="bg-amber-50 border border-amber-200/90 rounded-2xl p-4 mb-5 shadow-xs">
                  <View className="flex-row items-center mb-1">
                    <Ionicons name="flash" size={16} color="#D97706" style={{ marginRight: 6 }} />
                    <Text className="text-amber-900 font-extrabold text-xs">
                      {weeklyProgramName}
                    </Text>
                  </View>
                  <Text className="text-amber-800 font-medium text-xs leading-4 mb-3">
                    Today ({selectedDay}) is a scheduled Rest & Recovery day. Your next progressive overload training day is{' '}
                    <Text className="font-bold text-amber-950">{nextWorkoutDay || 'upcoming'}</Text>. Tap below to preview your overloaded routine!
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                      if (nextWorkoutDay) setSelectedDay(nextWorkoutDay);
                    }}
                    className="bg-amber-500 py-2.5 px-4 rounded-xl self-start flex-row items-center shadow-xs"
                  >
                    <Text className="text-white font-black text-xs">
                      Preview {nextWorkoutDay} Overload Routine
                    </Text>
                    <Ionicons name="arrow-forward" size={13} color="#FFFFFF" style={{ marginLeft: 6 }} />
                  </TouchableOpacity>
                </View>
              )}

              {/* Header */}
              <View className="items-center mb-5">
                <View className="w-16 h-16 rounded-3xl bg-amber-50 items-center justify-center mb-3 border border-amber-100">
                  <Text className="text-3xl">🧘</Text>
                </View>
                <Text className="text-slate-900 font-black text-xl mb-1">Rest & Recovery Day</Text>
                <Text className="text-slate-400 text-xs text-center font-semibold px-6">
                  Your muscles grow stronger during rest. Today is a non-training day.
                </Text>
              </View>

              {/* Recovery Tips */}
              <View className="mb-5">
                <Text className="text-slate-400 text-[10px] font-black tracking-widest uppercase mb-3">
                  RECOVERY TIPS FOR TODAY
                </Text>

                {[
                  { icon: '💧', title: 'Hydrate Well', desc: 'Aim for 2-3L of water to flush out metabolic waste from training.' },
                  { icon: '😴', title: 'Prioritize Sleep', desc: '7-9 hours of quality sleep is when muscle protein synthesis peaks.' },
                  { icon: '🥗', title: 'Eat for Recovery', desc: 'Maintain protein intake (0.8g/lb) even on rest days to support muscle repair.' },
                  { icon: '🚶', title: 'Light Walking', desc: 'A 15-20 min easy walk improves blood flow without adding fatigue.' },
                ].map((tip, i) => (
                  <View key={i} className="flex-row items-start mb-3">
                    <View className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-100 items-center justify-center mr-3 mt-0.5">
                      <Text className="text-base">{tip.icon}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-slate-900 font-extrabold text-sm">{tip.title}</Text>
                      <Text className="text-slate-400 text-xs leading-5 font-medium">{tip.desc}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Next Workout Day Banner */}
              {availableDays.length > 0 && (
                <View className="bg-[#0F1428] rounded-2xl p-4 flex-row items-center justify-between">
                  <View>
                    <Text className="text-white font-extrabold text-xs tracking-wide">
                      NEXT WORKOUT
                    </Text>
                    <Text className="text-cyan-300 text-sm font-black mt-0.5">
                      {nextWorkoutDay || availableDays[0]}
                    </Text>
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                      const nextDay = nextWorkoutDay || availableDays[0];
                      if (nextDay) setSelectedDay(nextDay);
                    }}
                    className="bg-[#00F0FF] px-4 py-2 rounded-full flex-row items-center"
                  >
                    <Text className="text-slate-950 font-black text-xs">PREVIEW</Text>
                    <Ionicons name="chevron-forward" size={13} color="#020617" style={{ marginLeft: 2 }} />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ) : exercises.length === 0 ? (
            <View className="bg-white rounded-[26px] p-6 my-2 border border-slate-100 items-center">
              <View className="w-14 h-14 rounded-2xl bg-cyan-50 items-center justify-center mb-3 border border-cyan-100">
                <Ionicons name="sparkles" size={26} color="#00F0FF" />
              </View>
              <Text className="text-slate-900 font-extrabold text-lg mb-1 text-center">No AI Routine for {selectedDay}</Text>
              <Text className="text-slate-400 text-xs text-center font-medium px-2 mb-5">
                FitSense AI hasn't generated a routine for this training day yet. Tap below to generate your personalized AI workout!
              </Text>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleRegenerate}
                className="bg-[#00F0FF] px-6 py-3 rounded-full flex-row items-center"
              >
                <Ionicons name="flash" size={15} color="#020617" />
                <Text className="text-slate-950 font-black text-xs uppercase tracking-wider ml-1.5">
                  Generate AI Routine
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* Selected Day Status Banners */}
              <>
                {/* Completed Routine Lock Banner */}
                {isSelectedDayCompleted && (
                  <View className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 mb-2.5 flex-row items-start">
                    <Ionicons name="checkmark-circle" size={18} color="#059669" style={{ marginRight: 8, marginTop: 1 }} />
                    <View className="flex-1">
                      <Text className="text-emerald-900 font-extrabold text-xs">
                        Workout Completed ({selectedDayProgress.done}/{selectedDayProgress.total} Exercises Done)
                      </Text>
                      <Text className="text-emerald-800 font-medium text-[11px] mt-0.5 leading-4">
                        All prescribed exercises completed for {selectedDay}. This routine is locked to preserve your completed training history.
                      </Text>
                    </View>
                  </View>
                )}

                {/* In-Progress Today Routine Banner */}
                {isSelectedDayInProgress && !isSelectedDayCompleted && selectedDayTiming.isToday && (
                  <View className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 mb-2.5 flex-row items-start">
                    <Ionicons name="time" size={18} color="#D97706" style={{ marginRight: 8, marginTop: 1 }} />
                    <View className="flex-1">
                      <Text className="text-amber-900 font-extrabold text-xs">
                        Workout In Progress ({selectedDayProgress.done}/{selectedDayProgress.total} Exercises Done)
                      </Text>
                      <Text className="text-amber-800 font-medium text-[11px] mt-0.5 leading-4">
                        Great work so far! Complete the remaining {selectedDayProgress.total - selectedDayProgress.done} exercise{selectedDayProgress.total - selectedDayProgress.done > 1 ? 's' : ''} to finish today&apos;s routine.
                      </Text>
                    </View>
                  </View>
                )}

                {/* Past Workout Archive Banner */}
                {!isSelectedDayCompleted && selectedDayTiming.isPastDay && hasPlanForDay && (
                  <View className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 mb-2.5 flex-row items-center justify-between gap-2.5">
                    <View className="flex-row items-start flex-1">
                      <Ionicons name="lock-closed" size={16} color="#475569" style={{ marginRight: 8, marginTop: 1 }} />
                      <View className="flex-1">
                        <Text className="text-slate-900 font-extrabold text-xs">Past Routine (Locked)</Text>
                        <Text className="text-slate-600 font-medium text-[11px] mt-0.5 leading-4">
                          This day has passed. AI tracking and edits are locked to protect your weekly history.
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setSelectedDay(liveTodayName)}
                      className="bg-slate-900 px-2.5 py-1.5 rounded-lg"
                    >
                      <Text className="text-white font-bold text-[10px] uppercase tracking-wider">Today</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Upcoming Scheduled Training Day Preview Banner */}
                {!isSelectedDayCompleted && selectedDayTiming.isUpcomingDay && hasPlanForDay && (
                  <View className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 mb-2.5 flex-row items-center justify-between gap-2.5">
                    <View className="flex-row items-start flex-1">
                      <Ionicons name="calendar-outline" size={16} color="#475569" style={{ marginRight: 8, marginTop: 1 }} />
                      <View className="flex-1">
                        <Text className="text-slate-900 font-extrabold text-xs">Scheduled for {selectedDay} (Preview Only)</Text>
                        <Text className="text-slate-600 font-medium text-[11px] mt-0.5 leading-4">
                          AI tracking is only available on today&apos;s workout ({liveTodayName}). Come back on {selectedDay} to start.
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setSelectedDay(liveTodayName)}
                      className="bg-slate-900 px-2.5 py-1.5 rounded-lg"
                    >
                      <Text className="text-white font-bold text-[10px] uppercase tracking-wider">Today</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </>

              {/* Daily Routine Title & Meta Card */}
              <View className="bg-white rounded-[26px] p-5 mb-4 border border-slate-100 shadow-xs">
                {/* Header Tag Strip */}
                <View className="flex-row items-center justify-between mb-2.5">
                  <View className="flex-row items-center bg-rose-50 border border-rose-100/80 px-2.5 py-1 rounded-full">
                    <Ionicons name="barbell" size={12} color="#E61E4D" style={{ marginRight: 4 }} />
                    <Text className="text-[#E61E4D] text-[10px] font-black uppercase tracking-wider">
                      {selectedDay}'s Routine
                    </Text>
                  </View>

                  <View className={`px-2.5 py-1 rounded-full flex-row items-center ${dayRoutineSummary.completedExercisesCount === exercises.length && exercises.length > 0
                    ? 'bg-emerald-50 border border-emerald-200'
                    : dayRoutineSummary.completedExercisesCount > 0
                      ? 'bg-amber-50 border border-amber-200'
                      : 'bg-slate-100'
                    }`}>
                    <Ionicons
                      name={dayRoutineSummary.completedExercisesCount === exercises.length && exercises.length > 0 ? "checkmark-circle" : "layers-outline"}
                      size={11}
                      color={
                        dayRoutineSummary.completedExercisesCount === exercises.length && exercises.length > 0
                          ? "#059669"
                          : dayRoutineSummary.completedExercisesCount > 0
                            ? "#D97706"
                            : "#64748B"
                      }
                      style={{ marginRight: 3.5 }}
                    />
                    <Text className={`text-[10px] font-extrabold ${dayRoutineSummary.completedExercisesCount === exercises.length && exercises.length > 0
                      ? 'text-emerald-700'
                      : dayRoutineSummary.completedExercisesCount > 0
                        ? 'text-amber-800'
                        : 'text-slate-600'
                      }`}>
                      {dayRoutineSummary.completedExercisesCount}/{exercises.length} Exercises Done
                    </Text>
                  </View>
                </View>

                {/* Plan Title - Full Width */}
                <Text className="text-slate-900 font-black text-xl tracking-tight leading-snug">
                  {currentPlan?.name || `${selectedDay} Workout`}
                </Text>

                {/* Description - Unclipped & Easy to read */}
                {currentPlan?.description ? (
                  <Text className="text-slate-500 text-xs font-medium leading-5 mt-1.5">
                    {currentPlan.description}
                  </Text>
                ) : null}

                {/* Joint Protection Active Banner */}
                {userInjuries.length > 0 && !userInjuries.includes('None') && (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      setTempSelectedInjuries([...userInjuries]);
                      setRoutineModalView('injuries');
                      setIsRoutineModalVisible(true);
                    }}
                    className="bg-amber-50/90 border border-amber-200/90 rounded-2xl p-3 mt-3 flex-row items-center justify-between"
                  >
                    <View className="flex-row items-center flex-1 mr-2">
                      <View className="w-7 h-7 rounded-full bg-amber-100 items-center justify-center mr-2.5">
                        <Ionicons name="shield-checkmark" size={16} color="#D97706" />
                      </View>
                      <View className="flex-1">
                        <Text className="text-amber-950 text-xs font-extrabold">
                          Joint Protection Active
                        </Text>
                        <Text className="text-amber-700 text-[11px] font-medium mt-0.5" numberOfLines={1}>
                          Adapted to avoid {formatInjuriesText(userInjuries)} strain
                        </Text>
                      </View>
                    </View>
                    <View className="bg-amber-200/80 px-2 py-0.5 rounded-full flex-row items-center">
                      <Text className="text-amber-900 font-black text-[10px]">EDIT</Text>
                      <Ionicons name="chevron-forward" size={10} color="#78350F" style={{ marginLeft: 1 }} />
                    </View>
                  </TouchableOpacity>
                )}

                {/* Daily Routine Metrics Strip: Estimated Completion Time, Total Kcals & Sets Done/Total */}
                <View className="flex-row items-center justify-between mt-3.5 pt-3 border-t border-slate-100 flex-wrap gap-2">
                  <View className="flex-row items-center flex-wrap gap-2">
                    {/* Estimated Time Completion */}
                    <View className="bg-blue-50/90 border border-blue-200/70 px-2.5 py-1 rounded-lg flex-row items-center">
                      <Ionicons name="time-outline" size={12} color="#2563EB" style={{ marginRight: 4 }} />
                      <Text className="text-blue-700 font-extrabold text-[11px]">
                        ~{dayRoutineSummary.totalMinutes} mins
                      </Text>
                    </View>

                    {/* Estimated Calorie Burn (Kcals) */}
                    <View className="bg-orange-50/90 border border-orange-200/70 px-2.5 py-1 rounded-lg flex-row items-center">
                      <Ionicons name="flame" size={12} color="#EA580C" style={{ marginRight: 3.5 }} />
                      <Text className="text-orange-700 font-extrabold text-[11px]">
                        ~{dayRoutineSummary.totalKcal} kcal
                      </Text>
                    </View>
                  </View>

                  {/* Sets Completed / Total Sets (e.g. 1/18 Sets) */}
                  <View className={`px-2.5 py-1 rounded-lg border flex-row items-center ${dayRoutineSummary.completedSetsCount === dayRoutineSummary.totalSets && dayRoutineSummary.totalSets > 0
                    ? 'bg-emerald-50 border-emerald-200'
                    : dayRoutineSummary.completedSetsCount > 0
                      ? 'bg-amber-50 border-amber-200'
                      : 'bg-slate-50 border-slate-200/60'
                    }`}>
                    <Ionicons
                      name={dayRoutineSummary.completedSetsCount === dayRoutineSummary.totalSets && dayRoutineSummary.totalSets > 0 ? "checkmark-circle" : "barbell-outline"}
                      size={12}
                      color={
                        dayRoutineSummary.completedSetsCount === dayRoutineSummary.totalSets && dayRoutineSummary.totalSets > 0
                          ? "#059669"
                          : dayRoutineSummary.completedSetsCount > 0
                            ? "#D97706"
                            : "#475569"
                      }
                      style={{ marginRight: 4 }}
                    />
                    <Text className={`text-[11px] font-extrabold ${dayRoutineSummary.completedSetsCount === dayRoutineSummary.totalSets && dayRoutineSummary.totalSets > 0
                      ? 'text-emerald-700'
                      : dayRoutineSummary.completedSetsCount > 0
                        ? 'text-amber-800'
                        : 'text-slate-700'
                      }`}>
                      {dayRoutineSummary.completedSetsCount}/{dayRoutineSummary.totalSets} Sets
                    </Text>
                  </View>
                </View>
              </View>

              {/* Exercises Section Header */}
              <View className="flex-row justify-between items-center mb-3 mt-1 px-1">
                <Text className="text-slate-400 text-[11px] font-black tracking-widest uppercase">
                  EXERCISES ({exercises.length})
                </Text>
                <Text className="text-slate-500 text-xs font-medium">
                  {canTrackSelectedDay
                    ? 'Tap a set to complete it'
                    : selectedDayTiming.isUpcomingDay
                      ? `Preview only · Opens ${selectedDay}`
                      : 'History locked · Read only'}
                </Text>
              </View>

              {/* Enhanced Exercise Accordion Cards */}
              {exercises.map((exercise: any, index: number) => {
                const isExpanded = expandedIndex === index;
                const plan = weeklyPlans.find((p) => (p.day || '').trim().toLowerCase() === selectedDayKey);
                const daySessions = weekSessions.filter((s) => {
                  if (!s.completedAt) return false;
                  if (s.workoutPlanId && plan?.id && s.workoutPlanId === plan.id) return true;
                  if (s.workoutPlan?.day && s.workoutPlan.day.trim().toLowerCase() === selectedDayKey) return true;
                  const sDate = new Date(s.completedAt);
                  const WEEKDAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
                  return WEEKDAY_NAMES[sDate.getDay()] === selectedDayKey;
                });
                const exName = (exercise.name || '').trim().toLowerCase();
                const totalSetsCount = exercise.setList.length;
                const targetReps = exercise.reps || 10;
                const minRepsPerSet = Math.max(1, Math.ceil(targetReps * 0.8));
                const targetTotalReps = (exercise.sets || 4) * targetReps;

                // Count sets completed in daySessions with >= 80% reps
                const setsDoneInSessions = daySessions.reduce((count, s) => {
                  const matching = (s.exercises || []).filter(
                    (e: any) =>
                      (e.exerciseName || '').trim().toLowerCase() === exName &&
                      (e.repsCompleted || 0) >= minRepsPerSet
                  );
                  return count + matching.length;
                }, 0);

                const fullRepsInSession = daySessions.some((s) =>
                  (s.exercises || []).some(
                    (e: any) =>
                      (e.exerciseName || '').trim().toLowerCase() === exName &&
                      (e.repsCompleted || 0) >= targetTotalReps * 0.8
                  )
                ) || setsDoneInSessions >= totalSetsCount;

                // Accurate check for each individual set
                const checkIsSetDone = (sIdx: number): boolean => {
                  const explicit = completedSets[`${exercise.id}-${sIdx}`];
                  if (explicit === false) return false;
                  if (explicit === true) return true;
                  if (completedSets[`${exercise.name}-${sIdx}`] === true) return true;
                  if (exercise.modelId && completedSets[`${exercise.modelId}-${sIdx}`] === true) return true;
                  if (sIdx < setsDoneInSessions) return true;
                  return fullRepsInSession;
                };

                const numCompleted = exercise.setList.filter((_: any, sIdx: number) => checkIsSetDone(sIdx)).length;
                const allSetsDone = numCompleted === totalSetsCount && totalSetsCount > 0;
                const isExerciseFinished = allSetsDone || (numCompleted === 0 && fullRepsInSession);
                const nextUncompletedIndex = exercise.setList.findIndex((_: any, sIdx: number) => !checkIsSetDone(sIdx));
                const activeSetIndex = nextUncompletedIndex !== -1 ? nextUncompletedIndex : 0;
                const details = safeGetExerciseDetail(exercise.name || exercise.id);

                return (
                  <View
                    key={exercise.id}
                    className="bg-white rounded-2xl p-4 mb-3 border border-slate-100 shadow-xs overflow-hidden"
                  >
                    {/* Top Row: Thumbnail + Full-Width Title & Specs + Expand Chevron */}
                    <View className="flex-row items-center justify-between">
                      {/* Exercise Header Clickable Area */}
                      <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => setExpandedIndex(isExpanded ? -1 : index)}
                        className="flex-row items-center flex-1 mr-3"
                      >
                        {/* High-Resolution Exercise Thumbnail with Direct Guide Tap */}
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() => openExerciseDetails(exercise)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          className="relative mr-3"
                        >
                          <View className="w-13 h-13 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                            <Image
                              source={{ uri: details.imageUrl }}
                              style={{ width: 52, height: 52 }}
                              contentFit="cover"
                              transition={200}
                            />
                          </View>

                          {/* Completion or Step Order Badge */}
                          <View
                            className={`absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full items-center justify-center border-2 border-white ${isExerciseFinished
                              ? 'bg-emerald-500'
                              : index === 0
                                ? 'bg-[#E61E4D]'
                                : 'bg-slate-900'
                              }`}
                          >
                            {isExerciseFinished ? (
                              <Ionicons name="checkmark" size={10} color="#FFFFFF" />
                            ) : (
                              <Text className="font-black text-[10px] text-white">
                                {index + 1}
                              </Text>
                            )}
                          </View>
                        </TouchableOpacity>

                        {/* Title and Specs - FULL WIDTH, UNCOMPRESSED & FLUID */}
                        <View className="flex-1 pr-1">
                          <Text className="text-slate-900 font-extrabold text-[15px] sm:text-base leading-snug">
                            {exercise.name}
                          </Text>

                          <Text className="text-slate-600 font-bold text-xs mt-0.5" numberOfLines={1}>
                            {details.primaryMuscles}
                          </Text>
                        </View>
                      </TouchableOpacity>

                      {/* Expand / Collapse Chevron Button */}
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => setExpandedIndex(isExpanded ? -1 : index)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        className="w-9 h-9 rounded-full bg-slate-50 items-center justify-center border border-slate-200/80"
                      >
                        <Ionicons
                          name={isExpanded ? 'chevron-up' : 'chevron-down'}
                          size={18}
                          color="#64748B"
                        />
                      </TouchableOpacity>
                    </View>

                    {/* Pro Telemetry Data Strip: Sets × Reps, Target Weight, Equipment, Calorie Burn, Est. Duration & Rest Timer */}
                    <View className="flex-row items-center flex-wrap gap-1.5 mt-3 pt-2.5 border-t border-slate-100">
                      {/* Sets & Reps Badge */}
                      <View className="flex-row items-center bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-1 rounded-lg">
                        <Ionicons name="repeat" size={11} color="#E61E4D" style={{ marginRight: 3.5 }} />
                        <Text className="text-[#E61E4D] font-extrabold text-[11px]">
                          {exercise.sets} sets × {exercise.reps} reps
                        </Text>
                      </View>

                      {/* Progressive Overload Reps Badge */}
                      {(isOverloadMesocycle || (exercise.notes && exercise.notes.includes('Overload'))) && (
                        <View className="flex-row items-center bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg">
                          <Ionicons name="flash" size={11} color="#D97706" style={{ marginRight: 3.5 }} />
                          <Text className="text-amber-800 font-extrabold text-[10px]">
                            ⚡ OVERLOAD ACTIVE
                          </Text>
                        </View>
                      )}

                      {/* Calorie Burn Badge */}
                      <View className="flex-row items-center bg-orange-50 border border-orange-200 px-2.5 py-1 rounded-lg">
                        <Ionicons name="flame" size={11} color="#EA580C" style={{ marginRight: 3.5 }} />
                        <Text className="text-orange-700 font-extrabold text-[11px]">
                          ~{exercise.burn?.totalKcal || 35} kcal
                        </Text>
                      </View>

                      {/* Estimated Time to Finish Badge (based on sets and rest) */}
                      <View className="flex-row items-center bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                        <Ionicons name="time-outline" size={11} color="#2563EB" style={{ marginRight: 3.5 }} />
                        <Text className="text-blue-700 font-extrabold text-[11px]">
                          ~{exercise.duration?.formattedText || '5 mins'}
                        </Text>
                      </View>

                      {/* Equipment Type Badge in the Middle */}
                      <View className="flex-row items-center bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg">
                        <Ionicons name="fitness-outline" size={11} color="#475569" style={{ marginRight: 3.5 }} />
                        <Text className="text-slate-700 font-extrabold text-[11px]">
                          {details.equipment}
                        </Text>
                      </View>

                      {/* Calibrated Target Weight Badge (when distinct from Bodyweight equipment) */}
                      {exercise.weight && exercise.weight !== 'Bodyweight' && exercise.weight.toLowerCase() !== details.equipment.toLowerCase() ? (
                        <View className="flex-row items-center bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg">
                          <Ionicons name="barbell-outline" size={12} color="#475569" style={{ marginRight: 3.5 }} />
                          <Text className="text-slate-700 font-extrabold text-[11px]">
                            {exercise.weight}
                          </Text>
                        </View>
                      ) : null}

                      {/* Rest Interval Badge */}
                      <View className="flex-row items-center bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg">
                        <Ionicons name="timer-outline" size={11} color="#64748B" style={{ marginRight: 3.5 }} />
                        <Text className="text-slate-600 font-bold text-[11px]">
                          {exercise.restSecs || 60}s rest
                        </Text>
                      </View>
                    </View>

                    {/* Segmented Set Completion Progress Strip */}
                    <View className="mt-2.5 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100">
                      <View className="flex-row items-center justify-between mb-1.5">
                        <Text className="text-slate-400 font-extrabold text-[10px] uppercase tracking-wider">
                          SET PROGRESS
                        </Text>
                        <Text className={`font-extrabold text-[11px] ${isExerciseFinished
                          ? 'text-emerald-600'
                          : numCompleted > 0
                            ? 'text-amber-600'
                            : 'text-slate-400'
                          }`}>
                          {isExerciseFinished
                            ? 'All Sets Completed ✓'
                            : `${numCompleted}/${exercise.sets} Sets Done (${Math.round((numCompleted / (exercise.sets || 1)) * 100)}%)`}
                        </Text>
                      </View>

                      {/* Segmented capsules: visual progress bar for completed sets */}
                      <View className="flex-row items-center gap-1.5">
                        {exercise.setList.map((_: any, sIdx: number) => {
                          const isDone = checkIsSetDone(sIdx);
                          return (
                            <View
                              key={sIdx}
                              className="flex-1"
                            >
                              <View
                                className={`h-2.5 rounded-full ${isDone
                                  ? 'bg-emerald-500'
                                  : 'bg-slate-200'
                                  }`}
                              />
                            </View>
                          );
                        })}
                      </View>
                    </View>

                    {/* Expanded Content: Form Tip Strip & Set Table */}
                    {isExpanded && (
                      <View className="mt-3.5 pt-3.5 border-t border-slate-100">
                        {/* Quick Form Cue Strip with Tap to Full Guide */}
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() => openExerciseDetails(exercise)}
                          className="bg-slate-50 border border-slate-200 rounded-2xl p-3 mb-3.5 flex-row items-center justify-between"
                        >
                          <View className="flex-row items-center flex-1 mr-2">
                            <View className="w-6 h-6 rounded-lg bg-rose-50 items-center justify-center mr-2">
                              <Ionicons name="sparkles" size={12} color="#E61E4D" />
                            </View>
                            <Text className="text-slate-700 font-medium text-xs flex-1" numberOfLines={1}>
                              Form Tip: <Text className="font-bold text-slate-900">{details.formCues[0]}</Text>
                            </Text>
                          </View>

                          <View className="flex-row items-center bg-white border border-slate-200 px-2.5 py-1 rounded-full">
                            <Text className="text-[#E61E4D] font-extrabold text-[11px] mr-0.5">Full Guide</Text>
                            <Ionicons name="chevron-forward" size={12} color="#E61E4D" />
                          </View>
                        </TouchableOpacity>

                        {/* Overload Coaching Note */}
                        {exercise.notes ? (
                          <View className="bg-amber-50 border border-amber-200/90 rounded-xl p-3 mb-3 flex-row items-start">
                            <Ionicons name="flash" size={14} color="#D97706" style={{ marginRight: 7, marginTop: 1 }} />
                            <Text className="text-amber-900 text-xs font-semibold flex-1 leading-4">
                              {exercise.notes}
                            </Text>
                          </View>
                        ) : null}

                        {/* Set Table Column Headers */}
                        <View className="flex-row justify-between items-center px-2 mb-2">
                          <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider w-12">
                            SET
                          </Text>
                          <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider flex-1 text-center">
                            TARGET
                          </Text>
                          <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider flex-1 text-center">
                            WEIGHT
                          </Text>
                          <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider w-12 text-right">
                            DONE
                          </Text>
                        </View>

                        {/* Set Rows with large tap targets and comfortable padding */}
                        {exercise.setList.map((set: any, sIdx: number) => {
                          const setKey = `${exercise.id}-${sIdx}`;
                          const isDone = checkIsSetDone(sIdx);

                          return (
                            <View
                              key={sIdx}
                              className={`flex-row justify-between items-center py-3 px-3 rounded-xl mb-1.5 ${isDone ? 'bg-emerald-50 border border-emerald-100' : 'bg-slate-50'
                                }`}
                            >
                              <TouchableOpacity
                                activeOpacity={canTrackSelectedDay ? 0.7 : 0.9}
                                className="flex-row items-center flex-1"
                                onPress={() => {
                                  if (!canTrackSelectedDay) {
                                    showTrackingBlockedAlert();
                                    return;
                                  }
                                  const firstUnfinishedIdx = exercise.setList.findIndex((_: any, idx: number) => !checkIsSetDone(idx));
                                  if (firstUnfinishedIdx !== -1 && firstUnfinishedIdx < sIdx) {
                                    Alert.alert(
                                      'Incomplete Preceding Set',
                                      `Please complete Set ${firstUnfinishedIdx + 1} before starting Set ${sIdx + 1}.`,
                                      [{ text: 'OK' }]
                                    );
                                    return;
                                  }
                                  launchTrackerForExercise(exercise, sIdx);
                                }}
                              >
                                <Text className="text-slate-700 font-bold text-sm w-12">
                                  {set.setNumber}
                                </Text>
                                <Text className="text-slate-900 font-extrabold text-sm flex-1 text-center">
                                  {set.target}
                                </Text>
                                <Text className="text-slate-500 font-semibold text-xs flex-1 text-center">
                                  {set.weight}
                                </Text>
                              </TouchableOpacity>

                              <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => handleSetCheckboxPress(exercise, sIdx, isDone)}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                accessibilityRole="button"
                                accessibilityLabel={isDone ? `Set ${sIdx + 1} completed via tracking` : `Set ${sIdx + 1} requires AI camera tracking`}
                                className="w-12 items-end"
                              >
                                <View
                                  className={`w-6 h-6 rounded-full items-center justify-center border ${isDone
                                    ? 'bg-emerald-500 border-emerald-500'
                                    : 'border-slate-300 bg-white'
                                    }`}
                                >
                                  {isDone && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                                </View>
                              </TouchableOpacity>
                            </View>
                          );
                        })}
                      </View>
                    )}

                    {/* Dual Action Row: Swap Exercise + Exercise Guide (Side-by-Side 50/50) */}
                    <View className="flex-row items-center gap-2 mt-3">
                      <TouchableOpacity
                        activeOpacity={isSelectedDayLocked ? 0.9 : 0.8}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: isSelectedDayLocked }}
                        onPress={() => openSwapModal(exercise)}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        className={`flex-1 py-2.5 px-3 rounded-xl flex-row items-center justify-center shadow-2xs border ${isSelectedDayLocked
                          ? 'bg-slate-100 border-slate-200'
                          : 'bg-amber-50 border-amber-200/90'
                          }`}
                      >
                        <Ionicons
                          name={isSelectedDayLocked ? 'lock-closed' : 'swap-horizontal'}
                          size={13}
                          color={isSelectedDayLocked ? '#475569' : '#D97706'}
                          style={{ marginRight: 5 }}
                        />
                        <Text className={`font-extrabold text-xs ${isSelectedDayLocked ? 'text-slate-600' : 'text-amber-800'}`}>
                          {isSelectedDayLocked ? 'Swap Locked' : 'Swap Exercise'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => openExerciseDetails(exercise)}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        className="flex-1 bg-slate-50 border border-slate-200/90 py-2.5 px-3 rounded-xl flex-row items-center justify-center shadow-2xs"
                      >
                        <Ionicons name="book-outline" size={13} color="#E61E4D" style={{ marginRight: 5 }} />
                        <Text className="text-[#E61E4D] font-extrabold text-xs">Exercise Guide</Text>
                      </TouchableOpacity>
                    </View>

                    {/* RED AI CAMERA TRACK BUTTON AT THE BOTTOM OF THE CARD (WITHIN THE CARD) */}
                    <TouchableOpacity
                      activeOpacity={canTrackSelectedDay ? 0.85 : 0.9}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: !canTrackSelectedDay }}
                      onPress={() => {
                        if (!canTrackSelectedDay) {
                          showTrackingBlockedAlert();
                          return;
                        }
                        launchTrackerForExercise(exercise, isExerciseFinished ? 0 : activeSetIndex);
                      }}
                      className={`w-full mt-2 py-3.5 px-4 rounded-xl flex-row items-center justify-center shadow-xs ${!canTrackSelectedDay
                        ? 'bg-slate-100 border border-slate-200'
                        : isExerciseFinished
                          ? 'bg-emerald-50 border border-emerald-200'
                          : 'bg-[#E61E4D]'
                        }`}
                    >
                      <Ionicons
                        name={
                          !canTrackSelectedDay
                            ? (selectedDayTiming.isUpcomingDay ? 'calendar-outline' : 'lock-closed')
                            : (isExerciseFinished ? 'checkmark-circle' : 'videocam')
                        }
                        size={16}
                        color={!canTrackSelectedDay ? '#475569' : (isExerciseFinished ? '#059669' : '#FFFFFF')}
                        style={{ marginRight: 6 }}
                      />
                      <Text
                        key={canTrackSelectedDay ? `track-${activeSetIndex}-${isExerciseFinished}` : `locked-${selectedDayKey}`}
                        style={{ flexShrink: 1 }}
                        className={`font-extrabold text-xs text-center ${!canTrackSelectedDay
                          ? 'text-slate-700'
                          : isExerciseFinished
                            ? 'text-emerald-800'
                            : 'text-white'
                          }`}
                      >
                        {!canTrackSelectedDay
                          ? trackingLockedLabel
                          : isExerciseFinished
                            ? 'All Sets Completed · Tap to Redo'
                            : `Track Set ${activeSetIndex + 1} of ${exercise.sets} with AI Camera`}
                      </Text>
                      {canTrackSelectedDay && (
                        <Ionicons
                          name="chevron-forward"
                          size={14}
                          color={isExerciseFinished ? '#059669' : '#FFFFFF'}
                          style={{ marginLeft: 4 }}
                        />
                      )}
                    </TouchableOpacity>
                  </View>
                );
              })}
            </>
          )}
        </View>
      </ScrollView>

      {/* Comprehensive Full Guide Exercise Details Modal */}
      {isDetailModalVisible && selectedDetailExercise ? (
        <ExerciseDetailModal
          visible={isDetailModalVisible}
          exercise={selectedDetailExercise}
          onClose={() => setIsDetailModalVisible(false)}
          onLaunchTracker={handleLaunchTrackerFromModal}
          canTrack={canTrackSelectedDay}
          trackingLockedLabel={trackingLockedLabel}
        />
      ) : null}

      {/* Routine & AI Controls Modal */}
      <Modal
        visible={isRoutineModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => {
          if (routineModalView !== 'menu') {
            setRoutineModalView('menu');
          } else {
            setIsRoutineModalVisible(false);
          }
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 justify-end bg-slate-950/60"
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setIsRoutineModalVisible(false)}
            className="flex-1"
          />

          <View className="bg-white rounded-t-[32px] px-6 pt-3 pb-8 max-h-[92%] shadow-2xl">
            {/* Grab Handle */}
            <View className="w-12 h-1.5 rounded-full bg-slate-200 self-center mb-3" />

            {/* View 1: Main Routine Menu */}
            {routineModalView === 'menu' && (
              <View>
                <View className="flex-row items-center justify-between mb-4">
                  <View>
                    <Text className="text-slate-900 font-black text-xl">Routine Options</Text>
                    <Text className="text-slate-400 text-xs font-medium mt-0.5">
                      Personalize schedule or protect joints
                    </Text>
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setIsRoutineModalVisible(false)}
                    className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
                  >
                    <Ionicons name="close" size={18} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <View className="gap-2.5">
                  {/* Adjust Schedule Card */}
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => {
                      setTempSelectedDays([...availableDays]);
                      setRoutineModalView('schedule');
                    }}
                    className="flex-row items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200/70"
                  >
                    <View className="flex-row items-center flex-1 mr-2">
                      <View className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-100 items-center justify-center mr-3.5">
                        <Ionicons name="calendar" size={20} color="#E61E4D" />
                      </View>
                      <View className="flex-1">
                        <Text className="text-slate-900 font-extrabold text-sm">Adjust Training Days</Text>
                        <Text className="text-slate-500 font-medium text-xs mt-0.5" numberOfLines={1}>
                          {availableDays.length > 0 ? availableDays.join(' · ') : 'Configure days'}
                        </Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                  </TouchableOpacity>

                  {/* Injuries & Joint Care Card */}
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => {
                      setTempSelectedInjuries([...userInjuries]);
                      setRoutineModalView('injuries');
                    }}
                    className="flex-row items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200/70"
                  >
                    <View className="flex-row items-center flex-1 mr-2">
                      <View className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-100 items-center justify-center mr-3.5">
                        <Ionicons name="shield-checkmark" size={20} color="#D97706" />
                      </View>
                      <View className="flex-1">
                        <Text className="text-slate-900 font-extrabold text-sm">Injuries & Joint Care</Text>
                        <Text className="text-slate-500 font-medium text-xs mt-0.5" numberOfLines={1}>
                          {userInjuries.length > 0 && !userInjuries.includes('None')
                            ? formatInjuriesText(userInjuries)
                            : 'No active injuries · Tap to adjust'}
                        </Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                  </TouchableOpacity>

                  {/* Available Equipment Card */}
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={handleOpenEquipmentManager}
                    className="flex-row items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200/70"
                  >
                    <View className="flex-row items-center flex-1 mr-2">
                      <View className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center mr-3.5">
                        <Ionicons name="barbell" size={20} color="#6366F1" />
                      </View>
                      <View className="flex-1">
                        <Text className="text-slate-900 font-extrabold text-sm">Available Equipment</Text>
                        <Text className="text-slate-500 font-medium text-xs mt-0.5" numberOfLines={1}>
                          {userEquipment.length > 0 ? userEquipment.join(', ') : 'Bodyweight only'}
                        </Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                  </TouchableOpacity>

                  {/* Regenerate AI Plan Card */}
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => {
                      setIsRoutineModalVisible(false);
                      setTimeout(() => handleRegenerate(), 200);
                    }}
                    className="flex-row items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200/70"
                  >
                    <View className="flex-row items-center flex-1 mr-2">
                      <View className="w-11 h-11 rounded-2xl bg-cyan-50 border border-cyan-100 items-center justify-center mr-3.5">
                        <Ionicons name="sparkles" size={19} color="#00A3BF" />
                      </View>
                      <View className="flex-1">
                        <Text className="text-slate-900 font-extrabold text-sm">Regenerate AI Plan</Text>
                        <Text className="text-slate-500 font-medium text-xs mt-0.5">
                          Build fresh routines tailored to your profile
                        </Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* View 2: Training Days Rescheduler */}
            {routineModalView === 'schedule' && (
              <View>
                <View className="flex-row items-center justify-between mb-2">
                  <TouchableOpacity
                    onPress={() => setRoutineModalView('menu')}
                    className="flex-row items-center py-1 pr-2"
                  >
                    <Ionicons name="chevron-back" size={18} color="#E61E4D" style={{ marginRight: 2 }} />
                    <Text className="text-[#E61E4D] font-extrabold text-xs">Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setIsRoutineModalVisible(false)}
                    className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
                  >
                    <Ionicons name="close" size={18} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <Text className="text-slate-900 font-black text-xl">Select Training Days</Text>
                <Text className="text-slate-400 text-xs font-medium mt-1 mb-3.5 leading-4">
                  Select your available workout days. Upcoming AI routines will automatically re-align to this schedule.
                </Text>

                <ScrollView className="max-h-[290px] mb-4" showsVerticalScrollIndicator={false}>
                  <View className="gap-2">
                    {WEEK_DAYS_LIST.map((item) => {
                      const isSelected = tempSelectedDays.some(d => d.toLowerCase() === item.key.toLowerCase());
                      const { isPastDay } = getDayTiming(item.key);
                      const isCompletedDay = dayCompletionStatus.completed.includes(item.key.toLowerCase());
                      const isLocked = isPastDay || isCompletedDay;

                      const handlePressDay = () => {
                        if (isLocked) {
                          try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); } catch { }
                          Alert.alert(
                            "Day Locked",
                            isCompletedDay
                              ? "Completed workouts are preserved and cannot be unselected from your schedule."
                              : "Past days cannot be modified to protect your workout history."
                          );
                          return;
                        }

                        try { Haptics.selectionAsync(); } catch { }
                        setTempSelectedDays(prev => {
                          const exists = prev.some(d => d.toLowerCase() === item.key.toLowerCase());
                          if (exists) {
                            return prev.filter(d => d.toLowerCase() !== item.key.toLowerCase());
                          } else {
                            return [...prev, item.key];
                          }
                        });
                      };

                      return (
                        <TouchableOpacity
                          key={item.key}
                          activeOpacity={isLocked ? 0.9 : 0.8}
                          onPress={handlePressDay}
                          className={`flex-row items-center justify-between p-3.5 rounded-2xl border ${isLocked
                            ? isSelected
                              ? 'bg-slate-100/90 border-slate-200'
                              : 'bg-slate-50 border-slate-200/60 opacity-60'
                            : isSelected
                              ? 'bg-rose-50/80 border-[#E61E4D]'
                              : 'bg-slate-50 border-slate-200/80'
                            }`}
                        >
                          <View className="flex-row items-center flex-1 mr-2">
                            <View
                              className={`w-6 h-6 rounded-full items-center justify-center mr-3 border ${isLocked
                                ? isSelected
                                  ? 'bg-slate-400 border-slate-400'
                                  : 'bg-slate-200 border-slate-300'
                                : isSelected
                                  ? 'bg-[#E61E4D] border-[#E61E4D]'
                                  : 'bg-white border-slate-300'
                                }`}
                            >
                              {isLocked ? (
                                <Ionicons name="lock-closed" size={11} color="#FFFFFF" />
                              ) : isSelected ? (
                                <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                              ) : null}
                            </View>

                            <View className="flex-1">
                              <Text className={`font-extrabold text-sm ${isLocked
                                ? 'text-slate-600'
                                : isSelected
                                  ? 'text-slate-900'
                                  : 'text-slate-600'
                                }`}>
                                {item.label}
                              </Text>
                              {isLocked && (
                                <Text className="text-slate-400 font-semibold text-[10px] mt-0.5">
                                  {isCompletedDay ? 'Completed routine · History protected' : 'Past day · History protected'}
                                </Text>
                              )}
                            </View>
                          </View>

                          <View className={`px-2.5 py-0.5 rounded-full flex-row items-center ${isLocked
                            ? isSelected
                              ? 'bg-slate-200/70'
                              : 'bg-slate-200/40'
                            : isSelected
                              ? 'bg-[#FFF1F2]'
                              : 'bg-slate-200/60'
                            }`}>
                            {isLocked && (
                              <Ionicons name="lock-closed" size={9} color="#64748B" style={{ marginRight: 3 }} />
                            )}
                            <Text className={`font-black text-[10px] uppercase tracking-wider ${isLocked
                              ? 'text-slate-500'
                              : isSelected
                                ? 'text-[#E61E4D]'
                                : 'text-slate-500'
                              }`}>
                              {isLocked
                                ? (isSelected ? 'LOCKED' : 'PAST REST')
                                : (isSelected ? 'TRAINING DAY' : 'REST')}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>

                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={isSavingPreferences}
                  onPress={handleSaveSchedule}
                  className="w-full bg-[#E61E4D] py-4 rounded-2xl items-center justify-center flex-row shadow-md shadow-rose-500/25"
                >
                  {isSavingPreferences ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-sharp" size={17} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text className="text-white font-black text-xs uppercase tracking-wider">
                        Save & Adapt Schedule ({tempSelectedDays.length} Days)
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* View 3: Injuries & Joint Limitations */}
            {routineModalView === 'injuries' && (
              <View>
                <View className="flex-row items-center justify-between mb-2">
                  <TouchableOpacity
                    onPress={() => setRoutineModalView('menu')}
                    className="flex-row items-center py-1 pr-2"
                  >
                    <Ionicons name="chevron-back" size={18} color="#E61E4D" style={{ marginRight: 2 }} />
                    <Text className="text-[#E61E4D] font-extrabold text-xs">Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setIsRoutineModalVisible(false)}
                    className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
                  >
                    <Ionicons name="close" size={18} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <Text className="text-slate-900 font-black text-xl">Injuries & Limitations</Text>
                <Text className="text-slate-400 text-xs font-medium mt-1 mb-3.5 leading-4">
                  Flag any painful joints or injuries. The AI will remove aggravating exercises and substitute joint-friendly movements.
                </Text>

                <ScrollView className="max-h-[340px] mb-4" showsVerticalScrollIndicator={false}>
                  <View className="gap-2">
                    {INJURY_LIST.map((item) => {
                      const isSelected = item.id === 'None'
                        ? tempSelectedInjuries.includes('None') || tempSelectedInjuries.length === 0
                        : tempSelectedInjuries.some(i => (normalizeInjury(i) || i).toLowerCase() === item.id.toLowerCase());

                      return (
                        <TouchableOpacity
                          key={item.id}
                          activeOpacity={0.8}
                          onPress={() => {
                            try { Haptics.selectionAsync(); } catch { }
                            if (item.id === 'None') {
                              setTempSelectedInjuries(['None']);
                            } else {
                              setTempSelectedInjuries(prev => {
                                const withoutNone = prev
                                  .filter(i => i !== 'None')
                                  .map(i => normalizeInjury(i) || i);
                                const exists = withoutNone.some(i => i.toLowerCase() === item.id.toLowerCase());
                                const updated = exists
                                  ? withoutNone.filter(i => i.toLowerCase() !== item.id.toLowerCase())
                                  : [...withoutNone, item.id];
                                return updated.length === 0 ? ['None'] : updated;
                              });
                            }
                          }}
                          className={`p-3.5 rounded-2xl border ${isSelected
                            ? 'bg-rose-50/80 border-[#E61E4D]'
                            : 'bg-slate-50 border-slate-200/80'
                            }`}
                        >
                          <View className="flex-row items-center justify-between">
                            <View className="flex-row items-center flex-1 mr-2">
                              <View
                                className={`w-6 h-6 rounded-full items-center justify-center mr-3 border ${isSelected ? 'bg-[#E61E4D] border-[#E61E4D]' : 'bg-white border-slate-300'
                                  }`}
                              >
                                {isSelected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                              </View>
                              <View className="flex-1">
                                <Text className={`font-extrabold text-sm ${isSelected ? 'text-slate-900' : 'text-slate-700'}`}>
                                  {item.label}
                                </Text>
                                <Text className="text-slate-500 font-medium text-xs mt-0.5 leading-4">
                                  {item.desc}
                                </Text>
                              </View>
                            </View>

                            {isSelected && item.id !== 'None' && (
                              <View className="bg-[#FFF1F2] px-2 py-0.5 rounded-md border border-[#FECDD3]">
                                <Text className="text-[#E61E4D] font-extrabold text-[10px]">PROTECTED</Text>
                              </View>
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>

                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={isSavingPreferences}
                  onPress={handleSaveInjuries}
                  className="w-full bg-[#E61E4D] py-4 rounded-2xl items-center justify-center flex-row shadow-md shadow-rose-500/25"
                >
                  {isSavingPreferences ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="shield-checkmark" size={17} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text className="text-white font-black text-xs uppercase tracking-wider">
                        Save & Adapt AI Protection
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* View 4: Available Equipment Manager */}
            {routineModalView === 'equipment' && (
              <View>
                <View className="flex-row items-center justify-between mb-2">
                  <TouchableOpacity
                    onPress={() => setRoutineModalView('menu')}
                    className="flex-row items-center py-1 pr-2"
                  >
                    <Ionicons name="chevron-back" size={18} color="#E61E4D" style={{ marginRight: 2 }} />
                    <Text className="text-[#E61E4D] font-extrabold text-xs">Back</Text>
                  </TouchableOpacity>

                  <View className="flex-row items-center gap-2">
                    {/* Unit Switcher */}
                    <View className="flex-row bg-slate-100 rounded-full p-0.5 border border-slate-200">
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                          try { Haptics.selectionAsync(); } catch { }
                          setEquipWeightUnit('kg');
                        }}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 4,
                          borderRadius: 999,
                          backgroundColor: equipWeightUnit === 'kg' ? '#E61E4D' : 'transparent',
                        }}
                      >
                        <Text style={{ color: equipWeightUnit === 'kg' ? '#FFFFFF' : '#64748B' }} className="font-black text-[10px]">
                          KG
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                          try { Haptics.selectionAsync(); } catch { }
                          setEquipWeightUnit('lbs');
                        }}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 4,
                          borderRadius: 999,
                          backgroundColor: equipWeightUnit === 'lbs' ? '#E61E4D' : 'transparent',
                        }}
                      >
                        <Text style={{ color: equipWeightUnit === 'lbs' ? '#FFFFFF' : '#64748B' }} className="font-black text-[10px]">
                          LBS
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                      onPress={() => setIsRoutineModalVisible(false)}
                      className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
                    >
                      <Ionicons name="close" size={18} color="#64748B" />
                    </TouchableOpacity>
                  </View>
                </View>

                <Text className="text-slate-900 font-black text-xl">Available Equipment</Text>
                <Text className="text-slate-400 text-xs font-medium mt-1 mb-3 leading-4">
                  Select your available gear and weights. Remaining days this week will automatically adapt to your equipment.
                </Text>

                <ScrollView
                  style={{ maxHeight: 370 }}
                  showsVerticalScrollIndicator={true}
                  keyboardShouldPersistTaps="handled"
                >
                  <View className="gap-2.5 pb-2">
                    {EQUIPMENT_LIST.map((item) => {
                      const isSelected = tempSelectedEquipment.some(
                        (e) => e.toLowerCase().includes(item.id.toLowerCase())
                      );

                      return (
                        <View
                          key={item.id}
                          className={`p-3.5 rounded-2xl border ${isSelected
                            ? 'bg-rose-50/70 border-[#E61E4D]'
                            : 'bg-slate-50 border-slate-200/80'
                            }`}
                        >
                          <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => {
                              try { Haptics.selectionAsync(); } catch { }
                              setTempSelectedEquipment((prev) => {
                                const exists = prev.some((e) => e.toLowerCase().includes(item.id.toLowerCase()));
                                if (item.id === 'Bodyweight only') {
                                  if (exists) {
                                    const others = prev.filter((e) => !e.toLowerCase().includes('bodyweight'));
                                    return others.length > 0 ? others : ['Bodyweight only'];
                                  } else {
                                    return [...prev, 'Bodyweight only'];
                                  }
                                } else {
                                  if (exists) {
                                    const next = prev.filter((e) => !e.toLowerCase().includes(item.id.toLowerCase()));
                                    return next.length === 0 ? ['Bodyweight only'] : next;
                                  } else {
                                    const withoutOnlyBodyweight = prev.filter((e) => e.toLowerCase() !== 'bodyweight only');
                                    return [...withoutOnlyBodyweight, item.id];
                                  }
                                }
                              });
                            }}
                            className="flex-row items-center justify-between"
                          >
                            <View className="flex-row items-center flex-1 mr-2">
                              <View
                                className={`w-6 h-6 rounded-full items-center justify-center mr-3 border ${isSelected ? 'bg-[#E61E4D] border-[#E61E4D]' : 'bg-white border-slate-300'
                                  }`}
                              >
                                {isSelected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                              </View>
                              <View className="flex-1">
                                <Text className={`font-extrabold text-sm ${isSelected ? 'text-slate-900' : 'text-slate-700'}`}>
                                  {item.label}
                                </Text>
                                <Text className="text-slate-500 font-medium text-xs mt-0.5 leading-4">
                                  {item.desc}
                                </Text>
                              </View>
                            </View>

                            {isSelected && (
                              <View className="bg-[#FFF1F2] px-2 py-0.5 rounded-md border border-[#FECDD3] shrink-0">
                                <Text className="text-[#E61E4D] font-extrabold text-[10px]">SELECTED</Text>
                              </View>
                            )}
                          </TouchableOpacity>

                          {/* Dumbbells Weight Grid */}
                          {item.id === 'Dumbbells' && isSelected && (
                            <View className="mt-3 pt-3 border-t border-rose-200/70">
                              <View className="flex-row items-center justify-between mb-1">
                                <Text className="text-slate-900 font-extrabold text-xs">
                                  Dumbbell Pairs ({equipWeightUnit.toUpperCase()})
                                </Text>
                                {selectedDumbbells.length > 0 && (
                                  <Text className="text-[#E61E4D] font-extrabold text-[10px]">
                                    {selectedDumbbells.length} sizes picked
                                  </Text>
                                )}
                              </View>
                              <Text className="text-slate-400 text-[10px] font-medium mb-2.5">
                                Tap weights you currently own
                              </Text>
                              <View className="flex-row flex-wrap">
                                {(equipWeightUnit === 'kg' ? DUMBBELL_SIZES_KG : DUMBBELL_SIZES_LBS).map((w) => {
                                  const sel = selectedDumbbells.includes(w);
                                  return (
                                    <TouchableOpacity
                                      key={w}
                                      activeOpacity={0.75}
                                      onPress={() => toggleDumbbellWeight(w)}
                                      style={{
                                        backgroundColor: sel ? '#0F172A' : '#FFFFFF',
                                        borderColor: sel ? '#0F172A' : '#CBD5E1',
                                      }}
                                      className="mr-2 mb-2 w-11 h-11 rounded-full items-center justify-center border-2 shadow-xs"
                                    >
                                      <Text
                                        style={{ color: sel ? '#FFFFFF' : '#334155' }}
                                        className="font-black text-xs"
                                      >
                                        {w}
                                      </Text>
                                    </TouchableOpacity>
                                  );
                                })}
                              </View>
                            </View>
                          )}

                          {/* Kettlebells Weight Grid */}
                          {item.id === 'Kettlebells' && isSelected && (
                            <View className="mt-3 pt-3 border-t border-rose-200/70">
                              <View className="flex-row items-center justify-between mb-1">
                                <Text className="text-slate-900 font-extrabold text-xs">
                                  Kettlebell Sizes ({equipWeightUnit.toUpperCase()})
                                </Text>
                                {selectedKettlebells.length > 0 && (
                                  <Text className="text-[#E61E4D] font-extrabold text-[10px]">
                                    {selectedKettlebells.length} sizes picked
                                  </Text>
                                )}
                              </View>
                              <Text className="text-slate-400 text-[10px] font-medium mb-2.5">
                                Tap sizes you currently own
                              </Text>
                              <View className="flex-row flex-wrap">
                                {(equipWeightUnit === 'kg' ? KETTLEBELL_SIZES_KG : KETTLEBELL_SIZES_LBS).map((w) => {
                                  const sel = selectedKettlebells.includes(w);
                                  return (
                                    <TouchableOpacity
                                      key={w}
                                      activeOpacity={0.75}
                                      onPress={() => toggleKettlebellWeight(w)}
                                      style={{
                                        backgroundColor: sel ? '#0F172A' : '#FFFFFF',
                                        borderColor: sel ? '#0F172A' : '#CBD5E1',
                                      }}
                                      className="mr-2 mb-2 w-11 h-11 rounded-full items-center justify-center border-2 shadow-xs"
                                    >
                                      <Text
                                        style={{ color: sel ? '#FFFFFF' : '#334155' }}
                                        className="font-black text-xs"
                                      >
                                        {w}
                                      </Text>
                                    </TouchableOpacity>
                                  );
                                })}
                              </View>
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>

                {/* Docked Save Button */}
                <View style={{ paddingTop: 10 }}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={isSavingPreferences}
                    onPress={handleSaveEquipment}
                    className="w-full bg-[#E61E4D] py-4 rounded-2xl items-center justify-center flex-row shadow-md shadow-rose-500/25"
                  >
                    {isSavingPreferences ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="sparkles" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                        <Text className="text-white font-black text-xs uppercase tracking-wider">
                          Save & Update Remaining Days
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* 1-Tap Exercise Swapper Modal */}
      <Modal
        visible={isSwapModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsSwapModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 justify-end bg-slate-950/60"
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setIsSwapModalVisible(false)}
            className="flex-1"
          />

          <View className="bg-white rounded-t-[32px] px-6 pt-3 pb-9 max-h-[85%] shadow-2xl">
            {/* Grab Handle */}
            <View className="w-12 h-1.5 rounded-full bg-slate-200 self-center mb-3" />

            {/* Modal Header */}
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-1 mr-3">
                <Text className="text-slate-900 font-black text-xl">Swap Exercise</Text>
                <Text className="text-slate-500 text-xs font-medium mt-0.5">
                  {swapMeta?.currentMuscleLabel
                    ? `Same target: ${swapMeta.currentMuscleLabel}${swapMeta.somatotypeLabel ? ` · ${swapMeta.somatotypeLabel} profile` : ''} · Joint-safe`
                    : 'Select a joint-safe, equipment-matched alternative'}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setIsSwapModalVisible(false)}
                className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
              >
                <Ionicons name="close" size={18} color="#475569" />
              </TouchableOpacity>
            </View>

            {/* Current Exercise Banner */}
            {selectedExerciseForSwap && (
              <View className="bg-slate-50 border border-slate-200/90 rounded-2xl p-3.5 mb-3.5 flex-row items-center justify-between">
                <View className="flex-row items-center flex-1 mr-2">
                  <View className="w-11 h-11 rounded-xl bg-slate-200 items-center justify-center mr-3 overflow-hidden">
                    <Image
                      source={{ uri: safeGetExerciseDetail(selectedExerciseForSwap.name).imageUrl }}
                      style={{ width: 44, height: 44 }}
                      contentFit="cover"
                    />
                  </View>
                  <View className="flex-1 pr-1">
                    <Text className="text-slate-500 font-bold text-[10px] uppercase tracking-wider">
                      Replacing Current Exercise
                    </Text>
                    <Text className="text-slate-900 font-extrabold text-sm sm:text-base leading-snug">
                      {selectedExerciseForSwap.name}
                    </Text>
                    <Text className="text-slate-600 font-medium text-xs mt-0.5">
                      {selectedExerciseForSwap.sets} sets × {selectedExerciseForSwap.reps || 10} reps
                      {swapMeta?.currentMuscleLabel ? ` · ${swapMeta.currentMuscleLabel}` : ''}
                    </Text>
                  </View>
                </View>
                <View className="bg-slate-200/80 px-2.5 py-1 rounded-full self-start mt-1">
                  <Text className="text-slate-700 font-bold text-[10px]">CURRENT</Text>
                </View>
              </View>
            )}

            {/* Option B Labeled Fallback Notice (shown only when 0 strict same-muscle options exist) */}
            {!isLoadingAlternatives && swapAlternatives.length > 0 && swapMeta && !swapMeta.hasStrictMatches && (
              <View className="bg-amber-50 border border-amber-200 rounded-2xl p-3 mb-3 flex-row items-start">
                <Ionicons name="information-circle" size={16} color="#B45309" style={{ marginRight: 8, marginTop: 1 }} />
                <View className="flex-1">
                  <Text className="text-amber-900 font-extrabold text-xs">
                    No joint-safe {swapMeta.currentMuscleLabel} swaps available
                  </Text>
                  <Text className="text-amber-900 font-medium text-[11px] mt-0.5 leading-4">
                    Filtered by your current equipment and injuries. Showing safe related muscles instead.
                  </Text>
                </View>
              </View>
            )}

            {/* Alternatives List */}
            <Text className="text-slate-500 text-[11px] font-black uppercase tracking-wider mb-2">
              {!isLoadingAlternatives && swapMeta && !swapMeta.hasStrictMatches && swapAlternatives.length > 0
                ? 'RELATED SAFE ALTERNATIVES'
                : swapMeta?.currentMuscleLabel
                  ? `RECOMMENDED ${swapMeta.currentMuscleLabel.toUpperCase()} ALTERNATIVES`
                  : 'RECOMMENDED ALTERNATIVES'}
            </Text>

            {isLoadingAlternatives ? (
              <View className="py-12 items-center justify-center">
                <ActivityIndicator size="large" color="#E61E4D" />
                <Text className="text-slate-600 font-bold text-xs mt-3">
                  Matching target muscle, equipment & injury safety...
                </Text>
              </View>
            ) : swapLoadError ? (
              <View className="py-8 items-center justify-center bg-rose-50 rounded-2xl border border-rose-200 p-4 mb-4">
                <Ionicons name="cloud-offline" size={28} color="#BE123C" />
                <Text className="text-slate-900 font-extrabold text-sm mt-2 text-center">
                  Database Catalog Unavailable
                </Text>
                <Text className="text-slate-700 font-medium text-xs text-center mt-1 leading-4">
                  {swapLoadError}
                </Text>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => selectedExerciseForSwap && openSwapModal(selectedExerciseForSwap)}
                  className="mt-3 bg-slate-900 px-4 py-2 rounded-xl flex-row items-center"
                >
                  <Ionicons name="refresh" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text className="text-white font-bold text-xs">Retry</Text>
                </TouchableOpacity>
              </View>
            ) : swapAlternatives.length === 0 ? (
              <View className="py-10 items-center justify-center bg-slate-50 rounded-2xl border border-slate-200/70 p-4 mb-4">
                <Ionicons name="shield-checkmark" size={28} color="#475569" />
                <Text className="text-slate-800 font-extrabold text-sm mt-2 text-center">
                  No Joint-Safe {swapMeta?.currentMuscleLabel || ''} Alternatives Found
                </Text>
                <Text className="text-slate-600 font-medium text-xs text-center mt-1 leading-4">
                  Every other movement is filtered out by your active injuries or available equipment.
                </Text>
              </View>
            ) : (
              <ScrollView className="max-h-[340px] mb-4" showsVerticalScrollIndicator={false}>
                <View className="gap-2.5">
                  {swapAlternatives.map((alt, idx) => {
                    const detail = safeGetExerciseDetail(alt.name);
                    const isSynergy = alt.matchType === 'synergy_fallback';
                    return (
                      <TouchableOpacity
                        key={idx}
                        activeOpacity={0.8}
                        disabled={isSwappingExercise}
                        onPress={() => handleSelectSwap(alt)}
                        className="bg-white p-3.5 rounded-2xl border border-slate-200/80 flex-row items-center justify-between shadow-sm"
                      >
                        <View className="flex-row items-center flex-1 mr-2.5">
                          <View className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 items-center justify-center mr-3 overflow-hidden">
                            <Image
                              source={{ uri: alt.imageUrl || detail.imageUrl }}
                              style={{ width: 48, height: 48 }}
                              contentFit="cover"
                            />
                          </View>
                          <View className="flex-1 pr-1">
                            <Text className="text-slate-900 font-extrabold text-sm sm:text-base leading-snug">
                              {alt.name}
                            </Text>
                            <Text className="text-slate-600 font-medium text-xs mt-0.5" numberOfLines={1}>
                              {alt.equipment} · {alt.primaryMuscles}
                            </Text>
                            <View className="flex-row items-center gap-1.5 mt-1.5 flex-wrap">
                              <View
                                className={`px-2 py-0.5 rounded-md border ${isSynergy
                                  ? 'bg-amber-50 border-amber-200'
                                  : 'bg-emerald-50 border-emerald-200'
                                  }`}
                              >
                                <Text
                                  className={`font-bold text-[10px] ${isSynergy ? 'text-amber-900' : 'text-emerald-800'
                                    }`}
                                >
                                  {isSynergy
                                    ? `Related · ${alt.muscleGroupLabel}`
                                    : `Same Target · ${alt.muscleGroupLabel}`}
                                </Text>
                              </View>
                              <View className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                                <Text className="text-slate-700 font-bold text-[10px]">
                                  {alt.reason}
                                </Text>
                              </View>
                              {alt.profileFit && (
                                <View className="bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                                  <Text className="text-indigo-900 font-bold text-[10px]">
                                    {alt.profileFit}
                                  </Text>
                                </View>
                              )}
                              {alt.targetWeight && alt.targetWeight !== 'Bodyweight' && (
                                <View className="bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-md">
                                  <Text className="text-slate-700 font-bold text-[10px]">
                                    {alt.targetWeight}
                                  </Text>
                                </View>
                              )}
                            </View>
                          </View>
                        </View>

                        <View className="bg-[#B45309] px-3 py-2 rounded-xl flex-row items-center">
                          <Ionicons name="swap-horizontal" size={13} color="#FFFFFF" style={{ marginRight: 3 }} />
                          <Text className="text-white font-black text-xs">SWAP</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            )}

            {/* Cancel Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setIsSwapModalVisible(false)}
              className="w-full bg-slate-100 py-3.5 rounded-2xl items-center justify-center mt-1"
            >
              <Text className="text-slate-700 font-extrabold text-xs uppercase tracking-wider">
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
