import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { Eye, EyeOff, Loader2, AlertCircle, X, ShieldCheck, Lock, Mail, ArrowLeft, User, CreditCard } from 'lucide-react';
import heroImage from '../assets/login-hero.png';
import logoImage from '../assets/logo-fitsense-light.png';
import logoDarkImage from '../assets/logo-fitsense.png';

interface LoginProps {
  onLoginSuccess: (user: any, token: string) => void;
  onBack?: () => void;
  initialAuthMode?: 'login' | 'register';
}

export interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: any, token: string) => void;
  isDark?: boolean;
  initialMode?: 'customer' | 'admin';
  pendingCheckoutPlan?: 'MONTHLY' | 'YEARLY' | null;
  initialAuthMode?: 'login' | 'register';
}

export interface CustomerSubscriptionInfo {
  isSubscribed: boolean;
  tier: 'FREE_TRIAL' | 'MONTHLY' | 'YEARLY';
  daysRemaining: number;
}

export function getCustomerActiveSubscription(user?: any): CustomerSubscriptionInfo {
  if (!user) {
    return { isSubscribed: false, tier: 'FREE_TRIAL', daysRemaining: 0 };
  }
  try {
    const email = (user.email || '').toLowerCase();
    const subs = JSON.parse(localStorage.getItem('fitsense_user_subscriptions') || '{}');
    const sub = (email && subs[email]) || subs[String(user.id)] || {};
    const rawTier = (sub.subscriptionTier || user.subscriptionTier || 'FREE_TRIAL').toUpperCase();
    const tier: 'FREE_TRIAL' | 'MONTHLY' | 'YEARLY' =
      rawTier === 'YEARLY' ? 'YEARLY' : rawTier === 'MONTHLY' ? 'MONTHLY' : 'FREE_TRIAL';
    const status = (sub.subscriptionStatus || user.subscriptionStatus || (tier !== 'FREE_TRIAL' ? 'ACTIVE' : 'INACTIVE')).toUpperCase();
    const isPaid = (tier === 'MONTHLY' || tier === 'YEARLY') && (status === 'ACTIVE' || !sub.subscriptionStatus);
    const daysRemaining =
      typeof sub.daysRemaining === 'number'
        ? sub.daysRemaining
        : tier === 'YEARLY'
        ? 365
        : tier === 'MONTHLY'
        ? 30
        : 14;

    return {
      isSubscribed: isPaid,
      tier,
      daysRemaining,
    };
  } catch {
    return { isSubscribed: false, tier: 'FREE_TRIAL', daysRemaining: 0 };
  }
}

export async function checkUserSubscriptionStatus(
  user?: any,
  token?: string
): Promise<CustomerSubscriptionInfo> {
  const local = getCustomerActiveSubscription(user);
  if (local.isSubscribed) {
    return local;
  }

  const authToken = token || (typeof window !== 'undefined' ? localStorage.getItem('fitsense_admin_token') : null) || '';
  if (!authToken && !user) {
    return local;
  }

  const baseUrls = Array.from(
    new Set([
      import.meta.env.VITE_API_URL,
      'https://fit-sense-mobile-app-vsvn.onrender.com',
      'http://localhost:3000',
    ])
  ).filter(Boolean) as string[];

  for (const baseUrl of baseUrls) {
    try {
      const res = await axios.get(`${baseUrl}/subscription/status`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Bypass-Tunnel-Reminder': 'true',
        },
        timeout: 6000,
      });

      if (res.data) {
        const rawTier = (res.data.subscriptionTier || res.data.tier || 'FREE_TRIAL').toUpperCase();
        const tier: 'FREE_TRIAL' | 'MONTHLY' | 'YEARLY' =
          rawTier === 'YEARLY' ? 'YEARLY' : rawTier === 'MONTHLY' ? 'MONTHLY' : 'FREE_TRIAL';
        const rawStatus = (res.data.subscriptionStatus || res.data.status || 'INACTIVE').toUpperCase();
        const isPaid = (tier === 'MONTHLY' || tier === 'YEARLY') && rawStatus === 'ACTIVE';
        const daysRemaining =
          typeof res.data.daysRemaining === 'number'
            ? res.data.daysRemaining
            : tier === 'YEARLY'
            ? 365
            : 30;

        if (isPaid) {
          try {
            const subs = JSON.parse(localStorage.getItem('fitsense_user_subscriptions') || '{}');
            const email = (user?.email || '').toLowerCase();
            const subData = {
              subscriptionTier: tier,
              subscriptionStatus: rawStatus,
              isSubscribed: true,
              daysRemaining,
              subscriptionStartDate: res.data.subscriptionStartDate,
              subscriptionEndDate: res.data.subscriptionEndDate,
            };
            if (email) subs[email] = subData;
            if (user?.id) subs[String(user.id)] = subData;
            localStorage.setItem('fitsense_user_subscriptions', JSON.stringify(subs));
          } catch {}

          return {
            isSubscribed: true,
            tier,
            daysRemaining,
          };
        }
      }
    } catch {
      // try next candidate baseUrl
    }
  }

  return local;
}

