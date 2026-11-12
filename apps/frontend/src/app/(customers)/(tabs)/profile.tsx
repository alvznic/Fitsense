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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { api } from '../../../services/api';
import { clearAuthSession } from '../../../services/auth';
import { getLatestScan, ScanResult } from '../../../services/bodyScanner';
import { clearWorkoutRemindersOnLogout } from '../../../services/workoutReminders';
import WorkoutReminderCard from '../../../components/customers/WorkoutReminderCard';

export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [subscription, setSubscription] = useState<any>(null);
  const [latestScan, setLatestScan] = useState<ScanResult | null>(null);
  const [isRecalibrating, setIsRecalibrating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Dynamic real-time subscription update listener
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('subscription_updated', () => {
      fetchProfile(true);
    });
    const subProfile = DeviceEventEmitter.addListener('profile_updated', () => {
      fetchProfile(true);
    });
    return () => {
      sub.remove();
      subProfile.remove();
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
        await api.post('/subscription/paymongo/sync', {}).catch(() => {});
      } else {
        setIsLoading(true);
      }
      const [profileRes, subRes, localScan] = await Promise.allSettled([
        api.get('/auth/profile'),
        api.get('/subscription/status'),
        getLatestScan(),
      ]);
      if (profileRes.status === 'fulfilled') {
        setProfile(profileRes.value.data);
      }
      if (subRes.status === 'fulfilled') {
        setSubscription(subRes.value.data);
      }
      if (localScan.status === 'fulfilled') {
        setLatestScan(localScan.value ?? null);
      }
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
    const soma = profile?.somatotype || (latestScan?.muscle_metrics?.somatotype ? latestScan.muscle_metrics.somatotype.split(' ')[0] : 'Biometric');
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
              Alert.alert("Plan Recalibrated!", `Your workout routines have been successfully updated for your ${soma} profile.`);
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

  // Determine user's active training days
  const rawDays = profile?.availableDays || profile?.trainingDays;
  const trainingDaysList: string[] = (Array.isArray(rawDays) && rawDays.length > 0)
    ? rawDays
    : ['Saturday', 'Sunday', 'Thursday'];

  // Profile data from backend or fallback
  const athlete = {
    name: profile?.firstName ? `${profile.firstName} ${profile.lastName || ''}`.trim() : 'Kristine Hilario',
    initials: profile?.firstName ? `${profile.firstName[0]}${profile.lastName?.[0] || ''}`.toUpperCase() : 'KH',
    memberSince: profile?.createdAt ? new Date(profile.createdAt).getFullYear() : '2026',
    weight: profile?.weightKg ? `${profile.weightKg} kg` : (profile?.weight ? `${profile.weight} kg` : '48 kg'),
    height: profile?.heightCm ? `${profile.heightCm} cm` : (profile?.height ? `${profile.height} cm` : '142 cm'),
    age: profile?.age ? `${profile.age} yrs` : '21 yrs',
    level: profile?.fitnessLevel ? `${profile.fitnessLevel}/5` : '3/5',
    goal: profile?.primaryGoal || profile?.goal || 'I WANNA GET BULK',
    commitment: `${trainingDaysList.length} days / week`,
    duration: profile?.workoutDuration || (profile?.sessionDuration ? `< ${profile.sessionDuration} mins` : '< 20 mins'),
    environment: profile?.environment || 'OUTDOORS',
    trainingDays: trainingDaysList,
    muscleAreas: Array.isArray(profile?.targetAreas) && profile.targetAreas.length > 0 
      ? profile.targetAreas.join(' · ') 
      : (profile?.targetMuscle || 'UPPER BODY'),
    equipment: Array.isArray(profile?.equipment) && profile.equipment.length > 0
      ? profile.equipment.join(', ')
      : (profile?.equipment || 'Bodyweight only'),
    injuries: Array.isArray(profile?.injuries) && profile.injuries.length > 0
      ? profile.injuries.join(', ')
      : (profile?.injuryProtections || 'NONE'),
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
      } catch {}
    }

    if (rawTier === 'YEARLY') {
      const isExp = rawStatus === 'EXPIRED';
      return {
        tier: 'YEARLY',
        name: 'FitSense Pro Yearly',
        badge: 'PRO YEARLY',
        billingCycle: '₱2,399 / year · Billed annually (Save 33%)',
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
        {/* 1. HERO ATHLETE CARD */}
        <View className="bg-[#11172E] rounded-[28px] p-6 my-3 relative overflow-hidden shadow-lg shadow-indigo-950/20">
          {/* Glowing background circle */}
          <View className="absolute top-0 right-0 w-44 h-44 rounded-full bg-[#E61E4D]/25 -mr-10 -mt-10" />

          {/* User Info Row */}
          <View className="flex-row items-center mb-6 z-10">
            <View className="w-16 h-16 rounded-2xl bg-[#E61E4D] items-center justify-center mr-4 shadow-sm shadow-red-500/30">
              <Text className="text-white font-black text-2xl tracking-wider">
                {athlete.initials}
              </Text>
            </View>

            <View className="flex-1">
              <Text className="text-white text-xl font-black tracking-tight">
                {athlete.name}
              </Text>
              <Text className="text-slate-300 text-xs font-medium mt-0.5 mb-1.5">
                FitSense Athlete
              </Text>

              <View className="flex-row items-center flex-wrap gap-1.5">
                <View className="bg-white/10 px-2.5 py-0.5 rounded-full border border-white/10">
                  <Text className="text-white/90 text-[10px] font-extrabold tracking-wider uppercase">
                    MEMBER SINCE {athlete.memberSince}
                  </Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => router.push('/(customers)/membership')}
                  className={`${plan.heroBadgeBg} ${plan.heroBadgeBorder} px-2.5 py-0.5 rounded-full border flex-row items-center`}
                >
                  <Ionicons
                    name={plan.isPaid ? 'sparkles' : 'time-outline'}
                    size={10}
                    color={plan.heroIconColor}
                    style={{ marginRight: 3 }}
                  />
                  <Text className={`${plan.heroBadgeText} text-[10px] font-extrabold tracking-wider uppercase`}>
                    {plan.badge}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Metrics Strip */}
          <View className="flex-row justify-between items-center bg-white/5 border border-white/10 rounded-2xl py-3.5 px-2 z-10">
            <View className="flex-1 items-center">
              <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider mb-0.5">
                WEIGHT
              </Text>
              <Text className="text-white font-black text-xs">
                {athlete.weight}
              </Text>
            </View>

            <View className="h-6 w-px bg-white/10" />

            <View className="flex-1 items-center">
              <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider mb-0.5">
                HEIGHT
              </Text>
              <Text className="text-white font-black text-xs">
                {athlete.height}
              </Text>
            </View>

            <View className="h-6 w-px bg-white/10" />

            <View className="flex-1 items-center">
              <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider mb-0.5">
                AGE
              </Text>
              <Text className="text-white font-black text-xs">
                {athlete.age}
              </Text>
            </View>

            <View className="h-6 w-px bg-white/10" />

            <View className="flex-1 items-center">
              <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider mb-0.5">
                LEVEL
              </Text>
              <Text className="text-[#FBBF24] font-black text-xs">
                {athlete.level}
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

          {/* Somatotype & Posture Diagnostics Overview */}
          <View className="bg-slate-50 border border-slate-200/70 rounded-2xl p-4 mb-3.5">
            <View className="flex-row justify-between items-start mb-2">
              <View>
                <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                  SOMATOTYPE PHENOTYPE
                </Text>
                <Text className="text-slate-900 font-black text-lg tracking-tight mt-0.5">
                  {profile?.somatotype || (latestScan?.muscle_metrics?.somatotype ? latestScan.muscle_metrics.somatotype.split(' ')[0] : 'Mesomorph')}
                </Text>
              </View>

              <View className="bg-white border border-slate-200 px-2.5 py-1 rounded-full">
                <Text className="text-slate-700 text-[10px] font-extrabold uppercase">
                  {latestScan ? `Score: ${latestScan.posture.score}/100` : 'Baseline Active'}
                </Text>
              </View>
            </View>

            <Text className="text-slate-500 text-xs leading-4">
              {latestScan
                ? `Alignment: ${latestScan.posture.shoulder_status} · V-Taper: ${latestScan.muscle_metrics.v_taper_ratio} · Symmetry: ${latestScan.muscle_metrics.arm_symmetry_score}%`
                : 'Scanned somatotype automatically calibrates your volume, rep brackets, and rest periods in AI routines.'}
            </Text>
          </View>

          {/* Action Row: Take Scan / View Results */}
          <View className="flex-row items-center gap-2 mb-2.5">
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/(customers)/scan/camera')}
              className="flex-1 bg-[#11172E] py-3 px-3 rounded-2xl flex-row items-center justify-center border border-slate-700"
            >
              <Ionicons name="camera-outline" size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text className="text-white font-extrabold text-xs uppercase tracking-wider">
                {latestScan ? 'Retake Scan' : 'Take AI Scan'}
              </Text>
            </TouchableOpacity>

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
              className="bg-slate-100 py-3 px-4 rounded-2xl flex-row items-center justify-center border border-slate-200"
            >
              <Ionicons name="analytics-outline" size={15} color="#0F172A" style={{ marginRight: 5 }} />
              <Text className="text-slate-900 font-extrabold text-xs uppercase tracking-wider">
                Diagnostics
              </Text>
            </TouchableOpacity>
          </View>

          {/* Recalibrate AI Routine Button */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleRecalibratePlan}
            disabled={isRecalibrating}
            className="w-full py-2.5 px-3 rounded-xl bg-rose-50 border border-rose-200/70 flex-row items-center justify-center"
          >
            {isRecalibrating ? (
              <ActivityIndicator size="small" color="#E61E4D" />
            ) : (
              <>
                <Ionicons name="refresh-outline" size={14} color="#E61E4D" style={{ marginRight: 5 }} />
                <Text className="text-[#E61E4D] font-extrabold text-xs uppercase tracking-wider">
                  Recalibrate Workout Plan to Scan
                </Text>
              </>
            )}
          </TouchableOpacity>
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

            <View className="flex-row justify-between items-center py-2.5 border-b border-slate-100">
              <Text className="text-slate-500 font-semibold text-xs">Session Duration</Text>
              <Text className="text-slate-900 font-bold text-xs">{athlete.duration}</Text>
            </View>

            <View className="flex-row justify-between items-center py-2.5 border-b border-slate-100">
              <Text className="text-slate-500 font-semibold text-xs">Environment</Text>
              <Text className="text-slate-900 font-bold text-xs uppercase">{athlete.environment}</Text>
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
        <WorkoutReminderCard
          trainingDays={Array.isArray(rawDays) ? rawDays : []}
          onEditDays={() => router.push('/profile/edit')}
        />

        {/* 4. TARGET FOCUS & GEAR CARD */}
        <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
          <View className="flex-row items-center mb-5">
            <View className="w-10 h-10 rounded-2xl bg-cyan-50 items-center justify-center mr-3 border border-cyan-100">
              <Text className="text-lg">🏋️</Text>
            </View>
            <View>
              <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
                TARGET FOCUS & GEAR
              </Text>
              <Text className="text-slate-400 text-xs font-medium">
                Equipment and muscle groups
              </Text>
            </View>
          </View>

          <View className="mb-4">
            <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-2">
              TARGET MUSCLE AREAS
            </Text>
            <View className="bg-[#0F172A] px-3.5 py-2 rounded-full self-start flex-row items-center">
              <Ionicons name="flash" size={13} color="#FBBF24" style={{ marginRight: 5 }} />
              <Text className="text-white font-black text-xs uppercase tracking-wide">
                {athlete.muscleAreas}
              </Text>
            </View>
          </View>

          <View>
            <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-2">
              AVAILABLE EQUIPMENT
            </Text>
            <View className="bg-slate-100 px-3.5 py-2 rounded-full self-start">
              <Text className="text-slate-700 font-bold text-xs">
                {athlete.equipment}
              </Text>
            </View>
          </View>
        </View>

        {/* 5. SAFETY & INJURY PROTECTIONS CARD */}
        <View className="bg-[#FFF5F7] border border-[#FECDD3] rounded-[28px] p-5 mb-6 shadow-sm">
          <View className="flex-row items-center mb-2">
            <Ionicons name="shield-checkmark" size={16} color="#E61E4D" style={{ marginRight: 6 }} />
            <Text className="text-[#991B1B] text-xs font-black tracking-wider uppercase">
              SAFETY & INJURY PROTECTIONS
            </Text>
          </View>

          <View className="bg-white border border-[#FECDD3] px-3.5 py-1.5 rounded-full self-start mt-2">
            <Text className="text-[#E61E4D] font-black text-xs uppercase">
              {athlete.injuries}
            </Text>
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}
