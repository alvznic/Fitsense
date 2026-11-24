import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  Image,
  StatusBar,
  AppState,
  DeviceEventEmitter,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useDashboard } from '../../../hooks/useDashboard';
import { WeeklyBurnChart } from '../../../components/customers/WeeklyBurnChart';
import { NextSessionCard } from '../../../components/customers/NextSessionCard';
import { UpcomingExerciseList } from '../../../components/customers/UpcomingExerciseList';
import { RecommendedWorkoutList } from '../../../components/customers/RecommendedWorkoutList';
import { UserNotificationsModal } from '../../../components/customers/UserNotificationsModal';
import { PreScanCheckinModal, PreScanCheckinData } from '../../../components/customers/PreScanCheckinModal';
import { fetchMesocycleStatus, MesocycleStatus } from '../../../services/mesocycleProgression';
import { api } from '../../../services/api';
import {
  UserNotificationItem,
  deleteUserNotification,
  fetchUserNotifications,
  markAllUserNotificationsRead,
  markUserNotificationRead,
} from '../../../services/userNotifications';

export default function DashboardScreen() {
  const router = useRouter();
  const { data, isLoading, error, reload } = useDashboard();
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [notifications, setNotifications] = useState<UserNotificationItem[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [mesocycleStatus, setMesocycleStatus] = useState<MesocycleStatus | null>(null);
  const [checkinModalOpen, setCheckinModalOpen] = useState(false);

  const loadNotifications = useCallback(async (showSpinner = false) => {
    if (showSpinner) setNotifLoading(true);
    try {
      const items = await fetchUserNotifications();
      setNotifications(items);
    } finally {
      if (showSpinner) setNotifLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadNotifications(false);
      fetchMesocycleStatus().then(setMesocycleStatus).catch(() => {});
    }, [loadNotifications])
  );

  const handleConfirmPreScan = async (checkinData: PreScanCheckinData) => {
    setCheckinModalOpen(false);
    try {
      await api.put('/auth/profile', {
        weight: checkinData.weight,
        weightUnit: checkinData.weightUnit,
        ...(checkinData.jointAches.length > 0 ? { injuries: checkinData.jointAches } : {}),
      });
    } catch {}
    router.push({
      pathname: '/(customers)/scan/camera',
      params: {
        is28DayRescan: 'true',
        calibratedWeight: String(checkinData.weight),
        weightUnit: checkinData.weightUnit,
        rpeRating: checkinData.rpeRating,
      },
    });
  };

  useEffect(() => {
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') loadNotifications(false);
    });
    const workoutsSub = DeviceEventEmitter.addListener('WORKOUTS_UPDATED', () => {
      loadNotifications(false);
    });
    const profileSub = DeviceEventEmitter.addListener('profile_updated', () => {
      loadNotifications(false);
    });
    const notifSub = DeviceEventEmitter.addListener('USER_NOTIFICATIONS_UPDATED', () => {
      loadNotifications(false);
    });
    return () => {
      appStateSub.remove();
      workoutsSub.remove();
      profileSub.remove();
      notifSub.remove();
    };
  }, [loadNotifications]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const handleOpenNotifications = () => {
    setNotifModalOpen(true);
    loadNotifications(notifications.length === 0);
  };

  const handleMarkRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item))
    );
    await markUserNotificationRead(id);
  };

  const handleMarkAllRead = async () => {
    const ids = notifications.map((n) => n.id);
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
    await markAllUserNotificationsRead(ids);
  };

  const handleDeleteNotification = async (id: string) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
    await deleteUserNotification(id);
  };

  const handlePressNotification = async (item: UserNotificationItem) => {
    if (!item.read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
      );
      markUserNotificationRead(item.id).catch(() => {});
    }
    setNotifModalOpen(false);
    if (item.route) {
      router.push(item.route as any);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Top Header Bar: Centered FitSense Logo & User Notification Bell */}
      <View className="relative flex-row justify-between items-center px-6 pt-3 pb-3 bg-[#F8FAFC]">
        {/* Left balance spacer matching notification button width */}
        <View className="w-11 h-11" />

        {/* Centered FitSense Logo */}
        <View className="absolute left-0 right-0 items-center justify-center pointer-events-none">
          <Image
            source={require('../../../../assets/images/logo-fitsense.png')}
            style={{ width: 135, height: 32 }}
            resizeMode="contain"
            accessibilityLabel="FitSense"
          />
        </View>

        {/* Right Homepage Notification Bell (User & System Notifications) */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleOpenNotifications}
          accessibilityRole="button"
          accessibilityLabel={
            unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'
          }
          className="w-11 h-11 bg-white rounded-2xl border border-slate-100 shadow-sm items-center justify-center relative z-10"
        >
          <Ionicons
            name={unreadCount > 0 ? 'notifications' : 'notifications-outline'}
            size={20}
            color={unreadCount > 0 ? '#E61E4D' : '#0F172A'}
          />
          {unreadCount > 0 && (
            <View
              style={{
                position: 'absolute',
                top: 4,
                right: 4,
                minWidth: 16,
                height: 16,
                borderRadius: 999,
                backgroundColor: '#E61E4D',
                borderWidth: 1.5,
                borderColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 3,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 9, fontWeight: '900' }}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1 px-6 pt-2"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 110 }}
      >
        {error && !isLoading ? (
          <View className="bg-white rounded-2xl border border-slate-200 p-5 mb-6">
            <Text className="text-slate-900 font-extrabold text-base mb-1">
              Couldn&apos;t load your plan
            </Text>
            <Text className="text-slate-600 text-sm leading-5 mb-4">
              Check that you&apos;re online and the FitSense server is running, then try again.
            </Text>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={reload}
              accessibilityRole="button"
              className="self-start bg-slate-900 rounded-xl px-4 py-3"
            >
              <Text className="text-white font-bold text-sm">Try again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Section Header: OVERVIEW & METRICS */}
            <View className="flex-row justify-between items-center mb-3 px-1">
              <Text className="text-slate-400 text-[11px] font-black tracking-widest uppercase">
                OVERVIEW & METRICS
              </Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => router.push('/(customers)/(tabs)/history')}
                className="flex-row items-center"
              >
                <Text className="text-[#E61E4D] text-xs font-black tracking-wider uppercase mr-1">
                  HISTORY
                </Text>
                <Ionicons name="arrow-forward" size={13} color="#E61E4D" />
              </TouchableOpacity>
            </View>

            {/* 28-Day Mesocycle Milestone Card (Surfaces at Day 28) */}
            {mesocycleStatus?.isMilestoneDue && (
              <View className="bg-[#8B0000] rounded-[24px] p-5 mb-5 shadow-sm border border-rose-900">
                <View className="flex-row items-center justify-between mb-2">
                  <View className="bg-white/20 px-2.5 py-0.5 rounded-full border border-white/30">
                    <Text className="text-white text-[10px] font-black uppercase tracking-wider">
                      28-Day Mesocycle Complete
                    </Text>
                  </View>
                  <Ionicons name="sparkles" size={16} color="#FDE047" />
                </View>

                <Text className="text-white font-black text-lg tracking-tight mb-1">
                  Time for 28-Day Physique Rescan
                </Text>
                <Text className="text-rose-100 text-xs font-medium leading-4 mb-4">
                  Check muscle gain, audit joint symmetry, and recalibrate your progressive overload weights for next month.
                </Text>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setCheckinModalOpen(true)}
                  className="bg-white py-3.5 px-4 rounded-xl items-center justify-center flex-row shadow-sm"
                >
                  <Ionicons name="camera" size={16} color="#8B0000" style={{ marginRight: 6 }} />
                  <Text className="text-[#8B0000] font-black text-xs uppercase tracking-wider">
                    Start 28-Day Check-In & Scan
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* 1. Weekly Energy Burn Chart */}
            <WeeklyBurnChart
              totalBurn={data?.totalWeeklyBurn ?? 0}
              percentage={data?.weeklyBurnPercentage ?? null}
              chartData={data?.weeklyBurnChart || []}
              isLoading={isLoading}
            />

            {/* 2. Today's Target Card */}
            <NextSessionCard session={data?.nextSession} isLoading={isLoading} />

            {/* 3. Today's Exercises */}
            <UpcomingExerciseList
              exercises={data?.upcomingExercises}
              isLoading={isLoading}
              isRestDay={data?.nextSession?.isRestDay}
            />

            {/* 4. Recommended Workouts / Exercises */}
            <RecommendedWorkoutList workouts={data?.recommendedWorkouts} />
          </>
        )}
      </ScrollView>

      {/* Homepage Notification Bell Inbox (Account & System Notifications Only) */}
      <UserNotificationsModal
        visible={notifModalOpen}
        notifications={notifications}
        isLoading={notifLoading}
        onClose={() => setNotifModalOpen(false)}
        onMarkRead={handleMarkRead}
        onMarkAllRead={handleMarkAllRead}
        onDelete={handleDeleteNotification}
        onPressNotification={handlePressNotification}
        onOpenReminderSettings={() => {
          setNotifModalOpen(false);
          router.push('/(customers)/(tabs)/profile');
        }}
      />
      {/* 28-Day Pre-Scan Biometric Calibration Modal */}
      <PreScanCheckinModal
        visible={checkinModalOpen}
        initialWeight={mesocycleStatus?.customerWeight || 57}
        initialUnit={(mesocycleStatus?.customerWeightUnit as any) || 'kg'}
        onClose={() => setCheckinModalOpen(false)}
        onConfirm={handleConfirmPreScan}
      />
    </SafeAreaView>
  );
}
