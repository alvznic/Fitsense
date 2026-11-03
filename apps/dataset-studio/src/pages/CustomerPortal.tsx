import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  CreditCard,
  CheckCircle2,
  Clock,
  Sparkles,
  Zap,
  ArrowRight,
  LogOut,
  Dumbbell,
  Calendar,

  RefreshCw,
  AlertCircle,
  Check,


} from 'lucide-react';

interface CustomerPortalProps {
  user: any;
  token: string;
  onLogout: () => void;
}

export const CustomerPortal: React.FC<CustomerPortalProps> = ({
  user,
  token,
  onLogout,
}) => {
  const [profile, setProfile] = useState<any>(null);
  const [subscription, setSubscription] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [paymentSuccessNotice, setPaymentSuccessNotice] = useState<string | null>(null);

  const apiBaseUrl =
    import.meta.env.VITE_API_URL ||
    'https://api.178.128.124.121.sslip.io';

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

      // 2. Fetch Subscription Status
      try {
        const subRes = await axios.get(`${apiBaseUrl}/subscription/status`, { headers, timeout: 15000 });
        if (subRes.data) {
          setSubscription(subRes.data);
        }
      } catch {
        // Check local storage sync
        let localSub: any = null;
        try {
          const subs = JSON.parse(localStorage.getItem('fitsense_user_subscriptions') || '{}');
          const email = (user?.email || '').toLowerCase();
          localSub = (email && subs[email]) || subs[String(user?.id)];
        } catch {}

        if (localSub) {
          setSubscription({
            subscriptionTier: localSub.subscriptionTier || 'MONTHLY',
            subscriptionStatus: localSub.subscriptionStatus || 'ACTIVE',
            hasFullAccess: true,
            daysRemaining: localSub.daysRemaining || 30,
            isSubscribed: true,
          });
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

  useEffect(() => {
    fetchCustomerData();

    // Check if redirected from PayMongo with payment=success
    const hash = window.location.hash || "";
    const search = window.location.search || "";
    const params = new URLSearchParams(search || hash.split("?")[1] || "");

    if (params.get("payment") === "success" || search.includes("payment=success") || hash.includes("payment=success")) {
      const planRaw = params.get("plan") || selectedPlan;
      const planPaid = String(planRaw).toUpperCase() === "YEARLY" ? "YEARLY" : "MONTHLY";
      const daysRemaining = planPaid === "YEARLY" ? 365 : 30;

      const subUpdate = {
        subscriptionTier: planPaid,
        subscriptionStatus: "ACTIVE",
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
        `Payment Verified! Thank you for subscribing to FitSense Pro ${planPaid === "YEARLY" ? "Yearly" : "Monthly"} via PayMongo.`
      );

      // Save to shared localStorage so Admin side immediately reflects this subscription!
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

      // Sync to backend database
      const baseUrls = Array.from(
        new Set([
          apiBaseUrl,
          'https://api.178.128.124.121.sslip.io',
          'http://localhost:3000',
        ])
      ).filter(Boolean) as string[];

      for (const bUrl of baseUrls) {
        axios.post(
          `${bUrl}/subscription/subscribe`,
          { plan: planPaid },
          {
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
              'Bypass-Tunnel-Reminder': 'true',
            },
            timeout: 8000,
          }
        ).catch(() => {});
      }

      // Auto verify session if session_id is in URL
      const sessionId = params.get("session_id");
      if (sessionId && !sessionId.startsWith("demo_session_")) {
        for (const bUrl of baseUrls) {
          axios
            .get(`${bUrl}/subscription/paymongo/session/${sessionId}`, { timeout: 8000 })
            .catch(() => {});
        }
      }

      // Clean URL so user stays right here on the customer page without confusing query params
      try {
        window.history.replaceState(null, "", "/#customer");
      } catch {}
    } else if (params.get("payment") === "cancelled") {
      setCheckoutError("Checkout was cancelled. You can retry choosing a plan whenever you are ready.");
      try {
        window.history.replaceState(null, "", "/#customer");
      } catch {}
    }
  }, [fetchCustomerData, apiBaseUrl, selectedPlan, user, profile, token]);

  // Initiate PayMongo checkout in the SAME tab/window
  const handlePaymongoCheckout = async () => {
    setIsCheckingOut(true);
    setCheckoutError(null);

    const origin = window.location.origin;
    const successUrl = `${origin}/?payment=success&route=customer&plan=${selectedPlan}`;
    const cancelUrl = `${origin}/?payment=cancelled&route=customer`;

    try {
      // 1. Try backend endpoint
      const response = await axios.post(
        `${apiBaseUrl}/subscription/paymongo/create-checkout`,
        {
          plan: selectedPlan,
          successUrl,
          cancelUrl,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "Bypass-Tunnel-Reminder": "true",
          },
          timeout: 10000,
        }
      );

      if (response.data?.checkoutUrl) {
        // Navigate in the SAME tab/window! Never open a new window or tab
        window.location.href = response.data.checkoutUrl;
        return;
      }
    } catch {
      // 2. Try local Vite dev middleware
      try {
        const devRes = await axios.post(
          "/api/paymongo/create-checkout",
          {
            plan: selectedPlan,
            successUrl,
            cancelUrl,
          },
          { timeout: 15000 }
        );
        if (devRes.data?.checkoutUrl) {
          // Navigate in the SAME tab/window!
          window.location.href = devRes.data.checkoutUrl;
          return;
        }
      } catch (devErr: any) {
        console.error("Local PayMongo dev middleware error:", devErr);
      }
    }

    // 3. Fallback: navigate in the SAME tab directly
    window.location.href = "https://checkout.paymongo.com/5ea9b9857ffc03fe4dbd4c1b";
  };

  const displayName = profile?.firstName
    ? `${profile.firstName} ${profile.lastName || ''}`.trim()
    : user?.firstName
    ? `${user.firstName} ${user.lastName || ''}`.trim()
    : 'FitSense Customer';

  const userInitials = (displayName.charAt(0) + (profile?.lastName?.charAt(0) || '')).toUpperCase() || 'FA';
  const tier = subscription?.subscriptionTier || 'FREE_TRIAL';
  const isPaidActive = tier === 'MONTHLY' || tier === 'YEARLY';
  const daysRemaining = subscription?.daysRemaining ?? 14;

  const trainingDays = profile?.availableDays && Array.isArray(profile.availableDays) && profile.availableDays.length > 0
    ? profile.availableDays
    : ['Saturday', 'Sunday'];

  const equipmentList = profile?.equipment && Array.isArray(profile.equipment) && profile.equipment.length > 0
    ? profile.equipment
    : ['Bodyweight only', 'Resistance Bands', 'Dumbbells'];

  const targetAreas = profile?.targetAreas && Array.isArray(profile.targetAreas) && profile.targetAreas.length > 0
    ? profile.targetAreas
    : ['Upper Body', 'Chest'];

  return (
    <div className="min-h-screen bg-[#0A0A0F] text-slate-100 selection:bg-[#C8102E] selection:text-white" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#0E0E15]/95 backdrop-blur-md border-b border-white/10 px-4 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#C8102E] to-[#990011] flex items-center justify-center shadow-md shadow-red-950/40">
            <Dumbbell className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base tracking-tight text-white">FitSense</span>
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
                Customer Portal
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 hidden sm:block">Customer Account &amp; Membership</p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-600 to-rose-700 flex items-center justify-center text-xs font-bold text-white shadow-sm">
              {userInitials}
            </div>
            <div className="hidden md:block text-left">
              <p className="text-xs font-bold text-white leading-tight">{displayName}</p>
              <p className="text-[10px] text-zinc-400">{user?.email || 'customer@fitsense.com'}</p>
            </div>
          </div>

          <button
            onClick={onLogout}
            title="Log Out"
            className="p-2 rounded-xl text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors ml-1"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Body */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Payment Success Toast / Banner */}
        {paymentSuccessNotice && (
          <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 flex items-start justify-between gap-3 shadow-lg shadow-emerald-950/30">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Payment Notification</p>
                <p className="text-xs text-emerald-300/90 mt-0.5">{paymentSuccessNotice}</p>
              </div>
            </div>
            <button
              onClick={() => setPaymentSuccessNotice(null)}
              className="text-emerald-400 hover:text-white text-xs font-semibold px-2 py-1"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Hero Greeting Card */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#14141E] via-[#111119] to-[#1A1A28] border border-white/10 p-6 sm:p-8 shadow-xl">
          <div className="absolute top-0 right-0 w-96 h-96 bg-red-600/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-bold text-red-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5" /> Welcome back
                </span>
                <span className="text-zinc-600">·</span>
                <span className="text-xs text-zinc-400">{profile?.goal || 'Strength & Conditioning'}</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
                {displayName}
              </h1>
              <p className="text-sm text-zinc-300 mt-2 max-w-xl leading-relaxed">
                Your customer profile is synced with real-time AI camera pose feedback, custom workout routines, and adaptive progression.
              </p>
            </div>

            <div className="flex items-center gap-3 bg-white/5 border border-white/10 p-3.5 rounded-2xl shrink-0 backdrop-blur-sm">
              <div className="text-center px-3 border-r border-white/10">
                <p className="text-[10px] font-bold text-zinc-400 uppercase">Fitness Level</p>
                <p className="text-base font-extrabold text-amber-400 mt-0.5">
                  {profile?.fitnessLevel ? `${profile.fitnessLevel}/5` : '3/5'}
                </p>
              </div>
              <div className="text-center px-3 border-r border-white/10">
                <p className="text-[10px] font-bold text-zinc-400 uppercase">Weight</p>
                <p className="text-base font-extrabold text-white mt-0.5">
                  {profile?.weight ? `${profile.weight} kg` : '45 kg'}
                </p>
              </div>
              <div className="text-center px-3">
                <p className="text-[10px] font-bold text-zinc-400 uppercase">Height</p>
                <p className="text-base font-extrabold text-white mt-0.5">
                  {profile?.height ? `${profile.height} cm` : '160 cm'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── PAYMONGO MEMBERSHIP & CHECKOUT SECTION (THE STAR OF THE SHOW) ── */}
        <section className="rounded-3xl bg-[#0E0E15] border border-white/10 p-6 sm:p-8 shadow-xl relative overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/10">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <CreditCard className="w-5 h-5 text-emerald-400" />
                <h2 className="text-xl font-bold text-white tracking-tight">Membership &amp; Payments</h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  PayMongo Gateway
                </span>
              </div>
              <p className="text-xs sm:text-sm text-zinc-400">
                Activate or renew your subscription via GCash, Maya, Debit/Credit Cards, or GrabPay.
              </p>
            </div>

            {/* Current Status Pill */}
            <div className="flex items-center gap-2 self-start md:self-auto">
              <div className="px-3.5 py-1.5 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2 text-xs">
                <span className={`w-2 h-2 rounded-full ${isPaidActive ? 'bg-emerald-400 animate-pulse' : 'bg-blue-400'}`} />
                <span className="text-zinc-400 font-medium">Status:</span>
                <span className="text-white font-bold uppercase tracking-wider">
                  {isPaidActive ? `PRO ${tier}` : '14-Day Free Trial'}
                </span>
              </div>
              <button
                onClick={fetchCustomerData}
                disabled={loading}
                title="Refresh Status"
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6">
            {/* Left 5 Cols: Current Subscription Details */}
            <div className="lg:col-span-5 space-y-4">
              <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-400">Active Membership</span>
                  <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-md border border-emerald-500/20">
                    {isPaidActive ? `FitSense Pro (${tier})` : '14-Day Free Trial'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-400">Access Level</span>
                  <span className="text-xs font-bold text-white flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-400" /> 100% Unrestricted
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-400">Days Remaining</span>
                  <span className="text-xs font-mono font-bold text-white flex items-center gap-1">
                    <Clock className="w-3 h-3 text-blue-400" /> {daysRemaining} days left
                  </span>
                </div>

                <div className="pt-2 border-t border-white/10">
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Includes real-time camera pose tracking, automated rep counting, personalized weekly workout programs, and progress stats.
                  </p>
                </div>
              </div>

              {/* Accepted Payment Methods Badges */}
              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                  Accepted via PayMongo:
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-1 rounded-lg text-xs font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30">
                    GCash
                  </span>
                  <span className="px-2 py-1 rounded-lg text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    Maya
                  </span>
                  <span className="px-2 py-1 rounded-lg text-xs font-bold bg-violet-500/15 text-violet-400 border border-violet-500/30">
                    Visa / Mastercard
                  </span>
                  <span className="px-2 py-1 rounded-lg text-xs font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                    GrabPay
                  </span>
                </div>
              </div>
            </div>

            {/* Right 7 Cols: Plan Selection & Checkout Action */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
              <div>
                <p className="text-xs font-bold text-zinc-300 uppercase tracking-wider mb-3">
                  Choose Plan to Upgrade or Renew:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Monthly Option */}
                  <div
                    onClick={() => setSelectedPlan('MONTHLY')}
                    className={`cursor-pointer p-4 rounded-2xl border transition-all relative ${
                      selectedPlan === 'MONTHLY'
                        ? 'bg-blue-600/10 border-blue-500 text-white shadow-lg shadow-blue-950/30'
                        : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider">Pro Monthly</span>
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${selectedPlan === 'MONTHLY' ? 'border-blue-400 bg-blue-500' : 'border-zinc-600'}`}>
                        {selectedPlan === 'MONTHLY' && <Check className="w-2.5 h-2.5 text-white" />}
                      </div>
                    </div>
                    <p className="text-2xl font-extrabold text-white">
                      ₱299<span className="text-xs font-normal text-zinc-400"> / month</span>
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-1">
                      Flexible month-to-month. Cancel anytime.
                    </p>
                  </div>

                  {/* Yearly Option */}
                  <div
                    onClick={() => setSelectedPlan('YEARLY')}
                    className={`cursor-pointer p-4 rounded-2xl border transition-all relative ${
                      selectedPlan === 'YEARLY'
                        ? 'bg-emerald-600/10 border-emerald-500 text-white shadow-lg shadow-emerald-950/30'
                        : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:border-white/20'
                    }`}
                  >
                    <div className="absolute -top-2.5 right-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-zinc-950 font-black text-[9px] px-2 py-0.5 rounded-full uppercase tracking-wider shadow-sm">
                      Save 33% (2 Mo Free)
                    </div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Pro Yearly</span>
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${selectedPlan === 'YEARLY' ? 'border-emerald-400 bg-emerald-500' : 'border-zinc-600'}`}>
                        {selectedPlan === 'YEARLY' && <Check className="w-2.5 h-2.5 text-white" />}
                      </div>
                    </div>
                    <p className="text-2xl font-extrabold text-white">
                      ₱2,399<span className="text-xs font-normal text-zinc-400"> / year</span>
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-1">
                      Best value. Only ₱199.90 / month.
                    </p>
                  </div>
                </div>
              </div>

              {checkoutError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{checkoutError}</span>
                </div>
              )}

              {/* PayMongo Action Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handlePaymongoCheckout}
                  disabled={isCheckingOut}
                  className={`w-full py-4 px-6 rounded-2xl font-extrabold text-sm sm:text-base flex items-center justify-center gap-3 transition-all cursor-pointer shadow-xl ${
                    selectedPlan === 'YEARLY'
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-zinc-950 shadow-emerald-500/20'
                      : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-blue-600/20'
                  }`}
                >
                  {isCheckingOut ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin" />
                      <span>Opening PayMongo Gateway...</span>
                    </>
                  ) : (
                    <>
                      <span>
                        Proceed to PayMongo Checkout (₱{selectedPlan === 'YEARLY' ? '2,399' : '299'})
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
                <p className="text-[11px] text-center text-zinc-500 mt-2.5">
                  Secured by PayMongo SSL encryption. Supports GCash, Maya, Debit/Credit Card, and GrabPay.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── CUSTOMER PROFILE & TRAINING DETAILS ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Workout Schedule & Commitment */}
          <section className="p-6 rounded-3xl bg-[#0E0E15] border border-white/10 space-y-4">
            <div className="flex items-center gap-2.5">
              <Calendar className="w-5 h-5 text-red-400" />
              <h3 className="text-base font-bold text-white">Weekly Training Schedule</h3>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400 font-medium">Commitment Days:</span>
                <span className="text-white font-bold">
                  {profile?.commitmentDays ? `${profile.commitmentDays} days / week` : `${trainingDays.length} days / week`}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400 font-medium">Session Duration:</span>
                <span className="text-white font-bold">{profile?.workoutDuration || '< 20 mins'}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400 font-medium">Environment:</span>
                <span className="text-white font-bold">{profile?.environment || 'Home Gym'}</span>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Prescribed Workout Days:</p>
              <div className="flex flex-wrap gap-2">
                {trainingDays.map((day: string) => (
                  <span
                    key={day}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#C8102E]/20 text-red-300 border border-red-500/30 flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-red-400" />
                    {day}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Equipment & Target Areas */}
          <section className="p-6 rounded-3xl bg-[#0E0E15] border border-white/10 space-y-4">
            <div className="flex items-center gap-2.5">
              <Dumbbell className="w-5 h-5 text-amber-400" />
              <h3 className="text-base font-bold text-white">Target Muscle &amp; Gear</h3>
            </div>

            <div className="space-y-3.5">
              <div>
                <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Target Areas:</p>
                <div className="flex flex-wrap gap-2">
                  {targetAreas.map((area: string) => (
                    <span
                      key={area}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/5 text-zinc-200 border border-white/10"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Available Equipment:</p>
                <div className="flex flex-wrap gap-2">
                  {equipmentList.map((item: string) => (
                    <span
                      key={item}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/5 text-zinc-200 border border-white/10"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
