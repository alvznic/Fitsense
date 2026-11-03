import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { Eye, EyeOff, Loader2, AlertCircle, X, ShieldCheck, Lock, Mail, ArrowLeft } from 'lucide-react';
import heroImage from '../assets/login-hero.png';
import logoImage from '../assets/logo-fitsense-light.png';
import logoDarkImage from '../assets/logo-fitsense.png';

interface LoginProps {
  onLoginSuccess: (user: any, token: string) => void;
  onBack?: () => void;
}

export interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: any, token: string) => void;
  isDark?: boolean;
}

interface AuthResult {
  success: boolean;
  user?: any;
  token?: string;
  errorMessage?: string;
}

async function authenticateAdminRequest(
  rawEmail: string,
  password: string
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
        try {
          localStorage.setItem('fitsense_admin_token', response.data.access_token);
          localStorage.setItem('fitsense_admin_user', JSON.stringify(response.data.user));
        } catch {
          // Ignore storage errors when restricted
        }
        return {
          success: true,
          user: response.data.user,
          token: response.data.access_token,
        };
      }
    } catch (err: any) {
      if (err.response?.data?.message) {
        lastErrorMsg = Array.isArray(err.response.data.message)
          ? err.response.data.message.join(', ')
          : err.response.data.message;
      }

      if (err.response?.status === 404 || err.response?.status === 401 || err.response?.status === 403) {
        try {
          const fallbackRes = await axios.post(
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
          if (fallbackRes.data?.access_token) {
            try {
              localStorage.setItem('fitsense_admin_token', fallbackRes.data.access_token);
              localStorage.setItem('fitsense_admin_user', JSON.stringify(fallbackRes.data.user));
            } catch {
              // Ignore storage errors when restricted
            }
            return {
              success: true,
              user: fallbackRes.data.user,
              token: fallbackRes.data.access_token,
            };
          }
        } catch {
          // Continue trying remaining candidate base URLs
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

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  isDark = true,
}) => {
  const [isVisible, setIsVisible] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);

  const modalRef = useRef<HTMLDivElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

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
    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const result = await authenticateAdminRequest(trimmedEmail, password);
    setIsLoading(false);

    if (result.success && result.token) {
      setIsVisible(false);
      onLoginSuccess(result.user, result.token);
    } else {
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
            aria-hidden="true"
          />
          <div className="relative z-10">
            <img src={logoImage} alt="FitSense" className="h-8 w-auto object-contain" />
          </div>
          <div className="relative z-10 space-y-3">
            <p className="text-2xl lg:text-[28px] font-light text-white leading-snug">
              Driven by <span className="text-[#EF4444] font-bold">Performance</span>.{' '}
              <span className="text-[#EF4444] font-bold">Perfected</span> by AI.
            </p>
            <p className="text-xs text-[#D4D4D8] leading-relaxed">
              Manage exercises, datasets, and platform analytics from one place.
            </p>
          </div>
        </aside>

        <div className="relative p-6 sm:p-8 md:p-10 md:flex md:flex-col md:justify-center">
          <div
            className="absolute top-0 left-6 right-6 h-0.5 rounded-full bg-gradient-to-r from-transparent via-[#C8102E] to-transparent md:hidden"
            aria-hidden="true"
          />
          <div className="flex items-start justify-between gap-4 mb-7">
            <div>
              <div className="flex items-center gap-2.5 mb-4">
                <img
                  src={isDark ? logoImage : logoDarkImage}
                  alt="FitSense"
                  className="h-7 w-auto object-contain md:hidden"
                />
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border ${
                    isDark
                      ? 'bg-[#C8102E]/15 text-[#F87171] border-[#C8102E]/35'
                      : 'bg-red-50 text-[#C8102E] border-red-200'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444] animate-pulse" />
                  <span>Admin Access</span>
                </span>
              </div>

              <h2
                id="admin-login-modal-title"
                className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
                  isDark ? 'text-white' : 'text-[#0F172A]'
                }`}
              >
                Admin Sign In
              </h2>
              <p
                id="admin-login-modal-desc"
                className={`text-xs sm:text-sm mt-1 leading-relaxed ${
                  isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
                }`}
              >
                Sign in with your administrator account to manage exercises, datasets, and platform analytics.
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

          {errorMessage && (
            <div
              role="alert"
              aria-live="assertive"
              className={`mb-5 p-3.5 rounded-xl border flex items-start gap-2.5 text-xs sm:text-sm ${
                isDark
                  ? 'bg-[#C8102E]/15 border-[#EF4444]/40 text-[#FCA5A5]'
                  : 'bg-red-50 border-red-200 text-[#991B1B]'
              }`}
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#EF4444]" />
              <span>{errorMessage}</span>
            </div>
          )}

          {recoveryNotice && (
            <div
              role="status"
              className={`mb-5 p-3.5 rounded-xl border text-xs sm:text-sm ${
                isDark
                  ? 'bg-white/[0.05] border-white/15 text-[#D4D4D8]'
                  : 'bg-slate-100 border-slate-300 text-[#334155]'
              }`}
            >
              {recoveryNotice}
            </div>
          )}

                    {/* Quick Demo Test Accounts */}
          <div className="mb-4 p-3 rounded-2xl bg-white/[0.04] border border-white/10">
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-2">
              Quick Test Accounts:
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail('tintin@gmail.com');
                  setPassword('tintin123');
                  if (errorMessage) setErrorMessage(null);
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Kristine Hilario (Customer)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@fitsense.com');
                  setPassword('admin123');
                  if (errorMessage) setErrorMessage(null);
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-500/15 text-red-400 hover:bg-red-500/25 border border-red-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Admin</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="admin-modal-email"
                className={`block text-xs font-bold uppercase tracking-wider mb-1.5 ${
                  isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                }`}
              >
                Email Address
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
                  placeholder="admin@fitsense.com"
                  className={`w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 focus:ring-[#C8102E]/40 ${
                    isDark
                      ? 'bg-[#161621] border-white/15 text-white placeholder-[#71717A] focus:border-[#EF4444] focus:bg-[#1A1A26]'
                      : 'bg-slate-50 border-slate-300 text-[#0F172A] placeholder-slate-400 focus:border-[#C8102E] focus:bg-white'
                  }`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-modal-password"
                className={`block text-xs font-bold uppercase tracking-wider mb-1.5 ${
                  isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                }`}
              >
                Password
              </label>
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
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Enter your password"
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
                  aria-pressed={showPassword}
                  className={`w-9 h-9 rounded-lg absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] ${
                    isDark
                      ? 'text-[#A1A1AA] hover:text-white hover:bg-white/10'
                      : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-200/70'
                  }`}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none min-h-[36px]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-zinc-400 accent-[#C8102E] cursor-pointer"
                />
                <span
                  className={`text-xs sm:text-sm font-medium ${
                    isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                  }`}
                >
                  Remember me
                </span>
              </label>

              <button
                type="button"
                onClick={() =>
                  setRecoveryNotice(
                    'For administrator credential recovery, please contact your FitSense system administrator.'
                  )
                }
                className={`min-h-[36px] px-1 text-xs sm:text-sm font-semibold transition-colors cursor-pointer rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] ${
                  isDark
                    ? 'text-[#F87171] hover:text-white'
                    : 'text-[#C8102E] hover:text-[#0F172A]'
                }`}
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-[48px] mt-2 py-3 px-6 rounded-xl bg-[#C8102E] hover:bg-[#a80d26] active:scale-[0.99] text-white font-bold text-sm tracking-wide shadow-[0_10px_25px_-8px_rgba(200,16,46,0.6),inset_0_1px_0_0_rgba(255,255,255,0.25)] transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export const Login: React.FC<LoginProps> = ({ onLoginSuccess, onBack }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const result = await authenticateAdminRequest(email, password);
    setIsLoading(false);

    if (result.success && result.token) {
      onLoginSuccess(result.user, result.token);
    } else {
      setErrorMessage(result.errorMessage || 'Incorrect email or password.');
    }
  };

  return (
    <div className="min-h-screen w-full flex bg-[#0D0D0D]" style={{ fontFamily: "'DM Sans', sans-serif" }}>

      {/* ── LEFT: Hero Image Panel ── */}
      <div className="relative hidden lg:flex lg:w-[58%] xl:w-[60%] flex-col p-10 lg:p-12 overflow-hidden">
        {/* Background hero photo */}
        <img
          src={heroImage}
          alt="FitSense Training"
          className="absolute inset-0 w-full h-full object-cover object-center brightness-[0.6] contrast-110"
        />

        {/* Gradient overlays */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/50 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-transparent pointer-events-none" />

        {/* Logo top-left */}
        <div className="relative z-10">
          <img
            src={logoImage}
            alt="FitSense"
            className="h-11 w-auto object-contain"
          />
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        <div className="relative z-10 text-right">
          <p className="text-3xl lg:text-4xl xl:text-5xl font-light text-white leading-snug drop-shadow-lg">
            Driven by <span className="text-[#C8102E] font-bold">Performance</span>.
          </p>
          <p className="text-3xl lg:text-4xl xl:text-5xl font-light text-white leading-snug mt-1 drop-shadow-lg">
            <span className="text-[#C8102E] font-bold">Perfected</span> by AI.
          </p>
        </div>
      </div>

      {/* ── RIGHT: Form Panel ── */}
      <div className="w-full lg:w-[42%] xl:w-[40%] min-h-screen bg-white flex items-center justify-center px-5 py-10 sm:px-12 lg:px-16">
        <div className="w-full max-w-[400px]">

          {/* Back button */}
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 mb-6 text-sm font-medium text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer group"
            >
              <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
              <span>Back to Home</span>
            </button>
          )}

          {/* Mobile Logo Brand */}
          <div className="lg:hidden flex flex-col items-center justify-center mb-7">
            <div className="px-4 py-2.5 rounded-2xl bg-[#111827] shadow-md mb-2 flex items-center justify-center">
              <img src={logoImage} alt="FitSense" className="h-7 w-auto object-contain" />
            </div>
            <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest">
              Admin & Dataset Studio
            </span>
          </div>

          {/* Title */}
          <div className="mb-7 sm:mb-8 text-center">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] tracking-tight mb-1.5">
              Log in
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 font-normal">
              Please enter your details to sign in
            </p>
          </div>

          {/* Error */}
          {errorMessage && (
            <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-600 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

                    {/* Quick Demo Test Accounts */}
          <div className="mb-4 p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200">
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-2">
              Quick Test Accounts:
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail('tintin@gmail.com');
                  setPassword('tintin123');
                  if (errorMessage) setErrorMessage(null);
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Kristine Hilario (Customer)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@fitsense.com');
                  setPassword('admin123');
                  if (errorMessage) setErrorMessage(null);
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Admin</span>
              </button>
            </div>
          </div>

                    {/* Quick Demo Test Accounts */}
          <div className="mb-4 p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200">
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-2">
              Quick Test Accounts:
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail('tintin@gmail.com');
                  setPassword('tintin123');
                  if (errorMessage) setErrorMessage(null);
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Kristine Hilario (Customer)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@fitsense.com');
                  setPassword('admin123');
                  if (errorMessage) setErrorMessage(null);
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Admin</span>
              </button>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1.5">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                className="w-full px-4 py-3 rounded-lg bg-[#F9FAFB] border border-zinc-200 text-zinc-900 placeholder-zinc-400 text-sm focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 focus:bg-white transition-all"
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full px-4 py-3 pr-11 rounded-lg bg-[#F9FAFB] border border-zinc-200 text-zinc-900 placeholder-zinc-400 text-sm focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 focus:bg-white transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 transition-colors cursor-pointer p-0.5"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Remember me / Forgot */}
            <div className="flex items-center justify-between pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-zinc-300 bg-white accent-[#8B0000] cursor-pointer"
                />
                <span className="text-sm text-zinc-600">Remember me</span>
              </label>
              <a
                href="#forgot"
                onClick={(e) => {
                  e.preventDefault();
                  alert('For admin credentials recovery, please contact system support.');
                }}
                className="text-sm font-semibold text-zinc-800 hover:text-[#8B0000] transition-colors"
              >
                Forgot password?
              </a>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3.5 px-6 rounded-lg bg-[#8B0000] hover:bg-[#a00000] active:scale-[0.99] text-white font-semibold text-sm tracking-wide shadow-lg hover:shadow-[#8B0000]/40 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isLoading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /><span>Logging in...</span></>
              ) : (
                <span>Login</span>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
