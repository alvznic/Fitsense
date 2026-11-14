import { useState, useEffect, useMemo } from 'react';
import type { FC } from 'react';
import type { PageKey } from '../components/Sidebar';
import {
  CreditCard,
  Search,
  RefreshCw,
  Clock,
  Sparkles,
  AlertCircle,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Zap,
  X,
  Loader2,
  Check,
  Ban,
  RotateCcw,
  Receipt,
} from 'lucide-react';
import { cn } from '../utils/cn';
import axios from 'axios';

const DEFAULT_BACKEND_URL = import.meta.env.VITE_API_URL || 'https://fit-sense-mobile-app-vsvn.onrender.com';

const getAdminCandidateUrls = (): string[] => {
  const isLocalhost = typeof window !== 'undefined' && window.location.hostname === 'localhost';
  return Array.from(
    new Set([
      isLocalhost ? 'http://localhost:3000' : null,
      import.meta.env.VITE_API_URL,
      'https://api.178.128.124.121.sslip.io',
      DEFAULT_BACKEND_URL,
    ])
  ).filter(Boolean) as string[];
};

export interface RefundRequestItem {
  id: string;
  customerId: number;
  userId: number;
  customerName: string;
  customerEmail: string;
  plan: string;
  amountPhp: number;
  reason: 'requested_by_customer' | 'duplicate' | 'fraudulent' | 'others' | string;
  notes?: string;
  status: 'PENDING' | 'REFUNDED' | 'DECLINED';
  paymongoPaymentId?: string;
  paymongoRefundId?: string;
  gatewayStatus?: string;
  requestedAt: string;
  processedAt?: string;
  adminNote?: string;
}

export interface SubscriberItem {
  id: number;
  userId?: number;
  name: string;
  email: string;
  subscriptionTier: 'FREE_TRIAL' | 'MONTHLY' | 'YEARLY' | 'NONE' | string;
  subscriptionStatus: 'TRIALING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'REFUNDED' | string;
  hasFullAccess: boolean;
  daysRemaining: number;
  trialEndDate?: string | null;
  subscriptionEndDate?: string | null;
  registered?: string;
  latestRefund?: RefundRequestItem | null;
  latestCancellation?: any;
  refundEligible?: boolean;
  lastPaymentId?: string | null;
}

interface SubscriptionsPageProps {
  onNavigate?: (page: PageKey, exerciseId?: string | number) => void;
}