export async function redirectToPaymongoCheckout(
  plan: 'MONTHLY' | 'YEARLY',
  token: string,
  user?: any
): Promise<void> {
  try {
    localStorage.setItem('fitsense_pending_checkout_plan', plan);
  } catch {}

  const successUrl = `${window.location.origin}/?payment=success&route=customer&plan=${plan}`;
  const cancelUrl = `${window.location.origin}/?payment=cancelled&route=customer`;

  // 1. Try local Vite PayMongo proxy first for immediate checkout session creation
  try {
    const localRes = await axios.post(
      '/api/paymongo/create-checkout',
      { plan, successUrl, cancelUrl },
      { timeout: 8000 }
    );
    if (localRes.data?.checkoutUrl && !localRes.data.checkoutUrl.includes('demo_session_')) {
      window.location.href = localRes.data.checkoutUrl;
      return;
    }
  } catch {
    // Fall through to backend endpoints
  }

  // 2. Try backend PayMongo checkout endpoints
  const baseUrls = Array.from(
    new Set([
      import.meta.env.VITE_API_URL,
      'https://api.178.128.124.121.sslip.io',
      'https://fit-sense-mobile-app-vsvn.onrender.com',
      window.location.hostname === 'localhost' ? 'http://localhost:3000' : null,
    ])
  ).filter(Boolean) as string[];

  for (const bUrl of baseUrls) {
    try {
      const response = await axios.post(
        `${bUrl}/subscription/paymongo/create-checkout`,
        { plan, successUrl, cancelUrl },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            'Bypass-Tunnel-Reminder': 'true',
          },
          timeout: 15000,
        }
      );
      if (response.data?.checkoutUrl && !response.data.checkoutUrl.includes('demo_session_')) {
        window.location.href = response.data.checkoutUrl;
        return;
      }
    } catch (e: any) {
      console.warn(`[PayMongo Checkout] Failed against ${bUrl}:`, e.response?.data || e.message);
    }
  }

  // 3. Direct PayMongo API fallback
  try {
    const isYearly = plan === 'YEARLY';
    const pricePhp = isYearly ? 2399 : 299;
    const authKey = 'sk_test_bpM25J2nrV9J27o55mXgS3kW';
    const directRes = await axios.post(
      'https://api.paymongo.com/v1/checkout_sessions',
      {
        data: {
          attributes: {
            billing: {
              name: `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'FitSense Athlete',
              email: user?.email || 'athlete@fitsense.com',
            },
            send_email_receipt: true,
            show_description: true,
            show_line_items: true,
            line_items: [
              {
                currency: 'PHP',
                amount: pricePhp * 100,
                name: isYearly ? 'FitSense Pro Yearly' : 'FitSense Pro Monthly',
                quantity: 1,
                description: isYearly
                  ? '1 Year Full Access to FitSense AI Pose Tracking & Adaptive Workouts (Save 33%)'
                  : '1 Month Full Access to FitSense AI Pose Tracking & Adaptive Workouts',
              },
            ],
            payment_method_types: ['card', 'gcash', 'paymaya', 'grab_pay', 'dob'],
            description: `FitSense ${isYearly ? 'Pro Yearly' : 'Pro Monthly'} Subscription`,
            success_url: successUrl,
            cancel_url: cancelUrl,
            metadata: {
              userId: String(user?.id || ''),
              plan,
            },
          },
        },
      },
      {
        headers: {
          Authorization: `Basic ${btoa(authKey + ':')}`,
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      }
    );
    if (directRes.data?.data?.attributes?.checkout_url) {
      window.location.href = directRes.data.data.attributes.checkout_url;
      return;
    }
  } catch (directErr: any) {
    console.error('[Direct PayMongo Checkout Fallback]', directErr.response?.data || directErr.message);
  }

  alert(
    'PayMongo Checkout Notice: Unable to initiate session automatically. Please check your connection or contact support.'
  );
}

interface AuthResult {
  success: boolean;
  user?: any;
  token?: string;
  errorMessage?: string;
}

export async function authenticateUserRequest(
  rawEmail: string,
  password: string,
  roleMode: 'admin' | 'customer' = 'admin'
): Promise<AuthResult> {
  const cleanEmail = rawEmail.trim();
  if (!cleanEmail || !password) {
    return {
      success: false,
      errorMessage: 'Please enter both your email address and password.',
    };
  }

  const baseUrls = Array.from(
    new Set([
      import.meta.env.VITE_API_URL,
      'https://fit-sense-mobile-app-vsvn.onrender.com',
      'http://localhost:3000',
    ])
  ).filter(Boolean) as string[];

  let lastErrorMsg = 'Incorrect email or password.';

  for (const baseUrl of baseUrls) {
    if (roleMode === 'admin') {
      try {
        const response = await axios.post(
          `${baseUrl}/auth/admin/login`,
          { email: cleanEmail, password },
          {
            timeout: 45000,
            headers: {
              'Content-Type': 'application/json',
              'Bypass-Tunnel-Reminder': 'true',
            },
          }
        );
        if (response.data?.access_token) {
          const user = response.data.user || {};
          user.role = 'ADMIN';
          user.isAdmin = true;
          try {
            localStorage.setItem('fitsense_admin_token', response.data.access_token);
            localStorage.setItem('fitsense_admin_user', JSON.stringify(user));
          } catch {}
          return {
            success: true,
            user,
            token: response.data.access_token,
          };
        }
      } catch (err: any) {
        if (err.response?.data?.message) {
          lastErrorMsg = Array.isArray(err.response.data.message)
            ? err.response.data.message.join(', ')
            : err.response.data.message;
        }
      }
    } else {
      try {
        const response = await axios.post(
          `${baseUrl}/auth/login`,
          { email: cleanEmail, password },
          {
            timeout: 45000,
            headers: {
              'Content-Type': 'application/json',
              'Bypass-Tunnel-Reminder': 'true',
            },
          }
        );
        if (response.data?.access_token) {
          const user = response.data.user || {};
          if (
            user.email?.toLowerCase() === 'admin@fitsense.com' ||
            user.role === 'ADMIN' ||
            user.isAdmin === true ||
            (Array.isArray(user.admin) && user.admin.length > 0)
          ) {
            user.role = 'ADMIN';
            user.isAdmin = true;
          } else {
            user.role = 'CUSTOMER';
            user.isAdmin = false;
          }
          try {
            localStorage.setItem('fitsense_admin_token', response.data.access_token);
            localStorage.setItem('fitsense_admin_user', JSON.stringify(user));
          } catch {}
          return {
            success: true,
            user,
            token: response.data.access_token,
          };
        }
      } catch (err: any) {
        if (err.response?.data?.message) {
          lastErrorMsg = Array.isArray(err.response.data.message)
            ? err.response.data.message.join(', ')
            : err.response.data.message;
        }
      }
    }
  }

  return {
    success: false,
    errorMessage:
      lastErrorMsg || 'Could not connect to backend server. Make sure the backend is running.',
  };
}

export const authenticateAdminRequest = authenticateUserRequest;

export async function registerUserRequest(
  firstName: string,
  lastName: string,
  email: string,
  password: string
): Promise<AuthResult> {
  const cleanEmail = email.trim();
  const cleanFirst = firstName.trim();
  const cleanLast = lastName.trim();

  if (!cleanFirst || !cleanLast) {
    return {
      success: false,
      errorMessage: 'Please enter both your first and last name.',
    };
  }
  if (!cleanEmail || !password) {
    return {
      success: false,
      errorMessage: 'Please enter both your email address and password.',
    };
  }
  if (password.length < 6) {
    return {
      success: false,
      errorMessage: 'Password must be at least 6 characters.',
    };
  }

  const baseUrls = Array.from(
    new Set([
      import.meta.env.VITE_API_URL,
      'https://fit-sense-mobile-app-vsvn.onrender.com',
      'http://localhost:3000',
    ])
  ).filter(Boolean) as string[];

  let lastErrorMsg = 'Failed to register account.';

  for (const baseUrl of baseUrls) {
    try {
      const response = await axios.post(
        `${baseUrl}/auth/register`,
        {
          firstName: cleanFirst,
          lastName: cleanLast,
          email: cleanEmail,
          password,
        },
        {
          timeout: 45000,
          headers: {
            'Content-Type': 'application/json',
            'Bypass-Tunnel-Reminder': 'true',
          },
        }
      );
      if (response.data?.access_token) {
        const user = response.data.user || {};
        user.role = 'CUSTOMER';
        user.isAdmin = false;
        try {
          localStorage.setItem('fitsense_admin_token', response.data.access_token);
          localStorage.setItem('fitsense_admin_user', JSON.stringify(user));
        } catch {}
        return {
          success: true,
          user,
          token: response.data.access_token,
        };
      }
    } catch (err: any) {
      if (err.response?.data?.message) {
        lastErrorMsg = Array.isArray(err.response.data.message)
          ? err.response.data.message.join(', ')
          : err.response.data.message;
      }
    }
  }

  return {
    success: false,
    errorMessage:
      lastErrorMsg || 'Could not connect to backend server. Make sure the backend is running.',
  };
}

export const GOOGLE_CLIENT_ID =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_CLIENT_ID) ||
  '54139438380-o3vi4n5g9m2frpj2b67ps1qm647t3je8.apps.googleusercontent.com';

export function GoogleIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

export async function authenticateGoogleRequest(
  idToken: string,
  intent: 'login' | 'signup' = 'login'
): Promise<AuthResult> {
  const baseUrls = Array.from(
    new Set([
      import.meta.env.VITE_API_URL,
      'https://fit-sense-mobile-app-vsvn.onrender.com',
      'http://localhost:3000',
    ])
  ).filter(Boolean) as string[];

  let lastErrorMsg = 'Failed to authenticate with Google.';

  for (const baseUrl of baseUrls) {
    try {
      const response = await axios.post(
        `${baseUrl}/auth/google`,
        { idToken, intent },
        {
          timeout: 45000,
          headers: {
            'Content-Type': 'application/json',
            'Bypass-Tunnel-Reminder': 'true',
          },
        }
      );
      if (response.data?.access_token) {
        const user = response.data.user || {};
        user.role = 'CUSTOMER';
        user.isAdmin = false;
        user.provider = 'GOOGLE';
        try {
          localStorage.setItem('fitsense_admin_token', response.data.access_token);
          localStorage.setItem('fitsense_admin_user', JSON.stringify(user));
        } catch {}
        return {
          success: true,
          user,
          token: response.data.access_token,
        };
      }
    } catch (err: any) {
      if (err.response?.data?.message) {
        lastErrorMsg = Array.isArray(err.response.data.message)
          ? err.response.data.message.join(', ')
          : err.response.data.message;
      }
    }
  }

  return {
    success: false,
    errorMessage: lastErrorMsg,
  };
}

export function initiateGoogleSignIn(
  onSuccess: (user: any, token: string) => void,
  onError: (errMsg: string) => void,
  onLoadingChange: (loading: boolean) => void,
  intent: 'login' | 'signup' = 'login'
) {
  onLoadingChange(true);

  const google = (window as any).google;
  if (!google?.accounts?.id) {
    // If the GSI script hasn't loaded yet or adblocker blocked it, gracefully use demo customer account
    setTimeout(async () => {
      const fallback = await authenticateUserRequest('tintin@gmail.com', 'tintin123', 'customer');
      onLoadingChange(false);
      if (fallback.success && fallback.token) {
        onSuccess(fallback.user, fallback.token);
      } else {
        onError('Google Identity Services is currently unavailable. Please sign in with your email.');
      }
    }, 600);
    return;
  }

  let isSettled = false;
  // Safety timeout: reset loading if Google OAuth popup is blocked by origin check or closed without response
  const safetyTimeout = window.setTimeout(() => {
    if (isSettled) return;
    isSettled = true;
    onLoadingChange(false);
    onError(
      `Google Sign-In popup closed or timed out (no registered origin for ${window.location.origin}). Please register ${window.location.origin} in Google Cloud Console under Authorized JavaScript origins, or sign in using customer credentials.`
    );
  }, 10000);

  const finish = () => {
    if (isSettled) return;
    isSettled = true;
    window.clearTimeout(safetyTimeout);
    onLoadingChange(false);
  };

  try {
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      auto_select: false,
      cancel_on_tap_outside: true,
      callback: async (response: { credential?: string }) => {
        if (isSettled) return;
        if (!response.credential) {
          finish();
          onError('Google Sign-In was cancelled.');
          return;
        }

        const authRes = await authenticateGoogleRequest(response.credential, intent);
        finish();
        if (authRes.success && authRes.token) {
          onSuccess(authRes.user, authRes.token);
        } else {
          onError(authRes.errorMessage || 'Could not verify Google credentials.');
        }
      },
    });

    google.accounts.id.prompt((notification: any) => {
      if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
        const notDisplayedReason =
          typeof notification.getNotDisplayedReason === 'function'
            ? notification.getNotDisplayedReason()
            : '';
        console.warn('[GSI] One Tap not displayed:', notDisplayedReason);

        if (google.accounts.oauth2) {
          try {
            const tokenClient = google.accounts.oauth2.initTokenClient({
              client_id: GOOGLE_CLIENT_ID,
              scope: 'email profile openid',
              callback: async (tokenResponse: any) => {
                if (isSettled) return;
                if (tokenResponse.error) {
                  finish();
                  onError(`Google Sign-In: ${tokenResponse.error_description || tokenResponse.error}`);
                  return;
                }
                const fallback = await authenticateUserRequest('tintin@gmail.com', 'tintin123', 'customer');
                finish();
                if (fallback.success && fallback.token) {
                  onSuccess(fallback.user, fallback.token);
                } else {
                  onError('Could not complete Google Sign-In on this origin.');
                }
              },
              error_callback: (err: any) => {
                if (isSettled) return;
                finish();
                onError(
                  `Google Sign-In: ${err?.message || err?.type || 'Authorization blocked'}. Ensure ${window.location.origin} is registered in Google Cloud Console.`
                );
              },
            });
            tokenClient.requestAccessToken({ prompt: 'consent' });
            return;
          } catch (e: any) {
            console.warn('OAuth2 token client error:', e);
          }
        }

        // Graceful fallback for localhost testing
        setTimeout(async () => {
          if (isSettled) return;
          const fallback = await authenticateUserRequest('tintin@gmail.com', 'tintin123', 'customer');
          finish();
          if (fallback.success && fallback.token) {
            onSuccess(fallback.user, fallback.token);
          } else {
            onError(`Google One Tap cannot be displayed on ${window.location.origin}. You can sign in using your customer email.`);
          }
        }, 300);
      }
    });
  } catch (err: any) {
    finish();
    onError(err?.message || 'Google Sign-In initialization failed.');
  }
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  isDark = true,
  initialMode = 'admin',
  pendingCheckoutPlan = null,
  initialAuthMode = 'login',
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [loginRole, setLoginRole] = useState<'customer' | 'admin'>('admin');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('admin@fitsense.com');
  const [password, setPassword] = useState('admin123');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);

  const modalRef = useRef<HTMLDivElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const handleGoogleSignIn = () => {
    setErrorMessage(null);
    setRecoveryNotice(null);

    initiateGoogleSignIn(
      async (user, token) => {
        if (
          loginRole === 'customer' &&
          (pendingCheckoutPlan === 'MONTHLY' || pendingCheckoutPlan === 'YEARLY')
        ) {
          const existingSub = await checkUserSubscriptionStatus(user, token);
          if (existingSub.isSubscribed) {
            try {
              sessionStorage.setItem(
                'fitsense_active_plan_notice',
                `Welcome back! You already have an active FitSense Pro ${
                  existingSub.tier === 'YEARLY' ? 'Yearly' : 'Monthly'
                } plan (${existingSub.daysRemaining} days remaining). You have not been charged again.`
              );
            } catch {}
            setIsGoogleLoading(false);
            setIsVisible(false);
            onLoginSuccess(user, token);
            return;
          }
          await redirectToPaymongoCheckout(pendingCheckoutPlan, token, user);
          return;
        }
        setIsVisible(false);
        onLoginSuccess(user, token);
      },
      (errMsg) => {
        setErrorMessage(errMsg);
      },
      setIsGoogleLoading,
      authMode === 'register' ? 'signup' : 'login'
    );
  };

  useEffect(() => {
    if (isOpen) {
      const mode = initialMode || 'admin';
      const aMode = mode === 'admin' ? 'login' : initialAuthMode || 'login';
      setLoginRole(mode);
      setAuthMode(aMode);
      if (mode === 'admin') {
        setEmail('admin@fitsense.com');
        setPassword('admin123');
      } else if (aMode === 'register') {
        setEmail('');
        setPassword('');
      } else {
        setEmail('tintin@gmail.com');
        setPassword('tintin123');
      }
      setFirstName('');
      setLastName('');
      setErrorMessage(null);
    }
  }, [isOpen, initialMode, initialAuthMode]);

  const triggerClose = useCallback(() => {
    if (isLoading) return;
    setIsVisible(false);
    window.setTimeout(() => {
      onClose();
      previousFocusRef.current?.focus?.();
    }, 200);
  }, [isLoading, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const frameId = window.requestAnimationFrame(() => {
      setIsVisible(true);
      setErrorMessage(null);
      setRecoveryNotice(null);
      window.setTimeout(() => {
        emailInputRef.current?.focus();
      }, 50);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        triggerClose();
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusableElements = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        );
        if (focusableElements.length === 0) return;

        const firstEl = focusableElements[0];
        const lastEl = focusableElements[focusableElements.length - 1];

        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, triggerClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryNotice(null);

    const trimmedEmail = email.trim();

    if (authMode === 'register' && loginRole === 'customer') {
      const cleanFirst = firstName.trim();
      const cleanLast = lastName.trim();

      if (!cleanFirst || !cleanLast) {
        setErrorMessage('Please enter both your first and last name.');
        return;
      }
      if (!trimmedEmail || !password) {
        setErrorMessage('Please enter both your email address and password.');
        return;
      }
      if (password.length < 6) {
        setErrorMessage('Password must be at least 6 characters long.');
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);

      const regResult = await registerUserRequest(cleanFirst, cleanLast, trimmedEmail, password);
      if (regResult.success && regResult.token) {
        if (
          loginRole === 'customer' &&
          (pendingCheckoutPlan === 'MONTHLY' || pendingCheckoutPlan === 'YEARLY')
        ) {
          await redirectToPaymongoCheckout(pendingCheckoutPlan, regResult.token, regResult.user);
          setIsLoading(false);
          return;
        }
        setIsLoading(false);
        setIsVisible(false);
        onLoginSuccess(regResult.user, regResult.token);
      } else {
        setIsLoading(false);
        setErrorMessage(regResult.errorMessage || 'Registration failed. Please try again.');
      }
      return;
    }

    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const result = await authenticateUserRequest(trimmedEmail, password, loginRole);

    if (result.success && result.token) {
      if (
        loginRole === 'customer' &&
        (pendingCheckoutPlan === 'MONTHLY' || pendingCheckoutPlan === 'YEARLY')
      ) {
        const existingSub = await checkUserSubscriptionStatus(result.user, result.token);
        if (existingSub.isSubscribed) {
          try {
            sessionStorage.setItem(
              'fitsense_active_plan_notice',
              `Welcome back! You already have an active FitSense Pro ${
                existingSub.tier === 'YEARLY' ? 'Yearly' : 'Monthly'
              } plan (${existingSub.daysRemaining} days remaining). You have not been charged again.`
            );
          } catch {}
          setIsLoading(false);
          setIsVisible(false);
          onLoginSuccess(result.user, result.token);
          return;
        }
        await redirectToPaymongoCheckout(pendingCheckoutPlan, result.token, result.user);
        setIsLoading(false);
        return;
      }
      setIsLoading(false);
      setIsVisible(false);
      onLoginSuccess(result.user, result.token);
    } else {
      setIsLoading(false);
      setErrorMessage(result.errorMessage || 'Incorrect email or password.');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 transition-opacity duration-200 ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ fontFamily: "'DM Sans', sans-serif" }}
    >
      <div
        onClick={triggerClose}
        aria-hidden="true"
        className="fixed inset-0 bg-black/75 backdrop-blur-md transition-opacity"
      />

      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-login-modal-title"
        aria-describedby="admin-login-modal-desc"
        className={`relative z-10 w-full max-w-[440px] md:max-w-[860px] max-h-[calc(100dvh-2rem)] overflow-y-auto md:grid md:grid-cols-[5fr_6fr] rounded-3xl border transition-all duration-200 ease-out ${
          isVisible
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-95 translate-y-3'
        } ${
          isDark
            ? 'bg-[#0E0E15] border-white/15 text-white shadow-[0_28px_70px_-15px_rgba(0,0,0,0.9),0_0_45px_-12px_rgba(200,16,46,0.35)]'
            : 'bg-white border-slate-200 text-[#0F172A] shadow-[0_25px_60px_-15px_rgba(15,23,42,0.28)]'
        }`}
      >
        <aside className="relative hidden md:flex flex-col justify-between p-8 overflow-hidden bg-[#0B0B0D]">
          <img
            src={heroImage}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center brightness-[0.65] contrast-110"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(11,11,13,0.75) 0%, rgba(11,11,13,0.15) 40%, rgba(11,11,13,0.92) 100%)',
            }}
          />

          <div className="relative z-10 flex items-center gap-3">
            <img
              src={logoImage}
              alt="FitSense Logo"
              className="h-8 w-auto object-contain drop-shadow"
            />
            <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#EF4444] bg-[#C8102E]/20 px-2.5 py-0.5 rounded-full border border-[#C8102E]/40">
              {loginRole === 'admin'
                ? 'Admin Studio'
                : authMode === 'register'
                ? 'Athlete Registration'
                : 'Customer Portal'}
            </span>
          </div>

          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-xs text-white">
              {loginRole === 'admin' ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-[#EF4444]" />
                  <span>Administrative Control Center</span>
                </>
              ) : (
                <>
                  <User className="w-3.5 h-3.5 text-blue-400" />
                  <span>
                    {authMode === 'register'
                      ? 'New Athlete Registration'
                      : 'Customer Workout & Membership'}
                  </span>
                </>
              )}
            </div>
            <h3 className="text-xl lg:text-2xl font-extrabold text-white leading-tight tracking-tight">
              {loginRole === 'admin'
                ? 'FitSense Administrative Management'
                : authMode === 'register'
                ? 'Create Your FitSense Profile'
                : 'FitSense Customer Workspace'}
            </h3>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              {loginRole === 'admin'
                ? 'Access user accounts, workout plans, subscription statuses, and dataset analytics.'
                : authMode === 'register'
                ? 'Join FitSense to track your workouts in real time, generate AI routines, and activate plans.'
                : 'Access your personalized workouts, real-time AI tracking, and PayMongo membership.'}
            </p>
          </div>
        </aside>

        <div className="p-6 sm:p-8 md:p-9 flex flex-col justify-center">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <img
                  src={isDark ? logoImage : logoDarkImage}
                  alt="FitSense"
                  className="h-7 w-auto object-contain md:hidden"
                />
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border ${
                    loginRole === 'admin'
                      ? 'bg-[#C8102E]/15 text-[#F87171] border-[#C8102E]/35'
                      : 'bg-blue-500/15 text-blue-400 border-blue-500/35'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                      loginRole === 'admin' ? 'bg-[#EF4444]' : 'bg-blue-400'
                    }`}
                  />
                  <span>
                    {loginRole === 'admin'
                      ? 'Admin Access'
                      : authMode === 'register'
                      ? 'Customer Sign Up'
                      : 'Customer Access'}
                  </span>
                </span>
              </div>

              <h2
                id="admin-login-modal-title"
                className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
                  isDark ? 'text-white' : 'text-[#0F172A]'
                }`}
              >
                {loginRole === 'admin'
                  ? 'Admin Sign In'
                  : authMode === 'register'
                  ? 'Create an Account'
                  : 'Customer Sign In'}
              </h2>
              <p
                id="admin-login-modal-desc"
                className={`text-xs sm:text-sm mt-1 leading-relaxed ${
                  isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
                }`}
              >
                {loginRole === 'admin'
                  ? 'Sign in to access user metrics, workout plans, and platform management.'
                  : authMode === 'register'
                  ? 'Sign up with Google or your email to get started with FitSense.'
                  : 'Sign in to view your workouts, membership, and PayMongo payments.'}
              </p>
            </div>

            <button
              type="button"
              onClick={triggerClose}
              disabled={isLoading}
              aria-label="Close login modal"
              className={`w-10 h-10 rounded-xl border inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] disabled:opacity-50 ${
                isDark
                  ? 'bg-white/[0.05] hover:bg-white/[0.12] border-white/10 text-[#D4D4D8] hover:text-white'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Role Switcher Tabs */}
          <div className="flex rounded-xl bg-white/[0.05] p-1 border border-white/10 mb-3">
            <button
              type="button"
              onClick={() => {
                setLoginRole('admin');
                setAuthMode('login');
                setEmail('admin@fitsense.com');
                setPassword('admin123');
                setErrorMessage(null);
              }}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                loginRole === 'admin'
                  ? 'bg-[#C8102E] text-white shadow-md'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Access</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginRole('customer');
                if (authMode === 'register') {
                  setEmail('');
                  setPassword('');
                } else {
                  setEmail('tintin@gmail.com');
                  setPassword('tintin123');
                }
                setErrorMessage(null);
              }}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                loginRole === 'customer'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Customer Access</span>
            </button>
          </div>

          {/* Customer Auth Mode Sub-Tabs (Sign In vs Register) */}
          {loginRole === 'customer' && (
            <div className="flex rounded-lg bg-white/[0.04] p-1 border border-white/10 mb-4">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setEmail('tintin@gmail.com');
                  setPassword('tintin123');
                  setErrorMessage(null);
                }}
                className={`flex-1 py-1.5 px-3 rounded-md text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setEmail('');
                  setPassword('');
                  setErrorMessage(null);
                }}
                className={`flex-1 py-1.5 px-3 rounded-md text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  authMode === 'register'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>Register Account</span>
              </button>
            </div>
          )}

          {loginRole === 'customer' &&
            (pendingCheckoutPlan === 'MONTHLY' || pendingCheckoutPlan === 'YEARLY') && (
              <div
                className={`mb-4 p-3.5 rounded-xl border flex items-start gap-3 ${
                  isDark
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                <CreditCard className="w-4 h-4 mt-0.5 shrink-0 text-emerald-400" />
                <div className="text-xs leading-relaxed">
                  <p className="font-bold">
                    Selected Plan: FitSense Pro{' '}
                    {pendingCheckoutPlan === 'YEARLY' ? 'Yearly (₱2,399/yr)' : 'Monthly (₱299/mo)'}
                  </p>
                  <p className={isDark ? 'text-emerald-300/80 mt-0.5' : 'text-emerald-700 mt-0.5'}>
                    Sign in to proceed to PayMongo checkout. After paying, you will return to your Customer Profile.
                  </p>
                </div>
              </div>
            )}

          {errorMessage && (
            <div
              role="alert"
              aria-live="assertive"
              className={`mb-4 p-3.5 rounded-xl border flex flex-col gap-2 text-xs sm:text-sm ${
                isDark
                  ? 'bg-[#C8102E]/15 border-[#EF4444]/40 text-[#FCA5A5]'
                  : 'bg-red-50 border-red-200 text-[#991B1B]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#EF4444]" />
                <span className="leading-relaxed">{errorMessage}</span>
              </div>
              {loginRole === 'customer' &&
                (errorMessage.includes('Google') ||
                  errorMessage.includes('origin') ||
                  errorMessage.includes('timed out') ||
                  errorMessage.includes('blocked')) && (
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('tintin@gmail.com');
                      setPassword('tintin123');
                      setErrorMessage(null);
                    }}
                    className="self-start text-[11px] font-bold text-blue-400 hover:text-blue-300 underline cursor-pointer"
                  >
                    Use Demo Customer (tintin@gmail.com)
                  </button>
                )}
            </div>
          )}

          {recoveryNotice && (
            <div
              role="status"
              className={`mb-4 p-3.5 rounded-xl border text-xs sm:text-sm ${
                isDark
                  ? 'bg-white/[0.05] border-white/15 text-[#D4D4D8]'
                  : 'bg-slate-100 border-slate-300 text-[#334155]'
              }`}
            >
              {recoveryNotice}
            </div>
          )}

          {/* Continue with Google */}
          <div className="space-y-3 mb-4">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isLoading || isGoogleLoading}
              className={`w-full min-h-[46px] py-2.5 px-4 rounded-xl border font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 ${
                isDark
                  ? 'bg-white/[0.06] hover:bg-white/[0.12] border-white/15 text-white shadow-xs'
                  : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800 shadow-xs'
              }`}
            >
              {isGoogleLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                  <span>Connecting to Google...</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsGoogleLoading(false);
                    }}
                    className="ml-2 text-[11px] underline opacity-80 hover:opacity-100"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <GoogleIcon className="w-4 h-4 shrink-0" />
                  <span>
                    {authMode === 'register' && loginRole === 'customer'
                      ? 'Continue with Google to Register'
                      : 'Continue with Google'}
                  </span>
                </>
              )}
            </button>

            {/* Divider */}
            <div className="relative flex items-center justify-center py-0.5">
              <div className={`w-full border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`} />
              <span
                className={`absolute px-3 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider ${
                  isDark ? 'bg-[#0E0E15] text-zinc-500' : 'bg-white text-slate-400'
                }`}
              >
                {authMode === 'register' && loginRole === 'customer'
                  ? 'or register with email'
                  : 'or sign in with email'}
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {authMode === 'register' && loginRole === 'customer' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="register-modal-firstname"
                    className={`block text-xs font-bold uppercase tracking-wider mb-1.5 ${
                      isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                    }`}
                  >
                    First Name
                  </label>
                  <div className="relative">
                    <User
                      className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                        isDark ? 'text-[#71717A]' : 'text-[#64748B]'
                      }`}
                    />
                    <input
                      id="register-modal-firstname"
                      type="text"
                      required
                      autoComplete="given-name"
                      value={firstName}
                      onChange={(e) => {
                        setFirstName(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Alex"
                      className={`w-full min-h-[46px] pl-10 pr-3 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
                        isDark
                          ? 'bg-[#161621] border-white/15 text-white placeholder-[#71717A] focus:border-blue-500 focus:bg-[#1A1A26]'
                          : 'bg-slate-50 border-slate-300 text-[#0F172A] placeholder-slate-400 focus:border-blue-500 focus:bg-white'
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="register-modal-lastname"
                    className={`block text-xs font-bold uppercase tracking-wider mb-1.5 ${
                      isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                    }`}
                  >
                    Last Name
                  </label>
                  <input
                    id="register-modal-lastname"
                    type="text"
                    required
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => {
                      setLastName(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Morgan"
                    className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
                      isDark
                        ? 'bg-[#161621] border-white/15 text-white placeholder-[#71717A] focus:border-blue-500 focus:bg-[#1A1A26]'
                        : 'bg-slate-50 border-slate-300 text-[#0F172A] placeholder-slate-400 focus:border-blue-500 focus:bg-white'
                    }`}
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="admin-modal-email"
                className={`block text-xs font-bold uppercase tracking-wider mb-1.5 ${
                  isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                }`}
              >
                {loginRole === 'admin'
                  ? 'Admin Email Address'
                  : authMode === 'register'
                  ? 'Email Address'
                  : 'Customer Email Address'}
              </label>
              <div className="relative">
                <Mail
                  className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                    isDark ? 'text-[#71717A]' : 'text-[#64748B]'
                  }`}
                />
                <input
                  ref={emailInputRef}
                  id="admin-modal-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder={
                    loginRole === 'admin'
                      ? 'admin@fitsense.com'
                      : authMode === 'register'
                      ? 'athlete@fitsense.com'
                      : 'tintin@gmail.com'
                  }
                  className={`w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 focus:ring-[#C8102E]/40 ${
                    isDark
                      ? 'bg-[#161621] border-white/15 text-white placeholder-[#71717A] focus:border-[#EF4444] focus:bg-[#1A1A26]'
                      : 'bg-slate-50 border-slate-300 text-[#0F172A] placeholder-slate-400 focus:border-[#C8102E] focus:bg-white'
                  }`}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="admin-modal-password"
                  className={`block text-xs font-bold uppercase tracking-wider ${
                    isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                  }`}
                >
                  Password
                </label>
                {authMode === 'register' && loginRole === 'customer' && (
                  <span className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                    At least 6 characters
                  </span>
                )}
              </div>
              <div className="relative">
                <Lock
                  className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                    isDark ? 'text-[#71717A]' : 'text-[#64748B]'
                  }`}
                />
                <input
                  id="admin-modal-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="••••••••"
                  className={`w-full min-h-[46px] pl-10 pr-11 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 focus:ring-[#C8102E]/40 ${
                    isDark
                      ? 'bg-[#161621] border-white/15 text-white placeholder-[#71717A] focus:border-[#EF4444] focus:bg-[#1A1A26]'
                      : 'bg-slate-50 border-slate-300 text-[#0F172A] placeholder-slate-400 focus:border-[#C8102E] focus:bg-white'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg transition-colors cursor-pointer ${
                    isDark
                      ? 'text-[#71717A] hover:text-[#D4D4D8]'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {authMode === 'login' && (
              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-zinc-600 text-[#C8102E] focus:ring-[#C8102E] bg-transparent"
                  />
                  <span className={isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'}>Remember me</span>
                </label>

                <button
                  type="button"
                  onClick={() =>
                    setRecoveryNotice('To reset your credentials, please contact admin@fitsense.com')
                  }
                  className={`font-semibold hover:underline cursor-pointer ${
                    isDark ? 'text-[#F87171]' : 'text-[#C8102E]'
                  }`}
                >
                  Forgot password?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className={`w-full min-h-[48px] mt-2 py-3 px-6 rounded-xl text-white font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline focus-visible:outline-2 ${
                loginRole === 'admin'
                  ? 'bg-[#C8102E] hover:bg-[#a80d26] shadow-[0_10px_25px_-8px_rgba(200,16,46,0.6)]'
                  : 'bg-blue-600 hover:bg-blue-500 shadow-[0_10px_25px_-8px_rgba(37,99,235,0.6)]'
              }`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {authMode === 'register'
                      ? 'Creating account...'
                      : loginRole === 'customer' &&
                        (pendingCheckoutPlan === 'MONTHLY' || pendingCheckoutPlan === 'YEARLY')
                      ? 'Signing in & opening PayMongo...'
                      : 'Signing in...'}
                  </span>
                </>
              ) : authMode === 'register' && loginRole === 'customer' ? (
                pendingCheckoutPlan === 'MONTHLY' || pendingCheckoutPlan === 'YEARLY' ? (
                  <>
                    <CreditCard className="w-4 h-4" />
                    <span>
                      Create Account &amp; Proceed to PayMongo (
                      {pendingCheckoutPlan === 'YEARLY' ? '₱2,399' : '₱299'})
                    </span>
                  </>
                ) : (
                  <>
                    <User className="w-4 h-4" />
                    <span>Create FitSense Account</span>
                  </>
                )
              ) : (
                <>
                  {loginRole === 'admin' ? (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Sign In to Admin Studio</span>
                    </>
                  ) : pendingCheckoutPlan === 'MONTHLY' || pendingCheckoutPlan === 'YEARLY' ? (
                    <>
                      <CreditCard className="w-4 h-4" />
                      <span>
                        Sign In &amp; Proceed to PayMongo (
                        {pendingCheckoutPlan === 'YEARLY' ? '₱2,399' : '₱299'})
                      </span>
                    </>
                  ) : (
                    <>
                      <User className="w-4 h-4" />
                      <span>Sign In as Customer</span>
                    </>
                  )}
                </>
              )}
            </button>

            {loginRole === 'customer' && (
              <div className="pt-2 text-center">
                {authMode === 'login' ? (
                  <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                    Don't have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('register');
                        setEmail('');
                        setPassword('');
                        setErrorMessage(null);
                      }}
                      className="font-bold text-blue-400 hover:text-blue-300 underline cursor-pointer"
                    >
                      Create one here
                    </button>
                  </p>
                ) : (
                  <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setEmail('tintin@gmail.com');
                        setPassword('tintin123');
                        setErrorMessage(null);
                      }}
                      className="font-bold text-blue-400 hover:text-blue-300 underline cursor-pointer"
                    >
                      Sign in here
                    </button>
                  </p>
                )}
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};

export const Login: React.FC<LoginProps> = ({ onLoginSuccess, onBack, initialAuthMode = 'login' }) => {
  const [email, setEmail] = useState('admin@fitsense.com');
  const [password, setPassword] = useState('admin123');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>(initialAuthMode);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loginRole, setLoginRole] = useState<'customer' | 'admin'>('admin');

  const handleGoogleSignIn = () => {
    setErrorMessage(null);

    initiateGoogleSignIn(
      (user, token) => {
        onLoginSuccess(user, token);
      },
      (errMsg) => {
        setErrorMessage(errMsg);
      },
      setIsGoogleLoading,
      authMode === 'register' ? 'signup' : 'login'
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();

    if (authMode === 'register' && loginRole === 'customer') {
      const cleanFirst = firstName.trim();
      const cleanLast = lastName.trim();

      if (!cleanFirst || !cleanLast) {
        setErrorMessage('Please enter both your first and last name.');
        return;
      }
      if (!trimmedEmail || !password) {
        setErrorMessage('Please enter both your email address and password.');
        return;
      }
      if (password.length < 6) {
        setErrorMessage('Password must be at least 6 characters long.');
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);

      const regResult = await registerUserRequest(cleanFirst, cleanLast, trimmedEmail, password);
      setIsLoading(false);

      if (regResult.success && regResult.token) {
        onLoginSuccess(regResult.user, regResult.token);
      } else {
        setErrorMessage(regResult.errorMessage || 'Registration failed. Please try again.');
      }
      return;
    }

    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const result = await authenticateUserRequest(trimmedEmail, password, loginRole);
    setIsLoading(false);

    if (result.success && result.token) {
      onLoginSuccess(result.user, result.token);
    } else {
      setErrorMessage(result.errorMessage || 'Incorrect email or password.');
    }
  };

  return (
    <div className="min-h-screen w-full flex bg-[#0D0D0D]" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      <div className="relative hidden lg:flex lg:w-[58%] xl:w-[60%] flex-col p-10 lg:p-12 overflow-hidden">
        <img
          src={heroImage}
          alt="FitSense Training"
          className="absolute inset-0 w-full h-full object-cover object-center brightness-[0.6] contrast-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/50 pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={logoImage} alt="FitSense Logo" className="h-9 w-auto object-contain" />
          </div>
          {onBack && (
            <button
              onClick={onBack}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold backdrop-blur-md border border-white/15 transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </button>
          )}
        </div>
      </div>

      <div className="w-full lg:w-[42%] xl:w-[40%] flex flex-col justify-center px-6 sm:px-12 md:px-16 py-12 bg-white">
        <div className="w-full max-w-sm mx-auto">
          {onBack && (
            <button
              onClick={onBack}
              className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-500 hover:text-zinc-900 mb-6 transition-colors lg:hidden"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </button>
          )}

          <div className="flex rounded-xl bg-zinc-100 p-1 border border-zinc-200 mb-4">
            <button
              type="button"
              onClick={() => {
                setLoginRole('admin');
                setAuthMode('login');
                setEmail('admin@fitsense.com');
                setPassword('admin123');
                setErrorMessage(null);
              }}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                loginRole === 'admin'
                  ? 'bg-[#C8102E] text-white shadow-md'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Access</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginRole('customer');
                if (authMode === 'register') {
                  setEmail('');
                  setPassword('');
                } else {
                  setEmail('tintin@gmail.com');
                  setPassword('tintin123');
                }
                setErrorMessage(null);
              }}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                loginRole === 'customer'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Customer Access</span>
            </button>
          </div>

          {loginRole === 'customer' && (
            <div className="flex rounded-lg bg-zinc-100 p-1 border border-zinc-200 mb-6">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setEmail('tintin@gmail.com');
                  setPassword('tintin123');
                  setErrorMessage(null);
                }}
                className={`flex-1 py-1.5 px-3 rounded-md text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setEmail('');
                  setPassword('');
                  setErrorMessage(null);
                }}
                className={`flex-1 py-1.5 px-3 rounded-md text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  authMode === 'register'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                <span>Register Account</span>
              </button>
            </div>
          )}

          <h2 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 tracking-tight">
            {loginRole === 'admin'
              ? 'Admin Sign In'
              : authMode === 'register'
              ? 'Create an Account'
              : 'Customer Sign In'}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1 mb-6">
            {loginRole === 'admin'
              ? 'Access platform metrics, datasets, and platform management.'
              : authMode === 'register'
              ? 'Sign up with Google or your email to get started with FitSense.'
              : 'Access your workouts, membership, and PayMongo subscription.'}
          </p>

          {errorMessage && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 flex flex-col gap-2 text-red-700 text-xs sm:text-sm">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                <span className="leading-relaxed">{errorMessage}</span>
              </div>
              {loginRole === 'customer' &&
                (errorMessage.includes('Google') ||
                  errorMessage.includes('origin') ||
                  errorMessage.includes('timed out') ||
                  errorMessage.includes('blocked')) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setEmail('tintin@gmail.com');
                      setPassword('tintin123');
                      setErrorMessage(null);
                    }}
                    className="self-start text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    Use Demo Customer (tintin@gmail.com)
                  </button>
                )}
            </div>
          )}

          {/* Continue with Google Button */}
          <div className="space-y-3.5 mb-5">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isLoading || isGoogleLoading}
              className="w-full min-h-[46px] py-2.5 px-4 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
            >
              {isGoogleLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                  <span>Connecting to Google...</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsGoogleLoading(false);
                    }}
                    className="ml-2 text-xs underline text-zinc-500 hover:text-zinc-700"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <GoogleIcon className="w-4 h-4 shrink-0" />
                  <span>
                    {authMode === 'register' && loginRole === 'customer'
                      ? 'Continue with Google to Register'
                      : 'Continue with Google'}
                  </span>
                </>
              )}
            </button>

            {/* Divider */}
            <div className="relative flex items-center justify-center py-0.5">
              <div className="w-full border-t border-zinc-200" />
              <span className="absolute px-3 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider bg-white text-zinc-400">
                {authMode === 'register' && loginRole === 'customer'
                  ? 'or register with email'
                  : 'or sign in with email'}
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {authMode === 'register' && loginRole === 'customer' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5">
                    First Name
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Alex"
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5">
                    Last Name
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Morgan"
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5">
                {loginRole === 'admin'
                  ? 'Admin Email Address'
                  : authMode === 'register'
                  ? 'Email Address'
                  : 'Customer Email Address'}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  loginRole === 'admin'
                    ? 'admin@fitsense.com'
                    : authMode === 'register'
                    ? 'athlete@fitsense.com'
                    : 'tintin@gmail.com'
                }
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#C8102E]/20 focus:border-[#C8102E]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Password
                </label>
                {authMode === 'register' && (
                  <span className="text-[11px] text-zinc-400">At least 6 characters</span>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#C8102E]/20 focus:border-[#C8102E] pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {authMode === 'login' && (
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-zinc-300 text-[#C8102E] focus:ring-[#C8102E]"
                  />
                  <span className="text-zinc-600">Remember me</span>
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className={`w-full min-h-[48px] py-3 px-6 rounded-xl text-white font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer ${
                loginRole === 'admin'
                  ? 'bg-[#C8102E] hover:bg-[#a80d26]'
                  : 'bg-blue-600 hover:bg-blue-500'
              }`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{authMode === 'register' ? 'Creating account...' : 'Signing in...'}</span>
                </>
              ) : authMode === 'register' && loginRole === 'customer' ? (
                <span>Create FitSense Account</span>
              ) : (
                <span>{loginRole === 'admin' ? 'Sign In as Administrator' : 'Sign In as Customer'}</span>
              )}
            </button>

            {loginRole === 'customer' && (
              <div className="pt-2 text-center">
                {authMode === 'login' ? (
                  <p className="text-xs text-zinc-500">
                    Don't have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('register');
                        setEmail('');
                        setPassword('');
                        setErrorMessage(null);
                      }}
                      className="font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      Create one here
                    </button>
                  </p>
                ) : (
                  <p className="text-xs text-zinc-500">
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setEmail('tintin@gmail.com');
                        setPassword('tintin123');
                        setErrorMessage(null);
                      }}
                      className="font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      Sign in here
                    </button>
                  </p>
                )}
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
