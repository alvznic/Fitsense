import { useState, useEffect, useMemo } from 'react';
import type { FC } from 'react';
import type { PageKey } from '../components/Sidebar';
import {
  CreditCard,
  Search,
  RefreshCw,
  CheckCircle2,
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
} from 'lucide-react';
import { cn } from '../utils/cn';
import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'https://fit-sense-mobile-app-vsvn.onrender.com';

export interface SubscriberItem {
  id: number;
  name: string;
  email: string;
  subscriptionTier: 'FREE_TRIAL' | 'MONTHLY' | 'YEARLY' | string;
  subscriptionStatus: 'TRIALING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | string;
  hasFullAccess: boolean;
  daysRemaining: number;
  trialEndDate?: string | null;
  subscriptionEndDate?: string | null;
  registered?: string;
}

interface SubscriptionsPageProps {
  onNavigate?: (page: PageKey, exerciseId?: string | number) => void;
}

export const Subscriptions: FC<SubscriptionsPageProps> = ({ onNavigate: _onNavigate }) => {
  const [subscribers, setSubscribers] = useState<SubscriberItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'trial' | 'monthly' | 'yearly' | 'expired'>('all');

  // Modal state
  const [selectedSubscriber, setSelectedSubscriber] = useState<SubscriberItem | null>(null);
  const [modalTier, setModalTier] = useState<'FREE_TRIAL' | 'MONTHLY' | 'YEARLY'>('FREE_TRIAL');
  const [modalStatus, setModalStatus] = useState<'TRIALING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED'>('TRIALING');
  const [addDays, setAddDays] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchSubscriptions = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      let rawList: any[] = [];

      // Try subscription stats first, fallback to admin users endpoint
      try {
        const res = await axios.get(`${BACKEND_URL}/subscription/admin/stats`, {
          headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
          timeout: 25000,
        });
        if (Array.isArray(res.data?.subscribers)) {
          rawList = res.data.subscribers;
        }
      } catch {
        // Fallback to /admin/users
      }

      if (rawList.length === 0) {
        const usersRes = await axios.get(`${BACKEND_URL}/admin/users`, {
          headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
          timeout: 30000,
        });
        rawList = usersRes.data || [];
      }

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

        const tier = subRecord?.subscriptionTier || u.subscriptionTier || 'FREE_TRIAL';
        let status = subRecord?.subscriptionStatus || u.subscriptionStatus || (tier === 'FREE_TRIAL' ? 'TRIALING' : 'ACTIVE');
        const trialEnd = u.trialEndDate
          ? new Date(u.trialEndDate)
          : new Date(new Date(u.createdAt || Date.now()).getTime() + 14 * 24 * 60 * 60 * 1000);
        const subEnd = subRecord?.subscriptionEndDate
          ? new Date(subRecord.subscriptionEndDate)
          : (u.subscriptionEndDate ? new Date(u.subscriptionEndDate) : null);

        let hasFullAccess = false;
        let daysRemaining = 0;

        if (tier === 'FREE_TRIAL') {
          if (now <= trialEnd) {
            status = 'TRIALING';
            hasFullAccess = true;
            daysRemaining = Math.max(0, Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
          } else {
            status = 'EXPIRED';
            hasFullAccess = false;
            daysRemaining = 0;
          }
        } else {
          if (subEnd && now <= subEnd) {
            hasFullAccess = true;
            status = 'ACTIVE';
            daysRemaining = Math.max(0, Math.ceil((subEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
          } else if (!subEnd) {
            hasFullAccess = true;
            status = 'ACTIVE';
            daysRemaining = tier === 'YEARLY' ? 365 : 30;
          } else {
            status = 'EXPIRED';
            hasFullAccess = false;
            daysRemaining = 0;
          }
        }

        return {
          id: u.id,
          name: u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'FitSense Customer',
          email: u.email || '-',
          subscriptionTier: tier,
          subscriptionStatus: status,
          hasFullAccess,
          daysRemaining,
          trialEndDate: trialEnd.toISOString(),
          subscriptionEndDate: subEnd ? subEnd.toISOString() : null,
          registered: u.registered || u.createdAt?.split('T')[0] || '-',
        };
      });

      // Include any local subscriber not yet in the list returned by API
      Object.values(localSubs).forEach((rec: any) => {
        if (!rec?.email) return;
        const exists = list.some((item) => item.email.toLowerCase() === rec.email.toLowerCase());
        if (!exists) {
          list.unshift({
            id: rec.id || Date.now(),
            name: rec.name || 'FitSense Customer',
            email: rec.email,
            subscriptionTier: rec.subscriptionTier || 'MONTHLY',
            subscriptionStatus: rec.subscriptionStatus || 'ACTIVE',
            hasFullAccess: true,
            daysRemaining: rec.daysRemaining || 30,
            trialEndDate: null,
            subscriptionEndDate: rec.subscriptionEndDate,
            registered: rec.subscribedAt?.split('T')[0] || new Date().toISOString().split('T')[0],
          });
        }
      });

      setSubscribers(list);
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

  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 3500);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  const stats = useMemo(() => {
    let activeTrials = 0;
    let monthlyCount = 0;
    let yearlyCount = 0;
    let expiredCount = 0;

    subscribers.forEach((s) => {
      if (s.subscriptionTier === 'FREE_TRIAL') {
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
      }
    });

    const totalPaid = monthlyCount + yearlyCount;
    const estMrr = monthlyCount * 299 + (yearlyCount * 2399) / 12;

    return {
      totalPaid,
      activeTrials,
      monthlyCount,
      yearlyCount,
      expiredCount,
      totalUsers: subscribers.length,
      estMrr: Math.round(estMrr * 100) / 100,
    };
  }, [subscribers]);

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
        return s.subscriptionTier === 'MONTHLY';
      }
      if (filterTab === 'yearly') {
        return s.subscriptionTier === 'YEARLY';
      }
      if (filterTab === 'expired') {
        return !s.hasFullAccess || s.subscriptionStatus === 'EXPIRED';
      }
      return true;
    });
  }, [subscribers, search, filterTab]);

  const handleOpenEditModal = (subscriber: SubscriberItem) => {
    setSelectedSubscriber(subscriber);
    setModalTier((subscriber.subscriptionTier as any) || 'FREE_TRIAL');
    setModalStatus((subscriber.subscriptionStatus as any) || 'ACTIVE');
    setAddDays(0);
  };

  const handleSaveModal = async () => {
    if (!selectedSubscriber) return;
    setSaving(true);
    try {
      const token = localStorage.getItem('fitsense_admin_token');

      // Attempt PATCH to /subscription/admin/users/:id or /admin/users/:id
      try {
        await axios.patch(
          `${BACKEND_URL}/subscription/admin/users/${selectedSubscriber.id}`,
          {
            subscriptionTier: modalTier,
            subscriptionStatus: modalStatus,
            trialDaysToAdd: addDays,
          },
          {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 15000,
          }
        );
      } catch {
        // Fallback to standard admin user update
        await axios.patch(
          `${BACKEND_URL}/admin/users/${selectedSubscriber.id}`,
          {
            subscriptionTier: modalTier,
            subscriptionStatus: modalStatus,
            isSubscribed: modalTier === 'MONTHLY' || modalTier === 'YEARLY',
          },
          {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 15000,
          }
        );
      }

      // Update local storage record as well so all pages remain in sync
      try {
        const subs = JSON.parse(localStorage.getItem('fitsense_user_subscriptions') || '{}');
        const userEmail = selectedSubscriber.email?.toLowerCase();
        const record = {
          ...selectedSubscriber,
          subscriptionTier: modalTier,
          subscriptionStatus: modalStatus,
          isSubscribed: modalTier !== 'FREE_TRIAL',
          subscriptionEndDate:
            modalTier === 'FREE_TRIAL'
              ? null
              : new Date(Date.now() + (modalTier === 'YEARLY' ? 365 : 30) * 86400000).toISOString(),
          updatedAt: new Date().toISOString(),
        };
        if (userEmail) subs[userEmail] = record;
        if (selectedSubscriber.id) subs[String(selectedSubscriber.id)] = record;
        localStorage.setItem('fitsense_user_subscriptions', JSON.stringify(subs));
      } catch {}

      setToastMessage(`Updated ${selectedSubscriber.name}'s subscription successfully!`);
      setSelectedSubscriber(null);
      await fetchSubscriptions();
    } catch (err: any) {
      alert('Failed to update subscription: ' + (err.response?.data?.message || err.message));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 bg-zinc-900 text-white rounded-xl shadow-2xl border border-zinc-700 animate-in slide-in-from-bottom-5 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span className="text-sm font-medium">{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="ml-2 text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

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

      {/* Error Banner */}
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
          <div className="flex items-center gap-1.5 mt-2 text-xs text-zinc-400">
            <span>{stats.expiredCount} expired / inactive</span>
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
            { key: 'expired', label: 'Expired', count: stats.expiredCount },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilterTab(tab.key as any)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5',
                filterTab === tab.key
                  ? 'bg-[#8B0000] text-white shadow-xs'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'px-1.5 py-0.2 rounded-full text-[10px]',
                  filterTab === tab.key ? 'bg-white/20 text-white' : 'bg-zinc-200 text-zinc-600'
                )}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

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
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            <Clock className="w-3.5 h-3.5 text-blue-600" />
                            14-Day Free Trial
                          </span>
                        )}
                      </td>

                      {/* Platform Access Status */}
                      <td className="py-3.5 px-4">
                        {sub.hasFullAccess ? (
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
                        {sub.hasFullAccess ? (
                          <div>
                            <span className="font-bold text-zinc-900">{sub.daysRemaining} days left</span>
                            <div className="text-[11px] text-zinc-400 mt-0.5">
                              {isTrial ? 'Trial ends' : 'Renews'}: {sub.subscriptionEndDate ? sub.subscriptionEndDate.split('T')[0] : sub.trialEndDate ? sub.trialEndDate.split('T')[0] : 'Auto'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-zinc-400 italic">Expired</span>
                        )}
                      </td>

                      {/* Registered */}
                      <td className="py-3.5 px-4 text-xs text-zinc-500">
                        {sub.registered}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(sub)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-zinc-700 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 transition-all cursor-pointer shadow-xs"
                        >
                          Manage Plan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Plan Modal */}
      {selectedSubscriber && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl p-6 shadow-2xl border border-zinc-200 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-[#8B0000]" />
                  Manage Subscription
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {selectedSubscriber.name} ({selectedSubscriber.email})
                </p>
              </div>
              <button
                onClick={() => setSelectedSubscriber(null)}
                className="text-zinc-400 hover:text-zinc-700 p-1.5 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Select Subscription Tier */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold text-zinc-600 uppercase tracking-wider block">
                Assign Membership Plan
              </label>

              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { id: 'FREE_TRIAL', name: '14-Day Trial', desc: '₱0 / 14d', badge: 'Trial' },
                  { id: 'MONTHLY', name: 'Pro Monthly', desc: '₱299 / mo', badge: 'Standard' },
                  { id: 'YEARLY', name: 'Pro Yearly', desc: '₱2,399 / yr', badge: 'Best Value' },
                ].map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      setModalTier(tier.id as any);
                      if (tier.id === 'FREE_TRIAL') setModalStatus('TRIALING');
                      else setModalStatus('ACTIVE');
                    }}
                    className={cn(
                      'p-3 rounded-xl border text-left transition-all cursor-pointer',
                      modalTier === tier.id
                        ? 'border-[#8B0000] bg-[#8B0000]/5 text-[#8B0000] shadow-xs'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300'
                    )}
                  >
                    <div className="text-xs font-bold text-zinc-900">{tier.name}</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">{tier.desc}</div>
                    <span
                      className={cn(
                        'inline-block mt-2 px-1.5 py-0.5 rounded text-[10px] font-semibold',
                        modalTier === tier.id
                          ? 'bg-[#8B0000]/10 text-[#8B0000]'
                          : 'bg-zinc-200/70 text-zinc-600'
                      )}
                    >
                      {tier.badge}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Access Status */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-600 uppercase tracking-wider block">
                Access Status
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'TRIALING', label: 'Trialing' },
                  { id: 'ACTIVE', label: 'Active (Full Access)' },
                  { id: 'EXPIRED', label: 'Expired' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setModalStatus(st.id as any)}
                    className={cn(
                      'py-2 px-3 rounded-xl text-xs font-medium border text-center transition-colors cursor-pointer',
                      modalStatus === st.id
                        ? 'bg-zinc-900 text-white border-zinc-900 font-semibold shadow-xs'
                        : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                    )}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Trial Extension */}
            {modalTier === 'FREE_TRIAL' && (
              <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-200 space-y-2">
                <div className="text-xs font-medium text-zinc-700 flex items-center justify-between">
                  <span>Extend Trial Duration</span>
                  <span className="text-emerald-700 font-bold">+{addDays} days</span>
                </div>
                <div className="flex gap-2">
                  {[0, 7, 14, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setAddDays(d)}
                      className={cn(
                        'flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer',
                        addDays === d
                          ? 'bg-[#8B0000] text-white border-[#8B0000]'
                          : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                      )}
                    >
                      {d === 0 ? 'None' : `+${d}d`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-100">
              <button
                type="button"
                onClick={() => setSelectedSubscriber(null)}
                className="px-4 py-2 text-xs font-semibold text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#8B0000] hover:bg-[#a00000] text-white text-xs font-bold rounded-xl transition-all shadow-md disabled:opacity-50 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Plan Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