export const Subscriptions: FC<SubscriptionsPageProps> = ({ onNavigate: _onNavigate }) => {
  const [subscribers, setSubscribers] = useState<SubscriberItem[]>([]);
  const [refundRequests, setRefundRequests] = useState<RefundRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [activeBackendUrl, setActiveBackendUrl] = useState<string>(getAdminCandidateUrls()[0] || DEFAULT_BACKEND_URL);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'trial' | 'monthly' | 'yearly' | 'cancelled' | 'refunded' | 'expired'>('all');

  // Admin Cancel Modal
  const [cancelTarget, setCancelTarget] = useState<SubscriberItem | null>(null);
  const [cancelImmediate, setCancelImmediate] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);

  // Admin Issue / Approve Refund Modal
  const [refundTarget, setRefundTarget] = useState<{ subscriber: SubscriberItem; existingRequest?: RefundRequestItem } | null>(null);
  const [refundAmountPhp, setRefundAmountPhp] = useState('');
  const [refundReason, setRefundReason] = useState<'requested_by_customer' | 'duplicate' | 'fraudulent' | 'others'>('requested_by_customer');
  const [refundNotes, setRefundNotes] = useState('');
  const [refundPaymentId, setRefundPaymentId] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);

  // Admin Decline Refund Request Modal
  const [declineTarget, setDeclineTarget] = useState<RefundRequestItem | null>(null);
  const [declineNote, setDeclineNote] = useState('');
  const [declineBusy, setDeclineBusy] = useState(false);

  useEffect(() => {
    if (!cancelTarget && !refundTarget && !declineTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!cancelBusy) setCancelTarget(null);
        if (!refundBusy) setRefundTarget(null);
        if (!declineBusy) setDeclineTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cancelTarget, refundTarget, declineTarget, cancelBusy, refundBusy, declineBusy]);

  const fetchSubscriptions = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const candidates = getAdminCandidateUrls();
      let rawList: any[] = [];
      let remoteRefunds: RefundRequestItem[] = [];
      let resolvedBase = activeBackendUrl;

      for (const bUrl of candidates) {
        try {
          const res = await axios.get(`${bUrl}/subscription/admin/stats`, {
            headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
            timeout: 15000,
          });
          if (Array.isArray(res.data?.subscribers)) {
            rawList = res.data.subscribers;
            resolvedBase = bUrl;
          }
          if (Array.isArray(res.data?.refundRequests)) {
            remoteRefunds = res.data.refundRequests;
          }
          if (rawList.length > 0 || res.status === 200) {
            resolvedBase = bUrl;
            break;
          }
        } catch {
          // try next backend URL
        }
      }

      if (rawList.length === 0) {
        for (const bUrl of candidates) {
          try {
            const usersRes = await axios.get(`${bUrl}/admin/users`, {
              headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
              timeout: 15000,
            });
            rawList = usersRes.data || [];
            resolvedBase = bUrl;
            break;
          } catch {
            // try next backend URL
          }
        }
      }
      setActiveBackendUrl(resolvedBase);

      // Read locally recorded user subscriptions
      let localSubs: Record<string, any> = {};
      try {
        localSubs = JSON.parse(localStorage.getItem('fitsense_user_subscriptions') || '{}');
      } catch {}

      const now = new Date();
      const list: SubscriberItem[] = rawList.map((u: any) => {
        const emailKey = u.email?.toLowerCase();
        const idKey = String(u.id);
        const subRecord = (emailKey && localSubs[emailKey]) || localSubs[idKey];

        const remoteStatusUpper = String(u.subscriptionStatus || '').toUpperCase();
        const remoteTerminal = remoteStatusUpper === 'REFUNDED' || remoteStatusUpper === 'CANCELLED';

        const tier = remoteTerminal
          ? (u.subscriptionTier || 'NONE')
          : (u.subscriptionTier && u.subscriptionTier !== 'FREE_TRIAL' ? u.subscriptionTier : subRecord?.subscriptionTier || u.subscriptionTier || 'FREE_TRIAL');
        let status = remoteTerminal
          ? remoteStatusUpper
          : (u.subscriptionStatus || subRecord?.subscriptionStatus || (tier === 'FREE_TRIAL' ? 'TRIALING' : 'ACTIVE')).toUpperCase();
        const trialEnd = u.trialEndDate
          ? new Date(u.trialEndDate)
          : new Date(new Date(u.createdAt || Date.now()).getTime() + 14 * 24 * 60 * 60 * 1000);
        const subEnd = (!remoteTerminal && subRecord?.subscriptionEndDate)
          ? new Date(subRecord.subscriptionEndDate)
          : (u.subscriptionEndDate ? new Date(u.subscriptionEndDate) : null);

        let hasFullAccess = false;
        let daysRemaining = 0;

        if (status === 'REFUNDED' || tier === 'NONE') {
          status = status === 'REFUNDED' ? 'REFUNDED' : 'EXPIRED';
          hasFullAccess = false;
          daysRemaining = 0;
        } else if (tier === 'FREE_TRIAL') {
          if (status === 'CANCELLED') {
            hasFullAccess = false;
            daysRemaining = 0;
          } else if (now <= trialEnd) {
            status = 'TRIALING';
            hasFullAccess = true;
            daysRemaining = Math.max(0, Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
          } else {
            status = 'EXPIRED';
            hasFullAccess = false;
            daysRemaining = 0;
          }
        } else {
          const isCancelled = status === 'CANCELLED';
          if (subEnd && now <= subEnd) {
            hasFullAccess = true;
            status = isCancelled ? 'CANCELLED' : 'ACTIVE';
            daysRemaining = Math.max(0, Math.ceil((subEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
          } else if (!subEnd && !isCancelled) {
            hasFullAccess = true;
            status = 'ACTIVE';
            daysRemaining = tier === 'YEARLY' ? 365 : 30;
          } else {
            status = isCancelled ? 'CANCELLED' : 'EXPIRED';
            hasFullAccess = false;
            daysRemaining = 0;
          }
        }

        const isPaidTier = tier === 'MONTHLY' || tier === 'YEARLY';
        const refundEligible =
          u.refundEligible !== undefined
            ? Boolean(u.refundEligible)
            : status !== 'REFUNDED' && isPaidTier;

        return {
          id: u.id,
          userId: u.userId ?? u.userid,
          name: u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'FitSense Customer',
          email: u.email || '-',
          subscriptionTier: tier,
          subscriptionStatus: status,
          hasFullAccess,
          daysRemaining,
          trialEndDate: trialEnd.toISOString(),
          subscriptionEndDate: subEnd ? subEnd.toISOString() : null,
          registered: u.registered || u.createdAt?.split('T')[0] || '-',
          latestRefund: u.latestRefund || null,
          latestCancellation: u.latestCancellation || null,
          refundEligible,
          lastPaymentId: u.lastPaymentId || null,
        };
      });

      // Include any local subscriber not yet in the list returned by API
      Object.values(localSubs).forEach((rec: any) => {
        if (!rec?.email) return;
        const exists = list.some((item) => item.email.toLowerCase() === rec.email.toLowerCase());
        if (!exists) {
          const st = String(rec.subscriptionStatus || 'ACTIVE').toUpperCase();
          const tr = rec.subscriptionTier || 'MONTHLY';
          list.unshift({
            id: rec.id || Date.now(),
            name: rec.name || 'FitSense Customer',
            email: rec.email,
            subscriptionTier: tr,
            subscriptionStatus: st,
            hasFullAccess: st !== 'REFUNDED' && st !== 'EXPIRED' && (st !== 'CANCELLED' || Number(rec.daysRemaining || 0) > 0),
            daysRemaining: rec.daysRemaining ?? (st === 'REFUNDED' ? 0 : 30),
            trialEndDate: null,
            subscriptionEndDate: rec.subscriptionEndDate,
            registered: rec.subscribedAt?.split('T')[0] || new Date().toISOString().split('T')[0],
            refundEligible: st !== 'REFUNDED' && (tr === 'MONTHLY' || tr === 'YEARLY'),
          });
        }
      });

      setSubscribers(list);
      setRefundRequests(remoteRefunds);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to fetch subscription records';
      setError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const syncLocalCacheStatus = (sub: SubscriberItem, nextTier: string, nextStatus: string, nextDays = 0) => {
    try {
      const subs = JSON.parse(localStorage.getItem('fitsense_user_subscriptions') || '{}');
      const emailKey = sub.email?.toLowerCase();
      const record = {
        id: sub.userId || sub.id,
        email: sub.email,
        name: sub.name,
        subscriptionTier: nextTier,
        subscriptionStatus: nextStatus,
        isSubscribed: nextStatus === 'ACTIVE',
        hasFullAccess: nextStatus === 'ACTIVE' || (nextStatus === 'CANCELLED' && nextDays > 0),
        daysRemaining: nextDays,
        subscriptionEndDate: nextStatus === 'REFUNDED' ? new Date().toISOString() : sub.subscriptionEndDate,
      };
      if (emailKey && emailKey !== '-') subs[emailKey] = record;
      if (sub.id) subs[String(sub.id)] = record;
      if (sub.userId) subs[String(sub.userId)] = record;
      localStorage.setItem('fitsense_user_subscriptions', JSON.stringify(subs));
    } catch {}
  };

  const openIssueRefundModal = (sub: SubscriberItem, existingRequest?: RefundRequestItem) => {
    setActionError(null);
    const defaultAmt =
      existingRequest?.amountPhp ??
      (sub.subscriptionTier === 'YEARLY' ? 2399 : 299);
    setRefundAmountPhp(String(defaultAmt));
    setRefundReason((existingRequest?.reason as any) || 'requested_by_customer');
    setRefundNotes(existingRequest?.notes || '');
    setRefundPaymentId(existingRequest?.paymongoPaymentId || sub.lastPaymentId || '');
    setRefundTarget({ subscriber: sub, existingRequest });
  };

  const handleConfirmAdminCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelBusy(true);
    setActionError(null);
    setActionNotice(null);

    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const payload: any = {
        subscriptionStatus: 'CANCELLED',
      };
      if (cancelImmediate) {
        payload.subscriptionTier = 'NONE';
      }
      await axios.patch(
        `${activeBackendUrl}/subscription/admin/users/${cancelTarget.id}`,
        payload,
        {
          headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
          timeout: 20000,
        }
      );

      syncLocalCacheStatus(
        cancelTarget,
        cancelImmediate ? 'NONE' : cancelTarget.subscriptionTier,
        'CANCELLED',
        cancelImmediate ? 0 : cancelTarget.daysRemaining
      );
      setActionNotice(
        cancelImmediate
          ? `Subscription for ${cancelTarget.name} cancelled and access ended immediately.`
          : `Auto-renewal cancelled for ${cancelTarget.name}.`
      );
      setCancelTarget(null);
      await fetchSubscriptions();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to cancel subscription';
      setActionError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setCancelBusy(false);
    }
  };

  const handleConfirmAdminRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    setRefundBusy(true);
    setActionError(null);
    setActionNotice(null);

    const parsedAmount = Number(refundAmountPhp);
    const amountPhp = !Number.isNaN(parsedAmount) && parsedAmount > 0 ? parsedAmount : undefined;

    try {
      const token = localStorage.getItem('fitsense_admin_token');
      let res: any;
      if (refundTarget.existingRequest) {
        res = await axios.patch(
          `${activeBackendUrl}/subscription/admin/refund-requests/${refundTarget.existingRequest.id}`,
          {
            action: 'APPROVE',
            amountPhp,
            adminNote: refundNotes.trim() || undefined,
          },
          {
            headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
            timeout: 25000,
          }
        );
      } else {
        res = await axios.post(
          `${activeBackendUrl}/subscription/admin/refund/${refundTarget.subscriber.id}`,
          {
            amountPhp,
            reason: refundReason,
            notes: refundNotes.trim() || undefined,
            paymentId: refundPaymentId.trim() || undefined,
          },
          {
            headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
            timeout: 25000,
          }
        );
      }

      syncLocalCacheStatus(refundTarget.subscriber, 'NONE', 'REFUNDED', 0);
      setActionNotice(res.data?.message || `Refund processed for ${refundTarget.subscriber.name}.`);
      setRefundTarget(null);
      await fetchSubscriptions();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to process refund';
      setActionError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setRefundBusy(false);
    }
  };

  const handleConfirmDeclineRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!declineTarget) return;
    setDeclineBusy(true);
    setActionError(null);
    setActionNotice(null);

    try {
      const token = localStorage.getItem('fitsense_admin_token');
      await axios.patch(
        `${activeBackendUrl}/subscription/admin/refund-requests/${declineTarget.id}`,
        {
          action: 'DECLINE',
          adminNote: declineNote.trim() || 'Declined by administrator',
        },
        {
          headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
          timeout: 20000,
        }
      );
      setActionNotice(`Refund request for ${declineTarget.customerName} declined.`);
      setDeclineTarget(null);
      setDeclineNote('');
      await fetchSubscriptions();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to decline refund request';
      setActionError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setDeclineBusy(false);
    }
  };

  const stats = useMemo(() => {
    let activeTrials = 0;
    let monthlyCount = 0;
    let yearlyCount = 0;
    let cancelledCount = 0;
    let refundedCount = 0;
    let expiredCount = 0;

    subscribers.forEach((s) => {
      if (s.subscriptionStatus === 'REFUNDED') {
        refundedCount++;
      } else if (s.subscriptionStatus === 'CANCELLED') {
        cancelledCount++;
      } else if (s.subscriptionTier === 'FREE_TRIAL') {
        if (s.subscriptionStatus === 'TRIALING' || s.hasFullAccess) {
          activeTrials++;
        } else {
          expiredCount++;
        }
      } else if (s.subscriptionTier === 'MONTHLY') {
        if (s.subscriptionStatus === 'ACTIVE' || s.hasFullAccess) {
          monthlyCount++;
        } else {
          expiredCount++;
        }
      } else if (s.subscriptionTier === 'YEARLY') {
        if (s.subscriptionStatus === 'ACTIVE' || s.hasFullAccess) {
          yearlyCount++;
        } else {
          expiredCount++;
        }
      } else {
        expiredCount++;
      }
    });

    const totalPaid = monthlyCount + yearlyCount;
    const estMrr = monthlyCount * 299 + (yearlyCount * 2399) / 12;
    const pendingRefunds = refundRequests.filter((r) => r.status === 'PENDING').length;

    return {
      totalPaid,
      activeTrials,
      monthlyCount,
      yearlyCount,
      cancelledCount,
      refundedCount,
      expiredCount,
      pendingRefunds,
      totalUsers: subscribers.length,
      estMrr: Math.round(estMrr * 100) / 100,
    };
  }, [subscribers, refundRequests]);

  const filteredSubscribers = useMemo(() => {
    return subscribers.filter((s) => {
      const matchesSearch =
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.email.toLowerCase().includes(search.toLowerCase());

      if (!matchesSearch) return false;

      if (filterTab === 'trial') {
        return s.subscriptionTier === 'FREE_TRIAL' && (s.subscriptionStatus === 'TRIALING' || s.hasFullAccess);
      }
      if (filterTab === 'monthly') {
        return s.subscriptionTier === 'MONTHLY' && s.subscriptionStatus !== 'CANCELLED' && s.subscriptionStatus !== 'REFUNDED';
      }
      if (filterTab === 'yearly') {
        return s.subscriptionTier === 'YEARLY' && s.subscriptionStatus !== 'CANCELLED' && s.subscriptionStatus !== 'REFUNDED';
      }
      if (filterTab === 'cancelled') {
        return s.subscriptionStatus === 'CANCELLED';
      }
      if (filterTab === 'refunded') {
        return s.subscriptionStatus === 'REFUNDED';
      }
      if (filterTab === 'expired') {
        return s.subscriptionStatus === 'EXPIRED' || (!s.hasFullAccess && s.subscriptionStatus !== 'REFUNDED' && s.subscriptionStatus !== 'CANCELLED');
      }
      return true;
    });
  }, [subscribers, search, filterTab]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 relative">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 flex items-center gap-2.5">
              <CreditCard className="w-6 h-6 text-[#8B0000]" />
              Subscriptions
            </h1>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-[#8B0000]/10 text-[#8B0000] border border-[#8B0000]/20 shadow-xs">
              {filteredSubscribers.length} Subscribers
            </span>
          </div>
          <p className="text-sm text-zinc-500 mt-1">
            Manage 14-day free trials, Monthly (₱299) and Yearly (₱2,399) memberships with full unrestricted access.
          </p>
        </div>

        <button
          onClick={() => {
            setRefreshing(true);
            fetchSubscriptions();
          }}
          disabled={loading || refreshing}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-700 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 transition-all cursor-pointer disabled:opacity-50 shadow-sm"
        >
          <RefreshCw className={cn('w-4 h-4', (loading || refreshing) && 'animate-spin text-[#8B0000]')} />
          Refresh
        </button>
      </div>

      {/* Error & Action Feedback Banners */}
      {error && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={fetchSubscriptions}
            className="font-semibold underline text-red-600 hover:text-red-800 cursor-pointer text-xs"
          >
            Retry
          </button>
        </div>
      )}

      {actionError && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-700" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error notice"
            className="p-1 text-rose-700 hover:text-rose-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {actionNotice && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs font-medium">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0 text-emerald-700" />
            <span>{actionNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            aria-label="Dismiss action notice"
            className="p-1 text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Plan Rules / Guarantee Notice Banner */}
      <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-zinc-900 font-semibold text-sm flex items-center gap-2">
              Unrestricted All-Access Membership
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                100% Full Access  PayMongo Gateway
              </span>
            </h3>
            <p className="text-xs text-zinc-500 mt-1 max-w-2xl leading-relaxed">
              Both paid subscribers (Monthly &amp; Yearly) and active 14-day free trial athletes enjoy unrestricted access to real-time AI pose tracking, customized multi-day workout routines, exercise video guides, and advanced performance analytics.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start md:self-auto shrink-0 flex-wrap">
          <div className="px-3 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-700 font-medium">
            <span className="text-emerald-700 font-bold">₱299</span> / mo
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">
            <span>₱2,399</span> / yr (Save 33%)
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-700 font-semibold">
            14-Day Free Trial
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {/* Card 1: Active Paid Subscribers */}
        <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-sm hover:shadow-md hover:border-zinc-300 transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Paid Subscribers</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 group-hover:scale-110 transition-transform">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-zinc-900 mt-2 tracking-tight">{stats.totalPaid}</p>
          <div className="flex items-center gap-1.5 mt-2 text-xs">
            <span className="text-emerald-700 bg-emerald-50 font-semibold px-1.5 py-0.5 rounded flex items-center">
              <TrendingUp className="w-3.5 h-3.5 mr-1" /> Active
            </span>
            <span className="text-zinc-400">Monthly + Yearly</span>
          </div>
        </div>

        {/* Card 2: 14-Day Free Trials */}
        <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-sm hover:shadow-md hover:border-zinc-300 transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Active Free Trials</span>
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-zinc-900 mt-2 tracking-tight">{stats.activeTrials}</p>
          <div className="flex items-center gap-1.5 mt-2 text-xs">
            <span className="text-blue-700 bg-blue-50 font-semibold px-1.5 py-0.5 rounded flex items-center">
              <Clock className="w-3.5 h-3.5 mr-1" /> 14-Day Window
            </span>
            <span className="text-zinc-400">Trial Athletes</span>
          </div>
        </div>

        {/* Card 3: Monthly vs Yearly Split */}
        <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-sm hover:shadow-md hover:border-zinc-300 transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Plan Distribution</span>
            <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 group-hover:scale-110 transition-transform">
              <Zap className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-bold text-zinc-900 tracking-tight">{stats.monthlyCount}</span>
            <span className="text-xs font-semibold text-zinc-500">Mo</span>
            <span className="text-zinc-300 text-sm">/</span>
            <span className="text-3xl font-bold text-emerald-600 tracking-tight">{stats.yearlyCount}</span>
            <span className="text-xs font-semibold text-zinc-500">Yr</span>
          </div>
          <div className="flex items-center gap-1.5 mt-2 text-xs text-zinc-500">
            <span>
              {stats.cancelledCount} cancelled · {stats.refundedCount} refunded · {stats.expiredCount} expired
            </span>
          </div>
        </div>

        {/* Card 4: Estimated MRR */}
        <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-sm hover:shadow-md hover:border-zinc-300 transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Estimated MRR</span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 group-hover:scale-110 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-zinc-900 mt-2 tracking-tight">
            ₱{stats.estMrr.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <div className="flex items-center gap-1.5 mt-2 text-xs">
            <span className="text-amber-700 bg-amber-50 font-semibold px-1.5 py-0.5 rounded">
              Monthly Recurring
            </span>
            <span className="text-zinc-400">Projected Run Rate</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl shadow-sm border border-zinc-200/80 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subscribers by name or email..."
            className="w-full pl-9 pr-4 py-2 text-sm border border-zinc-200 rounded-lg bg-zinc-50 text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all"
          />
        </div>

        {/* Tab Filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'all', label: 'All Users', count: subscribers.length },
            { key: 'trial', label: '14-Day Trials', count: stats.activeTrials },
            { key: 'monthly', label: 'Monthly (₱299)', count: stats.monthlyCount },
            { key: 'yearly', label: 'Yearly (₱2,399)', count: stats.yearlyCount },
            { key: 'cancelled', label: 'Cancelled', count: stats.cancelledCount },
            { key: 'refunded', label: 'Refunded', count: stats.refundedCount },
            { key: 'expired', label: 'Expired', count: stats.expiredCount },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilterTab(tab.key as any)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5',
                filterTab === tab.key
                  ? 'bg-[#8B0000] text-white shadow-xs'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'px-1.5 py-0.2 rounded-full text-[10px]',
                  filterTab === tab.key ? 'bg-white/20 text-white' : 'bg-zinc-200 text-zinc-700'
                )}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Refund Requests Queue */}
      {refundRequests.length > 0 && (
        <section className="bg-white rounded-2xl shadow-sm border border-zinc-200/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-zinc-50/70">
            <div className="flex items-center gap-2.5">
              <Receipt className="w-4 h-4 text-[#8B0000]" />
              <h2 className="text-sm font-bold text-zinc-900">Refund Requests &amp; PayMongo Refunds</h2>
              {stats.pendingRefunds > 0 && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                  {stats.pendingRefunds} Pending Review
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-600">
              Approved requests execute via PayMongo Refunds API and immediately revoke paid Pro access.
            </p>
          </div>
          <div className="divide-y divide-zinc-100">
            {refundRequests.map((req) => {
              const linkedSub = subscribers.find((s) => s.id === req.customerId) || {
                id: req.customerId,
                userId: req.userId,
                name: req.customerName,
                email: req.customerEmail,
                subscriptionTier: req.plan,
                subscriptionStatus: 'ACTIVE',
                hasFullAccess: true,
                daysRemaining: 0,
              };

              return (
                <div
                  key={req.id}
                  className="px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-zinc-900 text-sm">{req.customerName}</span>
                      <span className="text-zinc-500">{req.customerEmail}</span>
                      <span className="font-mono font-bold text-zinc-900 bg-zinc-100 px-2 py-0.5 rounded border border-zinc-200">
                        ₱{Number(req.amountPhp || 0).toLocaleString('en-PH')} · {req.plan}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border',
                          req.status === 'PENDING'
                            ? 'bg-amber-50 text-amber-900 border-amber-200'
                            : req.status === 'REFUNDED'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-zinc-100 text-zinc-700 border-zinc-300'
                        )}
                      >
                        {req.status === 'PENDING' ? 'Pending Review' : req.status === 'REFUNDED' ? 'Refunded' : 'Declined'}
                      </span>
                    </div>
                    <p className="text-zinc-600">
                      Reason: <strong className="text-zinc-800">{req.reason}</strong>
                      {req.notes ? ` · "${req.notes}"` : ''}
                      {req.paymongoRefundId ? ` · PayMongo ID: ${req.paymongoRefundId}` : ''}
                      {req.adminNote && req.status !== 'PENDING' ? ` · Note: ${req.adminNote}` : ''}
                    </p>
                  </div>

                  {req.status === 'PENDING' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openIssueRefundModal(linkedSub, req)}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8B0000] hover:bg-[#a00000] text-white font-bold transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Approve &amp; Refund</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeclineNote('');
                          setDeclineTarget(req);
                        }}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-bold border border-zinc-200 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Subscribers Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-zinc-200/80 overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-zinc-400">
            <Loader2 className="w-8 h-8 animate-spin text-[#8B0000]" />
            <p className="text-sm font-medium text-zinc-600">Loading subscriber directory...</p>
          </div>
        ) : error ? (
          <div className="py-16 px-4 text-center">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
            <p className="text-zinc-800 font-medium">{error}</p>
            <button
              onClick={fetchSubscriptions}
              className="mt-3 px-4 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-lg text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : filteredSubscribers.length === 0 ? (
          <div className="py-16 text-center text-zinc-400">
            <p className="text-sm">No subscribers found matching the current search or filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">User</th>
                  <th className="py-3.5 px-4">Subscription Plan</th>
                  <th className="py-3.5 px-4">Platform Access</th>
                  <th className="py-3.5 px-4">Days Left / Expiry</th>
                  <th className="py-3.5 px-4">Registered</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-zinc-700">
                {filteredSubscribers.map((sub) => {
                  const isTrial = sub.subscriptionTier === 'FREE_TRIAL';
                  const isMonthly = sub.subscriptionTier === 'MONTHLY';
                  const isYearly = sub.subscriptionTier === 'YEARLY';
                  const isRefunded = sub.subscriptionStatus === 'REFUNDED';
                  const isCancelled = sub.subscriptionStatus === 'CANCELLED';
                  const pendingReq = refundRequests.find(
                    (r) => r.customerId === sub.id && r.status === 'PENDING'
                  );
                  const canCancel = sub.subscriptionStatus === 'ACTIVE' || sub.subscriptionStatus === 'TRIALING';
                  const canRefund = !isRefunded && (Boolean(sub.refundEligible) || isMonthly || isYearly);

                  return (
                    <tr key={sub.id} className="hover:bg-zinc-50/80 transition-colors">
                      {/* Athlete Details */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-zinc-900 text-sm">{sub.name}</div>
                        <div className="text-xs text-zinc-500 mt-0.5">{sub.email}</div>
                      </td>

                      {/* Plan Badge */}
                      <td className="py-3.5 px-4">
                        {isYearly ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                            Pro Yearly (₱2,399)
                          </span>
                        ) : isMonthly ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200">
                            <CreditCard className="w-3.5 h-3.5 text-zinc-500" />
                            Pro Monthly (₱299)
                          </span>
                        ) : sub.subscriptionTier === 'NONE' || isRefunded ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200">
                            <Ban className="w-3.5 h-3.5 text-zinc-500" />
                            No Active Plan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            <Clock className="w-3.5 h-3.5 text-blue-600" />
                            14-Day Free Trial
                          </span>
                        )}
                      </td>

                      {/* Platform Access Status */}
                      <td className="py-3.5 px-4">
                        {isRefunded ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200">
                            <RotateCcw className="w-3 h-3 text-rose-700" />
                            Refunded
                          </span>
                        ) : isCancelled ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200">
                            <Ban className="w-3 h-3 text-amber-700" />
                            {sub.hasFullAccess ? 'Cancelled · Access Active' : 'Cancelled'}
                          </span>
                        ) : sub.hasFullAccess ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                            Full Access ({sub.subscriptionStatus})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            <X className="w-3 h-3 text-rose-600 stroke-[3]" />
                            Access Expired
                          </span>
                        )}
                      </td>

                      {/* Days Left / Expiry */}
                      <td className="py-3.5 px-4 font-mono text-xs">
                        {sub.hasFullAccess && sub.daysRemaining > 0 ? (
                          <div>
                            <span className="font-bold text-zinc-900">{sub.daysRemaining} days left</span>
                            <div className="text-[11px] text-zinc-500 mt-0.5">
                              {isCancelled ? 'Ends' : isTrial ? 'Trial ends' : 'Renews'}:{' '}
                              {sub.subscriptionEndDate
                                ? sub.subscriptionEndDate.split('T')[0]
                                : sub.trialEndDate
                                ? sub.trialEndDate.split('T')[0]
                                : 'Auto'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-zinc-500 italic">
                            {isRefunded ? 'Refunded' : isCancelled ? 'Ended' : 'Expired'}
                          </span>
                        )}
                      </td>

                      {/* Registered */}
                      <td className="py-3.5 px-4 text-xs text-zinc-500">
                        {sub.registered}
                      </td>

                      {/* Row Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {canRefund && (
                            <button
                              type="button"
                              onClick={() => openIssueRefundModal(sub, pendingReq)}
                              className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-semibold border border-zinc-200 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{pendingReq ? 'Review Refund' : 'Refund'}</span>
                            </button>
                          )}
                          {canCancel && (
                            <button
                              type="button"
                              onClick={() => {
                                setActionError(null);
                                setCancelImmediate(false);
                                setCancelTarget(sub);
                              }}
                              className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 font-semibold border border-rose-200 transition-colors cursor-pointer"
                            >
                              <Ban className="w-3 h-3" />
                              <span>Cancel</span>
                            </button>
                          )}
                          {!canRefund && !canCancel && (
                            <span className="text-[11px] text-zinc-400">No actions</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Admin Cancel Subscription Modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-cancel-title"
          onClick={() => !cancelBusy && setCancelTarget(null)}
        >
          <div
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
              <div>
                <h3 id="admin-cancel-title" className="text-base font-bold text-zinc-900">
                  Cancel Subscriber Plan
                </h3>
                <p className="text-xs text-zinc-600 mt-0.5">
                  {cancelTarget.name} ({cancelTarget.email})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close cancel modal"
                disabled={cancelBusy}
                onClick={() => setCancelTarget(null)}
                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmAdminCancel} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-zinc-200 bg-zinc-50 cursor-pointer">
                  <input
                    type="radio"
                    name="adminCancelMode"
                    checked={!cancelImmediate}
                    onChange={() => setCancelImmediate(false)}
                    className="mt-0.5 accent-[#8B0000]"
                  />
                  <span className="text-xs text-zinc-800">
                    <strong className="block font-bold">Stop renewal at period end</strong>
                    <span className="text-[11px] text-zinc-600">
                      Marks plan Cancelled while keeping remaining {cancelTarget.daysRemaining} days active.
                    </span>
                  </span>
                </label>
                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-zinc-200 bg-zinc-50 cursor-pointer">
                  <input
                    type="radio"
                    name="adminCancelMode"
                    checked={cancelImmediate}
                    onChange={() => setCancelImmediate(true)}
                    className="mt-0.5 accent-[#8B0000]"
                  />
                  <span className="text-xs text-zinc-800">
                    <strong className="block font-bold">Revoke immediately</strong>
                    <span className="text-[11px] text-zinc-600">
                      Clears paid tier and immediately ends full access.
                    </span>
                  </span>
                </label>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={cancelBusy}
                  onClick={() => setCancelTarget(null)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={cancelBusy}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {cancelBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ban className="w-3.5 h-3.5" />}
                  <span>{cancelBusy ? 'Cancelling...' : 'Confirm Cancellation'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Issue / Approve PayMongo Refund Modal */}
      {refundTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-refund-title"
          onClick={() => !refundBusy && setRefundTarget(null)}
        >
          <div
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
              <div>
                <h3 id="admin-refund-title" className="text-base font-bold text-zinc-900">
                  {refundTarget.existingRequest ? 'Approve & Process Refund' : 'Issue Subscription Refund'}
                </h3>
                <p className="text-xs text-zinc-600 mt-0.5">
                  {refundTarget.subscriber.name} ({refundTarget.subscriber.email})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close refund modal"
                disabled={refundBusy}
                onClick={() => setRefundTarget(null)}
                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmAdminRefund} className="p-6 space-y-4">
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-700 leading-relaxed">
                Executes via PayMongo Refunds API (<code className="font-mono text-[11px]">POST /v1/refunds</code>) when a PayMongo payment exists, and revokes paid subscription access.
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="admin-refund-amount" className="block text-xs font-bold text-zinc-800 mb-1">
                    Amount (PHP)
                  </label>
                  <input
                    id="admin-refund-amount"
                    type="number"
                    min={1}
                    step="1"
                    required
                    value={refundAmountPhp}
                    onChange={(e) => setRefundAmountPhp(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono font-bold text-zinc-900 bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:border-[#8B0000]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-refund-reason" className="block text-xs font-bold text-zinc-800 mb-1">
                    PayMongo Reason
                  </label>
                  <select
                    id="admin-refund-reason"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs font-medium text-zinc-900 bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:border-[#8B0000]"
                  >
                    <option value="requested_by_customer">Requested by customer</option>
                    <option value="duplicate">Duplicate</option>
                    <option value="fraudulent">Fraudulent</option>
                    <option value="others">Others</option>
                  </select>
                </div>
              </div>

              {!refundTarget.existingRequest && (
                <div>
                  <label htmlFor="admin-refund-payid" className="block text-xs font-bold text-zinc-800 mb-1">
                    PayMongo Payment ID (optional)
                  </label>
                  <input
                    id="admin-refund-payid"
                    type="text"
                    value={refundPaymentId}
                    onChange={(e) => setRefundPaymentId(e.target.value)}
                    placeholder="Auto-detected from PayMongo (pay_...)"
                    className="w-full px-3 py-2 text-xs font-mono text-zinc-900 bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:border-[#8B0000]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="admin-refund-notes" className="block text-xs font-bold text-zinc-800 mb-1">
                  Admin / Gateway Note (optional)
                </label>
                <textarea
                  id="admin-refund-notes"
                  rows={2}
                  maxLength={255}
                  value={refundNotes}
                  onChange={(e) => setRefundNotes(e.target.value)}
                  placeholder="Optional remark stored on PayMongo & audit log..."
                  className="w-full px-3 py-2 text-xs text-zinc-900 bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:border-[#8B0000] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={refundBusy}
                  onClick={() => setRefundTarget(null)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={refundBusy}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#8B0000] hover:bg-[#a00000] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {refundBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                  <span>{refundBusy ? 'Processing...' : 'Confirm Refund'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Decline Refund Modal */}
      {declineTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-decline-title"
          onClick={() => !declineBusy && setDeclineTarget(null)}
        >
          <div
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
              <div>
                <h3 id="admin-decline-title" className="text-base font-bold text-zinc-900">
                  Decline Refund Request
                </h3>
                <p className="text-xs text-zinc-600 mt-0.5">
                  {declineTarget.customerName} · ₱{Number(declineTarget.amountPhp || 0).toLocaleString('en-PH')}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close decline modal"
                disabled={declineBusy}
                onClick={() => setDeclineTarget(null)}
                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmDeclineRefund} className="p-6 space-y-4">
              <div>
                <label htmlFor="admin-decline-note" className="block text-xs font-bold text-zinc-800 mb-1">
                  Reason shown to customer
                </label>
                <textarea
                  id="admin-decline-note"
                  rows={3}
                  maxLength={255}
                  required
                  value={declineNote}
                  onChange={(e) => setDeclineNote(e.target.value)}
                  placeholder="Explain why the refund request was declined..."
                  className="w-full px-3.5 py-2.5 text-xs text-zinc-900 bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:border-[#8B0000] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={declineBusy}
                  onClick={() => setDeclineTarget(null)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={declineBusy}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {declineBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{declineBusy ? 'Declining...' : 'Decline Request'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
