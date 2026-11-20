import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, AppStateStatus, DeviceEventEmitter } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './api';

const SUBSCRIPTION_CACHE_KEY = '@fitsense_cached_subscription_status';

export interface SubscriptionStatusData {
  customerId?: string | number;
  userId?: string | number;
  subscriptionTier?: 'FREE_TRIAL' | 'MONTHLY' | 'YEARLY' | 'NONE' | string;
  subscriptionStatus?: 'ACTIVE' | 'TRIALING' | 'EXPIRED' | 'CANCELLED' | 'REFUNDED' | string;
  isSubscribed?: boolean;
  hasFullAccess?: boolean;
  daysRemaining?: number;
  trialStartDate?: string | null;
  trialEndDate?: string | null;
  subscriptionStartDate?: string | null;
  subscriptionEndDate?: string | null;
  [key: string]: any;
}

export interface SubscriptionAccessResult {
  isExpired: boolean;
  hasFullAccess: boolean;
  status: string;
  tier: string;
  daysRemaining: number;
}

/**
 * Pure evaluation function to check if a subscription is considered expired / access restricted.
 */
export const evaluateSubscriptionAccess = (
  sub: SubscriptionStatusData | null | undefined
): SubscriptionAccessResult => {
  if (!sub) {
    return {
      isExpired: false,
      hasFullAccess: true,
      status: 'UNKNOWN',
      tier: 'FREE_TRIAL',
      daysRemaining: 14,
    };
  }

  const status = String(sub.subscriptionStatus || '').toUpperCase();
  const tier = String(sub.subscriptionTier || '').toUpperCase();
  const days = typeof sub.daysRemaining === 'number' ? sub.daysRemaining : 0;
  const hasAccess = Boolean(sub.hasFullAccess);

  let isExpired = false;

  if (status === 'EXPIRED' || status === 'REFUNDED') {
    isExpired = true;
  } else if (tier === 'FREE_TRIAL') {
    if (status === 'CANCELLED' || !hasAccess || days <= 0) {
      isExpired = true;
    }
  } else if (tier === 'MONTHLY' || tier === 'YEARLY') {
    if (status === 'EXPIRED' || (!hasAccess && days <= 0)) {
      isExpired = true;
    }
  } else if (tier === 'NONE') {
    isExpired = true;
  } else if (!hasAccess && days <= 0) {
    isExpired = true;
  }

  return {
    isExpired,
    hasFullAccess: !isExpired && hasAccess,
    status,
    tier,
    daysRemaining: days,
  };
};

/**
 * Fetch latest subscription status from backend and update local cache.
 */
export const fetchSubscriptionStatus = async (): Promise<SubscriptionStatusData | null> => {
  try {
    const res = await api.get('/subscription/status');
    if (res.data) {
      await AsyncStorage.setItem(SUBSCRIPTION_CACHE_KEY, JSON.stringify(res.data)).catch(() => {});
      return res.data;
    }
    return null;
  } catch (err: any) {
    console.warn('[SubscriptionGuard] Failed to fetch status:', err?.message);
    try {
      const cached = await AsyncStorage.getItem(SUBSCRIPTION_CACHE_KEY);
      if (cached) return JSON.parse(cached);
    } catch {}
    return null;
  }
};

/**
 * Hook providing live subscription access state and real-time updates.
 */
export const useSubscriptionGuard = () => {
  const [subscription, setSubscription] = useState<SubscriptionStatusData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const isMountedRef = useRef(true);

  const refreshStatus = useCallback(async () => {
    try {
      const data = await fetchSubscriptionStatus();
      if (isMountedRef.current && data) {
        setSubscription(data);
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;

    // Load initial cache quickly
    AsyncStorage.getItem(SUBSCRIPTION_CACHE_KEY).then((cached) => {
      if (cached && isMountedRef.current) {
        try {
          setSubscription(JSON.parse(cached));
        } catch {}
      }
    });

    refreshStatus();

    const subEvent = DeviceEventEmitter.addListener('subscription_updated', (updatedData?: any) => {
      if (updatedData && typeof updatedData === 'object') {
        setSubscription(updatedData);
      } else {
        refreshStatus();
      }
    });

    const appStateSub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        refreshStatus();
      }
    });

    return () => {
      isMountedRef.current = false;
      subEvent.remove();
      appStateSub.remove();
    };
  }, [refreshStatus]);

  const access = evaluateSubscriptionAccess(subscription);

  return {
    subscription,
    isLoading,
    isExpired: access.isExpired,
    hasFullAccess: access.hasFullAccess,
    status: access.status,
    tier: access.tier,
    daysRemaining: access.daysRemaining,
    refreshStatus,
  };
};

