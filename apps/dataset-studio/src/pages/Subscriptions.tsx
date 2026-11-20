import { useState, useEffect, useMemo, useRef } from 'react';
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
  ArrowRight,
  Eye,
  SlidersHorizontal,
  ArrowUpDown,
  Mail,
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

export type RefundLifecycleStatus =
  | 'REQUESTED'
  | 'PENDING'
  | 'APPROVED'
  | 'PROCESSING'
  | 'REFUNDED'
  | 'FAILED'
  | 'DECLINED';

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
  status: RefundLifecycleStatus;
  paymongoPaymentId?: string;
  paymongoRefundId?: string;
  gatewayStatus?: string;
  failureReason?: string;
  requestedAt: string;
  approvedAt?: string;
  processedAt?: string;
  adminNote?: string;
}

const isPendingRefundStatus = (status?: string | null): boolean => {
  const s = String(status || '').toUpperCase();
  return s === 'REQUESTED' || s === 'PENDING';
};

const formatShortRefundDate = (iso?: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const formatShortRefId = (id?: string): string => {
  if (!id) return '';
  if (id.length <= 14) return id;
  return `${id.slice(0, 8)}…${id.slice(-3)}`;
};

const formatPlanShort = (plan?: string): string => {
  const upper = String(plan || '').toUpperCase();
  if (upper === 'YEARLY') return 'Yearly';
  if (upper === 'MONTHLY') return 'Monthly';
  return plan || 'Pro';
};

const getRefundStatusBadge = (status?: string) => {
  const s = String(status || '').toUpperCase();
  if (s === 'REFUNDED') {
    return { label: 'Refunded', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
  }
  if (s === 'FAILED') {
    return { label: 'Failed', cls: 'bg-rose-50 text-rose-800 border-rose-200' };
  }
  if (s === 'PROCESSING') {
    return { label: 'Processing', cls: 'bg-blue-50 text-blue-800 border-blue-200' };
  }
  if (s === 'APPROVED') {
    return { label: 'Approved', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' };
  }
  if (s === 'DECLINED') {
    return { label: 'Declined', cls: 'bg-zinc-100 text-zinc-700 border-zinc-300' };
  }
  return { label: 'Requested', cls: 'bg-amber-50 text-amber-900 border-amber-200' };
};

const dedupeRefundRecords = (items: RefundRequestItem[]): RefundRequestItem[] => {
  const seen = new Set<string>();
  const merged: RefundRequestItem[] = [];
  for (const item of items) {
    const key = item.paymongoRefundId
      ? `pm_ref_${item.paymongoRefundId}`
      : item.paymongoPaymentId
      ? `pm_pay_${item.customerId}_${item.paymongoPaymentId}`
      : `cust_${item.customerId}_${item.status === 'DECLINED' ? item.id : 'latest'}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged;
};

export interface TransactionHistoryItem {
  id: string;
  customerId: number;
  type: 'PAYMENT' | 'REFUND';
  plan: string;
  amountPhp: number;
  paidAmountPhp?: number;
  retainedFeePhp?: number;
  status: string;
  referenceId?: string;
  notes?: string;
  createdAt: string;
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
  subscriptionStartDate?: string | null;
  subscriptionEndDate?: string | null;
  registered?: string;
  latestRefund?: RefundRequestItem | null;
  latestCancellation?: any;
  refundEligible?: boolean;
  lastPaymentId?: string | null;
  transactions?: TransactionHistoryItem[];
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
  const [planFilter, setPlanFilter] = useState<'All' | 'FREE_TRIAL' | 'MONTHLY' | 'YEARLY'>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'ACTIVE' | 'TRIALING' | 'REFUNDED' | 'CANCELLED' | 'EXPIRED'>('All');
  const [accessFilter, setAccessFilter] = useState<'All' | 'FULL' | 'FREE'>('All');
  const [sortBy, setSortBy] = useState<'newest' | 'days_asc' | 'name' | 'tier'>('newest');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setIsFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Admin Issue / Approve / View Refund Drawer
  const [refundDrawer, setRefundDrawer] = useState<{
    mode: 'refund' | 'view';
    subscriber: SubscriberItem;
    existingRequest?: RefundRequestItem;
    paidAmountPhp: number;
  } | null>(null);
  const [refundReason, setRefundReason] = useState<'requested_by_customer' | 'duplicate' | 'fraudulent' | 'others'>('requested_by_customer');
  const [refundNotes, setRefundNotes] = useState('');
  const [refundPaymentId, setRefundPaymentId] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);

  // Pending banner review & clipboard state
  const [showPendingReview, setShowPendingReview] = useState(false);
  const [copiedRefId, setCopiedRefId] = useState<string | null>(null);

  // Admin Decline Refund Request Modal
  const [declineTarget, setDeclineTarget] = useState<RefundRequestItem | null>(null);
  const [declineNote, setDeclineNote] = useState('');
  const [declineBusy, setDeclineBusy] = useState(false);

  useEffect(() => {
    if (!refundDrawer && !declineTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!refundBusy) setRefundDrawer(null);
        if (!declineBusy) setDeclineTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [refundDrawer, declineTarget, refundBusy, declineBusy]);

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
        const within2Hours = (startVal?: string | null) => {
          if (!startVal) return false;
          const t = new Date(startVal).getTime();
          return !Number.isNaN(t) && Date.now() - t <= 2 * 60 * 60 * 1000;
        };
        const refundEligible =
          u.refundEligible !== undefined
            ? Boolean(u.refundEligible)
            : status !== 'REFUNDED' && isPaidTier && within2Hours(u.subscriptionStartDate);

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
          subscriptionStartDate: u.subscriptionStartDate || null,
          subscriptionEndDate: subEnd ? subEnd.toISOString() : null,
          registered: u.registered || u.createdAt?.split('T')[0] || '-',
          latestRefund: u.latestRefund || null,
          latestCancellation: u.latestCancellation || null,
          refundEligible,
          lastPaymentId: u.lastPaymentId || null,
          transactions: Array.isArray(u.transactions) ? u.transactions : undefined,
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
            refundEligible:
              st !== 'REFUNDED' &&
              (tr === 'MONTHLY' || tr === 'YEARLY') &&
              Boolean(rec.subscriptionStartDate) &&
              Date.now() - new Date(rec.subscriptionStartDate).getTime() <= 2 * 60 * 60 * 1000,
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

  const handleCopyRefId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedRefId(id);
      setTimeout(() => setCopiedRefId((prev) => (prev === id ? null : prev)), 1800);
    } catch {}
  };

  const calculatePolicyRefundPhp = (paidPhp: number): number =>
    Math.max(1, Math.round(paidPhp * 0.85));

  const resolvePaidAmountPhp = (sub: SubscriberItem, existing?: RefundRequestItem): number => {
    if ((existing as any)?.paidAmountPhp && (existing as any).paidAmountPhp > 0) {
      return (existing as any).paidAmountPhp;
    }
    const tierUpper = String(sub.subscriptionTier || sub.latestCancellation?.previousTier || existing?.plan || '').toUpperCase();
    return tierUpper === 'YEARLY' ? 2388 : 299;
  };

  const openIssueRefundDrawer = (sub: SubscriberItem, existingRequest?: RefundRequestItem) => {
    setActionError(null);
    const paidAmountPhp = resolvePaidAmountPhp(sub, existingRequest);
    setRefundReason((existingRequest?.reason as any) || 'requested_by_customer');
    setRefundNotes(existingRequest?.notes || '');
    setRefundPaymentId(existingRequest?.paymongoPaymentId || sub.lastPaymentId || '');
    setRefundDrawer({ mode: 'refund', subscriber: sub, existingRequest, paidAmountPhp });
  };

  const openViewRefundDrawer = (sub: SubscriberItem, record?: RefundRequestItem | null) => {
    setActionError(null);
    setRefundDrawer({
      mode: 'view',
      subscriber: sub,
      existingRequest: record || undefined,
      paidAmountPhp: resolvePaidAmountPhp(sub, record || undefined),
    });
  };

  const handleConfirmAdminRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundDrawer || refundDrawer.mode !== 'refund') return;
    setRefundBusy(true);
    setActionError(null);
    setActionNotice(null);

    const amountPhp = calculatePolicyRefundPhp(refundDrawer.paidAmountPhp);

    try {
      const token = localStorage.getItem('fitsense_admin_token');
      let res: any;
      if (refundDrawer.existingRequest && isPendingRefundStatus(refundDrawer.existingRequest.status)) {
        res = await axios.patch(
          `${activeBackendUrl}/subscription/admin/refund-requests/${refundDrawer.existingRequest.id}`,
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
          `${activeBackendUrl}/subscription/admin/refund/${refundDrawer.subscriber.id}`,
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

      syncLocalCacheStatus(refundDrawer.subscriber, 'NONE', 'REFUNDED', 0);
      setActionNotice(res.data?.message || `Refund of ₱${amountPhp.toLocaleString('en-PH')} processed for ${refundDrawer.subscriber.name}.`);
      setRefundDrawer(null);
      await fetchSubscriptions();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to process refund';
      setActionError(Array.isArray(msg) ? msg.join(', ') : msg);
      // Reload records so any FAILED status persisted by backend is visible for retry
      await fetchSubscriptions();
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
    const estMrr = monthlyCount * 299 + (yearlyCount * 2388) / 12;

    return {
      totalPaid,
      activeTrials,
      monthlyCount,
      yearlyCount,
      cancelledCount,
      refundedCount,
      expiredCount,
      totalUsers: subscribers.length,
      estMrr: Math.round(estMrr * 100) / 100,
    };
  }, [subscribers]);

  const mergedRefunds = useMemo(() => dedupeRefundRecords(refundRequests), [refundRequests]);

  const financialStats = useMemo(() => {
    const refundedItems = mergedRefunds.filter((r) => r.status === 'REFUNDED');
    const totalRefundedPhp = refundedItems.reduce((acc, r) => acc + Number(r.amountPhp || 0), 0);

    const refundedOriginalCollectionsPhp = refundedItems.reduce((acc, r) => {
      const paidPhp =
        Number((r as any).paidAmountPhp || 0) ||
        (String(r.plan || '').toUpperCase() === 'YEARLY' ? 2388 : 299);
      return acc + paidPhp;
    }, 0);

    const totalRetainedFeesPhp = Math.max(0, refundedOriginalCollectionsPhp - totalRefundedPhp);
    const activeGrossPhp = stats.monthlyCount * 299 + stats.yearlyCount * 2388;

    const pastNonRefundedPaidCount = subscribers
      .filter((s) => {
        const tier = String(s.subscriptionTier || '').toUpperCase();
        const isPaid = tier === 'MONTHLY' || tier === 'YEARLY';
        const isEnded = s.subscriptionStatus === 'CANCELLED' || s.subscriptionStatus === 'EXPIRED';
        const notRefunded = s.subscriptionStatus !== 'REFUNDED';
        const hasNoRefund = !s.latestRefund || s.latestRefund.status !== 'REFUNDED';
        return isPaid && isEnded && notRefunded && hasNoRefund;
      })
      .reduce((acc, s) => {
        const tier = String(s.subscriptionTier || '').toUpperCase();
        return acc + (tier === 'YEARLY' ? 2388 : 299);
      }, 0);

    const grossRevenuePhp = activeGrossPhp + pastNonRefundedPaidCount + refundedOriginalCollectionsPhp;
    const netProfitPhp = Math.max(0, grossRevenuePhp - totalRefundedPhp);
    const profitMargin = grossRevenuePhp > 0 ? Math.round((netProfitPhp / grossRevenuePhp) * 100) : 100;

    return {
      grossRevenuePhp,
      totalRefundedPhp,
      netProfitPhp,
      profitMargin,
      refundedTxCount: refundedItems.length,
      totalRetainedFeesPhp,
      totalRevenuePhp: grossRevenuePhp,
    };
  }, [mergedRefunds, stats.monthlyCount, stats.yearlyCount, subscribers]);

  const pendingRefundItems = useMemo(
    () => mergedRefunds.filter((r) => isPendingRefundStatus(r.status)),
    [mergedRefunds]
  );

  const filteredSubscribers = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = subscribers.filter((s) => {
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      if (planFilter === 'FREE_TRIAL' && s.subscriptionTier !== 'FREE_TRIAL') return false;
      if (planFilter === 'MONTHLY' && s.subscriptionTier !== 'MONTHLY') return false;
      if (planFilter === 'YEARLY' && s.subscriptionTier !== 'YEARLY') return false;

      if (statusFilter === 'ACTIVE') {
        if (!(s.subscriptionStatus === 'ACTIVE' && (s.subscriptionTier === 'MONTHLY' || s.subscriptionTier === 'YEARLY'))) {
          return false;
        }
      } else if (statusFilter === 'TRIALING') {
        if (!(s.subscriptionStatus === 'TRIALING' || (s.subscriptionTier === 'FREE_TRIAL' && s.hasFullAccess))) {
          return false;
        }
      } else if (statusFilter === 'REFUNDED') {
        if (s.subscriptionStatus !== 'REFUNDED') return false;
      } else if (statusFilter === 'CANCELLED') {
        if (s.subscriptionStatus !== 'CANCELLED') return false;
      } else if (statusFilter === 'EXPIRED') {
        if (
          !(
            s.subscriptionStatus === 'EXPIRED' ||
            (!s.hasFullAccess && s.subscriptionStatus !== 'REFUNDED' && s.subscriptionStatus !== 'CANCELLED')
          )
        ) {
          return false;
        }
      }

      if (accessFilter === 'FULL' && !s.hasFullAccess) return false;
      if (accessFilter === 'FREE' && s.hasFullAccess) return false;

      return true;
    });

    const tierRank = (tier: string) => (tier === 'YEARLY' ? 3 : tier === 'MONTHLY' ? 2 : tier === 'FREE_TRIAL' ? 1 : 0);

    return [...list].sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'days_asc') {
        return (a.daysRemaining ?? 0) - (b.daysRemaining ?? 0);
      }
      if (sortBy === 'tier') {
        return tierRank(b.subscriptionTier) - tierRank(a.subscriptionTier) || b.id - a.id;
      }
      const dateA = a.registered ? new Date(a.registered).getTime() : a.id;
      const dateB = b.registered ? new Date(b.registered).getTime() : b.id;
      return (Number.isNaN(dateB) ? b.id : dateB) - (Number.isNaN(dateA) ? a.id : dateA);
    });
  }, [subscribers, search, planFilter, statusFilter, accessFilter, sortBy]);

  const popoverActiveFilterCount =
    (statusFilter !== 'All' ? 1 : 0) +
    (accessFilter !== 'All' ? 1 : 0);

  const hasAnyActiveFilters =
    Boolean(search.trim()) ||
    planFilter !== 'All' ||
    statusFilter !== 'All' ||
    accessFilter !== 'All';

  const clearAllFilters = () => {
    setSearch('');
    setPlanFilter('All');
    setStatusFilter('All');
    setAccessFilter('All');
    setIsFilterOpen(false);
  };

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
            Manage 14-day free trials, Monthly (₱299) and Yearly (₱2,388) memberships with full unrestricted access.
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
            <span>₱2,388</span> / yr (Save 33%)
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-700 font-semibold">
            14-Day Free Trial
          </div>
        </div>
      </div>

      {/* Metric Cards - Subscriber Growth */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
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

      {/* Financial Performance & Economics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        {/* Card 5: Gross Revenue */}
        <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-sm hover:shadow-md hover:border-zinc-300 transition-all group flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Gross Revenue</span>
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
                <CreditCard className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-bold text-zinc-900 mt-2 tracking-tight">
              ₱{financialStats.grossRevenuePhp.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <div className="flex items-center gap-1.5 mt-2 text-xs">
              <span className="text-blue-700 bg-blue-50 font-semibold px-1.5 py-0.5 rounded">
                Total Collections
              </span>
              <span className="text-zinc-400">All Subscriptions Paid</span>
            </div>
          </div>
          <div className="mt-3.5 pt-2.5 border-t border-zinc-100 text-[11px] font-mono text-zinc-500 bg-zinc-50/70 -mx-5 -mb-5 px-5 py-2.5 rounded-b-2xl">
            <span className="font-semibold text-blue-700">Formula:</span> (Monthly × ₱299) + (Yearly × ₱2,388) + Past Paid Cycles
          </div>
        </div>

        {/* Card 6: Total Refunded */}
        <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-sm hover:shadow-md hover:border-zinc-300 transition-all group flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Total Refunded</span>
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 group-hover:scale-110 transition-transform">
                <RotateCcw className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-bold text-zinc-900 mt-2 tracking-tight">
              ₱{financialStats.totalRefundedPhp.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <div className="flex items-center gap-1.5 mt-2 text-xs">
              <span className="text-rose-700 bg-rose-50 font-semibold px-1.5 py-0.5 rounded">
                {financialStats.refundedTxCount} {financialStats.refundedTxCount === 1 ? 'Refund' : 'Refunds'}
              </span>
              <span className="text-zinc-400">Returned via PayMongo (85%)</span>
            </div>
          </div>
          <div className="mt-3.5 pt-2.5 border-t border-zinc-100 text-[11px] font-mono text-zinc-500 bg-zinc-50/70 -mx-5 -mb-5 px-5 py-2.5 rounded-b-2xl">
            <span className="font-semibold text-rose-700">Formula:</span> Σ(Approved Refunds) = 85% of Plan Cost (₱254 Mo | ₱2,030 Yr)
          </div>
        </div>

        {/* Card 7: Net Profit */}
        <div className="bg-white rounded-2xl p-5 border border-emerald-200/90 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all group bg-gradient-to-br from-white via-white to-emerald-50/40 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Net Profit</span>
              <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700 group-hover:scale-110 transition-transform">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-emerald-700 mt-2 tracking-tight">
              ₱{financialStats.netProfitPhp.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <div className="flex items-center gap-1.5 mt-2 text-xs">
              <span className="text-emerald-800 bg-emerald-100 font-bold px-1.5 py-0.5 rounded">
                {financialStats.profitMargin}% Margin
              </span>
              <span className="text-zinc-500">
                {financialStats.totalRetainedFeesPhp > 0
                  ? `Includes ₱${financialStats.totalRetainedFeesPhp.toLocaleString('en-PH')} retained fees`
                  : 'Retained Net Earnings'}
              </span>
            </div>
          </div>
          <div className="mt-3.5 pt-2.5 border-t border-emerald-100 text-[11px] font-mono text-emerald-900 bg-emerald-50/80 -mx-5 -mb-5 px-5 py-2.5 rounded-b-2xl">
            <span className="font-bold text-emerald-800">Formula:</span> Net Profit = Gross Revenue − Total Refunded (+15% Retained Fee)
          </div>
        </div>
      </div>

      {/* Progressive Search & Filter Control Bar (matches Workouts filter layout) */}
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Primary Search Input */}
          <div className="relative flex-1 min-w-[260px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subscribers by name or email..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all"
            />
          </div>

          {/* Plan Select */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value as any)}
                aria-label="Filter by subscription plan"
                className="text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-700 pl-3 pr-8 py-2.5 focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer font-medium appearance-none shadow-xs"
              >
                <option value="All">All Plans ({subscribers.length})</option>
                <option value="FREE_TRIAL">14-Day Trial ({stats.activeTrials})</option>
                <option value="MONTHLY">Monthly · ₱299 ({stats.monthlyCount})</option>
                <option value="YEARLY">Yearly · ₱2,388 ({stats.yearlyCount})</option>
              </select>
              <CreditCard className="w-3.5 h-3.5 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Filter Popover Button & Panel */}
          <div className="relative" ref={filterRef}>
            <button
              type="button"
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer shadow-xs',
                isFilterOpen || popoverActiveFilterCount > 0
                  ? 'bg-[#8B0000]/5 border-[#8B0000]/40 text-[#8B0000]'
                  : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50 hover:border-zinc-300'
              )}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filters</span>
              {popoverActiveFilterCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-[#8B0000] text-white text-[11px] font-bold flex items-center justify-center leading-none">
                  {popoverActiveFilterCount}
                </span>
              )}
            </button>

            {/* Filter Popover Panel */}
            {isFilterOpen && (
              <div className="absolute right-0 top-full mt-2 w-[calc(100vw-2rem)] max-w-sm bg-white rounded-2xl border border-zinc-200 shadow-xl p-4 sm:p-5 z-40 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-[#8B0000]" />
                    <h4 className="text-sm font-bold text-zinc-900">Filter Subscribers</h4>
                  </div>
                  {popoverActiveFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('All');
                        setAccessFilter('All');
                      }}
                      className="text-xs font-semibold text-[#8B0000] hover:underline cursor-pointer flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                </div>

                <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto pr-1">
                  {/* Subscription Status */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">Subscription Status</label>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as any)}
                      className="w-full text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-800 px-3 py-2 focus:outline-none focus:border-[#8B0000]"
                    >
                      <option value="All">All Statuses</option>
                      <option value="ACTIVE">Active Paid</option>
                      <option value="TRIALING">Trialing ({stats.activeTrials})</option>
                      <option value="REFUNDED">Refunded ({stats.refundedCount})</option>
                      <option value="CANCELLED">Cancelled ({stats.cancelledCount})</option>
                      <option value="EXPIRED">Expired ({stats.expiredCount})</option>
                    </select>
                  </div>

                  {/* Platform Access */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">Platform Access</label>
                    <select
                      value={accessFilter}
                      onChange={(e) => setAccessFilter(e.target.value as any)}
                      className="w-full text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-800 px-3 py-2 focus:outline-none focus:border-[#8B0000]"
                    >
                      <option value="All">All Access Tiers</option>
                      <option value="FULL">Full Access (Pro &amp; Trial)</option>
                      <option value="FREE">Free Tier Only</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-100 flex items-center justify-between">
                  <span className="text-xs text-zinc-500 font-medium">
                    {filteredSubscribers.length} matching
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsFilterOpen(false)}
                    className="px-4 py-1.5 bg-[#8B0000] text-white text-xs font-semibold rounded-xl hover:bg-[#720000] transition-colors cursor-pointer"
                  >
                    Apply Filters
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sort By Dropdown */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label="Sort subscribers"
                className="text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-700 pl-3 pr-8 py-2.5 focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer font-medium appearance-none shadow-xs"
              >
                <option value="newest">Sort: Newest</option>
                <option value="days_asc">Sort: Expiring Soon</option>
                <option value="name">Sort: Subscriber Name (A-Z)</option>
                <option value="tier">Sort: Paid Plans First</option>
              </select>
              <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Active Filter Chips */}
        {hasAnyActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-zinc-100 text-xs">
            <span className="text-zinc-400 font-semibold">Active:</span>

            {search.trim() && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Search: &quot;{search}&quot;
                <button type="button" onClick={() => setSearch('')} className="hover:text-red-600 p-0.5 rounded cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {planFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Plan: {planFilter === 'FREE_TRIAL' ? '14-Day Trial' : planFilter === 'MONTHLY' ? 'Monthly (₱299)' : 'Yearly (₱2,388)'}
                <button type="button" onClick={() => setPlanFilter('All')} className="hover:text-red-600 p-0.5 rounded cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {statusFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Status: {statusFilter}
                <button type="button" onClick={() => setStatusFilter('All')} className="hover:text-red-600 p-0.5 rounded cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {accessFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Access: {accessFilter === 'FULL' ? 'Full Access' : 'Free Tier'}
                <button type="button" onClick={() => setAccessFilter('All')} className="hover:text-red-600 p-0.5 rounded cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={clearAllFilters}
              className="font-bold text-[#8B0000] hover:underline cursor-pointer ml-auto text-xs"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      {/* Pending-Only Refund Requests Banner (takes zero space when nothing is pending) */}
      {pendingRefundItems.length > 0 && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-amber-950">
              <Receipt className="w-4 h-4 text-amber-800 shrink-0" />
              <span>
                {pendingRefundItems.length}{' '}
                {pendingRefundItems.length === 1 ? 'pending refund request' : 'pending refund requests'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (pendingRefundItems.length === 1) {
                  const req = pendingRefundItems[0];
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
                  openIssueRefundDrawer(linkedSub, req);
                } else {
                  setShowPendingReview((prev) => !prev);
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8B0000] hover:underline cursor-pointer"
            >
              <span>{showPendingReview && pendingRefundItems.length > 1 ? 'Hide' : 'Review'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {showPendingReview && pendingRefundItems.length > 0 && (
            <div className="border-t border-amber-200 bg-white divide-y divide-zinc-100">
              {pendingRefundItems.map((req) => {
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
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="text-zinc-700">
                      <span className="font-bold text-zinc-900">{req.customerName}</span>
                      {' · '}₱{Number(req.amountPhp || 0).toLocaleString('en-PH')} {formatPlanShort(req.plan)}
                      {' · '}{formatShortRefundDate(req.requestedAt)}
                      {' · '}<span className="font-mono text-[11px]">{req.reason}</span>
                      {req.notes ? ` · "${req.notes}"` : ''}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openIssueRefundDrawer(linkedSub, req)}
                        className="px-3 py-1.5 rounded-lg bg-[#8B0000] hover:bg-[#a00000] text-white font-bold cursor-pointer"
                      >
                        Review &amp; Refund
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeclineNote('');
                          setDeclineTarget(req);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-semibold border border-zinc-200 cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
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
            <p className="text-sm font-medium text-zinc-700">No subscribers found matching the current search or filter.</p>
            {hasAnyActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-3 px-4 py-1.5 bg-[#8B0000] text-white rounded-xl text-xs font-semibold hover:bg-[#720000] transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            )}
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
                  const customerRefund = mergedRefunds.find((r) => r.customerId === sub.id) || sub.latestRefund || null;
                  const pendingReq =
                    customerRefund && isPendingRefundStatus(customerRefund.status) ? customerRefund : undefined;
                  const failedReq =
                    customerRefund && customerRefund.status === 'FAILED' ? customerRefund : undefined;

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
                            Pro Yearly (₱2,388)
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
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200">
                            Free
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
                          {!isRefunded && (pendingReq || failedReq) ? (
                            <button
                              type="button"
                              onClick={() => openIssueRefundDrawer(sub, pendingReq || failedReq)}
                              className={cn(
                                'min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold border transition-colors cursor-pointer',
                                failedReq
                                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200'
                                  : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-200'
                              )}
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{failedReq ? 'Retry Refund' : 'Review'}</span>
                            </button>
                          ) : null}

                          <button
                            type="button"
                            onClick={() => openViewRefundDrawer(sub, customerRefund)}
                            title={customerRefund ? 'View refund details' : 'View subscription details'}
                            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-700 bg-zinc-50 hover:bg-zinc-100 hover:text-zinc-900 border border-zinc-200 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-zinc-500" />
                            <span>View</span>
                          </button>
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

      {/* Centered View Modal (Users.tsx layout — Subscription Details + conditional Refund Details) */}
      {refundDrawer && refundDrawer.mode === 'view' && (() => {
        const sub = refundDrawer.subscriber;
        const req = refundDrawer.existingRequest;
        const planLabel =
          sub.subscriptionTier === 'YEARLY'
            ? 'Pro Yearly (₱2,388)'
            : sub.subscriptionTier === 'MONTHLY'
            ? 'Pro Monthly (₱299)'
            : sub.subscriptionTier === 'FREE_TRIAL'
            ? '14-Day Free Trial'
            : 'Free';
        const isActiveAccess = sub.hasFullAccess && sub.subscriptionStatus !== 'REFUNDED' && sub.subscriptionStatus !== 'CANCELLED';

        return (
          <div
            className="fixed inset-0 z-50 p-4 bg-black/60 backdrop-blur-sm flex items-center justify-center animate-in fade-in duration-150 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-sub-view-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setRefundDrawer(null);
            }}
          >
            <div className="bg-zinc-50 rounded-3xl shadow-2xl border border-zinc-200 overflow-hidden w-full max-w-2xl max-h-[90vh] flex flex-col my-8 animate-in zoom-in-95 duration-150">
              {/* Crimson Hero Header */}
              <div className="relative flex-shrink-0 overflow-hidden bg-gradient-to-br from-[#9b0000] via-[#7a0000] to-[#430000] px-7 pt-7 pb-16 text-white">
                <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
                <div className="pointer-events-none absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-black/20 blur-2xl" />
                <button
                  type="button"
                  onClick={() => setRefundDrawer(null)}
                  className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
                  aria-label="Close modal"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="relative flex items-center gap-5">
                  <div className="h-[72px] w-[72px] aspect-square shrink-0 rounded-2xl bg-gradient-to-br from-white/30 to-white/5 border border-white/30 shadow-lg shadow-black/20 backdrop-blur-md flex items-center justify-center text-[34px] leading-none font-black uppercase">
                    {(sub.name[0] || 'U').toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 id="admin-sub-view-title" className="text-2xl font-bold leading-tight tracking-tight truncate">
                      {sub.name}
                    </h3>
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-white/75 truncate">
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{sub.email}</span>
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-white/15 border border-white/25 uppercase tracking-wider">
                        {planLabel}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider border',
                          isActiveAccess
                            ? 'bg-emerald-400/20 text-emerald-100 border-emerald-300/40'
                            : 'bg-white/10 text-white/80 border-white/20'
                        )}
                      >
                        <span
                          className={cn(
                            'w-1.5 h-1.5 rounded-full',
                            isActiveAccess ? 'bg-emerald-300' : 'bg-white/60'
                          )}
                        />
                        {sub.subscriptionStatus}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="overflow-y-auto flex-1 px-6 pb-6 -mt-9 space-y-4">
                {/* 4 Overlapping Stat Cards */}
                <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'Customer ID', value: `#${sub.id}`, mono: true },
                    { label: 'Access', value: sub.hasFullAccess ? 'Full' : 'Free', mono: false },
                    { label: 'Days Left', value: sub.hasFullAccess ? `${sub.daysRemaining}d` : '—', mono: true },
                    { label: 'Registered', value: sub.registered || '—', mono: true },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className="bg-white rounded-2xl border border-zinc-200 shadow-md shadow-zinc-900/5 px-4 py-3"
                    >
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">{s.label}</p>
                      <p className={cn('mt-0.5 text-base font-bold text-zinc-900 truncate', s.mono && 'font-mono')}>
                        {s.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Subscription Details Card */}
                <div className="bg-white rounded-2xl border border-zinc-200 p-5">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-100">
                    <div className="w-8 h-8 rounded-xl bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center shrink-0">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                      Subscription Details
                    </h4>
                  </div>
                  <div className="divide-y divide-zinc-100 text-xs mt-1">
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <span className="text-zinc-500">Plan</span>
                      <span className="font-bold text-zinc-900">{planLabel}</span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <span className="text-zinc-500">Subscription status</span>
                      <span className="font-semibold text-zinc-900">{sub.subscriptionStatus}</span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <span className="text-zinc-500">Platform access</span>
                      <span className="font-semibold text-zinc-900">
                        {sub.hasFullAccess ? 'Full Access' : 'Free'}
                      </span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <span className="text-zinc-500">Days remaining</span>
                      <span className="font-mono font-semibold text-zinc-900">
                        {sub.hasFullAccess ? `${sub.daysRemaining} days` : '—'}
                      </span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <span className="text-zinc-500">Valid until</span>
                      <span className="font-semibold text-zinc-900">
                        {sub.subscriptionEndDate || sub.trialEndDate
                          ? formatShortRefundDate(sub.subscriptionEndDate || sub.trialEndDate || undefined)
                          : '—'}
                      </span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <span className="text-zinc-500">Registered</span>
                      <span className="font-mono text-zinc-800">{sub.registered || '—'}</span>
                    </div>
                  </div>
                </div>

                {/* Transaction History Card */}
                {(() => {
                  const txItems: TransactionHistoryItem[] =
                    Array.isArray(sub.transactions) && sub.transactions.length > 0
                      ? sub.transactions
                      : (() => {
                          const list: TransactionHistoryItem[] = [];
                          const tierUpper = String(sub.subscriptionTier || '').toUpperCase();
                          if (tierUpper === 'MONTHLY' || tierUpper === 'YEARLY') {
                            list.push({
                              id: `tx_sub_${sub.id}`,
                              customerId: sub.id,
                              type: 'PAYMENT',
                              plan: tierUpper,
                              amountPhp: tierUpper === 'YEARLY' ? 2388 : 299,
                              status: 'SUCCEEDED',
                              referenceId: sub.lastPaymentId || undefined,
                              createdAt: sub.subscriptionStartDate || sub.registered || new Date().toISOString(),
                            });
                          }
                          const customerRefundRows = mergedRefunds.filter((r) => r.customerId === sub.id);
                          customerRefundRows.forEach((r) => {
                            list.push({
                              id: `tx_ref_${r.id}`,
                              customerId: sub.id,
                              type: 'REFUND',
                              plan: r.plan,
                              amountPhp: r.amountPhp,
                              status: r.status,
                              referenceId: r.paymongoRefundId || r.id,
                              notes: r.adminNote || r.notes,
                              createdAt: r.processedAt || r.requestedAt,
                            });
                          });
                          return list.sort(
                            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
                          );
                        })();

                  return (
                    <div className="bg-white rounded-2xl border border-zinc-200 p-5">
                      <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center shrink-0">
                            <Receipt className="w-4 h-4" />
                          </div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                            Transaction History
                          </h4>
                        </div>
                        <span className="text-[11px] font-mono font-semibold text-zinc-400">
                          {txItems.length} {txItems.length === 1 ? 'entry' : 'entries'}
                        </span>
                      </div>

                      {txItems.length === 0 ? (
                        <p className="py-5 text-center text-xs text-zinc-400">
                          No payment or refund transactions recorded for this account.
                        </p>
                      ) : (
                        <div className="divide-y divide-zinc-100 text-xs mt-1">
                          {txItems.map((tx) => {
                            const isRefundTx = tx.type === 'REFUND';
                            return (
                              <div key={tx.id} className="py-3 flex items-start justify-between gap-3">
                                <div className="min-w-0 space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span
                                      className={cn(
                                        'px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wide',
                                        isRefundTx
                                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      )}
                                    >
                                      {isRefundTx ? 'Refund' : 'Payment'}
                                    </span>
                                    <span className="font-bold text-zinc-900">
                                      Pro {formatPlanShort(tx.plan)}
                                    </span>
                                    <span className="text-[11px] text-zinc-400">
                                      {formatShortRefundDate(tx.createdAt)}
                                    </span>
                                  </div>
                                  {tx.referenceId && (
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-[11px] font-mono text-zinc-500">
                                        {formatShortRefId(tx.referenceId)}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleCopyRefId(tx.referenceId!)}
                                        className="px-1.5 py-0.5 rounded bg-zinc-50 border border-zinc-200 text-[10px] font-semibold text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                                      >
                                        {copiedRefId === tx.referenceId ? 'copied' : 'copy'}
                                      </button>
                                    </div>
                                  )}
                                </div>

                                <div className="text-right shrink-0">
                                  <p
                                    className={cn(
                                      'font-mono font-bold text-xs',
                                      isRefundTx ? 'text-rose-700' : 'text-emerald-700'
                                    )}
                                  >
                                    {isRefundTx ? '-' : '+'}₱{Number(tx.amountPhp || 0).toLocaleString('en-PH')}
                                  </p>
                                  <p className="text-[10px] font-semibold text-zinc-400 uppercase mt-0.5">
                                    {tx.status}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Refund Details Card (Only shown if a refund record exists) */}
                {req && (
                  <div className="bg-white rounded-2xl border border-zinc-200 p-5">
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center shrink-0">
                          <Receipt className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                          Refund Details
                        </h4>
                      </div>
                      <span
                        className={cn(
                          'px-2.5 py-0.5 rounded-full text-[11px] font-bold border',
                          getRefundStatusBadge(req.status).cls
                        )}
                      >
                        {getRefundStatusBadge(req.status).label}
                      </span>
                    </div>

                    <div className="divide-y divide-zinc-100 text-xs mt-1">
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <span className="text-zinc-500">Refund plan</span>
                        <span className="font-bold text-zinc-900">Pro {formatPlanShort(req.plan)}</span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <span className="text-zinc-500">Refund amount</span>
                        <span className="font-mono font-bold text-zinc-900">
                          ₱{Number(req.amountPhp || 0).toLocaleString('en-PH')}
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <span className="text-zinc-500">Reason</span>
                        <span className="font-mono text-zinc-800">{req.reason}</span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <span className="text-zinc-500">Date</span>
                        <span className="text-zinc-800">
                          {formatShortRefundDate(req.processedAt || req.requestedAt)}
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <span className="text-zinc-500">Reference</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-zinc-800">
                            {formatShortRefId(req.paymongoRefundId || req.id)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyRefId(req.paymongoRefundId || req.id)}
                            className="px-2 py-0.5 rounded bg-zinc-50 border border-zinc-300 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                          >
                            {copiedRefId === (req.paymongoRefundId || req.id) ? 'copied' : 'copy'}
                          </button>
                        </div>
                      </div>
                      {(req.adminNote || req.notes) && (
                        <div className="py-2.5 flex items-start justify-between gap-4">
                          <span className="text-zinc-500 shrink-0">Notes</span>
                          <span className="text-right text-zinc-700">{req.adminNote || req.notes}</span>
                        </div>
                      )}
                    </div>

                    {req.status === 'FAILED' && req.failureReason && (
                      <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                        <strong>Refund error:</strong> {req.failureReason}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Sticky Footer */}
              <div className="p-4 border-t border-zinc-200 bg-white flex items-center justify-end gap-3 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setRefundDrawer(null)}
                  className="py-2 px-4 rounded-xl border border-zinc-300 text-zinc-700 font-semibold text-xs hover:bg-zinc-100 transition-all cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Right-Hand Confirmation Refund Drawer */}
      {refundDrawer && refundDrawer.mode === 'refund' && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-refund-title"
          onClick={() => !refundBusy && setRefundDrawer(null)}
        >
          <div
            className="bg-white h-full max-w-md w-full shadow-2xl border-l border-zinc-200 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
              <div>
                <h3 id="admin-refund-title" className="text-base font-bold text-zinc-900">
                  {refundDrawer.existingRequest?.status === 'FAILED'
                    ? 'Retry PayMongo Refund'
                    : refundDrawer.existingRequest
                    ? 'Approve Refund Request'
                    : 'Refund Subscription'}
                </h3>
                <p className="text-xs text-zinc-600 mt-0.5">
                  {refundDrawer.subscriber.name} ({refundDrawer.subscriber.email})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close refund drawer"
                disabled={refundBusy}
                onClick={() => setRefundDrawer(null)}
                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmAdminRefund} className="p-6 space-y-4 flex-1 overflow-y-auto flex flex-col">
                {/* Summary: user, plan, amount paid */}
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 font-semibold">Subscriber</span>
                    <span className="font-bold text-zinc-900">{refundDrawer.subscriber.name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 font-semibold">Plan</span>
                    <span className="font-bold text-zinc-900">
                      Pro {formatPlanShort(refundDrawer.subscriber.subscriptionTier || refundDrawer.existingRequest?.plan)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 font-semibold">Amount paid</span>
                    <span className="font-mono font-bold text-zinc-900">
                      ₱{refundDrawer.paidAmountPhp.toLocaleString('en-PH')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 font-semibold">15% FitSense fee (retained)</span>
                    <span className="font-mono font-bold text-zinc-700">
                      ₱{(refundDrawer.paidAmountPhp - calculatePolicyRefundPhp(refundDrawer.paidAmountPhp)).toLocaleString('en-PH')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 font-semibold">Refundable (85%)</span>
                    <span className="font-mono font-bold text-emerald-700">
                      ₱{calculatePolicyRefundPhp(refundDrawer.paidAmountPhp).toLocaleString('en-PH')}
                    </span>
                  </div>
                </div>

                {refundDrawer.existingRequest?.status === 'FAILED' && refundDrawer.existingRequest.failureReason && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                    <strong>Previous attempt failed:</strong> {refundDrawer.existingRequest.failureReason}
                  </div>
                )}

                {/* Reason dropdown */}
                <div>
                  <label htmlFor="admin-refund-reason" className="block text-xs font-bold text-zinc-800 mb-1">
                    Reason
                  </label>
                  <select
                    id="admin-refund-reason"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs font-medium text-zinc-900 bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:border-[#8B0000]"
                  >
                    <option value="requested_by_customer">Requested by customer</option>
                    <option value="duplicate">Duplicate charge</option>
                    <option value="fraudulent">Fraudulent charge</option>
                    <option value="others">Other</option>
                  </select>
                </div>

                {/* Optional internal note */}
                <div>
                  <label htmlFor="admin-refund-notes" className="block text-xs font-bold text-zinc-800 mb-1">
                    Internal note (optional)
                  </label>
                  <textarea
                    id="admin-refund-notes"
                    rows={2}
                    maxLength={255}
                    value={refundNotes}
                    onChange={(e) => setRefundNotes(e.target.value)}
                    placeholder="Optional internal note for audit log..."
                    className="w-full px-3 py-2 text-xs text-zinc-900 bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:border-[#8B0000] resize-none"
                  />
                </div>

                {!refundDrawer.existingRequest && (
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

                {/* Plain warning */}
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                  This refunds via PayMongo and immediately revokes Pro access. This action cannot be undone.
                </div>

                <div className="mt-auto pt-3 flex items-center justify-end gap-2 border-t border-zinc-100">
                  {refundDrawer.existingRequest && isPendingRefundStatus(refundDrawer.existingRequest.status) && (
                    <button
                      type="button"
                      disabled={refundBusy}
                      onClick={() => {
                        const req = refundDrawer.existingRequest!;
                        setRefundDrawer(null);
                        setDeclineNote('');
                        setDeclineTarget(req);
                      }}
                      className="mr-auto min-h-[40px] px-3 py-2 rounded-xl text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                    >
                      Decline
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={refundBusy}
                    onClick={() => setRefundDrawer(null)}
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
                    <span>
                      {refundBusy
                        ? 'Processing...'
                        : `Refund ₱${calculatePolicyRefundPhp(refundDrawer.paidAmountPhp).toLocaleString('en-PH')}`}
                    </span>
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
