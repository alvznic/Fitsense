import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import {
  CreditCard,
  CheckCircle2,
  Clock,
  Sparkles,
  LogOut,
  Dumbbell,
  Calendar,
  RefreshCw,
  AlertCircle,
  Check,
  TrendingUp,
  Flame,
  Award,
  Activity,
  ChevronDown,
  ChevronUp,
  Search,
  Filter,
  X,
  Maximize2,
  Layers,
  Eye,
  ArrowUpRight,
  User,
  Home,
  Menu,
  Lock,
  Loader2,
  RotateCcw,
  Ban,
  Receipt,
} from 'lucide-react';
import { cn } from '../utils/cn';
import logoImage from '../assets/logo-fitsense-light.png';
import {
  estimateCompletedBurn,
  estimateCompletedDuration,
  formatDuration,
  formatExecutedDate,
  formatExecutedTime,
  getLocalDateString,
} from '../utils/exerciseCalorie';
import { RefundPolicyModal } from '../components/RefundPolicyModal';

export interface ExercisePerformanceTelemetry {
  name: string;
  reps: number;
  targetReps: number;
  sets: number;
  accuracy: number;
  jointTracked: string;
  feedbackCue: string;
  status: 'Mastered' | 'Proficient' | 'Needs Focus';
}

export interface CompletedSessionLog {
  id: number;
  title: string;
  completedAt: string;
  durationMins: number;
  energyKcal: number;
  avgAccuracy: number;
  exercises: ExercisePerformanceTelemetry[];
}

const DEFAULT_PERFORMANCE_SESSIONS: CompletedSessionLog[] = [
  {
    id: 101,
    title: 'Full Body Hypertrophy Drive',
    completedAt: 'Today, 9:15 AM',
    durationMins: 24,
    energyKcal: 260,
    avgAccuracy: 94,
    exercises: [
      {
        name: 'Dumbbell Shoulder Press',
        reps: 12,
        targetReps: 12,
        sets: 4,
        accuracy: 95,
        jointTracked: 'Shoulder-Elbow-Wrist vertical path',
        feedbackCue: 'Clean vertical path and full elbow lockout maintained without arching.',
        status: 'Mastered',
      },
      {
        name: 'Dumbbell Lateral Raises',
        reps: 15,
        targetReps: 15,
        sets: 3,
        accuracy: 88,
        jointTracked: 'Arm abduction (15° – 88°)',
        feedbackCue: 'Keep arms mostly straight and avoid torso momentum at peak elevation.',
        status: 'Proficient',
      },
      {
        name: 'Bodyweight Squats',
        reps: 15,
        targetReps: 15,
        sets: 4,
        accuracy: 96,
        jointTracked: 'Hip-Knee-Ankle hinge (75° – 170°)',
        feedbackCue: 'Deep hip hinge breaking parallel, knees tracking cleanly over toes.',
        status: 'Mastered',
      },
    ],
  },
  {
    id: 102,
    title: 'Upper Body Power & Posture',
    completedAt: 'Nov 2, 2026, 6:30 PM',
    durationMins: 22,
    energyKcal: 235,
    avgAccuracy: 89,
    exercises: [
      {
        name: 'Bodyweight Push-Ups',
        reps: 12,
        targetReps: 12,
        sets: 4,
        accuracy: 90,
        jointTracked: 'Shoulder-Elbow alignment (80° – 170°)',
        feedbackCue: 'Solid plank alignment. Prevent lower-back sag on final repetitions.',
        status: 'Mastered',
      },
      {
        name: 'Dumbbell Bicep Curls',
        reps: 12,
        targetReps: 12,
        sets: 3,
        accuracy: 85,
        jointTracked: 'Elbow flexion (40° – 165°)',
        feedbackCue: 'Keep elbows pinned to your sides during concentric phase.',
        status: 'Proficient',
      },
      {
        name: 'Plank Core Hold',
        reps: 45,
        targetReps: 45,
        sets: 3,
        accuracy: 92,
        jointTracked: 'Spine-Pelvis alignment',
        feedbackCue: 'Strong core brace and level hips maintained throughout time.',
        status: 'Mastered',
      },
    ],
  },
  {
    id: 103,
    title: 'Lower Body & Core Conditioning',
    completedAt: 'Oct 31, 2026, 8:00 AM',
    durationMins: 20,
    energyKcal: 215,
    avgAccuracy: 92,
    exercises: [
      {
        name: 'Bodyweight Squats',
        reps: 15,
        targetReps: 15,
        sets: 4,
        accuracy: 94,
        jointTracked: 'Hip-Knee hinge (75° – 170°)',
        feedbackCue: 'Excellent depth and upright chest posture verified by AI vision.',
        status: 'Mastered',
      },
      {
        name: 'Bodyweight Forward Lunges',
        reps: 12,
        targetReps: 12,
        sets: 3,
        accuracy: 87,
        jointTracked: 'Knee tracking alignment',
        feedbackCue: 'Keep front knee stacked directly over ankle on forward step.',
        status: 'Proficient',
      },
      {
        name: 'Bodyweight Crunches',
        reps: 20,
        targetReps: 20,
        sets: 3,
        accuracy: 93,
        jointTracked: 'Thoracic flexion range',
        feedbackCue: 'Smooth controlled contraction without straining neck posture.',
        status: 'Mastered',
      },
    ],
  },
  {
    id: 104,
    title: 'Shoulder & Arm Endurance Circuit',
    completedAt: 'Oct 29, 2026, 5:45 PM',
    durationMins: 25,
    energyKcal: 275,
    avgAccuracy: 87,
    exercises: [
      {
        name: 'Dumbbell Shoulder Press',
        reps: 10,
        targetReps: 12,
        sets: 4,
        accuracy: 89,
        jointTracked: 'Shoulder-Elbow alignment',
        feedbackCue: 'Press straight overhead and maintain steady tempo on descent.',
        status: 'Proficient',
      },
      {
        name: 'Dumbbell Lateral Raises',
        reps: 12,
        targetReps: 15,
        sets: 3,
        accuracy: 84,
        jointTracked: 'Torso-Arm Abduction',
        feedbackCue: 'Control the weights; stop using torso sway to lift dumbbells.',
        status: 'Proficient',
      },
      {
        name: 'Bodyweight Push-Ups',
        reps: 12,
        targetReps: 12,
        sets: 3,
        accuracy: 88,
        jointTracked: 'Shoulder-Elbow (80° – 170°)',
        feedbackCue: 'Keep elbows at a 45-degree angle relative to torso.',
        status: 'Proficient',
      },
    ],
  },
];

interface CustomerExerciseTelemetry {
  id: number;
  workoutExerciseId?: number | null;
  exerciseName: string;
  repsCompleted: number;
  accuracyScore: number;
  sets?: number;
  targetSets?: number | null;
  targetReps?: number | string | null;
  durationSecs?: number | null;
  createdAt?: string;
}

interface CustomerPrescribedExercise {
  id?: number;
  name: string;
  sets?: number;
  reps?: number | null;
  targetWeight?: string | null;
  executed?: boolean;
  isFullyCompleted?: boolean;
  setsCompleted?: number;
  completedKcal?: number;
  totalPrescribedKcal?: number;
  completedDurationMinutes?: number;
  completedDurationSeconds?: number;
  totalPrescribedDurationMinutes?: number;
}

interface CustomerActivityRow {
  id: number;
  customerId?: number;
  user: string;
  email: string;
  fitnessLevel: string;
  goal: string;
  workout: string;
  plan: string;
  workoutPlanId?: number | null;
  scheduledDay?: string | null;
  programName: string;
  status: 'Completed';
  accuracy: number;
  durationMins: number;
  durationSecs?: number;
  energyKcal: number;
  rawDate?: string;
  date: string;
  time: string;
  completedAt: string;
  prescribedCount: number;
  completedCount: number;
  complianceRate: number;
  prescribedExercises: CustomerPrescribedExercise[];
  exercises: CustomerExerciseTelemetry[];
}

interface CustomerDayPerformance {
  day: string;
  dayIndex: number;
  planName: string;
  programName: string;
  isScheduled: boolean;
  sessionsCount: number;
  completedSetsCount: number;
  totalPrescribedSetsCount: number;
  completedExercisesCount: number;
  totalPrescribedExercisesCount: number;
  lastCompletedDate: string;
  averageAccuracy: number;
  complianceRate: number;
  weekRange: string;
  totalDurationMins: number;
  totalDurationSecs?: number;
  totalEnergyKcal: number;
  exercisesDone: Array<{
    name: string;
    sets: number;
    reps: number;
    isTargetReached?: boolean;
    avgAccuracy: number;
    lastPerformedDate?: string;
    completedKcal?: number;
    totalPrescribedKcal?: number;
    completedDurationMinutes?: number;
    completedDurationSeconds?: number;
    totalPrescribedDurationMinutes?: number;
  }>;
  prescribedExercises: CustomerPrescribedExercise[];
  sessions: Array<{
    id: number;
    date: string;
    accuracy: number;
    durationMins: number;
    durationSecs?: number;
    energyKcal: number;
    workoutTitle: string;
    rawSession: CustomerActivityRow;
    exercises: CustomerExerciseTelemetry[];
  }>;
}

interface CustomerWeeklyCard {
  id: string;
  name: string;
  athleteName: string;
  goal: string;
  fitnessLevel: string;
  weekRange: string;
  status: 'Active' | 'Completed';
  totalDays: number;
  scheduledCount: number;
  activeSessionsCount: number;
  totalCompletedSets: number;
  totalPrescribedSets: number;
  totalCompletedExercises: number;
  totalPrescribedExercises: number;
  averageAccuracy: number;
  totalDurationMins: number;
  totalDurationSecs?: number;
  totalEnergyKcal: number;
  days: CustomerDayPerformance[];
}

function formatShortMonthDay(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getWeekBounds(d: Date): { startMonday: Date; endSunday: Date; weekKey: string; weekLabel: string } {
  const date = new Date(d);
  if (isNaN(date.getTime())) {
    return getWeekBounds(new Date());
  }
  const day = date.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  const year = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, '0');
  const dayNum = String(monday.getDate()).padStart(2, '0');
  const weekKey = `${year}-${m}-${dayNum}`;
  const weekLabel = `${formatShortMonthDay(monday)} - ${formatShortMonthDay(sunday)}`;
  return { startMonday: monday, endSunday: sunday, weekKey, weekLabel };
}

function getWeekRange(dates: string[]): string {
  const timestamps = (dates || [])
    .map((d) => new Date(d).getTime())
    .filter((t) => !isNaN(t));

  if (timestamps.length === 0) {
    return getWeekBounds(new Date()).weekLabel;
  }

  const minDate = new Date(Math.min(...timestamps));
  const maxDate = new Date(Math.max(...timestamps));

  const minDay = minDate.getDay();
  const minDiff = minDay === 0 ? -6 : 1 - minDay;
  const startMonday = new Date(minDate);
  startMonday.setDate(minDate.getDate() + minDiff);

  const maxDay = maxDate.getDay();
  const maxDiff = maxDay === 0 ? 0 : 7 - maxDay;
  const endSunday = new Date(maxDate);
  endSunday.setDate(maxDate.getDate() + maxDiff);

  return `${formatShortMonthDay(startMonday)} - ${formatShortMonthDay(endSunday)}`;
}

interface MovementFeedback {
  mastered: string;
  proficient: string;
  needsFocus: string;
}

const MOVEMENT_BIOMECHANICS_MAP: Record<string, MovementFeedback> = {
  'dumbbell lateral raises': {
    mastered: 'Good form! Keep it up! Zero movement violations detected by camera.',
    proficient: 'Keep your arms mostly straight and do not lift higher than your shoulders.',
    needsFocus: 'Stop swinging your body! Stand straight, keep arms mostly straight, and lift to shoulder level.',
  },
  'lateral raises': {
    mastered: 'Good form! Keep it up! Zero movement violations detected by camera.',
    proficient: 'Keep your arms mostly straight and do not lift higher than your shoulders.',
    needsFocus: 'Stop swinging your body! Stand straight, keep arms mostly straight, and lift to shoulder level.',
  },
  'dumbbell bicep curls': {
    mastered: 'Good form! Keep it up! Strict form and full extension maintained.',
    proficient: 'Keep your elbows pinned to your sides and curl all the way up.',
    needsFocus: 'Stop swinging your body! Keep elbows pinned to your sides and curl with strict form.',
  },
  'bicep curls': {
    mastered: 'Good form! Keep it up! Strict form and full extension maintained.',
    proficient: 'Keep your elbows pinned to your sides and curl all the way up.',
    needsFocus: 'Stop swinging your body! Keep elbows pinned to your sides and curl with strict form.',
  },
  'bodyweight squats': {
    mastered: 'Great form! Keep it up! Deep hip hinge and knee tracking maintained.',
    proficient: 'Keep your chest up and push your knees out throughout each rep.',
    needsFocus: 'Squat deeper to break parallel, push your knees out, and keep chest up.',
  },
  'squats': {
    mastered: 'Great form! Keep it up! Deep hip hinge and knee tracking maintained.',
    proficient: 'Keep your chest up and push your knees out throughout each rep.',
    needsFocus: 'Squat deeper to break parallel, push your knees out, and keep chest up.',
  },
  'dumbbell shoulder press': {
    mastered: 'Good form! Keep it up! Clean vertical path and shoulder stability maintained.',
    proficient: 'Good form. Press straight overhead and control the lowering phase.',
    needsFocus: 'Form breakdown detected. Stand straight, keep core braced, and press with control.',
  },
  'bodyweight push-ups': {
    mastered: 'Good form! Keep it up! Full range of motion and neutral spine maintained.',
    proficient: 'Good form. Keep core tight and avoid lower-back sagging at lockout.',
    needsFocus: 'Form breakdown detected. Maintain strict plank alignment and control your descent.',
  },
};

function getMovementProgressionCue(exerciseName: string, status: 'Mastered' | 'Proficient' | 'Needs Focus'): string {
  const key = exerciseName.toLowerCase().trim();
  const found = MOVEMENT_BIOMECHANICS_MAP[key];

  if (found) {
    if (status === 'Mastered') return found.mastered;
    if (status === 'Proficient') return found.proficient;
    return found.needsFocus;
  }

  if (status === 'Mastered') {
    return 'Good form! Keep it up! Zero major movement violations detected.';
  }
  if (status === 'Proficient') {
    return 'Consistent execution detected. Maintain strict control on every repetition.';
  }
  return 'Form breakdown detected under fatigue. Maintain strict posture and controlled repetitions.';
}

function resolveProgramName(rawName?: string, goal = '', dayCount = 3): string {
  if (
    rawName &&
    !rawName.toLowerCase().includes("'s weekly program") &&
    !rawName.toLowerCase().includes('weekly program')
  ) {
    return rawName;
  }
  const g = (goal || '').toLowerCase();
  if (g.includes('muscle') || g.includes('hypertrophy') || g.includes('build') || g.includes('bulk')) {
    return dayCount >= 4 ? 'Full-Body Strength & Conditioning Split' : 'Full-Body Muscle Growth';
  }
  if (g.includes('strength')) {
    return dayCount >= 4 ? 'Full-Body Strength & Conditioning Split' : 'Foundational Strength Split';
  }
  if (g.includes('fat') || g.includes('weight') || g.includes('lose')) {
    return 'Metabolic Fat-Loss & Core Split';
  }
  if (g.includes('endurance') || g.includes('stamina')) {
    return 'Functional Athletic Conditioning';
  }
  return 'Full-Body Strength & Conditioning Split';
}

interface CustomerPortalProps {
  user: any;
  token: string;
  onLogout: () => void;
  onNavigateToLanding?: (sectionId?: string) => void;
}

