import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  Modal,
  Alert,
  DeviceEventEmitter,
  TextInput,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { WebView } from 'react-native-webview';
import { openBrowserAsync, WebBrowserPresentationStyle } from 'expo-web-browser';
import axios from 'axios';
import { api } from '../../services/api';
import { LegalModal } from '../../components/ui/LegalModal';
import { clearAuthSession } from '../../services/auth';
import { clearWorkoutRemindersOnLogout } from '../../services/workoutReminders';
import { evaluateSubscriptionAccess } from '../../services/subscriptionGuard';

export default function MembershipScreen() {
  const router = useRouter();

  const [profile, setProfile] = useState<any>(null);
  const [subscription, setSubscription] = useState<any>(null);
  const [plansList, setPlansList] = useState<any[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<'MONTHLY' | 'YEARLY'>('YEARLY');
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);

  // In-App WebView Checkout state
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isWebViewVisible, setIsWebViewVisible] = useState(false);
  const [isWebViewLoading, setIsWebViewLoading] = useState(true);

  // Success Celebration Modal state
  const [isSuccessModalVisible, setIsSuccessModalVisible] = useState(false);
  const isPollingRef = useRef(false);

  // Refund Flow state
  const [isRefundModalVisible, setIsRefundModalVisible] = useState(false);
  const [refundReason, setRefundReason] = useState<'requested_by_customer' | 'duplicate' | 'others'>('requested_by_customer');
  const [refundNotes, setRefundNotes] = useState('');
  const [isSubmittingRefund, setIsSubmittingRefund] = useState(false);
  const [isWithdrawingRefund, setIsWithdrawingRefund] = useState(false);
  const [isRefundPolicyVisible, setIsRefundPolicyVisible] = useState(false);

  const fetchSubscriptionData = useCallback(async () => {
    try {
      const [profileRes, subRes, plansRes] = await Promise.allSettled([
        api.get('/auth/profile'),
        api.get('/subscription/status'),
        api.get('/subscription/plans'),
      ]);
      if (profileRes.status === 'fulfilled') {
        setProfile(profileRes.value.data);
      }
      if (subRes.status === 'fulfilled') {
        setSubscription(subRes.value.data);
      }
      if (plansRes.status === 'fulfilled' && Array.isArray(plansRes.value.data?.plans)) {
        setPlansList(plansRes.value.data.plans);
      }
    } catch (err: any) {
      console.warn('[Membership] Failed to load subscription data:', err?.message);
    }
  }, []);

  useEffect(() => {
    fetchSubscriptionData();
  }, [fetchSubscriptionData]);

  // Dynamic pricing from backend or fallback
  const monthlyPlanDef = plansList.find((p) => p.billingCycle === 'monthly' || p.id === 'monthly');
  const yearlyPlanDef = plansList.find((p) => p.billingCycle === 'yearly' || p.id === 'yearly');
  const monthlyPrice = monthlyPlanDef?.price || 299;
  const yearlyPrice = yearlyPlanDef?.price || 2388;
  const yearlyMonthlyPrice = Math.round(yearlyPrice / 12);
  const yearlySavings = (monthlyPrice * 12) - yearlyPrice;

  // Real-time dynamic polling while checkout is open
  useEffect(() => {
    if (!isWebViewVisible) {
      isPollingRef.current = false;
      return;
    }

    isPollingRef.current = true;
    const interval = setInterval(async () => {
      if (!isPollingRef.current) return;
      try {
        const syncRes = await api.post('/subscription/paymongo/sync', {
          sessionId: activeSessionId,
        });
        const subData = syncRes.data;
        if (
          subData?.subscriptionStatus === 'ACTIVE' &&
          (subData?.subscriptionTier === 'MONTHLY' || subData?.subscriptionTier === 'YEARLY')
        ) {
          isPollingRef.current = false;
          clearInterval(interval);
          setIsWebViewVisible(false);
          setCheckoutUrl(null);
          setIsSuccessModalVisible(true);
          DeviceEventEmitter.emit('subscription_updated', subData);
          await fetchSubscriptionData();
        }
      } catch {}
    }, 3000);

    return () => {
      isPollingRef.current = false;
      clearInterval(interval);
    };
  }, [isWebViewVisible, activeSessionId, fetchSubscriptionData]);

  // Resolve current active tier
  const currentTier = (
    subscription?.subscriptionTier ||
    profile?.subscriptionTier ||
    'FREE_TRIAL'
  ).toUpperCase();
  const currentStatus = (
    subscription?.subscriptionStatus ||
    profile?.subscriptionStatus ||
    'TRIALING'
  ).toUpperCase();

  const isCurrentYearly = currentTier === 'YEARLY' && currentStatus === 'ACTIVE';
  const isCurrentMonthly = currentTier === 'MONTHLY' && currentStatus === 'ACTIVE';
  const isTrial = currentTier === 'FREE_TRIAL';

  // Days remaining
  const daysRemaining =
    typeof subscription?.daysRemaining === 'number'
      ? subscription.daysRemaining
      : typeof profile?.daysRemaining === 'number'
      ? profile.daysRemaining
      : isCurrentYearly
      ? 365
      : isCurrentMonthly
      ? 30
      : 14;

  const latestRefund = subscription?.latestRefund;
  const hasPendingRefund = Boolean(
    latestRefund &&
    (latestRefund.status === 'REQUESTED' || latestRefund.status === 'PENDING')
  );

  const accessState = evaluateSubscriptionAccess(subscription || profile);
  const isSubscriptionExpired = accessState.isExpired;

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await clearWorkoutRemindersOnLogout();
          await clearAuthSession();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const handleBackPress = () => {
    if (isSubscriptionExpired) {
      Alert.alert(
        'Subscription Required',
        'Your FitSense Pro subscription has expired. Please choose a plan below to renew and continue using FitSense, or sign out.',
        [
          { text: 'View Plans', style: 'default' },
          {
            text: 'Sign Out',
            style: 'destructive',
            onPress: handleSignOut,
          },
        ]
      );
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(customers)/(tabs)/profile');
    }
  };

  useEffect(() => {
    if (!isSubscriptionExpired) return;
    const onHardwareBack = () => {
      handleBackPress();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => sub.remove();
  }, [isSubscriptionExpired]);

  const handleOpenRefundModal = () => {
    setRefundReason('requested_by_customer');
    setRefundNotes('');
    setIsRefundModalVisible(true);
  };

  const handleSubmitRefund = async () => {
    try {
      setIsSubmittingRefund(true);
      const res = await api.post('/subscription/refund/request', {
        reason: refundReason,
        notes: refundNotes.trim() || undefined,
      });
      setIsRefundModalVisible(false);
      Alert.alert(
        'Refund Request Submitted',
        'Your refund request has been received by our admin team. If approved, your payment will be refunded to your original payment method via PayMongo.',
        [{ text: 'OK' }]
      );
      if (res.data?.subscription) {
        setSubscription(res.data.subscription);
      }
      DeviceEventEmitter.emit('subscription_updated');
      await fetchSubscriptionData();
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to submit refund request.';
      Alert.alert('Unable to Request Refund', msg);
    } finally {
      setIsSubmittingRefund(false);
    }
  };

  const handleWithdrawRefund = () => {
    Alert.alert(
      'Withdraw Refund Request',
      'Are you sure you want to withdraw your pending refund request and keep your FitSense Pro membership?',
      [
        { text: 'Keep Request', style: 'cancel' },
        {
          text: 'Withdraw Request',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsWithdrawingRefund(true);
              const res = await api.post('/subscription/refund/withdraw', {});
              Alert.alert('Request Withdrawn', 'Your refund request has been cancelled and your Pro access continues.', [{ text: 'OK' }]);
              if (res.data?.subscription) {
                setSubscription(res.data.subscription);
              }
              DeviceEventEmitter.emit('subscription_updated');
              await fetchSubscriptionData();
            } catch (err: any) {
              const msg = err?.response?.data?.message || err?.message || 'Failed to withdraw refund request.';
              Alert.alert('Withdrawal Error', msg);
            } finally {
              setIsWithdrawingRefund(false);
            }
          },
        },
      ]
    );
  };

  const handleCreateCheckoutSession = async () => {
    if (isCurrentYearly) {
      Alert.alert(
        'Pro Yearly Active',
        `You already have an active FitSense Pro Yearly subscription (${daysRemaining} days remaining). You cannot downgrade to Monthly or subscribe again until your annual plan expires.`
      );
      return;
    }

    if (isCurrentMonthly && selectedPlan === 'MONTHLY') {
      Alert.alert(
        'Already Subscribed',
        `You already have an active FitSense Pro Monthly subscription (${daysRemaining} days remaining). Select Pro Yearly if you want to upgrade and carry over your remaining days.`
      );
      return;
    }

    try {
      setIsCheckoutLoading(true);

      const user = profile || {};
      const payload = {
        plan: selectedPlan,
        name: `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'FitSense Athlete',
        email: user?.email || user?.User?.email || 'athlete@fitsense.com',
        userId: user?.id || user?.userid ? String(user?.id || user?.userid) : '',
        successUrl: `https://fitsenseweb.vercel.app/?payment=success&app=mobile&plan=${selectedPlan}`,
        cancelUrl: 'https://fitsenseweb.vercel.app/?payment=cancelled&app=mobile',
      };

      let sessionUrl: string | null = null;
      let returnedSessionId: string | null = null;
      let lastErrMsg = '';

      // 1. Primary mobile backend
      try {
        const res = await api.post('/subscription/paymongo/create-checkout', payload, {
          timeout: 15000,
        });
        if (res.data?.checkoutUrl && !res.data.checkoutUrl.includes('demo_session_')) {
          sessionUrl = res.data.checkoutUrl;
          returnedSessionId = res.data.sessionId || null;
        }
      } catch (err: any) {
        lastErrMsg = err?.response?.data?.message || err?.message || '';
        console.warn('[Membership] Primary backend checkout error:', lastErrMsg);
      }

      // 2. Vercel Serverless Function fallback
      if (!sessionUrl) {
        try {
          const res = await axios.post(
            'https://fitsenseweb.vercel.app/api/paymongo/create-checkout',
            payload,
            { timeout: 15000 }
          );
          if (res.data?.checkoutUrl && !res.data.checkoutUrl.includes('demo_session_')) {
            sessionUrl = res.data.checkoutUrl;
            returnedSessionId = res.data.sessionId || null;
          }
        } catch (err: any) {
          lastErrMsg = err?.response?.data?.message || err?.message || lastErrMsg;
          console.warn('[Membership] Vercel fallback checkout error:', lastErrMsg);
        }
      }

      // 3. Render backend fallback
      if (!sessionUrl) {
        try {
          const res = await axios.post(
            'https://fit-sense-mobile-app-vsvn.onrender.com/subscription/paymongo/create-checkout',
            payload,
            { timeout: 15000 }
          );
          if (res.data?.checkoutUrl && !res.data.checkoutUrl.includes('demo_session_')) {
            sessionUrl = res.data.checkoutUrl;
            returnedSessionId = res.data.sessionId || null;
          }
        } catch (err: any) {
          lastErrMsg = err?.response?.data?.message || err?.message || lastErrMsg;
          console.warn('[Membership] Render fallback checkout error:', lastErrMsg);
        }
      }

      if (!sessionUrl) {
        Alert.alert(
          'Checkout Unavailable',
          `Could not initiate PayMongo session (${lastErrMsg || 'Server unreachable'}). Please check your connection.`
        );
        return;
      }

      // Save session id if available
      if (returnedSessionId) {
        setActiveSessionId(returnedSessionId);
      }

      // Open in-app branded WebView
      setCheckoutUrl(sessionUrl);
      setIsWebViewLoading(true);
      setIsWebViewVisible(true);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to start PayMongo checkout.');
    } finally {
      setIsCheckoutLoading(false);
    }
  };

  // Sync paid subscription with backend database (single idempotent sync; fallback to /subscribe only if not yet active)
  const syncSubscriptionWithBackend = async (planToSync: 'MONTHLY' | 'YEARLY', sessId?: string | null) => {
    try {
      const sessionIdToVerify = sessId || activeSessionId;
      let activated = false;

      if (sessionIdToVerify && !sessionIdToVerify.startsWith('demo_session_')) {
        const syncRes = await api
          .post('/subscription/paymongo/sync', { sessionId: sessionIdToVerify })
          .catch(() => null);
        const subData = syncRes?.data;
        if (subData?.subscriptionStatus === 'ACTIVE' && subData?.subscriptionTier === planToSync) {
          activated = true;
        }
      }

      if (!activated) {
        await api.post('/subscription/subscribe', { plan: planToSync }).catch((err) => {
          console.warn('[Membership] Primary subscribe error:', err?.response?.data?.message || err?.message);
        });
      }
    } catch (err: any) {
      console.warn('[Membership] Sync subscription error:', err?.message);
    }
  };

  // Intercept WebView navigation to catch success or cancel
  const handleWebViewNavigation = async (navState: any) => {
    const url = navState?.url || '';

    // Payment Success Detected
    if (
      url.includes('payment=success') ||
      url.includes('payment%3Dsuccess') ||
      url.includes('/?payment=success')
    ) {
      setIsWebViewVisible(false);
      setCheckoutUrl(null);
      setIsSuccessModalVisible(true);

      // Determine purchased plan from URL or active selection
      let planPaid = selectedPlan;
      if (url.includes('plan=YEARLY') || url.includes('plan%3DYEARLY')) planPaid = 'YEARLY';
      if (url.includes('plan=MONTHLY') || url.includes('plan%3DMONTHLY')) planPaid = 'MONTHLY';

      // Extract session_id from URL if present
      let sessIdFromUrl = activeSessionId;
      const match = url.match(/session_id=([^&]+)/);
      if (match && match[1]) {
        sessIdFromUrl = match[1];
      }

      // Activate in database and refresh state
      await syncSubscriptionWithBackend(planPaid, sessIdFromUrl);
      await fetchSubscriptionData();
      return;
    }

    // Payment Cancelled Detected
    if (url.includes('payment=cancelled') || url.includes('payment%3Dcancelled')) {
      setIsWebViewVisible(false);
      setCheckoutUrl(null);
    }
  };

  // External browser fallback if desired
  const handleOpenExternalBrowser = async () => {
    if (!checkoutUrl) return;
    try {
      await openBrowserAsync(checkoutUrl, {
        presentationStyle: WebBrowserPresentationStyle.AUTOMATIC,
      });
      setIsWebViewVisible(false);
      setCheckoutUrl(null);

      // Verify and sync upon returning from browser
      await syncSubscriptionWithBackend(selectedPlan, activeSessionId);
      await fetchSubscriptionData();
    } catch {}
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Header */}
      <View className="flex-row items-center justify-between px-4 sm:px-6 pt-3 pb-3 bg-[#F8FAFC]">
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleBackPress}
          className="w-10 h-10 rounded-full bg-white border border-slate-200 items-center justify-center shadow-xs"
        >
          <Ionicons
            name={isSubscriptionExpired ? 'lock-closed' : 'chevron-back'}
            size={isSubscriptionExpired ? 18 : 20}
            color={isSubscriptionExpired ? '#E11D48' : '#0F172A'}
          />
        </TouchableOpacity>

        <View className="items-center">
          <Text className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
            MEMBERSHIP
          </Text>
          <Text className="text-base font-black text-slate-900 tracking-tight">
            FitSense Pro
          </Text>
        </View>

        {isSubscriptionExpired ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleSignOut}
            className="px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200 items-center justify-center"
          >
            <Text className="text-xs font-bold text-rose-700">Sign Out</Text>
          </TouchableOpacity>
        ) : (
          <View className="w-10" />
        )}
      </View>

      <ScrollView
        className="flex-1 px-4 sm:px-6"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 140 }}
      >
        {/* 1. COMPACT STATUS BANNER */}
        <View className="bg-white rounded-2xl p-3.5 mb-3 border border-slate-200/80 flex-row items-center justify-between shadow-xs">
          <View className="flex-row items-center flex-1 mr-2">
            <View
              className={`w-8 h-8 rounded-xl items-center justify-center mr-2.5 shrink-0 ${
                isSubscriptionExpired
                  ? 'bg-rose-50 border border-rose-200'
                  : 'bg-emerald-50 border border-emerald-200'
              }`}
            >
              <Ionicons
                name={isSubscriptionExpired ? 'lock-closed' : 'shield-checkmark'}
                size={16}
                color={isSubscriptionExpired ? '#E11D48' : '#059669'}
              />
            </View>
            <View className="flex-1">
              <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider">
                Current Plan
              </Text>
              <Text className="text-slate-900 text-xs font-black" numberOfLines={1}>
                {isSubscriptionExpired
                  ? 'Membership Expired'
                  : isCurrentYearly
                  ? `Pro Yearly · ${daysRemaining}d left`
                  : isCurrentMonthly
                  ? `Pro Monthly · ${daysRemaining}d left`
                  : isTrial
                  ? `14-Day Free Trial (${daysRemaining}d left)`
                  : 'Free Athlete'}
              </Text>
            </View>
          </View>
          <View
            className={`px-2.5 py-1 rounded-full shrink-0 ${
              isSubscriptionExpired
                ? 'bg-rose-50 border border-rose-200'
                : 'bg-emerald-50 border border-emerald-200'
            }`}
          >
            <Text
              className={`text-[10px] font-extrabold uppercase ${
                isSubscriptionExpired ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {isSubscriptionExpired ? 'EXPIRED' : currentStatus}
            </Text>
          </View>
        </View>

        {/* 1a. SUBSCRIPTION EXPIRED WARNING BANNER */}
        {isSubscriptionExpired && (
          <View className="bg-rose-50 rounded-2xl p-4 mb-3 border border-rose-200 shadow-xs">
            <View className="flex-row items-center mb-1">
              <View className="w-8 h-8 rounded-xl bg-rose-100 border border-rose-300 items-center justify-center mr-2.5 shrink-0">
                <Ionicons name="alert-circle" size={18} color="#E11D48" />
              </View>
              <View className="flex-1">
                <Text className="text-rose-900 text-xs font-black">
                  Subscription Inactive
                </Text>
                <Text className="text-rose-700 text-[11px] font-medium mt-0.5">
                  App access is locked until you renew your membership.
                </Text>
              </View>
            </View>
            <Text className="text-rose-800 text-[11px] mt-1 leading-relaxed">
              Select a Monthly or Yearly plan below to unlock your personalized training routines, real-time pose tracking, and body composition analytics.
            </Text>
          </View>
        )}

        {/* 1b. PENDING REFUND REVIEW CARD */}
        {hasPendingRefund && (
          <View className="bg-amber-50 rounded-2xl p-4 mb-3 border border-amber-200 shadow-xs">
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center flex-1 mr-2">
                <View className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-300 items-center justify-center mr-2.5 shrink-0">
                  <Ionicons name="time" size={16} color="#D97706" />
                </View>
                <View className="flex-1">
                  <Text className="text-amber-900 text-xs font-black">
                    Refund Request Under Review
                  </Text>
                  <Text className="text-amber-700 text-[11px] font-medium mt-0.5">
                    ₱{(latestRefund?.amountPhp || (isCurrentYearly ? yearlyPrice : monthlyPrice)).toLocaleString()} · {latestRefund?.reason === 'requested_by_customer' ? 'Customer Request' : latestRefund?.reason || 'Pending Admin Approval'}
                  </Text>
                </View>
              </View>
              <View className="bg-amber-200 px-2 py-0.5 rounded-full">
                <Text className="text-amber-900 text-[9px] font-black uppercase">PENDING</Text>
              </View>
            </View>
            <Text className="text-amber-800 text-[11px] mb-3 leading-relaxed">
              Your request is under review by our admin team. Once approved, the amount will be refunded directly to your original payment method via PayMongo.
            </Text>
            <TouchableOpacity
              activeOpacity={0.7}
              disabled={isWithdrawingRefund}
              onPress={handleWithdrawRefund}
              className="py-2.5 px-3 rounded-xl bg-white border border-amber-300 items-center justify-center flex-row shadow-2xs"
            >
              {isWithdrawingRefund ? (
                <ActivityIndicator size="small" color="#D97706" />
              ) : (
                <>
                  <Ionicons name="close-circle-outline" size={14} color="#B45309" style={{ marginRight: 4 }} />
                  <Text className="text-amber-800 text-xs font-bold">Withdraw Request & Keep Pro</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* 1c. REFUNDED NOTICE CARD */}
        {currentStatus === 'REFUNDED' && (
          <View className="bg-purple-50 rounded-2xl p-4 mb-3 border border-purple-200 shadow-xs">
            <View className="flex-row items-center mb-1.5">
              <Ionicons name="checkmark-done-circle" size={18} color="#7C3AED" style={{ marginRight: 6 }} />
              <Text className="text-purple-900 text-xs font-black">Subscription Refunded</Text>
            </View>
            <Text className="text-purple-800 text-[11px] leading-relaxed">
              Your subscription has been refunded back to your original payment method via PayMongo. You can re-activate Pro access anytime below.
            </Text>
          </View>
        )}

        {/* 2. BILLING TOGGLE */}
        <View className="mb-3.5">
          <View className="bg-slate-200/80 p-1 rounded-2xl flex-row items-center">
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setSelectedPlan('YEARLY')}
              style={{
                backgroundColor: selectedPlan === 'YEARLY' ? '#FFFFFF' : 'transparent',
                borderColor: selectedPlan === 'YEARLY' ? '#E2E8F0' : 'transparent',
                borderWidth: 1,
              }}
              className="flex-1 py-2 rounded-xl flex-row items-center justify-center"
            >
              <Text
                style={{ color: selectedPlan === 'YEARLY' ? '#0F172A' : '#475569' }}
                className="text-xs font-black mr-1"
              >
                Annual
              </Text>
              <View className="bg-emerald-500 px-1.5 py-0.5 rounded-full">
                <Text className="text-white text-[9px] font-black uppercase">Save 33%</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setSelectedPlan('MONTHLY')}
              style={{
                backgroundColor: selectedPlan === 'MONTHLY' ? '#FFFFFF' : 'transparent',
                borderColor: selectedPlan === 'MONTHLY' ? '#E2E8F0' : 'transparent',
                borderWidth: 1,
              }}
              className="flex-1 py-2 rounded-xl items-center justify-center"
            >
              <Text
                style={{ color: selectedPlan === 'MONTHLY' ? '#0F172A' : '#475569' }}
                className="text-xs font-black"
              >
                Monthly
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. PLAN SELECTION CARDS */}
        {/* Pro Yearly Card */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setSelectedPlan('YEARLY')}
          style={{
            borderColor: selectedPlan === 'YEARLY' ? '#10B981' : '#E2E8F0',
            borderWidth: 2,
            backgroundColor: selectedPlan === 'YEARLY' ? '#F0FDF4' : '#FFFFFF',
          }}
          className="p-4 sm:p-5 rounded-[24px] mb-3 relative shadow-xs"
        >
          {/* Top Tag & Radio Row */}
          <View className="flex-row items-center justify-between mb-2.5">
            <View className="flex-row items-center flex-wrap gap-1.5 flex-1 mr-2">
              <View className="bg-emerald-500 px-2.5 py-0.5 rounded-full flex-row items-center">
                <Ionicons name="sparkles" size={10} color="#FFFFFF" style={{ marginRight: 3 }} />
                <Text className="text-white text-[9px] font-black tracking-wider uppercase">
                  BEST VALUE · SAVE 33%
                </Text>
              </View>

              {isCurrentYearly && (
                <View className="bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full flex-row items-center">
                  <Ionicons name="checkmark-circle" size={10} color="#059669" style={{ marginRight: 2 }} />
                  <Text className="text-emerald-800 text-[9px] font-black uppercase">
                    CURRENT PLAN ✓
                  </Text>
                </View>
              )}
            </View>

            {/* In-flow Radio Indicator */}
            <View
              style={{
                borderColor: selectedPlan === 'YEARLY' ? '#10B981' : '#CBD5E1',
                backgroundColor: selectedPlan === 'YEARLY' ? '#10B981' : 'transparent',
              }}
              className="w-5 h-5 rounded-full border-2 items-center justify-center shrink-0"
            >
              {selectedPlan === 'YEARLY' && <View className="w-2 h-2 rounded-full bg-white" />}
            </View>
          </View>

          {/* Title & Price Row */}
          <View className="flex-row items-start justify-between mb-1">
            <View className="flex-1 mr-2">
              <Text className="text-slate-900 font-black text-base" numberOfLines={1}>
                FitSense Pro Yearly
              </Text>
              <Text className="text-slate-500 text-xs font-medium mt-0.5">
                Billed annually · Full 12 months
              </Text>
            </View>
            <View className="items-end shrink-0">
              <Text className="text-slate-900 font-black text-lg">
                ₱{yearlyPrice.toLocaleString()}
              </Text>
              <Text className="text-emerald-600 text-[11px] font-bold">
                ₱{yearlyMonthlyPrice} / mo
              </Text>
            </View>
          </View>

          <View className="mt-2.5 pt-2.5 border-t border-slate-100 flex-row items-center justify-between">
            <Text className="text-slate-600 text-xs font-semibold flex-1 mr-2" numberOfLines={1}>
              ✓ Save ₱{yearlySavings.toLocaleString()} vs monthly
            </Text>
            <Text className="text-slate-400 text-[11px] font-medium shrink-0">14-Day Guarantee</Text>
          </View>

          {isCurrentMonthly && daysRemaining > 0 && (
            <View className="mt-2.5 pt-2.5 border-t border-emerald-100 flex-row items-start">
              <Ionicons name="gift-outline" size={13} color="#059669" style={{ marginRight: 6, marginTop: 1 }} />
              <Text className="text-emerald-700 text-[11px] font-bold flex-1 leading-snug">
                Upgrade Bonus: Your {daysRemaining} remaining days are added (365 + {daysRemaining} days total)
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Pro Monthly Card */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setSelectedPlan('MONTHLY')}
          style={{
            borderColor: selectedPlan === 'MONTHLY' ? '#6366F1' : '#E2E8F0',
            borderWidth: 2,
            backgroundColor: selectedPlan === 'MONTHLY' ? '#EEF2FF' : '#FFFFFF',
          }}
          className="p-4 sm:p-5 rounded-[24px] mb-3.5 relative shadow-xs"
        >
          {/* Top Tag & Radio Row */}
          <View className="flex-row items-center justify-between mb-2.5">
            <View className="flex-row items-center flex-wrap gap-1.5 flex-1 mr-2">
              <View className="bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                <Text className="text-slate-700 text-[9px] font-black tracking-wider uppercase">
                  MONTHLY FLEXIBILITY
                </Text>
              </View>

              {isCurrentMonthly && (
                <View className="bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full flex-row items-center">
                  <Ionicons name="checkmark-circle" size={10} color="#059669" style={{ marginRight: 2 }} />
                  <Text className="text-emerald-800 text-[9px] font-black uppercase">
                    CURRENT PLAN ✓
                  </Text>
                </View>
              )}
            </View>

            {/* In-flow Radio Indicator */}
            <View
              style={{
                borderColor: selectedPlan === 'MONTHLY' ? '#6366F1' : '#CBD5E1',
                backgroundColor: selectedPlan === 'MONTHLY' ? '#6366F1' : 'transparent',
              }}
              className="w-5 h-5 rounded-full border-2 items-center justify-center shrink-0"
            >
              {selectedPlan === 'MONTHLY' && <View className="w-2 h-2 rounded-full bg-white" />}
            </View>
          </View>

          {/* Title & Price Row */}
          <View className="flex-row items-start justify-between mb-1">
            <View className="flex-1 mr-2">
              <Text className="text-slate-900 font-black text-base" numberOfLines={1}>
                FitSense Pro Monthly
              </Text>
              <Text className="text-slate-500 text-xs font-medium mt-0.5">
                Billed monthly · 2-hour 85% refund
              </Text>
            </View>
            <View className="items-end shrink-0">
              <Text className="text-slate-900 font-black text-lg">
                ₱{monthlyPrice.toLocaleString()}
              </Text>
              <Text className="text-slate-400 text-[11px] font-bold">
                / month
              </Text>
            </View>
          </View>

          <View className="mt-2.5 pt-2.5 border-t border-slate-100 flex-row items-center justify-between">
            <Text className="text-slate-600 text-xs font-semibold flex-1 mr-2" numberOfLines={1}>
              ✓ Flexible month-to-month access
            </Text>
            <Text className="text-slate-400 text-[11px] font-medium shrink-0">2-hr 85% refund</Text>
          </View>

          {isCurrentYearly && (
            <View className="mt-2.5 pt-2.5 border-t border-amber-100 flex-row items-start">
              <Ionicons name="information-circle-outline" size={14} color="#D97706" style={{ marginRight: 6, marginTop: 1 }} />
              <Text className="text-amber-800 text-[11px] font-bold flex-1 leading-snug">
                You have Pro Yearly active ({daysRemaining}d left). You can switch to monthly once your annual plan concludes.
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* 4. FEATURE CHECKLIST */}
        <View className="bg-white rounded-[26px] p-5 mb-4 border border-slate-100 shadow-xs">
          <Text className="text-slate-900 text-xs font-black uppercase tracking-wider mb-3">
            WHAT’S INCLUDED IN FITSENSE PRO
          </Text>

          <View className="space-y-3">
            <View className="flex-row items-start py-1">
              <View className="w-6 h-6 rounded-full bg-emerald-50 items-center justify-center mr-3 mt-0.5 border border-emerald-100">
                <Ionicons name="checkmark" size={14} color="#059669" />
              </View>
              <View className="flex-1">
                <Text className="text-slate-900 text-xs font-bold">
                  33-Point Real-Time AI Pose Tracking
                </Text>
                <Text className="text-slate-500 text-[11px] mt-0.5">
                  Tracks movement arcs, posture sway, and lockouts through your camera.
                </Text>
              </View>
            </View>

            <View className="flex-row items-start py-1">
              <View className="w-6 h-6 rounded-full bg-emerald-50 items-center justify-center mr-3 mt-0.5 border border-emerald-100">
                <Ionicons name="checkmark" size={14} color="#059669" />
              </View>
              <View className="flex-1">
                <Text className="text-slate-900 text-xs font-bold">
                  Personalized Adaptive 7-Day Workout Routine
                </Text>
                <Text className="text-slate-500 text-[11px] mt-0.5">
                  Tailored to your goal, experience, and available equipment.
                </Text>
              </View>
            </View>

            <View className="flex-row items-start py-1">
              <View className="w-6 h-6 rounded-full bg-emerald-50 items-center justify-center mr-3 mt-0.5 border border-emerald-100">
                <Ionicons name="checkmark" size={14} color="#059669" />
              </View>
              <View className="flex-1">
                <Text className="text-slate-900 text-xs font-bold">
                  Live Voice Coaching & Auto Rep Counting
                </Text>
                <Text className="text-slate-500 text-[11px] mt-0.5">
                  Hands-free audio cues so you don't need to stare at the phone mid-set.
                </Text>
              </View>
            </View>

            <View className="flex-row items-start py-1">
              <View className="w-6 h-6 rounded-full bg-emerald-50 items-center justify-center mr-3 mt-0.5 border border-emerald-100">
                <Ionicons name="checkmark" size={14} color="#059669" />
              </View>
              <View className="flex-1">
                <Text className="text-slate-900 text-xs font-bold">
                  Weekly Performance & Rep Accuracy Reports
                </Text>
                <Text className="text-slate-500 text-[11px] mt-0.5">
                  Consecutive daily breakdown, workout volume, and form consistency metrics.
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* 5. PAYMENT METHODS & SECURITY */}
        <View className="bg-white rounded-[24px] p-4 sm:p-5 mb-4 border border-slate-100 shadow-xs">
          <View className="mb-2.5">
            <Text className="text-slate-500 text-[11px] font-bold mb-2">
              Accepted via PayMongo Gateway:
            </Text>
            <View className="flex-row items-center flex-wrap gap-1.5">
              <View className="bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                <Text className="text-blue-700 text-[10px] font-bold">GCash</Text>
              </View>
              <View className="bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                <Text className="text-emerald-700 text-[10px] font-bold">Maya</Text>
              </View>
              <View className="bg-violet-50 border border-violet-200 px-2.5 py-1 rounded-lg">
                <Text className="text-violet-700 text-[10px] font-bold">Credit/Debit Card</Text>
              </View>
              <View className="bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                <Text className="text-amber-700 text-[10px] font-bold">GrabPay</Text>
              </View>
            </View>
          </View>

          <View className="flex-row items-center justify-center gap-1.5 pt-2.5 border-t border-slate-100">
            <Ionicons name="lock-closed" size={13} color="#64748B" />
            <Text className="text-slate-500 text-[10px] sm:text-[11px] font-semibold text-center" numberOfLines={1}>
              256-Bit SSL Encrypted · PCI-DSS Compliant Gateway
            </Text>
          </View>
        </View>

        {/* 6. REFUND & CANCELLATION GUARANTEE / ACTION */}
        {Boolean(subscription?.refundEligible) && !hasPendingRefund && (
          <View className="mb-4 p-4 rounded-2xl bg-white border border-slate-200/80 items-center shadow-xs">
            <View className="flex-row items-center mb-1">
              <Ionicons name="shield-checkmark-outline" size={15} color="#475569" style={{ marginRight: 6 }} />
              <Text className="text-slate-700 text-xs font-black">
                2-Hour Refund Guarantee (85% Back)
              </Text>
            </View>
            <Text className="text-slate-500 text-[11px] text-center mb-3 px-2 leading-relaxed">
              Eligible within 2 hours of purchase. Approved refunds return 85% (₱{isCurrentYearly ? '2,030' : '254'}) to your original payment method, with 15% retained as a platform fee.
            </Text>
            <View className="flex-row items-center flex-wrap justify-center gap-2">
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleOpenRefundModal}
                className="px-4 py-2 rounded-xl bg-slate-100 active:bg-slate-200 border border-slate-200"
              >
                <Text className="text-rose-600 text-xs font-bold">
                  Request Subscription Refund
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setIsRefundPolicyVisible(true)}
                className="px-3 py-2 rounded-xl bg-white border border-slate-200"
                accessibilityRole="button"
                accessibilityLabel="Read Refund Policy"
              >
                <Text className="text-slate-600 text-xs font-semibold">
                  Refund Policy
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Legal Notice Footer Link for All Users */}
        <View className="mb-6 items-center">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setIsRefundPolicyVisible(true)}
            className="flex-row items-center py-1.5 px-3"
            accessibilityRole="button"
            accessibilityLabel="View FitSense Refund Policy"
          >
            <Ionicons name="receipt-outline" size={13} color="#64748B" style={{ marginRight: 5 }} />
            <Text className="text-slate-500 text-[11px] font-semibold underline">
              View FitSense Refund Policy
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* ── STICKY BOTTOM CHECKOUT ACTION BAR ── */}
      <View className="absolute bottom-0 inset-x-0 bg-white/95 border-t border-slate-200/80 px-4 sm:px-6 pt-3 pb-8 shadow-lg">
        <View className="flex-row items-center justify-between mb-2">
          <View className="flex-1 mr-2">
            <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider">
              TOTAL DUE
            </Text>
            <Text className="text-slate-900 text-lg font-black" numberOfLines={1}>
              {isCurrentYearly || (isCurrentMonthly && selectedPlan === 'MONTHLY')
                ? 'Already Subscribed ✓'
                : selectedPlan === 'YEARLY'
                ? `₱${yearlyPrice.toLocaleString()} / year`
                : `₱${monthlyPrice.toLocaleString()} / month`}
            </Text>
          </View>
          <View className="items-end shrink-0">
            <Text className="text-emerald-600 text-xs font-bold">
              {isCurrentYearly || (isCurrentMonthly && selectedPlan === 'MONTHLY')
                ? `Active · ${daysRemaining} days left`
                : isCurrentMonthly && selectedPlan === 'YEARLY' && daysRemaining > 0
                ? `Includes +${daysRemaining}d from Monthly`
                : selectedPlan === 'YEARLY'
                ? `Save 33% (₱${yearlyMonthlyPrice}/mo)`
                : '2-hr 85% refund'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          disabled={isCheckoutLoading || isCurrentYearly || (isCurrentMonthly && selectedPlan === 'MONTHLY')}
          onPress={handleCreateCheckoutSession}
          className={`w-full py-3.5 sm:py-4 px-3 sm:px-4 rounded-2xl flex-row items-center justify-center shadow-md ${
            isCurrentYearly || (isCurrentMonthly && selectedPlan === 'MONTHLY')
              ? 'bg-slate-800 shadow-slate-900/20 opacity-80'
              : 'bg-[#E61E4D] active:bg-[#BE123C] shadow-red-500/25 disabled:opacity-60'
          }`}
        >
          {isCheckoutLoading ? (
            <>
              <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text className="text-white text-xs sm:text-sm font-black tracking-wider uppercase">
                Connecting to PayMongo...
              </Text>
            </>
          ) : (
            <>
              <Ionicons
                name={isCurrentYearly || (isCurrentMonthly && selectedPlan === 'MONTHLY') ? 'checkmark-circle' : 'lock-closed'}
                size={16}
                color={isCurrentYearly || (isCurrentMonthly && selectedPlan === 'MONTHLY') ? '#34D399' : '#FFFFFF'}
                style={{ marginRight: 6 }}
              />
              <Text
                className="text-white text-xs sm:text-sm font-black tracking-wider uppercase text-center flex-shrink"
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {isCurrentYearly
                  ? `Already Subscribed: Pro Yearly (${daysRemaining}d left)`
                  : isCurrentMonthly && selectedPlan === 'MONTHLY'
                  ? `Already Subscribed: Pro Monthly (${daysRemaining}d left)`
                  : isCurrentMonthly && selectedPlan === 'YEARLY'
                  ? `Upgrade to Yearly (₱${yearlyPrice.toLocaleString()})`
                  : `Proceed to PayMongo (${selectedPlan === 'YEARLY' ? `₱${yearlyPrice.toLocaleString()}` : `₱${monthlyPrice.toLocaleString()}`})`}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* ── IN-APP BRANDED PAYMONGO WEBVIEW SHEET ── */}
      <Modal
        visible={isWebViewVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          setIsWebViewVisible(false);
          setCheckoutUrl(null);
        }}
      >
        <SafeAreaView className="flex-1 bg-[#0F172A]" edges={['top', 'bottom']}>
          {/* Branded Web Header */}
          <View className="flex-row items-center justify-between px-5 py-3.5 bg-[#0F172A] border-b border-white/10">
            <View className="flex-row items-center flex-1 mr-3">
              <View className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 items-center justify-center mr-2.5">
                <Ionicons name="lock-closed" size={14} color="#34D399" />
              </View>
              <View className="flex-1">
                <Text className="text-white text-xs font-black tracking-tight">
                  PayMongo Checkout
                </Text>
                <Text className="text-slate-400 text-[10px] font-medium" numberOfLines={1}>
                  checkout.paymongo.com · 256-bit SSL
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-2">
              {/* Fallback button to open in external browser if needed */}
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleOpenExternalBrowser}
                className="w-8 h-8 rounded-full bg-white/10 items-center justify-center mr-1"
                accessibilityLabel="Open in External Browser"
              >
                <Ionicons name="open-outline" size={15} color="#FFFFFF" />
              </TouchableOpacity>

              {/* Close Button */}
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                  setIsWebViewVisible(false);
                  setCheckoutUrl(null);
                }}
                className="w-8 h-8 rounded-full bg-white/10 items-center justify-center"
              >
                <Ionicons name="close" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Inline Loading Bar */}
          {isWebViewLoading && (
            <View className="py-2 bg-[#1E293B] flex-row items-center justify-center gap-2">
              <ActivityIndicator size="small" color="#34D399" />
              <Text className="text-slate-300 text-[11px] font-semibold">
                Loading secure PayMongo gateway...
              </Text>
            </View>
          )}

          {/* The WebView */}
          {checkoutUrl && (
            <WebView
              source={{ uri: checkoutUrl }}
              javaScriptEnabled
              domStorageEnabled
              startInLoadingState
              onLoadEnd={() => setIsWebViewLoading(false)}
              onNavigationStateChange={handleWebViewNavigation}
              className="flex-1 bg-white"
            />
          )}
        </SafeAreaView>
      </Modal>

      {/* ── CELEBRATION / SUCCESS MODAL ── */}
      <Modal
        visible={isSuccessModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsSuccessModalVisible(false)}
      >
        <View className="flex-1 bg-black/70 items-center justify-center px-6">
          <View className="w-full bg-white rounded-[32px] p-6 items-center shadow-2xl">
            <View className="w-20 h-20 rounded-full bg-emerald-50 border-4 border-emerald-100 items-center justify-center mb-4">
              <Ionicons name="sparkles" size={36} color="#059669" />
            </View>

            <Text className="text-slate-900 text-2xl font-black text-center tracking-tight mb-1">
              Welcome to FitSense Pro! 🎉
            </Text>

            <Text className="text-slate-500 text-xs font-medium text-center leading-relaxed mb-6 px-2">
              Your payment was successfully processed via PayMongo. Your account now has full access to 33-point AI pose tracking, custom adaptive routines, and real-time voice coaching.
            </Text>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                setIsSuccessModalVisible(false);
                DeviceEventEmitter.emit('subscription_updated');
                router.replace('/(customers)/(tabs)/workouts');
              }}
              className="w-full py-4 rounded-2xl bg-[#E61E4D] active:bg-[#BE123C] items-center justify-center shadow-md shadow-red-500/25 mb-2"
            >
              <Text className="text-white text-xs font-black uppercase tracking-wider">
                Start Training Now
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                setIsSuccessModalVisible(false);
                DeviceEventEmitter.emit('subscription_updated');
                if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(customers)/(tabs)/profile');
    }
              }}
              className="py-2.5"
            >
              <Text className="text-slate-400 text-xs font-bold">
                Back to Profile
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── REFUND REQUEST MODAL ── */}
      <Modal
        visible={isRefundModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => !isSubmittingRefund && setIsRefundModalVisible(false)}
      >
        <View className="flex-1 bg-black/60 items-center justify-center p-4">
          <View className="bg-white w-full max-w-sm rounded-[28px] p-5 shadow-2xl border border-slate-100">
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center">
                <View className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-200 items-center justify-center mr-2.5">
                  <Ionicons name="arrow-undo" size={16} color="#E11D48" />
                </View>
                <Text className="text-slate-900 text-base font-black">Request a Refund</Text>
              </View>
              <TouchableOpacity
                disabled={isSubmittingRefund}
                onPress={() => setIsRefundModalVisible(false)}
                className="p-1 rounded-full bg-slate-100"
              >
                <Ionicons name="close" size={16} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text className="text-slate-500 text-xs mb-2 leading-relaxed">
              Requests are eligible within 2 hours of purchase. If approved, 85% (₱{isCurrentYearly ? '2,030' : '254'}) is refunded to your original payment method via PayMongo (15% platform fee retained) and Pro access ends immediately.
            </Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                setIsRefundModalVisible(false);
                setIsRefundPolicyVisible(true);
              }}
              className="mb-3 self-start"
            >
              <Text className="text-rose-600 text-[11px] font-bold underline">
                Read Refund Policy
              </Text>
            </TouchableOpacity>

            <Text className="text-slate-800 text-xs font-bold mb-1.5">Reason for Refund</Text>
            <View className="mb-3" style={{ gap: 6 }}>
              {[
                { key: 'requested_by_customer', label: 'Changed mind / Not using often' },
                { key: 'duplicate', label: 'Accidental / Duplicate payment' },
                { key: 'others', label: 'Technical issue or other reason' },
              ].map((item) => (
                <TouchableOpacity
                  key={item.key}
                  activeOpacity={0.8}
                  onPress={() => setRefundReason(item.key as any)}
                  className={`p-2.5 rounded-xl border flex-row items-center justify-between ${
                    refundReason === item.key
                      ? 'bg-rose-50/80 border-rose-300'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      refundReason === item.key ? 'text-rose-900' : 'text-slate-700'
                    }`}
                  >
                    {item.label}
                  </Text>
                  {refundReason === item.key && (
                    <Ionicons name="checkmark-circle" size={16} color="#E11D48" />
                  )}
                </TouchableOpacity>
              ))}
            </View>

            <Text className="text-slate-800 text-xs font-bold mb-1.5">Additional Notes (Optional)</Text>
            <TextInput
              value={refundNotes}
              onChangeText={setRefundNotes}
              placeholder="Tell us what happened so we can improve..."
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={3}
              maxLength={255}
              style={{ textAlignVertical: 'top' }}
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 mb-4 h-20"
            />

            <View className="flex-row items-center" style={{ gap: 8 }}>
              <TouchableOpacity
                disabled={isSubmittingRefund}
                onPress={() => setIsRefundModalVisible(false)}
                className="flex-1 py-3 rounded-xl bg-slate-100 items-center justify-center"
              >
                <Text className="text-slate-700 text-xs font-bold">Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                disabled={isSubmittingRefund}
                onPress={handleSubmitRefund}
                className="flex-1 py-3 rounded-xl bg-rose-600 active:bg-rose-700 items-center justify-center flex-row shadow-sm shadow-rose-500/20"
              >
                {isSubmittingRefund ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="text-white text-xs font-black uppercase tracking-wider">
                    Submit Request
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Refund Policy Legal Document Modal */}
      <LegalModal
        visible={isRefundPolicyVisible}
        initialTab="refund"
        onClose={() => setIsRefundPolicyVisible(false)}
        showAcceptButton={false}
      />
    </SafeAreaView>
  );
}