export const CustomerPortal: React.FC<CustomerPortalProps> = ({
  user,
  token,
  onLogout,
  onNavigateToLanding,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'performance'>('performance');
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleLandingNavigate = (sectionId: string = 'home') => {
    setIsMobileNavOpen(false);
    setIsProfileMenuOpen(false);
    if (onNavigateToLanding) {
      onNavigateToLanding(sectionId);
    } else {
      window.location.hash = sectionId;
    }
  };
  const [profile, setProfile] = useState<any>(null);
  const [subscription, setSubscription] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [paymentSuccessNotice, setPaymentSuccessNotice] = useState<string | null>(null);

  const [perfSubTab, setPerfSubTab] = useState<'progress' | 'stream'>('progress');
  const [perfRows, setPerfRows] = useState<CustomerActivityRow[]>([]);
  const [perfPlans, setPerfPlans] = useState<any[]>([]);
  const [perfLoading, setPerfLoading] = useState(false);
  const [perfError, setPerfError] = useState<string | null>(null);
  const [expandedWeeklyCardId, setExpandedWeeklyCardId] = useState<string | null>(null);
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>('all');
  const [selectedSession, setSelectedSession] = useState<CustomerActivityRow | null>(null);
  const [streamSearch, setStreamSearch] = useState('');
  const [streamFilterDay, setStreamFilterDay] = useState('All');
  const [streamFilterAccuracy, setStreamFilterAccuracy] = useState('All');
  const [streamFilterDate, setStreamFilterDate] = useState('');

  const apiBaseUrl =
    import.meta.env.VITE_API_URL ||
    'https://api.178.128.124.121.sslip.io';

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [selectedUpgradePlan, setSelectedUpgradePlan] = useState<'MONTHLY' | 'YEARLY'>('YEARLY');

  // Subscription cancellation & refund modals
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('Too expensive');
  const [cancelCustomNote, setCancelCustomNote] = useState('');
  const [cancelImmediately, setCancelImmediately] = useState(true);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundReason, setRefundReason] = useState<'requested_by_customer' | 'duplicate' | 'fraudulent' | 'others'>('requested_by_customer');
  const [refundNotes, setRefundNotes] = useState('');
  const [refundLoading, setRefundLoading] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const [showRefundPolicyModal, setShowRefundPolicyModal] = useState(false);

  const getCandidateApiUrls = useCallback(() => {
    const isLocalhost = typeof window !== 'undefined' && window.location.hostname === 'localhost';
    return Array.from(
      new Set([
        isLocalhost ? 'http://localhost:3000' : null,
        apiBaseUrl,
        import.meta.env.VITE_API_URL,
        'https://api.178.128.124.121.sslip.io',
        'https://fit-sense-mobile-app-vsvn.onrender.com',
      ])
    ).filter(Boolean) as string[];
  }, [apiBaseUrl]);

  const syncLocalSubscriptionCache = useCallback(
    (subData: any) => {
      try {
        const subs = JSON.parse(localStorage.getItem('fitsense_user_subscriptions') || '{}');
        const userEmail = (user?.email || profile?.User?.email || '').toLowerCase();
        const userId = user?.id || profile?.id;
        const userName =
          `${profile?.firstName || user?.firstName || ''} ${profile?.lastName || user?.lastName || ''}`.trim() ||
          'FitSense Customer';

        const record = {
          id: userId,
          email: userEmail,
          name: userName,
          subscriptionTier: subData?.subscriptionTier || 'FREE_TRIAL',
          previousPaidTier: subData?.previousPaidTier || null,
          cancelledImmediately: Boolean(subData?.cancelledImmediately),
          subscriptionStatus: subData?.subscriptionStatus || 'TRIALING',
          hasFullAccess: Boolean(subData?.hasFullAccess),
          daysRemaining: Number(subData?.daysRemaining ?? 0),
          isSubscribed: Boolean(subData?.isSubscribed),
          subscriptionStartDate: subData?.subscriptionStartDate || null,
          subscriptionEndDate: subData?.subscriptionEndDate || null,
          latestRefund: subData?.latestRefund || null,
          latestCancellation: subData?.latestCancellation || null,
        };

        if (userEmail) subs[userEmail] = record;
        if (userId) subs[String(userId)] = record;
        localStorage.setItem('fitsense_user_subscriptions', JSON.stringify(subs));
      } catch {}
    },
    [user, profile]
  );

  useEffect(() => {
    if (!showCancelModal && !showRefundModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!cancelLoading) setShowCancelModal(false);
        if (!refundLoading) setShowRefundModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCancelModal, showRefundModal, cancelLoading, refundLoading]);

  const postSubscriptionAction = useCallback(
    async (endpointPath: string, payload: Record<string, any>) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Bypass-Tunnel-Reminder': 'true',
      };
      if (token && token.trim()) {
        headers['Authorization'] = `Bearer ${token.trim()}`;
      }

      const baseUrls = getCandidateApiUrls();
      let lastErrMsg = '';
      let saw404 = false;
      let sawNetworkErr = false;

      for (const bUrl of baseUrls) {
        try {
          const res = await axios.post(`${bUrl}${endpointPath}`, payload, {
            headers,
            timeout: 15000,
          });
          return { ok: true as const, data: res.data, errorMessage: '' };
        } catch (err: any) {
          const status = err.response?.status;
          const rawMsg = err.response?.data?.message || err.message;
          lastErrMsg = Array.isArray(rawMsg) ? rawMsg.join(', ') : String(rawMsg || '');
          if (status === 404) {
            saw404 = true;
            continue;
          }
          if (!err.response) {
            sawNetworkErr = true;
            continue;
          }
          if (status === 401) {
            lastErrMsg = 'Session expired or signed for a different server. Please log out and sign back in.';
          }
          break;
        }
      }

      if (sawNetworkErr && saw404) {
        lastErrMsg =
          'Local backend (http://localhost:3000) is not running and the live server does not have this endpoint deployed yet.';
      } else if (sawNetworkErr && !lastErrMsg.includes('localhost')) {
        lastErrMsg =
          'Cannot reach the backend server. Ensure apps/backend is running on http://localhost:3000.';
      }

      return { ok: false as const, data: null, errorMessage: lastErrMsg };
    },
    [token, getCandidateApiUrls]
  );

  const handleConfirmCancelSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setCancelLoading(true);
    setCancelError(null);

    const reasonText =
      cancelReason === 'Other' && cancelCustomNote.trim()
        ? cancelCustomNote.trim()
        : cancelCustomNote.trim()
        ? `${cancelReason}: ${cancelCustomNote.trim()}`
        : cancelReason;

    const { ok: succeeded, data: resultData, errorMessage: lastErrMsg } = await postSubscriptionAction(
      '/subscription/cancel',
      { reason: reasonText, cancelImmediately }
    );

    const prevTier = subscription?.subscriptionTier || subscription?.previousPaidTier || 'FREE_TRIAL';
    const prevWasPaid = prevTier === 'MONTHLY' || prevTier === 'YEARLY';

    if (succeeded && resultData) {
      const serverSub = resultData.subscription || {};
      const updatedSub = cancelImmediately
        ? {
            ...subscription,
            ...serverSub,
            subscriptionTier: 'NONE',
            previousPaidTier: prevWasPaid ? prevTier : subscription?.previousPaidTier || null,
            cancelledImmediately: true,
            subscriptionStatus: 'CANCELLED',
            isSubscribed: false,
            hasFullAccess: false,
            daysRemaining: 0,
            refundEligible: serverSub.refundEligible ?? prevWasPaid,
            latestCancellation: resultData.cancellation ||
              serverSub.latestCancellation || {
                previousTier: prevTier,
                reason: reasonText,
                cancelImmediately: true,
                cancelledAt: new Date().toISOString(),
              },
          }
        : {
            ...subscription,
            ...serverSub,
            previousPaidTier: prevWasPaid ? prevTier : subscription?.previousPaidTier || null,
            cancelledImmediately: false,
            subscriptionStatus: 'CANCELLED',
            isSubscribed: false,
            hasFullAccess: serverSub.hasFullAccess ?? true,
            daysRemaining: serverSub.daysRemaining ?? (subscription?.daysRemaining ?? 0),
            latestCancellation: resultData.cancellation || serverSub.latestCancellation,
          };
      setSubscription(updatedSub);
      syncLocalSubscriptionCache(updatedSub);
      setPaymentSuccessNotice(
        cancelImmediately
          ? 'Your subscription has been cancelled and removed immediately.'
          : resultData.message ||
              'Subscription renewal cancelled. You retain access until the end of your current billing period.'
      );
      setShowCancelModal(false);
      setCancelCustomNote('');
    } else if (!token || token.startsWith('demo_')) {
      const updatedSub = {
        ...subscription,
        subscriptionTier: cancelImmediately ? 'NONE' : prevTier,
        previousPaidTier: prevWasPaid ? prevTier : subscription?.previousPaidTier || null,
        cancelledImmediately: cancelImmediately,
        subscriptionStatus: 'CANCELLED',
        isSubscribed: false,
        hasFullAccess: !cancelImmediately,
        daysRemaining: cancelImmediately ? 0 : subscription?.daysRemaining ?? 0,
        refundEligible: prevWasPaid,
        latestCancellation: {
          previousTier: prevTier,
          reason: reasonText,
          cancelImmediately,
          cancelledAt: new Date().toISOString(),
        },
      };
      setSubscription(updatedSub);
      syncLocalSubscriptionCache(updatedSub);
      setPaymentSuccessNotice(
        cancelImmediately
          ? 'Your subscription has been cancelled and removed immediately.'
          : 'Subscription renewal cancelled. You retain access until the end of your billing period.'
      );
      setShowCancelModal(false);
    } else {
      setCancelError(lastErrMsg || 'Unable to cancel subscription right now. Please try again.');
    }

    setCancelLoading(false);
  };

  const handleSubmitRefundRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setRefundLoading(true);
    setRefundError(null);

    const { ok: succeeded, data: resultData, errorMessage: lastErrMsg } = await postSubscriptionAction(
      '/subscription/refund/request',
      { reason: refundReason, notes: refundNotes.trim() || undefined }
    );

    if (succeeded && resultData) {
      const updatedSub = resultData.subscription || {
        ...subscription,
        latestRefund: resultData.refundRequest,
        refundEligible: false,
      };
      setSubscription(updatedSub);
      syncLocalSubscriptionCache(updatedSub);
      setPaymentSuccessNotice(
        resultData.message || 'Refund request submitted for review. Approved PayMongo refunds return to your original payment method.'
      );
      setShowRefundModal(false);
      setRefundNotes('');
    } else {
      setRefundError(lastErrMsg || 'Unable to submit refund request. Please verify you have a paid plan.');
    }

    setRefundLoading(false);
  };

  const handleWithdrawRefundRequest = async () => {
    setWithdrawLoading(true);
    const { ok, data } = await postSubscriptionAction('/subscription/refund/withdraw', {
      refundId: subscription?.latestRefund?.id,
    });
    if (ok) {
      if (data?.subscription) {
        setSubscription(data.subscription);
        syncLocalSubscriptionCache(data.subscription);
      } else {
        setSubscription((prev: any) => ({ ...prev, latestRefund: null, refundEligible: true }));
      }
      setPaymentSuccessNotice('Pending refund request withdrawn.');
    }
    setWithdrawLoading(false);
  };

  const handleInitiatePaymongoCheckout = async (plan: 'MONTHLY' | 'YEARLY') => {
    try {
      setCheckoutLoading(true);
      setCheckoutError(null);
      localStorage.setItem('fitsense_pending_checkout_plan', plan);

      const successUrl = `${window.location.origin}/?payment=success&route=customer&plan=${plan}`;
      const cancelUrl = `${window.location.origin}/?payment=cancelled&route=customer`;

      const payload = {
        plan,
        successUrl,
        cancelUrl,
        name: `${profile?.firstName || user?.firstName || ''} ${profile?.lastName || user?.lastName || ''}`.trim() || 'FitSense Athlete',
        email: user?.email || profile?.User?.email || 'athlete@fitsense.com',
        userId: user?.id || profile?.id || '',
      };

      // 1. Try same-origin /api/paymongo/create-checkout (Vercel Serverless Function & Vite dev proxy)
      try {
        const localRes = await axios.post('/api/paymongo/create-checkout', payload, { timeout: 10000 });
        if (localRes.data?.checkoutUrl && !localRes.data.checkoutUrl.includes('demo_session_')) {
          window.location.href = localRes.data.checkoutUrl;
          return;
        }
      } catch (proxyErr: any) {
        console.warn('[Same-Origin Proxy] Falling back to backend endpoints...', proxyErr?.message);
      }

      // 2. Try backend endpoints
      const baseUrls = Array.from(
        new Set([
          window.location.hostname === 'localhost' ? 'http://localhost:3000' : null,
          apiBaseUrl,
          import.meta.env.VITE_API_URL,
          'https://api.178.128.124.121.sslip.io',
          'https://fit-sense-mobile-app-vsvn.onrender.com',
        ])
      ).filter(Boolean) as string[];

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Bypass-Tunnel-Reminder': 'true',
      };
      if (token && token.trim()) {
        headers['Authorization'] = `Bearer ${token.trim()}`;
      }

      let checkoutUrl: string | null = null;
      let lastErrMsg = '';

      for (const bUrl of baseUrls) {
        try {
          const res = await axios.post(
            `${bUrl}/subscription/paymongo/create-checkout`,
            payload,
            { headers, timeout: 15000 }
          );
          if (res.data?.checkoutUrl && !res.data.checkoutUrl.includes('demo_session_')) {
            checkoutUrl = res.data.checkoutUrl;
            break;
          }
        } catch (err: any) {
          lastErrMsg = err.response?.data?.message || err.message || 'Server error';
          if (err.response?.status === 401 && headers['Authorization']) {
            try {
              const resUnauth = await axios.post(
                `${bUrl}/subscription/paymongo/create-checkout`,
                payload,
                { headers: { 'Content-Type': 'application/json', 'Bypass-Tunnel-Reminder': 'true' }, timeout: 15000 }
              );
              if (resUnauth.data?.checkoutUrl && !resUnauth.data.checkoutUrl.includes('demo_session_')) {
                checkoutUrl = resUnauth.data.checkoutUrl;
                break;
              }
            } catch (retryErr: any) {
              lastErrMsg = retryErr.response?.data?.message || retryErr.message || lastErrMsg;
            }
          }
        }
      }

      if (checkoutUrl) {
        window.location.href = checkoutUrl;
      } else {
        setCheckoutError(
          `PayMongo Checkout Error: ${lastErrMsg || 'Unable to open PayMongo session'}. Please check your connection or contact support.`
        );
      }
    } catch (err: any) {
      setCheckoutError(err.message || 'Failed to start PayMongo checkout');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const fetchCustomerData = useCallback(async () => {
    try {
      setLoading(true);
      const headers = {
        Authorization: `Bearer ${token}`,
        'Bypass-Tunnel-Reminder': 'true',
      };

      // 1. Fetch Profile
      try {
        const profRes = await axios.get(`${apiBaseUrl}/auth/profile`, { headers, timeout: 15000 });
        if (profRes.data) {
          setProfile(profRes.data);
        }
      } catch (profErr) {
        console.warn('Could not load detailed profile, using user metadata:', profErr);
      }

      // 2. Fetch Subscription Status (preserving any locally verified PayMongo subscription)
      let localSub: any = null;
      try {
        const subs = JSON.parse(localStorage.getItem('fitsense_user_subscriptions') || '{}');
        const email = (user?.email || '').toLowerCase();
        localSub = (email && subs[email]) || subs[String(user?.id)];
      } catch {}

      try {
        let subRes: any = null;
        for (const subBaseUrl of getCandidateApiUrls()) {
          try {
            subRes = await axios.get(`${subBaseUrl}/subscription/status`, { headers, timeout: 10000 });
            if (subRes?.data) break;
          } catch {
            // Try next candidate backend
          }
        }
        if (!subRes) {
          throw new Error('Could not reach subscription status endpoint');
        }
        const remoteTier = subRes.data?.subscriptionTier;
        const remoteStatus = (subRes.data?.subscriptionStatus || '').toUpperCase();
        const remoteTerminalOrCancelled =
          remoteStatus === 'REFUNDED' ||
          remoteStatus === 'CANCELLED' ||
          remoteStatus === 'EXPIRED' ||
          subRes.data?.latestRefund?.status === 'REFUNDED';
        const localIsPaid =
          localSub &&
          (localSub.subscriptionTier === 'MONTHLY' || localSub.subscriptionTier === 'YEARLY') &&
          localSub.subscriptionStatus !== 'REFUNDED' &&
          localSub.subscriptionStatus !== 'CANCELLED' &&
          localSub.subscriptionStatus !== 'EXPIRED';

        if (!remoteTerminalOrCancelled && localIsPaid && remoteTier !== 'MONTHLY' && remoteTier !== 'YEARLY') {
          setSubscription({
            subscriptionTier: localSub.subscriptionTier,
            subscriptionStatus: localSub.subscriptionStatus || 'ACTIVE',
            hasFullAccess: true,
            daysRemaining: localSub.daysRemaining || (localSub.subscriptionTier === 'YEARLY' ? 365 : 30),
            isSubscribed: true,
            subscriptionStartDate: localSub.subscriptionStartDate,
            subscriptionEndDate: localSub.subscriptionEndDate,
          });
        } else if (subRes.data) {
          const remoteTierUpper = String(subRes.data.subscriptionTier || '').toUpperCase();
          const legacyRemoteCancel =
            remoteStatus === 'CANCELLED' &&
            (localSub?.cancelledImmediately ||
              subRes.data?.latestCancellation?.cancelImmediately !== false ||
              remoteTierUpper === 'NONE');
          const resolvedSub = legacyRemoteCancel
            ? {
                ...subRes.data,
                subscriptionTier: 'NONE',
                previousPaidTier:
                  remoteTierUpper === 'MONTHLY' || remoteTierUpper === 'YEARLY'
                    ? remoteTierUpper
                    : localSub?.previousPaidTier || null,
                cancelledImmediately: true,
                hasFullAccess: false,
                daysRemaining: 0,
                refundEligible:
                  subRes.data.refundEligible ??
                  (remoteTierUpper === 'MONTHLY' ||
                    remoteTierUpper === 'YEARLY' ||
                    localSub?.previousPaidTier === 'MONTHLY' ||
                    localSub?.previousPaidTier === 'YEARLY'),
              }
            : subRes.data;
          setSubscription(resolvedSub);
          if (remoteTerminalOrCancelled) {
            syncLocalSubscriptionCache(resolvedSub);
          }
        }
      } catch {
        if (localSub && localSub.subscriptionStatus !== 'REFUNDED') {
          const localCancelled = localSub.subscriptionStatus === 'CANCELLED';
          setSubscription({
            subscriptionTier: localSub.subscriptionTier || 'MONTHLY',
            subscriptionStatus: localSub.subscriptionStatus || 'ACTIVE',
            hasFullAccess: localSub.hasFullAccess !== undefined ? Boolean(localSub.hasFullAccess) : !localCancelled,
            daysRemaining: localSub.daysRemaining ?? (localCancelled ? 0 : 30),
            isSubscribed: !localCancelled,
            subscriptionStartDate: localSub.subscriptionStartDate,
            subscriptionEndDate: localSub.subscriptionEndDate,
            latestRefund: localSub.latestRefund || null,
            latestCancellation: localSub.latestCancellation || null,
          });
        } else if (localSub?.subscriptionStatus === 'REFUNDED') {
          setSubscription(localSub);
        } else {
          setSubscription({
            subscriptionTier: 'FREE_TRIAL',
            subscriptionStatus: 'TRIALING',
            hasFullAccess: true,
            daysRemaining: 14,
            isSubscribed: false,
          });
        }
      }
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl, token, user]);

  const fetchPerformanceData = useCallback(async () => {
    setPerfLoading(true);
    setPerfError(null);

    const customerName = profile?.firstName
      ? `${profile.firstName} ${profile.lastName || ''}`.trim()
      : user?.firstName
      ? `${user.firstName} ${user.lastName || ''}`.trim()
      : 'FitSense Customer';
    const customerEmail = user?.email || profile?.User?.email || 'customer@fitsense.com';
    const customerGoal = profile?.goal || 'Strength & Conditioning';
    const customerLevel = profile?.fitnessLevel ? `Level ${profile.fitnessLevel}/5` : 'Intermediate';

    const buildFallbackRows = (): CustomerActivityRow[] => {
      const bounds = getWeekBounds(new Date());
      const fallbackDays = ['Monday', 'Wednesday', 'Friday', 'Saturday'];
      return DEFAULT_PERFORMANCE_SESSIONS.map((sess, idx) => {
        const dayOffset = [0, 2, 4, 5][idx % 4];
        const sessionDateObj = new Date(bounds.startMonday);
        sessionDateObj.setDate(bounds.startMonday.getDate() + dayOffset);
        sessionDateObj.setHours(9 + idx * 2, 15, 0, 0);
        const isoStr = sessionDateObj.toISOString();
        const dateStr = isoStr.split('T')[0];
        const timeStr = sessionDateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        const schedDay = fallbackDays[idx % fallbackDays.length];

        const prescribedExercises: CustomerPrescribedExercise[] = sess.exercises.map((e, eIdx) => ({
          id: idx * 10 + eIdx + 1,
          name: e.name,
          sets: e.sets,
          reps: e.targetReps,
        }));

        const exercises: CustomerExerciseTelemetry[] = sess.exercises.map((e, eIdx) => ({
          id: idx * 100 + eIdx + 1,
          exerciseName: e.name,
          repsCompleted: e.reps,
          accuracyScore: e.accuracy,
          sets: e.sets,
          targetSets: e.sets,
          targetReps: e.targetReps,
          createdAt: isoStr,
        }));

        let calcKcal = 0;
        let calcMins = 0;
        for (const ex of exercises) {
          const b = estimateCompletedBurn(ex.exerciseName, ex.sets || 1, ex.targetSets || 3, ex.targetReps || 12);
          const d = estimateCompletedDuration(ex.exerciseName, ex.sets || 1, ex.targetSets || 3, ex.targetReps || 12);
          calcKcal += b.completedKcal;
          calcMins += d.completedMinutes;
        }

        return {
          id: sess.id,
          customerId: user?.id,
          user: customerName,
          email: customerEmail,
          fitnessLevel: customerLevel,
          goal: customerGoal,
          workout: sess.title,
          plan: sess.title,
          workoutPlanId: idx + 1,
          scheduledDay: schedDay,
          programName: resolveProgramName(undefined, customerGoal, 4),
          status: 'Completed',
          accuracy: sess.avgAccuracy,
          durationMins: calcMins > 0 ? calcMins : sess.durationMins,
          energyKcal: calcKcal > 0 ? calcKcal : sess.energyKcal,
          date: dateStr,
          time: timeStr,
          completedAt: isoStr,
          prescribedCount: prescribedExercises.length,
          completedCount: exercises.length,
          complianceRate: 100,
          prescribedExercises,
          exercises,
        };
      });
    };

    try {
      if (!token || token.startsWith('demo_')) {
        setPerfPlans([]);
        setPerfRows(buildFallbackRows());
        return;
      }

      const baseUrls = Array.from(
        new Set([
          apiBaseUrl,
          'https://fit-sense-mobile-app-vsvn.onrender.com',
          'http://localhost:3000',
        ])
      ).filter(Boolean) as string[];

      const headers = {
        Authorization: `Bearer ${token}`,
        'Bypass-Tunnel-Reminder': 'true',
      };

      let rawPlans: any[] = [];
      let rawSessions: any[] = [];
      let apiReached = false;

      for (const bUrl of baseUrls) {
        const [plansRes, sessionsRes] = await Promise.allSettled([
          axios.get(`${bUrl}/workouts`, { headers, timeout: 20000 }),
          axios.get(`${bUrl}/workouts/sessions`, { headers, timeout: 20000 }),
        ]);

        if (plansRes.status === 'fulfilled' || sessionsRes.status === 'fulfilled') {
          apiReached = true;
          if (plansRes.status === 'fulfilled' && Array.isArray(plansRes.value.data)) {
            rawPlans = plansRes.value.data;
          }
          if (sessionsRes.status === 'fulfilled' && Array.isArray(sessionsRes.value.data)) {
            rawSessions = sessionsRes.value.data;
          }
          break;
        }
      }

      if (!apiReached) {
        setPerfError('Could not reach live telemetry server. Showing cached offline session preview.');
        setPerfPlans([]);
        setPerfRows(buildFallbackRows());
        return;
      }

      setPerfPlans(rawPlans);

      const defaultProgramName = resolveProgramName(
        rawPlans[0]?.programName,
        customerGoal,
        rawPlans.length || 3
      );

      const normalized: CustomerActivityRow[] = rawSessions.map((item: any, idx: number) => {
        const linkedPlan =
          item.workoutPlan ||
          rawPlans.find((p: any) => item.workoutPlanId && p.id === item.workoutPlanId) ||
          null;

        const completedDateObj = item.completedAt ? new Date(item.completedAt) : new Date();
        const validDate = isNaN(completedDateObj.getTime()) ? new Date() : completedDateObj;
        const completedDay = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
          validDate.getDay()
        ];

        let scheduledDay: string | null = linkedPlan?.day || item.scheduledDay || completedDay || null;
        if (scheduledDay) {
          scheduledDay = scheduledDay.charAt(0).toUpperCase() + scheduledDay.slice(1).toLowerCase();
        }

        const matchedRoutine =
          linkedPlan ||
          rawPlans.find(
            (p: any) =>
              (scheduledDay && (p.day || '').toLowerCase() === scheduledDay.toLowerCase()) ||
              (p.name && item.name && item.name.toLowerCase().includes(p.name.toLowerCase()))
          ) ||
          null;

        const routinePlanName =
          matchedRoutine?.name ||
          item.name ||
          (scheduledDay ? `${scheduledDay} Split Routine` : 'Freestyle Conditioning');

        const workoutTitle = item.name || routinePlanName;
        const programName = resolveProgramName(
          matchedRoutine?.programName || rawPlans[0]?.programName,
          customerGoal,
          rawPlans.length || 3
        ) || defaultProgramName;

        const prescribedExercises: CustomerPrescribedExercise[] = Array.isArray(matchedRoutine?.exercises)
          ? matchedRoutine.exercises.map((pe: any) => ({
              id: pe.id,
              name: pe.name,
              sets: pe.sets || 3,
              reps: pe.reps || 12,
              targetWeight: pe.targetWeight || null,
            }))
          : [];

        const rawExList = Array.isArray(item.exercises) ? item.exercises : [];
        const exercises: CustomerExerciseTelemetry[] = rawExList.map((ex: any, exIdx: number) => ({
          id: ex.id || idx * 100 + exIdx + 1,
          workoutExerciseId: ex.workoutExerciseId ?? null,
          exerciseName: ex.exerciseName || 'Guided Exercise',
          repsCompleted: ex.repsCompleted || 10,
          accuracyScore: Math.round(ex.accuracyScore ?? item.averageAccuracy ?? 85),
          sets: ex.sets || 1,
          targetSets: ex.targetSets || null,
          targetReps: ex.targetReps || null,
          createdAt: ex.createdAt || validDate.toISOString(),
        }));

        const uniqueExecutedNames = new Set(exercises.map((e) => e.exerciseName.toLowerCase().trim()));
        const prescribedCount = prescribedExercises.length > 0 ? prescribedExercises.length : Math.max(1, uniqueExecutedNames.size);
        const completedCount = prescribedExercises.length > 0
          ? prescribedExercises.filter((p) => uniqueExecutedNames.has(p.name.toLowerCase().trim())).length || Math.min(prescribedCount, uniqueExecutedNames.size)
          : Math.max(1, uniqueExecutedNames.size);
        const complianceRate = prescribedCount > 0 ? Math.min(100, Math.round((completedCount / prescribedCount) * 100)) : 100;

        let sessionCalculatedKcal = 0;
        let sessionCalculatedMins = 0;
        for (const ex of exercises) {
          const matchedPex = prescribedExercises.find(
            (p) => p.name.toLowerCase().trim() === ex.exerciseName.toLowerCase().trim()
          );
          const tSets = ex.targetSets || matchedPex?.sets || null;
          const tReps = ex.targetReps || matchedPex?.reps || ex.repsCompleted || 12;
          const cSets = ex.sets || 1;

          const burnEst = estimateCompletedBurn(ex.exerciseName, cSets, tSets, tReps);
          sessionCalculatedKcal += burnEst.completedKcal;

          const durEst = estimateCompletedDuration(ex.exerciseName, cSets, tSets, tReps);
          sessionCalculatedMins += durEst.completedMinutes;
        }

        const actualDurationSecs = (typeof item.durationSecs === 'number' && item.durationSecs > 0)
          ? item.durationSecs
          : (sessionCalculatedMins > 0
            ? sessionCalculatedMins * 60
            : (item.durationMinutes ? item.durationMinutes * 60 : 0));

        const durationMins = Math.max(0, Math.round(actualDurationSecs / 60));

        const energyKcal =
          sessionCalculatedKcal > 0
            ? sessionCalculatedKcal
            : Math.round(item.energyKcal || item.caloriesBurned || 0);

        const accuracy =
          typeof item.averageAccuracy === 'number' && item.averageAccuracy > 0
            ? Math.round(item.averageAccuracy)
            : exercises.length > 0
            ? Math.round(exercises.reduce((acc, e) => acc + e.accuracyScore, 0) / exercises.length)
            : 85;

        const rawDate = getLocalDateString(item.completedAt || validDate.toISOString(), null);
        const displayDate = formatExecutedDate(item.completedAt || validDate.toISOString(), null);
        const displayTime = formatExecutedTime(item.completedAt || validDate.toISOString(), null);

        return {
          id: item.id || idx + 1,
          customerId: item.customerId || user?.id,
          user: customerName,
          email: customerEmail,
          fitnessLevel: customerLevel,
          goal: customerGoal,
          workout: workoutTitle,
          plan: routinePlanName,
          workoutPlanId: item.workoutPlanId ?? matchedRoutine?.id ?? null,
          scheduledDay,
          programName,
          status: 'Completed',
          accuracy,
          durationMins,
          durationSecs: actualDurationSecs,
          energyKcal,
          rawDate,
          date: displayDate,
          time: displayTime,
          completedAt: validDate.toISOString(),
          prescribedCount,
          completedCount,
          complianceRate,
          prescribedExercises,
          exercises,
        };
      });

      setPerfRows(normalized);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Unable to load performance telemetry.';
      setPerfError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setPerfLoading(false);
    }
  }, [
    apiBaseUrl,
    token,
    user?.id,
    user?.email,
    user?.firstName,
    user?.lastName,
    profile?.firstName,
    profile?.lastName,
    profile?.goal,
    profile?.fitnessLevel,
    profile?.User?.email,
  ]);

  useEffect(() => {
    fetchPerformanceData();
  }, [fetchPerformanceData]);

  useEffect(() => {
    if (!selectedSession && !showLogoutConfirm && !isProfileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedSession) setSelectedSession(null);
        else if (showLogoutConfirm) setShowLogoutConfirm(false);
        else if (isProfileMenuOpen) setIsProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedSession, showLogoutConfirm, isProfileMenuOpen]);

  useEffect(() => {
    try {
      const activeNotice = sessionStorage.getItem('fitsense_active_plan_notice');
      if (activeNotice) {
        sessionStorage.removeItem('fitsense_active_plan_notice');
        setPaymentSuccessNotice(activeNotice);
        setActiveTab('profile');
      }
    } catch {}

    // Check if redirected from PayMongo with payment=success or payment=cancelled
    const hash = window.location.hash || '';
    const search = window.location.search || '';
    const params = new URLSearchParams(search || hash.split('?')[1] || '');

    if (params.get('payment') === 'success' || search.includes('payment=success') || hash.includes('payment=success')) {
      const savedPendingPlan = localStorage.getItem('fitsense_pending_checkout_plan');
      const planRaw = params.get('plan') || savedPendingPlan || 'MONTHLY';
      const planPaid = String(planRaw).toUpperCase() === 'YEARLY' ? 'YEARLY' : 'MONTHLY';
      const daysRemaining = planPaid === 'YEARLY' ? 365 : 30;

      try {
        localStorage.removeItem('fitsense_pending_checkout_plan');
      } catch {}

      setActiveTab('profile');

      const subUpdate = {
        subscriptionTier: planPaid,
        subscriptionStatus: 'ACTIVE',
        hasFullAccess: true,
        daysRemaining,
        isSubscribed: true,
        subscriptionStartDate: new Date().toISOString(),
        subscriptionEndDate: new Date(Date.now() + daysRemaining * 86400000).toISOString(),
      };

      setSubscription((prev: any) => ({
        ...prev,
        ...subUpdate,
      }));

      setPaymentSuccessNotice(
        `Payment Verified! Thank you for subscribing to FitSense Pro ${planPaid === 'YEARLY' ? 'Yearly' : 'Monthly'} via PayMongo.`
      );

      // Save to shared localStorage so Customer Overview & Admin side immediately reflect this subscription
      try {
        const subs = JSON.parse(localStorage.getItem('fitsense_user_subscriptions') || '{}');
        const userEmail = (user?.email || profile?.User?.email || '').toLowerCase();
        const userId = user?.id || profile?.id;
        const userName = `${profile?.firstName || user?.firstName || ''} ${profile?.lastName || user?.lastName || ''}`.trim() || 'FitSense Customer';

        const record = {
          id: userId,
          email: userEmail,
          name: userName,
          ...subUpdate,
          subscribedAt: new Date().toISOString(),
        };

        if (userEmail) subs[userEmail] = record;
        if (userId) subs[String(userId)] = record;
        localStorage.setItem('fitsense_user_subscriptions', JSON.stringify(subs));
      } catch (e) {
        console.error('Failed to cache subscription locally:', e);
      }

      // Sync to backend database (verify session first if present; avoid duplicate stacking calls)
      const syncSubscriptionToBackend = async () => {
        const baseUrls = Array.from(
          new Set([
            window.location.hostname === 'localhost' ? 'http://localhost:3000' : null,
            apiBaseUrl,
            'https://api.178.128.124.121.sslip.io',
          ])
        ).filter(Boolean) as string[];

        const sessionId = params.get('session_id');
        let verifiedBySession = false;

        if (sessionId && !sessionId.startsWith('demo_session_')) {
          for (const bUrl of baseUrls) {
            try {
              const res = await axios.get(`${bUrl}/subscription/paymongo/session/${sessionId}`, { timeout: 10000 });
              if (res.data?.status === 'paid') {
                verifiedBySession = true;
              }
              break;
            } catch {
              // Try next URL
            }
          }
        }

        if (!verifiedBySession) {
          for (const bUrl of baseUrls) {
            try {
              await axios.post(
                `${bUrl}/subscription/subscribe`,
                { plan: planPaid },
                {
                  headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'Bypass-Tunnel-Reminder': 'true',
                  },
                  timeout: 10000,
                }
              );
              break;
            } catch (e: any) {
              console.warn(`[Sync Subscription] Failed on ${bUrl}:`, e.response?.data || e.message);
            }
          }
        }
      };

      syncSubscriptionToBackend();

      // Clean URL so user stays right here on the customer overview without query params
      try {
        window.history.replaceState(null, '', '/#customer');
      } catch {}
    } else if (
      params.get('payment') === 'cancelled' ||
      search.includes('payment=cancelled') ||
      hash.includes('payment=cancelled')
    ) {
      try {
        localStorage.removeItem('fitsense_pending_checkout_plan');
        window.history.replaceState(null, '', '/#customer');
      } catch {}
      setActiveTab('profile');
    }

    fetchCustomerData();
  }, [fetchCustomerData, apiBaseUrl, user, profile, token]);

  const displayName = profile?.firstName
    ? `${profile.firstName} ${profile.lastName || ''}`.trim()
    : user?.firstName
    ? `${user.firstName} ${user.lastName || ''}`.trim()
    : 'FitSense Customer';

  const userInitials = (displayName.charAt(0) + (profile?.lastName?.charAt(0) || '')).toUpperCase() || 'FA';
  const tier = subscription?.subscriptionTier || 'FREE_TRIAL';
  const subStatus = (subscription?.subscriptionStatus || (tier === 'FREE_TRIAL' ? 'TRIALING' : 'ACTIVE')).toUpperCase();
  const isRefunded = subStatus === 'REFUNDED';
  const isCancelled = subStatus === 'CANCELLED';
  const isPaidTier = tier === 'MONTHLY' || tier === 'YEARLY';
  const previousPaidTier =
    subscription?.previousPaidTier ||
    subscription?.latestCancellation?.previousTier ||
    (isPaidTier ? tier : null);
  const hadPaidPlan = previousPaidTier === 'MONTHLY' || previousPaidTier === 'YEARLY';
  const isPaidActive = isPaidTier && subStatus === 'ACTIVE';
  const keepAccessAfterCancel =
    isCancelled &&
    subscription?.cancelledImmediately === false &&
    subscription?.latestCancellation?.cancelImmediately === false &&
    Boolean(subscription?.hasFullAccess);
  const effectivePlanCleared = isRefunded || tier === 'NONE' || (isCancelled && !keepAccessAfterCancel);
  const hasFullAccess = effectivePlanCleared
    ? false
    : subscription?.hasFullAccess !== undefined
    ? Boolean(subscription.hasFullAccess)
    : isPaidTier || tier === 'FREE_TRIAL';
  const daysRemaining = effectivePlanCleared ? 0 : (subscription?.daysRemaining ?? 14);
  const latestRefund = subscription?.latestRefund || null;
  const isRefundPending =
    latestRefund?.status === 'REQUESTED' ||
    latestRefund?.status === 'PENDING' ||
    latestRefund?.status === 'APPROVED' ||
    latestRefund?.status === 'PROCESSING';
  const latestCancellation = subscription?.latestCancellation || null;
  const canCancelPlan = (subStatus === 'ACTIVE' || subStatus === 'TRIALING') && !isRefunded && !isCancelled;
  const canRequestRefund =
    !isRefunded &&
    !isRefundPending &&
    (Boolean(subscription?.refundEligible) || isPaidTier || hadPaidPlan);

  const trainingDays = profile?.availableDays && Array.isArray(profile.availableDays) && profile.availableDays.length > 0
    ? profile.availableDays
    : ['Saturday', 'Sunday'];

  const equipmentList = profile?.equipment && Array.isArray(profile.equipment) && profile.equipment.length > 0
    ? profile.equipment
    : ['Bodyweight only', 'Resistance Bands', 'Dumbbells'];

  const targetAreas = profile?.targetAreas && Array.isArray(profile.targetAreas) && profile.targetAreas.length > 0
    ? profile.targetAreas
    : ['Upper Body', 'Chest'];

  // Admin-mirrored Customer Progress & Weekly Program Computation
  const customerSummary = useMemo(() => {
    const DAY_ORDER: Record<string, number> = {
      monday: 1,
      tuesday: 2,
      wednesday: 3,
      thursday: 4,
      friday: 5,
      saturday: 6,
      sunday: 7,
    };

    const customerGoal = profile?.goal || perfRows[0]?.goal || 'Strength & Conditioning';
    const customerLevel = profile?.fitnessLevel
      ? `Level ${profile.fitnessLevel}/5`
      : perfRows[0]?.fitnessLevel || 'Intermediate';
    const customerEmail = user?.email || profile?.User?.email || perfRows[0]?.email || 'customer@fitsense.com';
    const programName = resolveProgramName(
      perfPlans[0]?.programName || perfRows[0]?.programName,
      customerGoal,
      perfPlans.length || trainingDays.length || 3
    );

    const totalSessions = perfRows.length;
    const avgAccuracy =
      totalSessions > 0
        ? Math.round(perfRows.reduce((acc, s) => acc + (s.accuracy || 0), 0) / totalSessions)
        : 0;
    const rawDurationSecs = perfRows.reduce((acc, s) => acc + (s.durationSecs || (s.durationMins || 0) * 60), 0);
    const rawDurationMins = Math.round(rawDurationSecs / 60);
    const rawEnergyKcal = perfRows.reduce((acc, s) => acc + (s.energyKcal || 0), 0);

    // Exercise Mastery aggregation across all recorded sessions
    const exerciseMap = new Map<string, { totalSets: number; totalReps: number; accuracies: number[] }>();
    for (const s of perfRows) {
      for (const ex of s.exercises || []) {
        const exName = ex.exerciseName;
        if (!exerciseMap.has(exName)) {
          exerciseMap.set(exName, { totalSets: 0, totalReps: 0, accuracies: [] });
        }
        const gEx = exerciseMap.get(exName)!;
        const cSets = ex.sets || 1;
        const cReps = ex.sets && ex.sets > 1 ? (ex.repsCompleted || 10) * ex.sets : (ex.repsCompleted || 10);
        gEx.totalSets += cSets;
        gEx.totalReps += cReps;
        gEx.accuracies.push(ex.accuracyScore);
      }
    }

    const exerciseMastery = Array.from(exerciseMap.entries()).map(([name, data]) => {
      const exAvgAcc = Math.round(data.accuracies.reduce((a, b) => a + b, 0) / data.accuracies.length);
      const status: 'Mastered' | 'Proficient' | 'Needs Focus' =
        exAvgAcc >= 90 ? 'Mastered' : exAvgAcc >= 75 ? 'Proficient' : 'Needs Focus';
      return {
        name,
        totalSets: data.totalSets,
        totalReps: data.totalReps,
        avgAccuracy: exAvgAcc,
        status,
        suggestedProgression: getMovementProgressionCue(name, status),
      };
    });

    // Weekly buckets
    const currentWeekBounds = getWeekBounds(new Date());
    const weekGroupsMap = new Map<
      string,
      {
        weekKey: string;
        startMonday: Date;
        endSunday: Date;
        weekLabel: string;
        sessions: CustomerActivityRow[];
      }
    >();

    weekGroupsMap.set(currentWeekBounds.weekKey, {
      weekKey: currentWeekBounds.weekKey,
      startMonday: currentWeekBounds.startMonday,
      endSunday: currentWeekBounds.endSunday,
      weekLabel: currentWeekBounds.weekLabel,
      sessions: [],
    });

    for (const s of perfRows) {
      const sDate = s.completedAt ? new Date(s.completedAt) : s.date ? new Date(s.date) : new Date();
      const bounds = getWeekBounds(sDate);
      if (!weekGroupsMap.has(bounds.weekKey)) {
        weekGroupsMap.set(bounds.weekKey, {
          weekKey: bounds.weekKey,
          startMonday: bounds.startMonday,
          endSunday: bounds.endSunday,
          weekLabel: bounds.weekLabel,
          sessions: [],
        });
      }
      weekGroupsMap.get(bounds.weekKey)!.sessions.push(s);
    }

    const sortedWeekGroups = Array.from(weekGroupsMap.values()).sort(
      (a, b) => b.startMonday.getTime() - a.startMonday.getTime()
    );

    const currentWeekHasContent =
      perfPlans.length > 0 || (weekGroupsMap.get(currentWeekBounds.weekKey)?.sessions.length || 0) > 0;

    const activeWeekGroups = currentWeekHasContent
      ? sortedWeekGroups.filter((w) => w.weekKey === currentWeekBounds.weekKey)
      : sortedWeekGroups.filter((w) => w.sessions.length > 0).slice(0, 1);

    const finalizeDay = (d: CustomerDayPerformance): CustomerDayPerformance => {
      const sList = d.sessions;
      d.sessionsCount = sList.length;

      if (sList.length > 0) {
        d.averageAccuracy = Math.round(sList.reduce((acc, s) => acc + s.accuracy, 0) / sList.length);
        d.totalDurationSecs = sList.reduce((acc, s) => acc + (s.durationSecs || s.durationMins * 60), 0);
        d.totalDurationMins = Math.round(d.totalDurationSecs / 60);
        d.totalEnergyKcal = sList.reduce((acc, s) => acc + s.energyKcal, 0);

        const dates = sList.map((s) => s.date).filter(Boolean);
        if (dates.length > 0) {
          d.lastCompletedDate = dates[dates.length - 1];
          d.weekRange = getWeekRange(dates);
        }

        const exMap = new Map<string, { sets: number; reps: number; accuracies: number[]; totalDurationSecs: number; lastDate?: string }>();
        for (const sess of sList) {
          for (const ex of sess.exercises) {
            if (!exMap.has(ex.exerciseName)) {
              exMap.set(ex.exerciseName, { sets: 0, reps: 0, accuracies: [], totalDurationSecs: 0, lastDate: sess.date });
            }
            const val = exMap.get(ex.exerciseName)!;
            const cSets = ex.sets || 1;
            const cReps = ex.sets && ex.sets > 1 ? (ex.repsCompleted || 10) * ex.sets : (ex.repsCompleted || 10);
            val.sets += cSets;
            val.reps += cReps;
            val.accuracies.push(ex.accuracyScore);
            if (typeof ex.durationSecs === 'number' && ex.durationSecs > 0) {
              val.totalDurationSecs += ex.durationSecs;
            }
            if (sess.date) val.lastDate = sess.date;
          }
        }

        d.exercisesDone = Array.from(exMap.entries()).map(([name, val]) => {
          const matchedPex = d.prescribedExercises.find(
            (p) => p.name.trim().toLowerCase() === name.trim().toLowerCase()
          );
          const targetSets = matchedPex?.sets || null;
          const targetReps = matchedPex?.reps || null;
          const targetTotalReps = targetSets && targetReps ? targetSets * targetReps : null;

          const cappedSets = targetSets ? Math.min(val.sets, targetSets) : val.sets;
          const cappedReps = targetTotalReps ? Math.min(val.reps, targetTotalReps) : val.reps;
          const isTargetReached = targetSets ? val.sets >= targetSets : true;

          const burn = estimateCompletedBurn(name, cappedSets, targetSets, targetReps);
          const duration = estimateCompletedDuration(name, cappedSets, targetSets, targetReps);
          const completedDurationSeconds = val.totalDurationSecs > 0 ? val.totalDurationSecs : duration.completedSeconds;
          const completedDurationMinutes = Math.max(completedDurationSeconds > 0 ? 1 : 0, Math.round(completedDurationSeconds / 60));

          return {
            name,
            sets: cappedSets,
            reps: cappedReps,
            isTargetReached,
            avgAccuracy: Math.round(val.accuracies.reduce((a, b) => a + b, 0) / val.accuracies.length),
            lastPerformedDate: val.lastDate,
            completedKcal: burn.completedKcal,
            totalPrescribedKcal: burn.totalPrescribedKcal,
            completedDurationMinutes,
            completedDurationSeconds,
            totalPrescribedDurationMinutes: duration.totalPrescribedMinutes,
          };
        });

        for (const pex of d.prescribedExercises) {
          const matchedDone = d.exercisesDone.find(
            (e) => e.name.trim().toLowerCase() === pex.name.trim().toLowerCase()
          );
          const targetSets = pex.sets || 3;
          const targetReps = pex.reps || 12;
          const setsDone = matchedDone ? matchedDone.sets : 0;

          pex.setsCompleted = setsDone;
          pex.isFullyCompleted = setsDone >= targetSets && targetSets > 0;
          pex.executed = setsDone > 0;

          const burn = estimateCompletedBurn(pex.name, setsDone, targetSets, targetReps);
          const duration = estimateCompletedDuration(pex.name, setsDone, targetSets, targetReps);
          const matchedActualSeconds = matchedDone?.completedDurationSeconds;
          const completedDurationSeconds = (typeof matchedActualSeconds === 'number' && matchedActualSeconds > 0)
            ? matchedActualSeconds
            : (duration.completedSeconds || 0);
          const completedDurationMinutes = Math.max(completedDurationSeconds > 0 ? 1 : 0, Math.round(completedDurationSeconds / 60));

          pex.completedKcal = burn.completedKcal;
          pex.totalPrescribedKcal = burn.totalPrescribedKcal;
          pex.completedDurationMinutes = completedDurationMinutes;
          pex.completedDurationSeconds = completedDurationSeconds;
          pex.totalPrescribedDurationMinutes = duration.totalPrescribedMinutes;
        }

        const dayCalculatedKcal = d.exercisesDone.reduce((acc, ex) => acc + (ex.completedKcal || 0), 0);
        if (dayCalculatedKcal > 0) d.totalEnergyKcal = dayCalculatedKcal;

        const dayCalculatedDurationSecs = d.exercisesDone.reduce(
          (acc, ex) => acc + (ex.completedDurationSeconds || (ex.completedDurationMinutes || 0) * 60),
          0
        );
        if (dayCalculatedDurationSecs > 0) {
          d.totalDurationMins = Math.round(dayCalculatedDurationSecs / 60);
          d.totalDurationSecs = dayCalculatedDurationSecs;
        }

        if (d.exercisesDone.length > 0) {
          d.completedSetsCount = d.exercisesDone.reduce((acc, ex) => acc + (ex.sets || 0), 0);
          d.totalPrescribedSetsCount = d.exercisesDone.reduce((acc, ex) => {
            const matchedPex = d.prescribedExercises.find(
              (p) => p.name.trim().toLowerCase() === ex.name.trim().toLowerCase()
            );
            return acc + (matchedPex?.sets || 3);
          }, 0);
          d.totalPrescribedExercisesCount = d.exercisesDone.length;
          d.completedExercisesCount = d.exercisesDone.filter((ex) => {
            const matchedPex = d.prescribedExercises.find(
              (p) => p.name.trim().toLowerCase() === ex.name.trim().toLowerCase()
            );
            return ex.sets >= (matchedPex?.sets || 3);
          }).length;
        } else {
          d.completedSetsCount = 0;
          d.totalPrescribedSetsCount = d.prescribedExercises.reduce((acc, p) => acc + (p.sets || 3), 0);
          d.completedExercisesCount = 0;
          d.totalPrescribedExercisesCount = d.prescribedExercises.length;
        }

        const executedCount = d.prescribedExercises.filter((p) => p.executed).length;
        d.complianceRate =
          d.prescribedExercises.length > 0
            ? Math.round((executedCount / d.prescribedExercises.length) * 100)
            : 100;
      } else {
        d.totalDurationMins = 0;
        d.totalEnergyKcal = 0;
        d.completedSetsCount = 0;
        d.totalPrescribedSetsCount = d.prescribedExercises.reduce((acc, p) => acc + (p.sets || 3), 0);
        d.completedExercisesCount = 0;
        d.totalPrescribedExercisesCount = d.prescribedExercises.length;
        for (const pex of d.prescribedExercises) {
          pex.executed = false;
          pex.isFullyCompleted = false;
          pex.setsCompleted = 0;
          pex.completedKcal = 0;
          pex.totalPrescribedKcal = estimateCompletedBurn(pex.name, 0, pex.sets || 3, pex.reps || 12).totalPrescribedKcal;
          pex.completedDurationMinutes = 0;
          pex.completedDurationSeconds = 0;
          pex.totalPrescribedDurationMinutes = estimateCompletedDuration(pex.name, 0, pex.sets || 3, pex.reps || 12).totalPrescribedMinutes;
        }
      }

      return d;
    };

    const weeklyCards: CustomerWeeklyCard[] = activeWeekGroups
      .map((wGroup) => {
        const weekDaysMap = new Map<string, CustomerDayPerformance>();
        const isCurrentWeek = wGroup.weekKey === currentWeekBounds.weekKey;

        if (isCurrentWeek && perfPlans.length > 0) {
          for (const plan of perfPlans) {
            const rawDay = (plan.day || 'Monday').trim();
            const dayName = rawDay.charAt(0).toUpperCase() + rawDay.slice(1).toLowerCase();
            const prescribedExercises: CustomerPrescribedExercise[] = Array.isArray(plan.exercises)
              ? plan.exercises.map((e: any) => ({
                  id: e.id,
                  name: e.name || e.exerciseName,
                  sets: e.sets || 3,
                  reps: e.reps || 10,
                  targetWeight: e.targetWeight || null,
                  executed: false,
                }))
              : [];

            weekDaysMap.set(dayName.toLowerCase(), {
              day: dayName,
              dayIndex: DAY_ORDER[dayName.toLowerCase()] ?? 8,
              planName: plan.name || `${dayName} Split Routine`,
              programName,
              isScheduled: true,
              sessionsCount: 0,
              completedSetsCount: 0,
              totalPrescribedSetsCount: 0,
              completedExercisesCount: 0,
              totalPrescribedExercisesCount: 0,
              lastCompletedDate: 'Awaiting first session',
              averageAccuracy: 0,
              complianceRate: 0,
              weekRange: wGroup.weekLabel,
              totalDurationMins: 0,
              totalEnergyKcal: 0,
              exercisesDone: [],
              prescribedExercises,
              sessions: [],
            });
          }
        }

        for (const s of wGroup.sessions) {
          let targetDayKey = '';
          if (perfPlans.length > 0) {
            const matchedPlan = perfPlans.find(
              (p: any) =>
                (s.workoutPlanId && s.workoutPlanId === p.id) ||
                (s.scheduledDay && (p.day || '').toLowerCase() === s.scheduledDay.toLowerCase()) ||
                (p.name && (s.plan || s.workout || '').toLowerCase().includes(p.name.toLowerCase()))
            );
            if (matchedPlan?.day) {
              targetDayKey = matchedPlan.day.toLowerCase().trim();
            }
          }

          if (!targetDayKey) {
            let dayName = s.scheduledDay ? s.scheduledDay.trim() : '';
            if (!dayName && s.completedAt) {
              dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
                new Date(s.completedAt).getDay()
              ];
            }
            if (!dayName) dayName = 'Monday';
            targetDayKey = dayName.toLowerCase().trim();
          }

          const formattedDayName = targetDayKey.charAt(0).toUpperCase() + targetDayKey.slice(1).toLowerCase();

          if (!weekDaysMap.has(targetDayKey)) {
            weekDaysMap.set(targetDayKey, {
              day: formattedDayName,
              dayIndex: DAY_ORDER[targetDayKey] ?? 8,
              planName: s.plan || s.workout || `${formattedDayName} Freestyle Routine`,
              programName,
              isScheduled: Boolean(s.scheduledDay),
              sessionsCount: 0,
              completedSetsCount: 0,
              totalPrescribedSetsCount: 0,
              completedExercisesCount: 0,
              totalPrescribedExercisesCount: 0,
              lastCompletedDate: s.date || 'Awaiting first session',
              averageAccuracy: 0,
              complianceRate: 0,
              weekRange: wGroup.weekLabel,
              totalDurationMins: 0,
              totalEnergyKcal: 0,
              exercisesDone: [],
              prescribedExercises: (s.prescribedExercises || []).map((e) => ({
                id: e.id,
                name: e.name,
                sets: e.sets,
                reps: e.reps,
                targetWeight: e.targetWeight,
                executed: false,
              })),
              sessions: [],
            });
          }

          const dayObj = weekDaysMap.get(targetDayKey)!;
          if (dayObj.prescribedExercises.length === 0 && s.prescribedExercises && s.prescribedExercises.length > 0) {
            dayObj.prescribedExercises = s.prescribedExercises.map((e) => ({
              id: e.id,
              name: e.name,
              sets: e.sets,
              reps: e.reps,
              targetWeight: e.targetWeight,
              executed: false,
            }));
          }

          dayObj.sessions.push({
            id: s.id,
            date: s.date,
            accuracy: s.accuracy || 85,
            durationMins: s.durationMins || 0,
            durationSecs: s.durationSecs || (s.durationMins || 0) * 60,
            energyKcal: s.energyKcal || 0,
            workoutTitle: s.workout || dayObj.planName,
            rawSession: s,
            exercises: s.exercises || [],
          });
        }

        const weekDaysPerformance = Array.from(weekDaysMap.values())
          .map((d) => finalizeDay(d))
          .sort((a, b) => {
            if (a.isScheduled && !b.isScheduled) return -1;
            if (!a.isScheduled && b.isScheduled) return 1;
            return a.dayIndex - b.dayIndex;
          });

        const weekSessions = wGroup.sessions;
        const weekAvgAccuracy =
          weekSessions.length > 0
            ? Math.round(weekSessions.reduce((acc, s) => acc + s.accuracy, 0) / weekSessions.length)
            : 0;
        const weekDurationSecs = weekDaysPerformance.reduce((acc, d) => acc + (d.totalDurationSecs || d.totalDurationMins * 60), 0);
        const weekDurationMins = Math.round(weekDurationSecs / 60);
        const weekEnergyKcal = weekDaysPerformance.reduce((acc, d) => acc + d.totalEnergyKcal, 0);

        const activeDays = weekDaysPerformance.filter((d) => d.sessionsCount > 0);
        const weekCompletedSets = activeDays.reduce((acc, d) => acc + (d.completedSetsCount || 0), 0);
        const weekPrescribedSets =
          activeDays.length > 0
            ? activeDays.reduce((acc, d) => acc + (d.totalPrescribedSetsCount || 0), 0)
            : weekDaysPerformance.reduce((acc, d) => acc + (d.totalPrescribedSetsCount || 0), 0);

        const weekCompletedExercises = activeDays.reduce((acc, d) => acc + (d.completedExercisesCount || 0), 0);
        const weekPrescribedExercises =
          activeDays.length > 0
            ? activeDays.reduce((acc, d) => acc + (d.totalPrescribedExercisesCount || 0), 0)
            : weekDaysPerformance.reduce((acc, d) => acc + (d.totalPrescribedExercisesCount || 0), 0);

        return {
          id: `weekly-customer-${wGroup.weekKey}`,
          name: programName,
          athleteName: displayName,
          goal: customerGoal,
          fitnessLevel: customerLevel,
          weekRange: wGroup.weekLabel,
          status: isCurrentWeek ? ('Active' as const) : ('Completed' as const),
          totalDays: weekDaysPerformance.length,
          scheduledCount: weekDaysPerformance.filter((d) => d.isScheduled).length || weekDaysPerformance.length,
          activeSessionsCount: weekSessions.length,
          totalCompletedSets: weekCompletedSets,
          totalPrescribedSets: weekPrescribedSets,
          totalCompletedExercises: weekCompletedExercises,
          totalPrescribedExercises: weekPrescribedExercises,
          averageAccuracy: weekAvgAccuracy,
          totalDurationMins: weekDurationMins,
          totalDurationSecs: weekDurationSecs,
          totalEnergyKcal: weekEnergyKcal,
          days: weekDaysPerformance,
        };
      })
      .filter((card) => card.days.length > 0);

    const daysPerformance = weeklyCards[0]?.days || [];
    const totalCompletedSets = weeklyCards.reduce((acc, w) => acc + (w.totalCompletedSets || 0), 0);
    const totalPrescribedSets = weeklyCards.reduce((acc, w) => acc + (w.totalPrescribedSets || 0), 0);
    const calcKcal = weeklyCards.reduce((acc, w) => acc + (w.totalEnergyKcal || 0), 0);
    const calcDurationSecs = weeklyCards.reduce((acc, w) => acc + (w.totalDurationSecs || (w.totalDurationMins || 0) * 60), 0);
    const calcMins = Math.round(calcDurationSecs / 60);

    return {
      athleteName: displayName,
      email: customerEmail,
      fitnessLevel: customerLevel,
      goal: customerGoal,
      programName,
      totalSessions,
      totalCompletedSets,
      totalPrescribedSets,
      averageAccuracy: avgAccuracy,
      totalDurationMins: rawDurationMins > 0 ? rawDurationMins : calcMins,
      totalDurationSecs: rawDurationSecs > 0 ? rawDurationSecs : calcDurationSecs,
      totalEnergyKcal: rawEnergyKcal > 0 ? rawEnergyKcal : calcKcal,
      daysPerformance,
      weeklyCards,
      exerciseMastery,
    };
  }, [perfRows, perfPlans, profile, user, displayName, trainingDays.length]);

  useEffect(() => {
    if (customerSummary.weeklyCards.length > 0 && !expandedWeeklyCardId) {
      setExpandedWeeklyCardId(customerSummary.weeklyCards[0].id);
    }
  }, [customerSummary.weeklyCards, expandedWeeklyCardId]);

  const filteredStream = useMemo(() => {
    return perfRows.filter((row) => {
      const q = streamSearch.toLowerCase().trim();
      const matchSearch =
        !q ||
        row.workout.toLowerCase().includes(q) ||
        row.plan.toLowerCase().includes(q) ||
        row.programName.toLowerCase().includes(q) ||
        (row.scheduledDay || '').toLowerCase().includes(q) ||
        (row.exercises || []).some((e) => e.exerciseName.toLowerCase().includes(q));

      const matchDay =
        streamFilterDay === 'All' ||
        (streamFilterDay === 'Unscheduled' && !row.scheduledDay) ||
        (row.scheduledDay && row.scheduledDay.toLowerCase() === streamFilterDay.toLowerCase());

      const matchAccuracy =
        streamFilterAccuracy === 'All' ||
        (streamFilterAccuracy === 'high' && row.accuracy >= 90) ||
        (streamFilterAccuracy === 'good' && row.accuracy >= 75 && row.accuracy < 90) ||
        (streamFilterAccuracy === 'low' && row.accuracy < 75);

      const matchDate = !streamFilterDate || row.rawDate === streamFilterDate || row.date === streamFilterDate;

      return matchSearch && matchDay && matchAccuracy && matchDate;
    });
  }, [perfRows, streamSearch, streamFilterDay, streamFilterAccuracy, streamFilterDate]);

  // Overview spotlight stats derived from customerSummary
  const performanceStats = useMemo(() => {
    const totalReps = customerSummary.exerciseMastery.reduce((acc, ex) => acc + ex.totalReps, 0);
    return {
      totalSessions: customerSummary.totalSessions,
      avgAccuracy: customerSummary.averageAccuracy,
      totalKcal: customerSummary.totalEnergyKcal,
      totalDuration: customerSummary.totalDurationMins,
      totalReps,
    };
  }, [customerSummary]);

  return (
    <div
      className="min-h-screen flex flex-col bg-[#F3F4F6] text-zinc-900"
      style={{ fontFamily: "'DM Sans', sans-serif" }}
    >
      {/* Top Floating Pill Navbar (Matching Landing Page) */}
      <header className="sticky top-0 z-50 w-full px-3 sm:px-6 lg:px-8 pt-3 sm:pt-4 pointer-events-none select-none">
        <div
          style={{
            background:
              'linear-gradient(135deg, rgba(11, 11, 15, 0.94) 0%, rgba(15, 23, 42, 0.96) 52%, rgba(200, 16, 46, 0.12) 100%)',
            backdropFilter: 'blur(22px) saturate(180%)',
            WebkitBackdropFilter: 'blur(22px) saturate(180%)',
          }}
          className="pointer-events-auto max-w-6xl mx-auto rounded-2xl border border-white/20 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6),inset_0_1px_1px_0_rgba(255,255,255,0.24),inset_0_-1px_1px_0_rgba(255,255,255,0.06)] relative overflow-visible transition-all duration-300"
        >
          {/* Subtle top light edge */}
          <div
            className="absolute top-0 inset-x-8 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent pointer-events-none"
            aria-hidden="true"
          />

          <div className="px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-4">
          {/* Left: FitSense Logo (Clicking returns to Landing Page) */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleLandingNavigate('home');
            }}
            className="flex items-center gap-2.5 py-1.5 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C8102E] cursor-pointer shrink-0"
            title="Return to Landing Page"
            aria-label="FitSense Home"
          >
            <img
              src={logoImage}
              alt="FitSense"
              className="h-7 sm:h-8 w-auto object-contain"
            />
          </a>

          {/* Center: Landing Page Nav Links (Matching Landing Page) */}
          <nav className="hidden md:flex items-center gap-1 xl:gap-2" aria-label="Primary Navigation">
            {[
              { label: 'About', id: 'about' },
              { label: 'Features', id: 'features' },
              { label: 'How It Works', id: 'how-it-works' },
              { label: 'Pricing', id: 'pricing' },
              { label: 'FAQ', id: 'faq' },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleLandingNavigate(item.id);
                }}
                className="min-h-[38px] px-3 inline-flex items-center text-xs xl:text-sm font-medium rounded-xl text-[#E4E4E7] hover:text-white hover:bg-white/[0.08] transition-all duration-200 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right: Just the Profile Trigger + Mobile Menu Button */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Unified Profile Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsProfileMenuOpen((prev) => !prev)}
                aria-expanded={isProfileMenuOpen}
                aria-haspopup="menu"
                aria-label="Open profile and page navigation menu"
                className={cn(
                  'flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border transition-all cursor-pointer select-none',
                  isProfileMenuOpen
                    ? 'bg-white/20 border-white ring-2 ring-white/25 text-white'
                    : 'bg-white/[0.08] hover:bg-white/[0.14] border-white/20 text-white'
                )}
              >
                <div className="relative w-8 h-8 rounded-full bg-gradient-to-br from-[#8B0000] to-red-700 text-white font-extrabold text-xs flex items-center justify-center shrink-0 border border-white/30">
                  <span>{userInitials}</span>
                  <span
                    className={cn(
                      'absolute bottom-0 right-0 w-2 h-2 rounded-full border border-[#0F172A]',
                      isPaidActive ? 'bg-emerald-400' : 'bg-blue-400'
                    )}
                  />
                </div>
                <div className="text-left hidden sm:block">
                  <p className="text-xs font-bold text-white leading-tight">{displayName.split(' ')[0]}</p>
                </div>
                <ChevronDown className={cn('w-3.5 h-3.5 text-zinc-300 transition-transform hidden sm:block', isProfileMenuOpen && 'rotate-180')} />
              </button>

              {/* Click-outside Backdrop + Profile Navigation Popover */}
              {isProfileMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsProfileMenuOpen(false)}
                  />

                  <div
                    role="menu"
                    aria-label="Profile and Page Navigation"
                    className="absolute right-0 top-[calc(100%+12px)] z-50 w-72 bg-white rounded-2xl shadow-[0_16px_45px_rgba(0,0,0,0.22)] border border-zinc-200 py-2 text-zinc-800 overflow-hidden"
                  >
                    {/* Top User Identity Header */}
                    <div className="px-4 py-3 flex items-center gap-3 border-b border-zinc-100">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#8B0000] to-red-700 text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs">
                        {userInitials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-zinc-900 truncate">{displayName}</p>
                        <p className="text-xs text-zinc-500 truncate">
                          {user?.email || customerSummary.email}
                        </p>
                      </div>
                    </div>

                    {/* Primary Page Navigation Section */}
                    <div className="py-1.5 px-2 space-y-0.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setActiveTab('performance');
                          setPerfSubTab('progress');
                          setIsProfileMenuOpen(false);
                        }}
                        className={cn(
                          'w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-left',
                          activeTab === 'performance' && perfSubTab === 'progress'
                            ? 'bg-zinc-100 text-zinc-950 font-bold'
                            : 'text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900'
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <TrendingUp className="w-4 h-4 text-[#8B0000]" />
                          <span>Athlete Performance</span>
                        </span>
                        {activeTab === 'performance' && perfSubTab === 'progress' && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#8B0000]" />
                        )}
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setActiveTab('performance');
                          setPerfSubTab('stream');
                          setIsProfileMenuOpen(false);
                        }}
                        className={cn(
                          'w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-left',
                          activeTab === 'performance' && perfSubTab === 'stream'
                            ? 'bg-zinc-100 text-zinc-950 font-bold'
                            : 'text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900'
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <Activity className="w-4 h-4 text-[#8B0000]" />
                          <span>Session Telemetry Stream</span>
                        </span>
                        <span className="text-[10px] font-mono font-bold text-zinc-500">
                          {perfRows.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setActiveTab('profile');
                          setIsProfileMenuOpen(false);
                        }}
                        className={cn(
                          'w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-left',
                          activeTab === 'profile'
                            ? 'bg-zinc-100 text-zinc-950 font-bold'
                            : 'text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900'
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <User className="w-4 h-4 text-[#8B0000]" />
                          <span>Profile &amp; Subscription</span>
                        </span>
                        {activeTab === 'profile' && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#8B0000]" />
                        )}
                      </button>
                    </div>

                    {/* Log out Action */}
                    <div className="pt-1.5 mt-1 border-t border-zinc-100 px-2 space-y-0.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          setShowLogoutConfirm(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-zinc-700 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer text-left"
                      >
                        <LogOut className="w-4 h-4 text-zinc-400" />
                        <span>Log out</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Mobile Menu Hamburger */}
            <button
              type="button"
              onClick={() => setIsMobileNavOpen((prev) => !prev)}
              aria-expanded={isMobileNavOpen}
              aria-label="Toggle navigation menu"
              className="lg:hidden min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border border-white/20 bg-white/[0.08] hover:bg-white/[0.14] text-white transition-all cursor-pointer"
            >
              {isMobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span>{isMobileNavOpen ? 'Close' : 'Menu'}</span>
            </button>
          </div>
        </div>

        {/* Mobile Drawer (Landing Page links) */}
        {isMobileNavOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="lg:hidden border-t border-white/15 px-4 sm:px-6 pt-3 pb-4 space-y-1.5 bg-[#0F172A]/98 text-white rounded-b-2xl"
          >
            <div className="pb-2 mb-2 border-b border-white/10 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Landing Page
              </span>
              <button
                type="button"
                onClick={() => handleLandingNavigate('home')}
                className="text-xs text-[#EF4444] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Go to Landing Page</span>
              </button>
            </div>

            {[
              { label: 'About', id: 'about' },
              { label: 'Features', id: 'features' },
              { label: 'How It Works', id: 'how-it-works' },
              { label: 'Pricing', id: 'pricing' },
              { label: 'FAQ', id: 'faq' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLandingNavigate(item.id)}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}

            <div className="pt-2 mt-2 border-t border-white/10 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 px-3.5 block mb-1">
                Customer Portal Views
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('performance');
                  setPerfSubTab('progress');
                  setIsMobileNavOpen(false);
                }}
                className={cn(
                  'w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer',
                  activeTab === 'performance' ? 'bg-[#8B0000] text-white' : 'text-zinc-200 hover:bg-white/10'
                )}
              >
                <TrendingUp className="w-4 h-4 text-red-200" />
                <span>Athlete Performance</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('profile');
                  setIsMobileNavOpen(false);
                }}
                className={cn(
                  'w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer',
                  activeTab === 'profile' ? 'bg-emerald-600 text-white' : 'text-zinc-200 hover:bg-white/10'
                )}
              >
                <CreditCard className="w-4 h-4 text-emerald-200" />
                <span>Profile &amp; Subscription</span>
              </button>
            </div>
          </nav>
        )}
        </div>
      </header>

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Logout"
          onClick={() => setShowLogoutConfirm(false)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#111827] border border-white/10 rounded-2xl p-6 w-full max-w-sm shadow-2xl text-white space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 flex-shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Confirm Logout</h3>
                <p className="text-xs text-zinc-400">Are you sure you want to log out of FitSense?</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLogoutConfirm(false);
                  onLogout();
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#8B0000] hover:bg-[#a00000] text-white shadow-lg shadow-red-950/50 transition-colors cursor-pointer"
              >
                Yes, Log Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 bg-[#F3F4F6]">
        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6 w-full">
          {/* Payment Success Toast / Banner */}
          {paymentSuccessNotice && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700 shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-emerald-950">Payment Notification</p>
                  <p className="text-xs text-emerald-800 mt-0.5">{paymentSuccessNotice}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaymentSuccessNotice(null)}
                className="text-emerald-700 hover:text-emerald-950 text-xs font-semibold px-2 py-1 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════════ */}
          {/* TAB 1: PROFILE & SUBSCRIPTION                                          */}
          {/* ══════════════════════════════════════════════════════════════════════ */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              {/* Top Page Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
                      Profile
                    </h1>
                    <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-red-50 text-[#8B0000] border border-red-200">
                      {isPaidActive ? `PRO ${tier}` : '14-Day Free Trial'}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-600 mt-1">
                    Manage your account details, physical anthropometrics, and active subscription plan.
                  </p>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={fetchCustomerData}
                    disabled={loading}
                    className="flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-zinc-700 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin text-[#8B0000]')} />
                    <span>Refresh Account</span>
                  </button>
                </div>
              </div>

              {/* Hero Executive Profile Banner */}
              <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-zinc-900 via-zinc-800 to-zinc-900 border border-zinc-800 p-6 sm:p-7 text-white shadow-lg">
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#8B0000] to-red-700 text-white font-extrabold text-2xl flex items-center justify-center shrink-0 shadow-md border-2 border-white/20">
                      {userInitials}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#8B0000] text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                          <User className="w-3 h-3" /> Customer Profile
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-zinc-200 text-[10px] font-bold">
                          Goal: {profile?.goal || 'Strength & Conditioning'}
                        </span>
                      </div>
                      <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                        {displayName}
                      </h2>
                      <p className="text-xs text-zinc-400 font-mono mt-1">
                        {user?.email || customerSummary.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 bg-white/10 border border-white/15 p-3.5 rounded-2xl shrink-0 backdrop-blur-xs">
                    <div className="text-center px-3 border-r border-white/15">
                      <p className="text-[10px] font-bold text-zinc-300 uppercase">Sessions</p>
                      <p className="text-base font-extrabold text-white mt-0.5">
                        {performanceStats.totalSessions}
                      </p>
                    </div>
                    <div className="text-center px-3 border-r border-white/15">
                      <p className="text-[10px] font-bold text-zinc-300 uppercase">Fitness Level</p>
                      <p className="text-base font-extrabold text-amber-400 mt-0.5">
                        {profile?.fitnessLevel ? `${profile.fitnessLevel}/5` : '3/5'}
                      </p>
                    </div>
                    <div className="text-center px-3 border-r border-white/15">
                      <p className="text-[10px] font-bold text-zinc-300 uppercase">Weight</p>
                      <p className="text-base font-extrabold text-white mt-0.5">
                        {profile?.weight ? `${profile.weight} kg` : '45 kg'}
                      </p>
                    </div>
                    <div className="text-center px-3">
                      <p className="text-[10px] font-bold text-zinc-300 uppercase">Height</p>
                      <p className="text-base font-extrabold text-white mt-0.5">
                        {profile?.height ? `${profile.height} cm` : '160 cm'}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              {/* Current Subscription & Days Remaining Section */}
              <section id="paymongo-membership-section" className="rounded-3xl bg-white border border-zinc-200/80 p-6 sm:p-8 shadow-sm scroll-mt-20">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-zinc-100">
                  <div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <CreditCard className="w-5 h-5 text-[#8B0000]" />
                      <h2 className="text-xl font-bold text-zinc-900 tracking-tight">My Subscription Plan</h2>
                      <span
                        className={cn(
                          'text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider inline-flex items-center gap-1',
                          isRefunded
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : isCancelled
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : subStatus === 'EXPIRED'
                            ? 'bg-zinc-100 text-zinc-700 border-zinc-300'
                            : isPaidActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        )}
                      >
                        {isRefunded ? (
                          <>
                            <RotateCcw className="w-3 h-3" />
                            Refunded
                          </>
                        ) : isCancelled ? (
                          <>
                            <Ban className="w-3 h-3" />
                            {hasFullAccess ? 'Cancelled · Access Active' : 'Cancelled'}
                          </>
                        ) : subStatus === 'EXPIRED' ? (
                          'Plan Expired'
                        ) : isPaidActive ? (
                          'Active Paid Plan'
                        ) : (
                          'Active Free Trial'
                        )}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-zinc-600">
                      Your current FitSense membership tier, access privileges, and remaining subscription days.
                    </p>
                  </div>

                  {/* Current Status Pill */}
                  <div className="flex items-center gap-2 self-start md:self-auto">
                    <div className="px-3.5 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center gap-2 text-xs">
                      <span
                        className={cn(
                          'w-2 h-2 rounded-full',
                          isRefunded
                            ? 'bg-rose-500'
                            : isCancelled
                            ? 'bg-amber-500'
                            : subStatus === 'EXPIRED'
                            ? 'bg-zinc-400'
                            : isPaidActive
                            ? 'bg-emerald-500'
                            : 'bg-blue-500'
                        )}
                      />
                      <span className="text-zinc-600 font-medium">Status:</span>
                      <span className="text-zinc-900 font-bold uppercase tracking-wider">
                        {isRefunded
                          ? 'REFUNDED'
                          : isCancelled
                          ? 'CANCELLED'
                          : subStatus === 'EXPIRED'
                          ? 'EXPIRED'
                          : isPaidActive
                          ? `PRO ${tier}`
                          : '14-Day Free Trial'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Cancellation / Refund Live Notice */}
                {(latestRefund || isCancelled) && (
                  <div className="pt-5 space-y-3">
                    {latestRefund && (
                      <div
                        className={cn(
                          'rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs',
                          isRefundPending
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : latestRefund.status === 'REFUNDED'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : latestRefund.status === 'FAILED'
                            ? 'bg-rose-50 border-rose-200 text-rose-900'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-800'
                        )}
                      >
                        <div className="flex items-start gap-2.5">
                          <Receipt className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold">
                              {isRefundPending
                                ? `Refund Request Pending Review (₱${Number(latestRefund.amountPhp || 0).toLocaleString('en-PH')})`
                                : latestRefund.status === 'REFUNDED'
                                ? `Refund Processed (₱${Number(latestRefund.amountPhp || 0).toLocaleString('en-PH')})`
                                : latestRefund.status === 'FAILED'
                                ? `Refund Processing Failed (₱${Number(latestRefund.amountPhp || 0).toLocaleString('en-PH')})`
                                : `Refund Request Declined`}
                            </p>
                            <p className="mt-0.5 leading-relaxed opacity-90">
                              {isRefundPending
                                ? 'Submitted for admin approval. Approved refunds return to your original PayMongo payment method within 5 to 10 business days.'
                                : latestRefund.status === 'REFUNDED'
                                ? `Returned via ${latestRefund.paymongoRefundId ? `PayMongo (${latestRefund.paymongoRefundId})` : 'PayMongo / billing adjustment'}. Subscribe below whenever you want to resume Pro access.`
                                : latestRefund.status === 'FAILED'
                                ? latestRefund.failureReason || 'PayMongo could not complete the refund yet. Support can retry from the admin panel.'
                                : latestRefund.adminNote || 'This refund request did not qualify under the billing policy.'}
                            </p>
                          </div>
                        </div>

                        {(latestRefund.status === 'REQUESTED' || latestRefund.status === 'PENDING') && (
                          <button
                            type="button"
                            disabled={withdrawLoading}
                            onClick={handleWithdrawRefundRequest}
                            className="shrink-0 min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold hover:bg-amber-100/70 transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                          >
                            {withdrawLoading ? 'Withdrawing...' : 'Withdraw Request'}
                          </button>
                        )}
                      </div>
                    )}

                    {isCancelled && !isRefunded && (
                      <div className="rounded-2xl p-4 bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                        <Ban className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                        <div>
                          <p className="font-bold">Subscription Renewal Cancelled</p>
                          <p className="mt-0.5 leading-relaxed">
                            {hasFullAccess && subscription?.subscriptionEndDate
                              ? `Auto-renewal is off. You keep full FitSense access until ${new Date(subscription.subscriptionEndDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}.`
                              : 'This subscription has been cancelled and will not renew. You can subscribe again anytime below.'}
                            {latestCancellation?.reason ? ` Reason: ${latestCancellation.reason}` : ''}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-6 items-stretch">
                  {/* Left Stacked Column: Subscribed Plan + Time Remaining */}
                  <div className="md:col-span-5 flex flex-col gap-4 justify-between">
                    {/* Card 1: Subscribed Plan */}
                    <div className="p-5 rounded-2xl bg-zinc-50 border border-zinc-200/80 flex items-center justify-between gap-4">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                          Subscribed Plan
                        </span>
                        <p className="text-xl font-extrabold text-zinc-900 leading-tight">
                          {effectivePlanCleared
                            ? 'No Active Plan'
                            : tier === 'YEARLY'
                            ? 'FitSense Pro Yearly'
                            : tier === 'MONTHLY'
                            ? 'FitSense Pro Monthly'
                            : '14-Day Free Trial'}
                        </p>
                        <p className="text-xs text-zinc-600 mt-1 font-medium">
                          {isRefunded
                            ? 'Latest payment refunded · Resubscribe anytime'
                            : isCancelled && effectivePlanCleared
                            ? 'Subscription cancelled · Select a plan below'
                            : tier === 'NONE'
                            ? 'Select Monthly or Yearly below to activate'
                            : tier === 'YEARLY'
                            ? '₱2,388 / year · Annual Billing'
                            : tier === 'MONTHLY'
                            ? '₱299 / month · Monthly Billing'
                            : '₱0 · Full Trial Membership'}
                        </p>
                      </div>
                      <span className="p-2.5 rounded-xl bg-red-50 text-[#8B0000] border border-red-200 shrink-0">
                        <CreditCard className="w-5 h-5" />
                      </span>
                    </div>

                    {/* Card 2: Days Left */}
                    <div className="p-5 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                            Time Remaining
                          </span>
                          <div className="flex items-baseline gap-2">
                            <p className="text-2xl font-extrabold text-zinc-900 font-mono leading-none">
                              {daysRemaining} <span className="text-sm font-bold text-zinc-600">days left</span>
                            </p>
                            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                              of {effectivePlanCleared ? '0' : tier === 'YEARLY' ? '365' : tier === 'MONTHLY' ? '30' : '14'} days
                            </span>
                          </div>
                        </div>
                        <span className="p-2.5 rounded-xl bg-blue-50 text-blue-600 border border-blue-200 shrink-0">
                          <Clock className="w-5 h-5" />
                        </span>
                      </div>
                      <div className="w-full h-2 bg-zinc-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#8B0000] rounded-full transition-all"
                          style={{
                            width: `${daysRemaining <= 0
                              ? 0
                              : Math.min(
                                  100,
                                  Math.max(
                                    8,
                                    Math.round(
                                      (daysRemaining / (tier === 'YEARLY' ? 365 : tier === 'MONTHLY' ? 30 : 14)) * 100
                                    )
                                  )
                                )}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Plan Entitlements */}
                  <div className="md:col-span-7 p-5 sm:p-6 rounded-2xl bg-zinc-50 border border-zinc-200/80 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                          Plan Entitlements
                        </span>
                        <p className="text-base font-extrabold text-zinc-900">
                          {isRefunded || !hasFullAccess
                            ? 'Pro Features Paused'
                            : tier === 'YEARLY'
                            ? 'Pro Yearly Benefits Included'
                            : tier === 'MONTHLY'
                            ? 'Pro Monthly Benefits Included'
                            : '14-Day Free Trial Benefits'}
                        </p>
                      </div>
                      <span className="p-2.5 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 shrink-0">
                        <Sparkles className="w-5 h-5" />
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5 text-xs text-zinc-700 pt-1">
                      {(tier === 'YEARLY'
                        ? [
                            'All features in Monthly Plan included',
                            '4 Full Months Free (Save 33%)',
                          ]
                        : tier === 'MONTHLY'
                        ? [
                            'Everything in 14-Day Free Trial',
                            'Unlimited AI Workout Plan Generations',
                            'Real-time Posture & Alignment Guidance',
                            'Biometrics, Calorie & Rep Accuracy Analytics',
                          ]
                        : [
                            'Full Real-Time AI Camera Pose Tracking',
                            'Real-time Rep Counting & Form Guidance',
                            'Personalized Weekly AI Workout Plans',
                            'Joint Angle Lockout & Posture Verification',
                            'Workout Logging & Calorie Burn Analytics',
                          ]
                      ).map((benefit, idx) => (
                        <div key={idx} className="flex items-start gap-2 bg-white/80 px-3 py-2 rounded-xl border border-zinc-200/70">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span className="font-medium leading-snug">{benefit}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Cancellation & Refund Actions Bar */}
                <div className="mt-5 p-4 sm:p-5 rounded-2xl bg-zinc-50 border border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-zinc-900">Manage Subscription &amp; Billing</p>
                    <p className="text-[11px] text-zinc-600 mt-0.5">
                      {canCancelPlan || canRequestRefund
                        ? 'Cancel auto-renewal anytime, request a PayMongo refund, or review our Refund Policy.'
                        : 'Review how PayMongo billing, renewals, and refund eligibility work for FitSense Pro.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowRefundPolicyModal(true)}
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white border border-zinc-300 hover:border-zinc-400 hover:bg-zinc-100 text-zinc-700 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
                    >
                      <Receipt className="w-3.5 h-3.5 text-zinc-600" />
                      <span>Refund Policy</span>
                    </button>
                    {canRequestRefund && (
                      <button
                        type="button"
                        onClick={() => {
                          setRefundError(null);
                          setShowRefundModal(true);
                        }}
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white border border-zinc-300 hover:border-zinc-400 hover:bg-zinc-100 text-zinc-800 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-zinc-700" />
                        <span>Request Refund</span>
                      </button>
                    )}
                    {canCancelPlan && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelError(null);
                          setCancelImmediately(true);
                          setShowCancelModal(true);
                        }}
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-800 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700"
                      >
                        <Ban className="w-3.5 h-3.5 text-rose-700" />
                        <span>Cancel Subscription</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Upgrade / Subscribe via PayMongo Action Card */}
                <div className="mt-6 pt-6 border-t border-zinc-100">
                  <div className="rounded-2xl bg-gradient-to-br from-zinc-50 to-red-50/30 border border-zinc-200/90 p-5 sm:p-6 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-[#8B0000]" />
                          <h3 className="text-base font-bold text-zinc-900">
                            {isPaidActive ? 'Extend or Upgrade FitSense Pro' : 'Upgrade to FitSense Pro'}
                          </h3>
                        </div>
                        <p className="text-xs text-zinc-600 mt-1">
                          Seamless activation with GCash, Maya, Visa/Mastercard, or GrabPay via PayMongo.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 self-start sm:self-auto text-[11px] font-semibold text-zinc-500">
                        <Lock className="w-3.5 h-3.5 text-emerald-600" />
                        <span>256-bit Secure PayMongo Gateway</span>
                      </div>
                    </div>

                    {/* Plan Options Selector */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-5">
                      {/* Option 1: Monthly */}
                      <button
                        type="button"
                        onClick={() => setSelectedUpgradePlan('MONTHLY')}
                        className={cn(
                          'p-4 rounded-xl border text-left transition-all cursor-pointer relative',
                          selectedUpgradePlan === 'MONTHLY'
                            ? 'bg-white border-[#8B0000] ring-2 ring-[#8B0000]/20 shadow-sm'
                            : 'bg-white/70 border-zinc-200 hover:border-zinc-300'
                        )}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold text-zinc-900">Pro Monthly</span>
                          <span className="text-xs font-extrabold text-[#8B0000]">₱299 / mo</span>
                        </div>
                        <p className="text-[11px] text-zinc-500">
                          Flexible month-to-month access. Cancel anytime in 1 click.
                        </p>
                      </button>

                      {/* Option 2: Yearly */}
                      <button
                        type="button"
                        onClick={() => setSelectedUpgradePlan('YEARLY')}
                        className={cn(
                          'p-4 rounded-xl border text-left transition-all cursor-pointer relative overflow-hidden',
                          selectedUpgradePlan === 'YEARLY'
                            ? 'bg-white border-emerald-600 ring-2 ring-emerald-600/20 shadow-sm'
                            : 'bg-white/70 border-zinc-200 hover:border-zinc-300'
                        )}
                      >
                        <span className="absolute top-0 right-0 px-2 py-0.5 rounded-bl-lg bg-emerald-600 text-[10px] font-bold text-white uppercase tracking-wider">
                          Save 33%
                        </span>
                        <div className="flex items-center justify-between mb-1.5 pr-14">
                          <span className="text-xs font-bold text-zinc-900">Pro Yearly</span>
                          <span className="text-xs font-extrabold text-emerald-700">₱2,388 / yr</span>
                        </div>
                        <p className="text-[11px] text-zinc-500">
                          Only ₱199 / mo (₱199 × 12). Save ₱1,200/yr with full access.
                        </p>
                      </button>
                    </div>

                    {/* Error Banner */}
                    {checkoutError && (
                      <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                        <span className="flex-1">{checkoutError}</span>
                      </div>
                    )}

                    {/* Checkout CTA Button and Payment Badges */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-2 flex-wrap text-xs text-zinc-500">
                        <span className="font-semibold text-zinc-600">Accepted via PayMongo:</span>
                        <div className="flex items-center gap-1">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">GCash</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">Maya</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-violet-50 text-violet-700 border border-violet-200">Cards</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">GrabPay</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={checkoutLoading}
                        onClick={() => handleInitiatePaymongoCheckout(selectedUpgradePlan)}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#8B0000] hover:bg-[#a00000] text-white text-xs font-bold shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-60"
                      >
                        {checkoutLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Connecting to PayMongo...</span>
                          </>
                        ) : (
                          <>
                            <CreditCard className="w-4 h-4" />
                            <span>
                              Subscribe {selectedUpgradePlan === 'YEARLY' ? 'Yearly (₱2,388)' : 'Monthly (₱299)'}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Profile & Gear Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Personal & Physical Anthropometrics */}
                <section className="p-6 rounded-3xl bg-white border border-zinc-200/80 shadow-sm space-y-4">
                  <div className="flex items-center gap-2.5">
                    <User className="w-5 h-5 text-[#8B0000]" />
                    <h3 className="text-base font-bold text-zinc-900">Personal &amp; Anthropometrics</h3>
                  </div>

                  <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-600 font-medium">Full Name:</span>
                      <span className="text-zinc-900 font-bold">{displayName}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-600 font-medium">Email Address:</span>
                      <span className="text-zinc-900 font-mono font-medium">{user?.email || customerSummary.email}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-600 font-medium">Gender:</span>
                      <span className="text-zinc-900 font-bold">{profile?.gender || 'Not specified'}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-600 font-medium">Age:</span>
                      <span className="text-zinc-900 font-bold">{profile?.age ? `${profile.age} years old` : 'Not specified'}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-600 font-medium">Weight &amp; Height:</span>
                      <span className="text-zinc-900 font-bold">
                        {profile?.weight ? `${profile.weight} kg` : '45 kg'} · {profile?.height ? `${profile.height} cm` : '160 cm'}
                      </span>
                    </div>
                    {profile?.somatotype && (
                      <div className="flex items-center justify-between text-xs gap-4">
                        <span className="text-zinc-600 font-medium shrink-0">Body Type:</span>
                        <span className="text-zinc-900 font-bold text-right">{profile.somatotype}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-600 font-medium">Primary Fitness Goal:</span>
                      <span className="text-zinc-900 font-bold">{profile?.goal || 'Strength & Conditioning'}</span>
                    </div>
                  </div>
                </section>

                {/* Equipment & Target Areas */}
                <section className="p-6 rounded-3xl bg-white border border-zinc-200/80 shadow-sm space-y-4">
                  <div className="flex items-center gap-2.5">
                    <Dumbbell className="w-5 h-5 text-amber-600" />
                    <h3 className="text-base font-bold text-zinc-900">Target Muscle &amp; Gear</h3>
                  </div>

                  <div className="space-y-3.5">
                    <div>
                      <p className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">Target Areas:</p>
                      <div className="flex flex-wrap gap-2">
                        {targetAreas.map((area: string) => (
                          <span
                            key={area}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 text-zinc-800 border border-zinc-200"
                          >
                            {area}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">Available Equipment:</p>
                      <div className="flex flex-wrap gap-2">
                        {equipmentList.map((item: string) => (
                          <span
                            key={item}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 text-zinc-800 border border-zinc-200"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-zinc-100 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-zinc-500 block text-[11px]">Session Duration:</span>
                        <span className="text-zinc-900 font-bold">{profile?.workoutDuration || '< 20 mins'}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block text-[11px]">Environment:</span>
                        <span className="text-zinc-900 font-bold">{profile?.environment || 'Home Gym'}</span>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════════ */}
          {/* TAB 2: ATHLETE PERFORMANCE (ADMIN-MIRRORED LAYOUT & THEME)             */}
          {/* ══════════════════════════════════════════════════════════════════════ */}
          {activeTab === 'performance' && (
            <div className="space-y-6">
              {/* Top Header & Sub-Tab Switcher */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
                      Athlete Performance
                    </h1>
                    <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-red-50 text-[#8B0000] border border-red-200">
                      {perfRows.length} Session{perfRows.length === 1 ? '' : 's'} Logged
                    </span>
                  </div>
                  <p className="text-sm text-zinc-600 mt-1">
                    Track your weekly training program, exercises completed with camera form precision, sets executed, and biomechanical progression cues.
                  </p>
                </div>

                {/* View Mode Sub-Tabs + Refresh */}
                <div className="flex items-center gap-2 self-start lg:self-auto flex-wrap">
                  <div className="inline-flex p-1 bg-zinc-200/80 rounded-2xl border border-zinc-300/60">
                    <button
                      type="button"
                      onClick={() => setPerfSubTab('progress')}
                      className={cn(
                        'flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B0000]',
                        perfSubTab === 'progress'
                          ? 'bg-[#8B0000] text-white shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-900'
                      )}
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Program Journey &amp; AI Insights</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPerfSubTab('stream')}
                      className={cn(
                        'flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B0000]',
                        perfSubTab === 'stream'
                          ? 'bg-[#8B0000] text-white shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-900'
                      )}
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>Session Stream ({perfRows.length})</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={fetchPerformanceData}
                    disabled={perfLoading}
                    className="flex items-center justify-center p-2.5 min-w-[42px] min-h-[42px] text-zinc-700 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 shadow-xs transition-all cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B0000]"
                    title="Refresh workout logs"
                  >
                    <RefreshCw className={cn('w-4 h-4', perfLoading && 'animate-spin text-[#8B0000]')} />
                  </button>
                </div>
              </div>

              {/* Error Banner */}
              {perfError && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-sm">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{perfError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={fetchPerformanceData}
                    className="font-semibold underline text-rose-700 hover:text-rose-900 cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Loading State when initial fetch is running */}
              {perfLoading && perfRows.length === 0 && perfPlans.length === 0 && (
                <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-xs p-14 text-center space-y-3">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#8B0000] mx-auto" />
                  <p className="text-sm font-semibold text-zinc-800">Loading your workout program and session telemetry...</p>
                  <p className="text-xs text-zinc-500">Syncing prescribed split days and camera accuracy scores.</p>
                </div>
              )}

              {/* ── SUB-TAB 1: PROGRAM JOURNEY & AI INSIGHTS ── */}
              {(!perfLoading || perfRows.length > 0 || perfPlans.length > 0) && perfSubTab === 'progress' && (
                <div className="space-y-6">
                  {/* Customer Executive Header & Weekly Program Banner */}
                  <div className="bg-gradient-to-r from-zinc-900 via-zinc-800 to-zinc-900 rounded-3xl p-5 sm:p-6 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4 border border-zinc-800">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#8B0000] text-white text-[10px] font-black uppercase tracking-wider">
                          CUSTOMER PROFILE
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-zinc-200 text-[10px] font-bold">
                          {customerSummary.fitnessLevel}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-zinc-200 text-[10px] font-bold">
                          Goal: {customerSummary.goal}
                        </span>
                      </div>
                      <h2 className="text-xl font-black tracking-tight text-white">{customerSummary.athleteName}</h2>
                      <p className="text-xs text-zinc-400 font-mono">{customerSummary.email}</p>
                    </div>

                    <div className="bg-white/10 border border-white/15 rounded-2xl px-4 py-3 flex items-center gap-3 backdrop-blur-xs">
                      <div className="w-10 h-10 rounded-xl bg-[#8B0000] flex items-center justify-center shrink-0 text-white">
                        <Layers className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-red-200 uppercase tracking-widest">CURRENT WEEKLY PROGRAM</p>
                        <p className="text-sm font-extrabold text-white tracking-tight">{customerSummary.programName}</p>
                      </div>
                    </div>
                  </div>

                  {/* 4 Executive Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-bold uppercase text-zinc-500 tracking-wider">Weekly Split Days</p>
                        <Layers className="w-4 h-4 text-blue-600" />
                      </div>
                      <h3 className="text-2xl font-extrabold text-zinc-900">
                        {customerSummary.daysPerformance.length} Split Days
                      </h3>
                      <p className="text-xs text-zinc-600 font-medium">
                        {customerSummary.daysPerformance.filter((d) => d.sessionsCount > 0).length} active workout days
                      </p>
                    </div>

                    <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-bold uppercase text-zinc-500 tracking-wider">Sets Volume</p>
                        <Activity className="w-4 h-4 text-[#8B0000]" />
                      </div>
                      <h3 className="text-2xl font-extrabold text-zinc-900">
                        {customerSummary.totalCompletedSets} / {customerSummary.totalPrescribedSets} Sets
                      </h3>
                      <p className="text-xs text-zinc-600 font-medium">
                        {customerSummary.totalCompletedSets} Completed · {Math.max(0, customerSummary.totalPrescribedSets - customerSummary.totalCompletedSets)} Incomplete ({customerSummary.totalSessions} Sessions)
                      </p>
                    </div>

                    <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-bold uppercase text-zinc-500 tracking-wider">Form Accuracy</p>
                        <Award className="w-4 h-4 text-emerald-600" />
                      </div>
                      <h3 className="text-2xl font-extrabold text-emerald-700">
                        {customerSummary.averageAccuracy}%
                      </h3>
                      <p className="text-xs text-zinc-600 font-medium">Lifetime camera form precision</p>
                    </div>

                    <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-bold uppercase text-zinc-500 tracking-wider">Total Volume</p>
                        <Flame className="w-4 h-4 text-orange-600" />
                      </div>
                      <h3 className="text-2xl font-extrabold text-orange-600">
                        {customerSummary.totalEnergyKcal.toLocaleString()} kcal
                      </h3>
                      <p className="text-xs text-zinc-600 font-medium">
                        {formatDuration(customerSummary.totalDurationSecs ?? customerSummary.totalDurationMins * 60)} trained
                      </p>
                    </div>
                  </div>

                  {/* ── Weekly Training Plans & Split Programs (Bundled Weekly Cards) ── */}
                  <div className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-3xl border border-zinc-200/80 p-5 shadow-xs">
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h3 className="font-bold text-zinc-900 text-lg">
                            Weekly Plans &amp; Split Programs
                          </h3>
                          <span className="text-xs font-mono font-bold text-[#8B0000] bg-red-50 px-2.5 py-0.5 rounded-full border border-red-200">
                            Active Weekly Plan
                          </span>
                        </div>
                        <p className="text-xs text-zinc-600 mt-0.5">
                          Weekly routine bundling your daily splits. Click the weekly card to inspect each day&apos;s routine blueprint and workouts performed.
                        </p>
                      </div>

                      <span className="text-xs font-semibold text-zinc-600 bg-zinc-100 px-3 py-1.5 rounded-xl border border-zinc-200 shrink-0 self-start sm:self-auto">
                        Interactive Weekly Card
                      </span>
                    </div>

                    {customerSummary.weeklyCards.length > 0 ? (
                      <div className="space-y-4">
                        {customerSummary.weeklyCards.map((card) => {
                          const isExpanded = expandedWeeklyCardId === card.id;

                          return (
                            <div
                              key={card.id}
                              className={cn(
                                'bg-white rounded-3xl border shadow-xs transition-all overflow-hidden',
                                isExpanded
                                  ? 'border-[#8B0000] ring-2 ring-[#8B0000]/15'
                                  : 'border-zinc-200/90 hover:border-zinc-300'
                              )}
                            >
                              {/* Weekly Card Header / Clickable Surface */}
                              <div
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                  setExpandedWeeklyCardId((prev) => (prev === card.id ? null : card.id));
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setExpandedWeeklyCardId((prev) => (prev === card.id ? null : card.id));
                                  }
                                }}
                                className="p-5 sm:p-6 cursor-pointer space-y-4 select-none hover:bg-zinc-50/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#8B0000]"
                              >
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                  <div className="space-y-1.5">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="px-2.5 py-0.5 rounded-lg bg-[#8B0000] text-white text-xs font-black tracking-wide">
                                        ACTIVE WEEKLY PLAN
                                      </span>
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-zinc-100 text-zinc-800 text-xs font-bold border border-zinc-200">
                                        <Calendar className="w-3.5 h-3.5 text-[#8B0000]" />
                                        Week: {card.weekRange}
                                      </span>
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                                        {card.status === 'Active' ? 'Active Program' : 'Completed Week'}
                                      </span>
                                    </div>

                                    <h4 className="text-xl font-black text-zinc-900 tracking-tight">
                                      {card.name}
                                    </h4>
                                    <p className="text-xs text-zinc-600">
                                      {card.scheduledCount} Prescribed Days · {card.days.filter((d) => d.sessionsCount > 0).length} Days Trained · {card.totalCompletedSets} Completed Exercise Sets · {Math.max(0, card.totalPrescribedSets - card.totalCompletedSets)} Incomplete Exercise Sets · {formatDuration(card.totalDurationSecs ?? card.totalDurationMins * 60)} · {card.totalEnergyKcal} kcal
                                    </p>
                                  </div>

                                  {/* Right Badges */}
                                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 flex-wrap">
                                    <span
                                      className={cn(
                                        'text-xs font-extrabold px-3 py-1 rounded-xl border font-mono inline-block',
                                        card.averageAccuracy >= 90
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                          : card.averageAccuracy >= 75
                                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                                          : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                                      )}
                                    >
                                      {card.averageAccuracy}% Form Precision
                                    </span>
                                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                                      <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200">
                                        {card.totalCompletedSets >= card.totalPrescribedSets && card.totalPrescribedSets > 0 ? '✓ ' : ''}
                                        {card.totalCompletedSets} Completed Exercise Sets
                                      </span>
                                      {card.totalPrescribedSets > card.totalCompletedSets && (
                                        <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-200">
                                          {card.totalPrescribedSets - card.totalCompletedSets} Incomplete Exercise Sets
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Day Split Chips inside the Weekly Card */}
                                <div className="pt-3 border-t border-zinc-100">
                                  <p className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider mb-2">
                                    Weekly Split Routines ({card.days.length} Days Bundled in this Program)
                                  </p>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    {card.days.map((d) => (
                                      <button
                                        key={d.day}
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setExpandedWeeklyCardId(card.id);
                                          setSelectedDayFilter(d.day);
                                        }}
                                        className={cn(
                                          'px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B0000]',
                                          d.sessionsCount > 0
                                            ? 'bg-emerald-50/70 text-emerald-900 border-emerald-200 hover:bg-emerald-100/80'
                                            : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                                        )}
                                      >
                                        <span className="font-bold text-zinc-900">{d.day}</span>
                                        <span className="text-zinc-400">·</span>
                                        <span className="truncate max-w-[140px] font-medium">{d.planName}</span>
                                        {d.sessionsCount > 0 ? (
                                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-200/80 text-emerald-900 text-[10px] font-mono font-extrabold">
                                            ✓ {d.completedSetsCount}/{d.totalPrescribedSetsCount}s
                                          </span>
                                        ) : (
                                          <span className="px-1.5 py-0.5 rounded-md bg-zinc-200/70 text-zinc-600 text-[10px] font-mono">
                                            0/{d.totalPrescribedSetsCount}s
                                          </span>
                                        )}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                {/* Click Toggle & Expand Button */}
                                <div className="pt-2 flex items-center justify-between gap-3 text-xs flex-wrap">
                                  <div className="flex items-center gap-2 font-bold text-[#8B0000]">
                                    {isExpanded ? (
                                      <>
                                        <ChevronUp className="w-4 h-4 text-[#8B0000]" />
                                        <span>Showing Each Day&apos;s Performed Workouts (Click Card to Collapse)</span>
                                      </>
                                    ) : (
                                      <>
                                        <ChevronDown className="w-4 h-4 text-[#8B0000]" />
                                        <span>Click Weekly Card to Show Each Day&apos;s Performed Workouts &amp; Routine Blueprint</span>
                                      </>
                                    )}
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setExpandedWeeklyCardId(isExpanded ? null : card.id);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 transition-colors cursor-pointer"
                                  >
                                    <Maximize2 className="w-3.5 h-3.5 text-zinc-500" />
                                    <span>{isExpanded ? 'Collapse Details' : 'Expand Details'}</span>
                                  </button>
                                </div>
                              </div>

                              {/* ── EXPANDED VIEW: Each Day of the Week & Performed Workouts ── */}
                              {isExpanded && (
                                <div className="border-t border-zinc-200 bg-zinc-50/70 p-5 sm:p-6 space-y-5">
                                  {/* Day Filter Chips */}
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-200 pb-3.5">
                                    <div>
                                      <h5 className="font-extrabold text-zinc-900 text-base">
                                        Daily Routine Breakdown &amp; Performed Workouts
                                      </h5>
                                      <p className="text-xs text-zinc-600">
                                        Select a day to filter or inspect workouts completed on each scheduled split day.
                                      </p>
                                    </div>

                                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedDayFilter('all')}
                                        className={cn(
                                          'px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border shrink-0 flex items-center gap-1.5',
                                          selectedDayFilter === 'all'
                                            ? 'bg-zinc-900 text-white border-zinc-900'
                                            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                                        )}
                                      >
                                        <span>All Days</span>
                                        <span
                                          className={cn(
                                            'text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md',
                                            selectedDayFilter === 'all' ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-700'
                                          )}
                                        >
                                          {card.days.length}
                                        </span>
                                      </button>

                                      {card.days.map((day) => {
                                        const isDayActive = selectedDayFilter.toLowerCase() === day.day.toLowerCase();
                                        const hasSess = day.sessionsCount > 0;

                                        return (
                                          <button
                                            key={day.day}
                                            type="button"
                                            onClick={() => setSelectedDayFilter(day.day)}
                                            className={cn(
                                              'px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border shrink-0 flex items-center gap-1.5',
                                              isDayActive
                                                ? 'bg-[#8B0000] text-white border-[#8B0000]'
                                                : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                                            )}
                                          >
                                            <span>{day.day}</span>
                                            {hasSess ? (
                                              <span
                                                className={cn(
                                                  'text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded-md',
                                                  isDayActive
                                                    ? 'bg-emerald-400 text-zinc-950'
                                                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                )}
                                              >
                                                ✓ {day.completedSetsCount}/{day.totalPrescribedSetsCount}s
                                              </span>
                                            ) : (
                                              <span
                                                className={cn(
                                                  'text-[10px] font-mono px-1.5 py-0.5 rounded-md',
                                                  isDayActive ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-500'
                                                )}
                                              >
                                                0/{day.totalPrescribedSetsCount}s
                                              </span>
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* Render Each Day Card */}
                                  <div className="grid grid-cols-1 gap-4">
                                    {card.days
                                      .filter(
                                        (d) =>
                                          selectedDayFilter === 'all' ||
                                          d.day.toLowerCase() === selectedDayFilter.toLowerCase()
                                      )
                                      .map((d, dIdx) => {
                                        const hasSessions = d.sessionsCount > 0;

                                        return (
                                          <div
                                            key={d.day || dIdx}
                                            className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs p-5 space-y-4"
                                          >
                                            {/* Day Card Header */}
                                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-zinc-100 pb-3.5">
                                              <div>
                                                <div className="flex items-center gap-2 flex-wrap">
                                                  <span className="px-3 py-1 rounded-xl bg-zinc-900 text-white text-xs font-black tracking-wide">
                                                    {d.day} Split
                                                  </span>
                                                  <span className="px-2.5 py-0.5 rounded-lg bg-red-50 text-[#8B0000] text-xs font-extrabold border border-red-200">
                                                    {card.name}
                                                  </span>
                                                  {d.isScheduled ? (
                                                    <span className="text-[11px] font-bold text-zinc-600 bg-zinc-100 px-2.5 py-0.5 rounded-lg border border-zinc-200">
                                                      Prescribed Split Routine
                                                    </span>
                                                  ) : (
                                                    <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                                                      Additional Active Workout Day
                                                    </span>
                                                  )}
                                                  {hasSessions && (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-zinc-100 text-zinc-800 text-xs font-bold border border-zinc-200">
                                                      <Calendar className="w-3 h-3 text-[#8B0000]" />
                                                      Week: {d.weekRange}
                                                    </span>
                                                  )}
                                                </div>

                                                <div className="mt-2">
                                                  <h4 className="text-lg font-black text-zinc-900 tracking-tight">{d.planName}</h4>
                                                  <p className="text-xs text-zinc-600 mt-0.5">
                                                    {hasSessions
                                                      ? `Last completed on ${d.lastCompletedDate} · ${formatDuration(d.totalDurationSecs ?? d.totalDurationMins * 60)} trained · ${d.totalEnergyKcal} kcal burned`
                                                      : 'Scheduled weekly split routine · Awaiting your first session completion'}
                                                  </p>
                                                </div>
                                              </div>

                                              {/* Status & Accuracy Badge */}
                                              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 flex-wrap">
                                                {hasSessions ? (
                                                  <>
                                                    <span
                                                      className={cn(
                                                        'text-xs font-extrabold px-3 py-1 rounded-xl border font-mono inline-block',
                                                        d.averageAccuracy >= 90
                                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                          : d.averageAccuracy >= 75
                                                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                          : 'bg-rose-50 text-rose-700 border-rose-200'
                                                      )}
                                                    >
                                                      {d.averageAccuracy}% Avg Form
                                                    </span>
                                                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                                                      <span
                                                        className={cn(
                                                          'text-xs font-bold px-2.5 py-1 rounded-xl border font-mono',
                                                          d.completedSetsCount > 0
                                                            ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                                                            : 'text-zinc-700 bg-zinc-100 border-zinc-200'
                                                        )}
                                                      >
                                                        {d.completedSetsCount >= d.totalPrescribedSetsCount && d.totalPrescribedSetsCount > 0 ? '✓ ' : ''}
                                                        {d.completedSetsCount} Completed Exercise Sets
                                                      </span>
                                                      {d.totalPrescribedSetsCount > d.completedSetsCount && (
                                                        <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-200 font-mono">
                                                          {d.totalPrescribedSetsCount - d.completedSetsCount} Incomplete Exercise Sets
                                                        </span>
                                                      )}
                                                    </div>
                                                  </>
                                                ) : (
                                                  <span className="text-xs font-bold text-amber-800 bg-amber-50 px-3 py-1 rounded-xl border border-amber-200">
                                                    Scheduled · Awaiting Session
                                                  </span>
                                                )}
                                              </div>
                                            </div>

                                            {/* Split Content: Workouts Performed vs Prescribed Blueprint */}
                                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                              {/* Left: Workouts & Exercises Performed on this Day */}
                                              <div className="bg-zinc-50/80 rounded-xl p-4 border border-zinc-200/80 space-y-3">
                                                <div className="flex items-center justify-between border-b border-zinc-200/70 pb-2 gap-2 flex-wrap">
                                                  <div className="flex items-center gap-2">
                                                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                                    <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                                                      Workouts Performed on {d.day} ({d.exercisesDone.length} Exercise{d.exercisesDone.length !== 1 ? 's' : ''})
                                                    </h5>
                                                  </div>
                                                  {hasSessions && (
                                                    <span className="text-[11px] font-mono font-semibold text-zinc-600">
                                                      {d.completedSetsCount} / {d.totalPrescribedSetsCount} Sets Done ({d.sessionsCount} Logs)
                                                    </span>
                                                  )}
                                                </div>

                                                {d.exercisesDone.length > 0 ? (
                                                  <div className="space-y-2">
                                                    {d.exercisesDone.map((ex, exIdx) => (
                                                        <div
                                                          key={exIdx}
                                                          className="p-3 bg-white rounded-xl border border-zinc-200 text-xs shadow-2xs space-y-2.5 transition-colors hover:border-zinc-300"
                                                        >
                                                          {/* Header: Exercise Name, Date & Form Accuracy */}
                                                          <div className="flex items-start justify-between gap-3">
                                                            <div className="min-w-0 flex-1">
                                                              <h6 className="font-bold text-zinc-900 text-sm leading-snug break-words">
                                                                {ex.name}
                                                              </h6>
                                                              {ex.lastPerformedDate && (
                                                                <p className="text-[11px] text-zinc-500 font-mono mt-0.5 whitespace-nowrap">
                                                                  Completed {ex.lastPerformedDate}
                                                                </p>
                                                              )}
                                                            </div>
                                                            <div className="flex items-center gap-1.5 flex-shrink-0">
                                                              <span
                                                                className={cn(
                                                                  'font-extrabold px-2.5 py-1 rounded-md border text-xs whitespace-nowrap',
                                                                  ex.avgAccuracy >= 90
                                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                    : ex.avgAccuracy >= 75
                                                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                                                )}
                                                              >
                                                                {ex.avgAccuracy}% Form
                                                              </span>
                                                              {ex.isTargetReached && (
                                                                <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold text-[10px] whitespace-nowrap">
                                                                  Target Reached
                                                                </span>
                                                              )}
                                                            </div>
                                                          </div>

                                                          {/* Metrics Strip */}
                                                          <div className="flex items-center gap-1.5 flex-wrap font-mono text-xs pt-1 border-t border-zinc-100">
                                                            <span className="bg-zinc-100 px-2.5 py-1 rounded-md border border-zinc-200 font-bold text-zinc-800 text-[11px]">
                                                              {ex.sets} sets · {ex.reps} reps
                                                            </span>
                                                            <span className="inline-flex items-center gap-1 bg-orange-50 px-2.5 py-1 rounded-md border border-orange-200 text-orange-800 font-black text-[11px]">
                                                              <Flame className="w-3.5 h-3.5 text-orange-500" />
                                                              <span>{ex.completedKcal ?? 0} kcal</span>
                                                            </span>
                                                            <span className="inline-flex items-center gap-1 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200 text-blue-800 font-black text-[11px]">
                                                              <Clock className="w-3.5 h-3.5 text-blue-600" />
                                                              <span>{formatDuration(ex.completedDurationSeconds || (ex.completedDurationMinutes ? ex.completedDurationMinutes * 60 : 0))}</span>
                                                            </span>
                                                          </div>
                                                        </div>
                                                      ))}
                                                  </div>
                                                ) : (
                                                  <div className="py-8 px-4 text-center text-xs text-zinc-600 bg-white rounded-xl border border-dashed border-zinc-300">
                                                    <p className="font-semibold text-zinc-800">No workout sessions logged yet for {d.day}</p>
                                                    <p className="text-[11px] text-zinc-500 mt-1">
                                                      Complete this day&apos;s routine with camera form tracking in the FitSense app to display sets, reps, and accuracy here.
                                                    </p>
                                                  </div>
                                                )}
                                              </div>

                                              {/* Right: Prescribed Routine Blueprint */}
                                              <div className="bg-zinc-50/80 rounded-xl p-4 border border-zinc-200/80 space-y-3">
                                                <div className="flex items-center justify-between border-b border-zinc-200/70 pb-2 gap-2 flex-wrap">
                                                  <div className="flex items-center gap-2">
                                                    <Dumbbell className="w-4 h-4 text-[#8B0000]" />
                                                    <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                                                      Prescribed Routine Blueprint ({d.prescribedExercises.length} Target Exercises)
                                                    </h5>
                                                  </div>
                                                  <span className="text-[11px] font-mono text-zinc-500">
                                                    {d.prescribedExercises.filter((p) => p.isFullyCompleted).length}/{d.prescribedExercises.length} Fully Completed
                                                  </span>
                                                </div>

                                                {d.prescribedExercises.length > 0 ? (
                                                  <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
                                                    {d.prescribedExercises.map((pex, pIdx) => (
                                                        <div
                                                          key={pIdx}
                                                          className={cn(
                                                            'p-2.5 rounded-xl border text-xs transition-all space-y-1.5 bg-white',
                                                            pex.isFullyCompleted
                                                              ? 'border-emerald-200 text-zinc-900'
                                                              : (pex.setsCompleted || 0) > 0
                                                              ? 'border-amber-200 text-zinc-900'
                                                              : 'border-zinc-200 text-zinc-700'
                                                          )}
                                                        >
                                                          <div className="flex items-center justify-between gap-2">
                                                            <div className="flex items-center gap-2 min-w-0">
                                                              <span
                                                                className={cn(
                                                                  'w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0',
                                                                  pex.isFullyCompleted
                                                                    ? 'bg-emerald-600 text-white'
                                                                    : (pex.setsCompleted || 0) > 0
                                                                    ? 'bg-amber-500 text-white'
                                                                    : 'bg-zinc-200 text-zinc-700'
                                                                )}
                                                              >
                                                                {pex.isFullyCompleted ? '✓' : (pex.setsCompleted || 0) > 0 ? '◐' : pIdx + 1}
                                                              </span>
                                                              <span className="font-bold text-zinc-900 text-xs truncate">{pex.name}</span>
                                                            </div>
                                                            {pex.isFullyCompleted ? (
                                                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px] whitespace-nowrap shrink-0">
                                                                Completed ({pex.setsCompleted}/{pex.sets} sets)
                                                              </span>
                                                            ) : (pex.setsCompleted || 0) > 0 ? (
                                                              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px] whitespace-nowrap shrink-0">
                                                                In Progress ({pex.setsCompleted}/{pex.sets} sets)
                                                              </span>
                                                            ) : (
                                                              <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-600 font-medium text-[10px] whitespace-nowrap shrink-0">
                                                                Prescribed ({pex.sets} sets)
                                                              </span>
                                                            )}
                                                          </div>
                                                          <div className="flex items-center gap-2 flex-wrap font-mono text-[11px] pl-7">
                                                            {pex.sets && (
                                                              <span className="text-zinc-600 font-semibold">
                                                                {pex.sets} sets {pex.reps ? `× ${pex.reps} reps` : ''}
                                                              </span>
                                                            )}
                                                            <span
                                                              className={cn(
                                                                'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-bold',
                                                                pex.executed
                                                                  ? 'bg-orange-100 border-orange-300 text-orange-900 font-black'
                                                                  : 'bg-zinc-100 border-zinc-200 text-zinc-500'
                                                              )}
                                                            >
                                                              <Flame className="w-3 h-3 text-orange-500" />
                                                              <span>{pex.executed ? `${pex.completedKcal || 0} kcal` : '0 kcal'}</span>
                                                            </span>
                                                            <span
                                                              className={cn(
                                                                'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-bold',
                                                                pex.executed
                                                                  ? 'bg-blue-50 border-blue-200 text-blue-700 font-black'
                                                                  : 'bg-zinc-100 border-zinc-200 text-zinc-500'
                                                              )}
                                                            >
                                                              <Clock className="w-3 h-3 text-blue-600" />
                                                              <span>{pex.executed ? formatDuration(pex.completedDurationSeconds || (pex.completedDurationMinutes ? pex.completedDurationMinutes * 60 : 0)) : '0m'}</span>
                                                            </span>
                                                          </div>
                                                        </div>
                                                      ))}
                                                  </div>
                                                ) : (
                                                  <p className="text-xs text-zinc-600 py-6 text-center bg-white rounded-xl border border-zinc-200">
                                                    Freestyle conditioning workout without a fixed blueprint.
                                                  </p>
                                                )}
                                              </div>
                                            </div>

                                            {/* Bottom: Quick Session History on this Day with Inspect Button */}
                                            {hasSessions && d.sessions.length > 0 && (
                                              <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 text-xs text-zinc-600">
                                                  <Activity className="w-3.5 h-3.5 text-[#8B0000]" />
                                                  <span className="font-semibold">
                                                    {d.sessions.length} Recorded Session{d.sessions.length > 1 ? 's' : ''} on {d.day}:
                                                  </span>
                                                  <span className="font-mono text-zinc-500 text-[11px]">
                                                    {d.sessions.map((s) => s.date).filter(Boolean).slice(-3).join(', ')}
                                                  </span>
                                                </div>

                                                <button
                                                  type="button"
                                                  onClick={() => setSelectedSession(d.sessions[d.sessions.length - 1].rawSession)}
                                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#8B0000] bg-red-50 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer"
                                                >
                                                  <Eye className="w-3.5 h-3.5" />
                                                  <span>Inspect Latest {d.day} Session Telemetry</span>
                                                </button>
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="bg-white rounded-3xl p-10 text-center border border-zinc-200/80 space-y-2">
                        <p className="text-sm font-bold text-zinc-900">No weekly split program or sessions recorded yet</p>
                        <p className="text-xs text-zinc-600 max-w-md mx-auto">
                          Generate your personalized weekly split or complete a camera-tracked workout in the FitSense mobile app to see your daily breakdown here.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* ── Exercise Mastery & Calibration Matrix ── */}
                  <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-xs overflow-hidden">
                    <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between gap-3 flex-wrap bg-zinc-50/50">
                      <div>
                        <h3 className="font-bold text-zinc-900 text-base">
                          Exercise Mastery &amp; Calibration Matrix
                        </h3>
                        <p className="text-xs text-zinc-600 mt-0.5">
                          Cumulative performance metrics per exercise with automated biomechanical progression cues.
                        </p>
                      </div>
                      <span className="text-xs font-mono font-bold text-zinc-500">
                        {customerSummary.exerciseMastery.length} Recorded Exercises
                      </span>
                    </div>

                    <div className="overflow-x-auto w-full">
                      <table className="w-full min-w-[860px] text-left text-xs border-collapse">
                        <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-100 text-[10px]">
                          <tr>
                            <th className="pl-6 py-3.5 whitespace-nowrap">Exercise</th>
                            <th className="px-4 py-3.5 whitespace-nowrap">Sets Done</th>
                            <th className="px-4 py-3.5 whitespace-nowrap">Reps Done</th>
                            <th className="px-4 py-3.5 whitespace-nowrap">Camera Form Precision</th>
                            <th className="px-4 py-3.5 whitespace-nowrap">Mastery Status</th>
                            <th className="pr-6 py-3.5 whitespace-nowrap">AI Biomechanical Feedback &amp; Movement Progression</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {customerSummary.exerciseMastery.map((ex, idx) => (
                            <tr key={idx} className="hover:bg-zinc-50/70 transition-colors">
                              <td className="pl-6 pr-4 py-3.5 font-bold text-zinc-900 text-sm">
                                {ex.name}
                              </td>
                              <td className="px-4 py-3.5 font-mono text-zinc-700 font-semibold whitespace-nowrap">
                                {ex.totalSets} sets
                              </td>
                              <td className="px-4 py-3.5 font-mono text-zinc-700 font-semibold whitespace-nowrap">
                                {ex.totalReps} reps
                              </td>
                              <td className="px-4 py-3.5 whitespace-nowrap">
                                <span
                                  className={cn(
                                    'text-xs font-bold px-2.5 py-1 rounded-lg border font-mono inline-block',
                                    ex.avgAccuracy >= 90
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : ex.avgAccuracy >= 75
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-rose-50 text-rose-700 border-rose-200'
                                  )}
                                >
                                  {ex.avgAccuracy}% Accuracy
                                </span>
                              </td>
                              <td className="px-4 py-3.5 whitespace-nowrap">
                                <span
                                  className={cn(
                                    'text-[11px] font-bold px-2.5 py-0.5 rounded-full',
                                    ex.status === 'Mastered'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : ex.status === 'Proficient'
                                      ? 'bg-blue-100 text-blue-800'
                                      : 'bg-rose-100 text-rose-800'
                                  )}
                                >
                                  {ex.status}
                                </span>
                              </td>
                              <td className="pr-6 py-3.5 text-zinc-700 font-medium min-w-[240px]">
                                <div className="flex items-center gap-1.5 text-xs text-[#8B0000]">
                                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                                  <span>{ex.suggestedProgression}</span>
                                </div>
                              </td>
                            </tr>
                          ))}

                          {customerSummary.exerciseMastery.length === 0 && (
                            <tr>
                              <td colSpan={6} className="text-center py-12 text-zinc-500">
                                No exercise tracking events recorded yet. Complete a camera-guided workout session to populate mastery cues.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ── SUB-TAB 2: CHRONOLOGICAL SESSION STREAM ── */}
              {perfSubTab === 'stream' && (
                <div className="space-y-6">
                  {/* Filters Bar */}
                  <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-xs p-3.5 sm:p-4 flex flex-wrap items-center gap-3">
                    <div className="relative flex-1 min-w-[220px]">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                      <input
                        type="text"
                        placeholder="Search workout, weekly program, day split, or exercise..."
                        value={streamSearch}
                        onChange={(e) => setStreamSearch(e.target.value)}
                        className="pl-10 pr-4 py-2.5 text-xs sm:text-sm border border-zinc-200 rounded-xl bg-zinc-50/60 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 transition-all w-full"
                      />
                    </div>

                    {/* Day Split Filter */}
                    <div className="flex items-center gap-1.5 min-w-[140px]">
                      <Dumbbell className="w-4 h-4 text-zinc-500 shrink-0" />
                      <select
                        value={streamFilterDay}
                        onChange={(e) => setStreamFilterDay(e.target.value)}
                        aria-label="Filter by scheduled day"
                        className="text-xs sm:text-sm border border-zinc-200 rounded-xl bg-zinc-50/60 text-zinc-700 px-3 py-2.5 focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer font-medium w-full"
                      >
                        <option value="All">All Scheduled Days</option>
                        <option value="Monday">Monday Split</option>
                        <option value="Tuesday">Tuesday Split</option>
                        <option value="Wednesday">Wednesday Split</option>
                        <option value="Thursday">Thursday Split</option>
                        <option value="Friday">Friday Split</option>
                        <option value="Saturday">Saturday Split</option>
                        <option value="Sunday">Sunday Split</option>
                        <option value="Unscheduled">Quick Start / Unscheduled</option>
                      </select>
                    </div>

                    {/* Camera Accuracy Filter */}
                    <div className="flex items-center gap-1.5 min-w-[150px]">
                      <Filter className="w-4 h-4 text-zinc-500 shrink-0" />
                      <select
                        value={streamFilterAccuracy}
                        onChange={(e) => setStreamFilterAccuracy(e.target.value)}
                        aria-label="Filter by accuracy score"
                        className="text-xs sm:text-sm border border-zinc-200 rounded-xl bg-zinc-50/60 text-zinc-700 px-3 py-2.5 focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer font-medium w-full"
                      >
                        <option value="All">All Accuracy Scores</option>
                        <option value="high">High Precision (&ge;90%)</option>
                        <option value="good">Good Form (75-89%)</option>
                        <option value="low">Needs Attention (&lt;75%)</option>
                      </select>
                    </div>

                    {/* Date Filter */}
                    <div className="relative min-w-[145px]">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                      <input
                        type="date"
                        aria-label="Filter by session date"
                        value={streamFilterDate}
                        onChange={(e) => setStreamFilterDate(e.target.value)}
                        className="pl-9 pr-3 py-2.5 text-xs sm:text-sm border border-zinc-200 rounded-xl bg-zinc-50/60 text-zinc-700 focus:outline-none focus:border-[#8B0000] transition-all w-full cursor-pointer"
                      />
                    </div>

                    {(streamSearch || streamFilterDay !== 'All' || streamFilterAccuracy !== 'All' || streamFilterDate) && (
                      <button
                        type="button"
                        onClick={() => {
                          setStreamSearch('');
                          setStreamFilterDay('All');
                          setStreamFilterAccuracy('All');
                          setStreamFilterDate('');
                        }}
                        className="text-xs font-semibold text-zinc-600 hover:text-[#8B0000] transition-colors cursor-pointer ml-auto px-2 py-1"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>

                  {/* Main Execution Log Table */}
                  <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-xs overflow-hidden">
                    <div className="px-6 py-3.5 border-b border-zinc-100 flex items-center justify-between gap-2 flex-wrap bg-zinc-50/50">
                      <p className="text-xs text-zinc-600 font-semibold">{filteredStream.length} Executed Sessions</p>
                      <span className="text-[11px] text-zinc-500">Click any session row to inspect camera telemetry</span>
                    </div>

                    <div className="overflow-x-auto w-full">
                      <table className="w-full min-w-[960px] text-left text-xs border-collapse">
                        <thead className="bg-zinc-50/80 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-100 text-[10px]">
                          <tr>
                            <th className="pl-6 py-3.5 whitespace-nowrap">Prescribed Weekly Plan &amp; Day</th>
                            <th className="px-4 py-3.5 whitespace-nowrap">Plan Compliance</th>
                            <th className="px-4 py-3.5 whitespace-nowrap">AI Camera Form</th>
                            <th className="px-4 py-3.5 whitespace-nowrap">Duration &amp; Energy</th>
                            <th className="px-4 py-3.5 whitespace-nowrap">Executed At</th>
                            <th className="pr-6 py-3.5 text-right whitespace-nowrap">Telemetry</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {perfLoading && perfRows.length === 0 && (
                            <tr>
                              <td colSpan={6} className="text-center py-16">
                                <div className="flex flex-col items-center gap-2 text-zinc-500">
                                  <RefreshCw className="w-6 h-6 animate-spin text-[#8B0000]" />
                                  <span className="text-sm font-medium">Loading workout session logs...</span>
                                </div>
                              </td>
                            </tr>
                          )}

                          {!perfLoading &&
                            filteredStream.map((row) => (
                              <tr
                                key={row.id}
                                onClick={() => setSelectedSession(row)}
                                className="hover:bg-zinc-50/80 transition-colors cursor-pointer group"
                              >
                                {/* Prescribed Plan & Day Split */}
                                <td className="pl-6 pr-4 py-3.5 max-w-[280px]">
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {row.scheduledDay ? (
                                        <span className="px-2 py-0.5 rounded-md bg-red-50 text-[#8B0000] border border-red-200 font-bold text-[10px]">
                                          {row.scheduledDay} Split
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-600 font-bold text-[10px]">
                                          Quick Start
                                        </span>
                                      )}
                                      <span className="text-[11px] text-zinc-500 font-mono truncate">
                                        {row.programName}
                                      </span>
                                    </div>
                                    <p className="font-bold text-zinc-900 text-sm group-hover:text-[#8B0000] transition-colors truncate">
                                      {row.workout}
                                    </p>
                                  </div>
                                </td>

                                {/* Plan Compliance */}
                                <td className="px-4 py-3.5 whitespace-nowrap">
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between text-[11px] gap-3 max-w-[110px]">
                                      <span className="font-bold text-zinc-700">
                                        {row.completedCount} / {row.prescribedCount} Ex
                                      </span>
                                      <span className="font-mono text-zinc-500 font-semibold">{row.complianceRate}%</span>
                                    </div>
                                    <div className="w-24 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                                      <div
                                        className={cn(
                                          'h-full rounded-full transition-all',
                                          row.complianceRate >= 100
                                            ? 'bg-emerald-500'
                                            : row.complianceRate >= 50
                                            ? 'bg-amber-500'
                                            : 'bg-zinc-400'
                                        )}
                                        style={{ width: `${Math.min(100, Math.max(10, row.complianceRate))}%` }}
                                      />
                                    </div>
                                  </div>
                                </td>

                                {/* AI Camera Form Accuracy */}
                                <td className="px-4 py-3.5 whitespace-nowrap">
                                  <span
                                    className={cn(
                                      'inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg border',
                                      row.accuracy >= 90
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : row.accuracy >= 75
                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                    )}
                                  >
                                    <Award className="w-3.5 h-3.5" />
                                    {row.accuracy}% Form
                                  </span>
                                </td>

                                {/* Duration & Energy */}
                                <td className="px-4 py-3.5 whitespace-nowrap">
                                  <div className="space-y-0.5 text-xs text-zinc-700">
                                    <p className="flex items-center gap-1">
                                      <Clock className="w-3.5 h-3.5 text-zinc-400" />
                                      <span>{formatDuration(row.durationSecs ?? row.durationMins * 60)}</span>
                                    </p>
                                    <p className="flex items-center gap-1 font-semibold text-orange-600">
                                      <Flame className="w-3.5 h-3.5 text-orange-500" />
                                      <span>{row.energyKcal} kcal</span>
                                    </p>
                                  </div>
                                </td>

                                {/* Timestamp */}
                                <td className="px-4 py-3.5 text-xs text-zinc-600 whitespace-nowrap">
                                  <p className="font-semibold text-zinc-800">{row.date}</p>
                                  <p className="text-[11px] text-zinc-500 font-mono">{row.time}</p>
                                </td>

                                {/* Action */}
                                <td className="pr-6 py-3.5 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedSession(row);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-700 hover:text-[#8B0000] hover:bg-red-50 transition-colors border border-zinc-200 cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Inspect</span>
                                  </button>
                                </td>
                              </tr>
                            ))}

                          {!perfLoading && filteredStream.length === 0 && (
                            <tr>
                              <td colSpan={6} className="text-center py-16 text-zinc-500 text-sm">
                                {perfRows.length === 0
                                  ? 'No workout sessions recorded yet. Complete a session in the FitSense mobile app to see it here.'
                                  : 'No sessions match your search or filter criteria. Clear filters to see all sessions.'}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ── Detailed Session Telemetry Inspection Modal ── */}
              {selectedSession && (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Session Telemetry Details"
                  onClick={() => setSelectedSession(null)}
                  className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col border border-zinc-200 overflow-hidden"
                  >
                    {/* Modal Header */}
                    <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-100 bg-zinc-50/70">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-2xl bg-[#8B0000] text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                          {userInitials}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="font-bold text-zinc-900 text-lg leading-tight">
                              {selectedSession.user}&apos;s Session Telemetry
                            </h2>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                              Completed
                            </span>
                          </div>
                          <p className="text-xs text-zinc-600 mt-0.5">
                            {selectedSession.email} · {selectedSession.date} at {selectedSession.time}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedSession(null)}
                        aria-label="Close session telemetry modal"
                        className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 transition-colors cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Modal Scrollable Content */}
                    <div className="p-6 overflow-y-auto space-y-6 flex-1">
                      {/* Prescribed Plan Context Banner */}
                      <div className="bg-zinc-50 rounded-2xl p-4 border border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-lg bg-[#8B0000] text-white text-xs font-bold">
                              {selectedSession.scheduledDay ? `${selectedSession.scheduledDay} Split` : 'Quick Start Routine'}
                            </span>
                            <h4 className="font-bold text-zinc-900 text-sm">{selectedSession.workout}</h4>
                          </div>
                          <p className="text-xs text-zinc-600">
                            Linked to: {selectedSession.programName} · Goal: {selectedSession.goal} ({selectedSession.fitnessLevel})
                          </p>
                        </div>
                        <div className="flex items-center gap-3 border-t sm:border-t-0 sm:border-l border-zinc-200 sm:pl-4 pt-2 sm:pt-0">
                          <div>
                            <p className="text-[10px] uppercase font-bold text-zinc-500">Compliance</p>
                            <p className="text-sm font-bold text-zinc-900">
                              {selectedSession.completedCount} of {selectedSession.prescribedCount} Exercises
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Execution Biometrics Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="bg-emerald-50/70 rounded-2xl p-3.5 border border-emerald-200">
                          <p className="text-[10px] text-emerald-800 font-bold uppercase tracking-wider">AI Form Precision</p>
                          <p className="text-xl font-extrabold text-emerald-700 mt-1">{selectedSession.accuracy}%</p>
                        </div>
                        <div className="bg-zinc-50 rounded-2xl p-3.5 border border-zinc-200">
                          <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Duration</p>
                          <p className="text-xl font-extrabold text-zinc-900 mt-1">{formatDuration(selectedSession.durationSecs ?? selectedSession.durationMins * 60)}</p>
                        </div>
                        <div className="bg-orange-50/70 rounded-2xl p-3.5 border border-orange-200">
                          <p className="text-[10px] text-orange-800 font-bold uppercase tracking-wider">Energy Expended</p>
                          <p className="text-xl font-extrabold text-orange-600 mt-1">{selectedSession.energyKcal} kcal</p>
                        </div>
                        <div className="bg-blue-50/70 rounded-2xl p-3.5 border border-blue-200">
                          <p className="text-[10px] text-blue-800 font-bold uppercase tracking-wider">Completion Rate</p>
                          <p className="text-xl font-extrabold text-blue-700 mt-1">{selectedSession.complianceRate}%</p>
                        </div>
                      </div>

                      {/* Executed Exercises Telemetry Breakdown */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                            AI Camera Telemetry (Per-Exercise Breakdown)
                          </h4>
                          <span className="text-xs text-zinc-500">
                            {(selectedSession.exercises || []).length} Recorded Telemetry Events
                          </span>
                        </div>

                        {selectedSession.exercises && selectedSession.exercises.length > 0 ? (
                          <div className="space-y-2">
                            {selectedSession.exercises.map((ex, idx) => {
                              const matchedPex = (selectedSession.prescribedExercises || []).find(
                                (p) => p.name.toLowerCase().trim() === ex.exerciseName.toLowerCase().trim()
                              );
                              const tSets = ex.targetSets || matchedPex?.sets || null;
                              const tReps = ex.targetReps || matchedPex?.reps || ex.repsCompleted || 12;
                              const completedSets = ex.sets || 1;
                              const exBurn = estimateCompletedBurn(ex.exerciseName, completedSets, tSets, tReps);
                              const exDur = estimateCompletedDuration(ex.exerciseName, completedSets, tSets, tReps);

                              return (
                                <div
                                  key={ex.id || idx}
                                  className="bg-zinc-50 rounded-xl p-3.5 border border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                >
                                  <div className="flex items-center gap-3">
                                    <span className="w-6 h-6 rounded-lg bg-zinc-200 text-zinc-700 font-bold text-xs flex items-center justify-center shrink-0">
                                      {idx + 1}
                                    </span>
                                    <div>
                                      <h5 className="text-sm font-bold text-zinc-900">{ex.exerciseName}</h5>
                                      <p className="text-xs text-zinc-600 font-mono mt-0.5">
                                        {ex.sets && ex.sets > 1 ? `${ex.sets} sets × ${ex.repsCompleted} reps` : `${ex.repsCompleted} Reps`} Completed via AI Vision Tracking
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="inline-flex items-center gap-1 bg-orange-50 px-2 py-1 rounded-lg border border-orange-200 text-orange-800 font-black text-xs font-mono">
                                      <Flame className="w-3.5 h-3.5 text-orange-500" />
                                      <span>{exBurn.completedKcal} kcal</span>
                                    </span>
                                    <span className="inline-flex items-center gap-1 bg-blue-50 px-2 py-1 rounded-lg border border-blue-200 text-blue-800 font-black text-xs font-mono">
                                      <Clock className="w-3.5 h-3.5 text-blue-600" />
                                      <span>{formatDuration(ex.durationSecs || exDur.completedSeconds || (exDur.completedMinutes ? exDur.completedMinutes * 60 : 0))}</span>
                                    </span>
                                    <span
                                      className={cn(
                                        'text-xs font-extrabold px-2.5 py-1 rounded-lg border font-mono',
                                        ex.accuracyScore >= 90
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                          : ex.accuracyScore >= 75
                                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                                          : 'bg-rose-50 text-rose-700 border-rose-200'
                                      )}
                                    >
                                      {ex.accuracyScore}% Form
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="p-6 bg-zinc-50 rounded-2xl border border-zinc-200 text-center text-xs text-zinc-600">
                            Individual exercise telemetry was summarized into overall session accuracy ({selectedSession.accuracy}%).
                          </div>
                        )}
                      </div>

                      {/* Prescribed Plan Comparison */}
                      {selectedSession.prescribedExercises && selectedSession.prescribedExercises.length > 0 && (
                        <div className="space-y-3 pt-2 border-t border-zinc-100">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                            Full Prescribed Routine Blueprint
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {selectedSession.prescribedExercises.map((pex, pIdx) => {
                              const matchedEx = (selectedSession.exercises || []).find(
                                (e) => e.exerciseName.toLowerCase().trim() === pex.name.toLowerCase().trim()
                              );
                              const wasCompleted = Boolean(matchedEx);
                              const tSets = pex.sets || 3;
                              const tReps = pex.reps || 12;
                              const pBurn = estimateCompletedBurn(pex.name, wasCompleted ? (matchedEx?.sets || 1) : 0, tSets, tReps);
                              const pDur = estimateCompletedDuration(pex.name, wasCompleted ? (matchedEx?.sets || 1) : 0, tSets, tReps);
                              const actualPexSecs = wasCompleted && matchedEx && typeof matchedEx.durationSecs === 'number' && matchedEx.durationSecs > 0
                                ? matchedEx.durationSecs
                                : (wasCompleted ? (pDur.completedSeconds || (pDur.completedMinutes ? pDur.completedMinutes * 60 : 0)) : 0);

                              return (
                                <div
                                  key={pex.id || pIdx}
                                  className={cn(
                                    'p-3 rounded-xl border text-xs flex items-center justify-between gap-2',
                                    wasCompleted
                                      ? 'bg-emerald-50/40 border-emerald-200 text-zinc-900'
                                      : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                                  )}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    {wasCompleted ? (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                    ) : (
                                      <span className="w-4 h-4 rounded-full border border-zinc-300 shrink-0" />
                                    )}
                                    <span className="font-semibold truncate">{pex.name}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 flex-wrap font-mono text-[11px] shrink-0">
                                    <span className="text-zinc-500">
                                      {tSets}×{tReps}
                                    </span>
                                    <span
                                      className={cn(
                                        'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold',
                                        wasCompleted
                                          ? 'bg-orange-100 border-orange-300 text-orange-900 font-black'
                                          : 'bg-white text-zinc-500 border-zinc-200'
                                      )}
                                    >
                                      <Flame className="w-3 h-3 text-orange-500" />
                                      <span>{wasCompleted ? `${pBurn.completedKcal} kcal` : '0 kcal'}</span>
                                    </span>
                                    <span
                                      className={cn(
                                        'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold',
                                        wasCompleted
                                          ? 'bg-blue-100 border-blue-300 text-blue-900 font-black'
                                          : 'bg-white text-zinc-500 border-zinc-200'
                                      )}
                                    >
                                      <Clock className="w-3 h-3 text-blue-600" />
                                      <span>{wasCompleted ? formatDuration(actualPexSecs) : '0m'}</span>
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Modal Footer */}
                    <div className="px-6 py-4 bg-zinc-50 border-t border-zinc-100 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => setSelectedSession(null)}
                        className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                      >
                        Close Telemetry
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Cancel Subscription Modal */}
      {showCancelModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-subscription-title"
          onClick={() => !cancelLoading && setShowCancelModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-zinc-100 flex items-start justify-between gap-4">
              <div>
                <h3 id="cancel-subscription-title" className="text-lg font-bold text-zinc-900">
                  Cancel Subscription
                </h3>
                <p className="text-xs text-zinc-600 mt-1">
                  {isPaidActive
                    ? `Current plan: FitSense Pro ${tier === 'YEARLY' ? 'Yearly (₱2,388)' : 'Monthly (₱299)'} · ${daysRemaining} days left`
                    : 'Current plan: 14-Day Free Trial'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close cancel modal"
                disabled={cancelLoading}
                onClick={() => setShowCancelModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmCancelSubscription} className="p-6 space-y-4">
              {cancelError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
                  <span>{cancelError}</span>
                </div>
              )}

              <div>
                <label htmlFor="cancel-reason-select" className="block text-xs font-bold text-zinc-800 mb-1.5">
                  Reason for cancelling
                </label>
                <select
                  id="cancel-reason-select"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-medium text-zinc-900 bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:border-[#8B0000] focus:ring-2 focus:ring-[#8B0000]/20"
                >
                  <option value="Too expensive">Too expensive</option>
                  <option value="Not using enough">Not using enough</option>
                  <option value="Switching plans">Switching plans</option>
                  <option value="Technical issues">Technical issues</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label htmlFor="cancel-note-input" className="block text-xs font-bold text-zinc-800 mb-1.5">
                  Additional details (optional)
                </label>
                <textarea
                  id="cancel-note-input"
                  rows={2}
                  maxLength={255}
                  value={cancelCustomNote}
                  onChange={(e) => setCancelCustomNote(e.target.value)}
                  placeholder="Share anything we could improve..."
                  className="w-full px-3.5 py-2.5 text-xs text-zinc-900 bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:border-[#8B0000] focus:ring-2 focus:ring-[#8B0000]/20 resize-none"
                />
              </div>

              {isPaidActive && (
                <div className="space-y-2">
                  <span className="block text-xs font-bold text-zinc-800">Cancellation timing</span>
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-zinc-200 bg-zinc-50 cursor-pointer">
                    <input
                      type="radio"
                      name="cancelTiming"
                      checked={!cancelImmediately}
                      onChange={() => setCancelImmediately(false)}
                      className="mt-0.5 accent-[#8B0000]"
                    />
                    <span className="text-xs text-zinc-800">
                      <strong className="block font-bold">Keep access until billing period ends</strong>
                      <span className="text-[11px] text-zinc-600">
                        You keep Pro access for {daysRemaining} remaining days; auto-renewal stops.
                      </span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-zinc-200 bg-zinc-50 cursor-pointer">
                    <input
                      type="radio"
                      name="cancelTiming"
                      checked={cancelImmediately}
                      onChange={() => setCancelImmediately(true)}
                      className="mt-0.5 accent-[#8B0000]"
                    />
                    <span className="text-xs text-zinc-800">
                      <strong className="block font-bold">Cancel immediately</strong>
                      <span className="text-[11px] text-zinc-600">
                        Ends Pro access right away. Need money back? Use Request Refund instead.
                      </span>
                    </span>
                  </label>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={cancelLoading}
                  onClick={() => setShowCancelModal(false)}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold transition-colors cursor-pointer"
                >
                  Keep My Plan
                </button>
                <button
                  type="submit"
                  disabled={cancelLoading}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {cancelLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Cancelling...</span>
                    </>
                  ) : (
                    <span>Confirm Cancellation</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Request Refund Modal */}
      {showRefundModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="request-refund-title"
          onClick={() => !refundLoading && setShowRefundModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-zinc-100 flex items-start justify-between gap-4">
              <div>
                <h3 id="request-refund-title" className="text-lg font-bold text-zinc-900">
                  Request Subscription Refund
                </h3>
                <p className="text-xs text-zinc-600 mt-1">
                  Eligible refund amount: ₱{(previousPaidTier || tier) === 'YEARLY' ? '2,388' : '299'} via PayMongo
                </p>
              </div>
              <button
                type="button"
                aria-label="Close refund modal"
                disabled={refundLoading}
                onClick={() => setShowRefundModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRefundRequest} className="p-6 space-y-4">
              {refundError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
                  <span>{refundError}</span>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-700 leading-relaxed space-y-1.5">
                <p>
                  Approved refunds are sent back to your original PayMongo payment method (GCash, Maya, GrabPay, or Card) and immediately end Pro subscription access.
                </p>
                <button
                  type="button"
                  onClick={() => setShowRefundPolicyModal(true)}
                  className="text-[#8B0000] font-bold underline underline-offset-2 hover:text-[#a00000] cursor-pointer"
                >
                  Read full Refund Policy
                </button>
              </div>

              <div>
                <label htmlFor="refund-reason-select" className="block text-xs font-bold text-zinc-800 mb-1.5">
                  Refund reason
                </label>
                <select
                  id="refund-reason-select"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 text-xs font-medium text-zinc-900 bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:border-[#8B0000] focus:ring-2 focus:ring-[#8B0000]/20"
                >
                  <option value="requested_by_customer">No longer needed / Requested by customer</option>
                  <option value="duplicate">Duplicate charge</option>
                  <option value="fraudulent">Unauthorized or fraudulent charge</option>
                  <option value="others">Technical issue or other</option>
                </select>
              </div>

              <div>
                <label htmlFor="refund-notes-input" className="block text-xs font-bold text-zinc-800 mb-1.5">
                  Notes for reviewer (optional)
                </label>
                <textarea
                  id="refund-notes-input"
                  rows={3}
                  maxLength={255}
                  value={refundNotes}
                  onChange={(e) => setRefundNotes(e.target.value)}
                  placeholder="Describe why you are requesting a refund..."
                  className="w-full px-3.5 py-2.5 text-xs text-zinc-900 bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:border-[#8B0000] focus:ring-2 focus:ring-[#8B0000]/20 resize-none"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={refundLoading}
                  onClick={() => setShowRefundModal(false)}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={refundLoading}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#8B0000] hover:bg-[#a00000] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {refundLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <span>Submit Refund Request</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <RefundPolicyModal
        isOpen={showRefundPolicyModal}
        onClose={() => setShowRefundPolicyModal(false)}
      />
    </div>
  );
};
