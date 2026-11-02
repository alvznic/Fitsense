import React, { useState } from 'react';
import axios from 'axios';
import { Eye, EyeOff, Loader2, AlertCircle, ArrowLeft } from 'lucide-react';
import heroImage from '../assets/login-hero.png';
import logoImage from '../assets/logo-fitsense-light.png';

interface LoginProps {
  onLoginSuccess: (user: any, token: string) => void;
  onBack?: () => void;
}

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

    const cleanEmail = email.trim();

    // Deduplicate target URLs (prioritize live server over local)
    const baseUrls = Array.from(new Set([
      import.meta.env.VITE_API_URL,
      'https://fit-sense-mobile-app-vsvn.onrender.com',
      'http://localhost:3000',
    ])).filter(Boolean) as string[];

    let loggedIn = false;
    let lastErrorMsg = 'Incorrect email or password.';

    for (const baseUrl of baseUrls) {
      try {
        const response = await axios.post(
          `${baseUrl}/auth/admin/login`,
          { email: cleanEmail, password },
          { timeout: 45000, headers: { 'Content-Type': 'application/json', 'Bypass-Tunnel-Reminder': 'true' } }
        );
        if (response.data?.access_token) {
          loggedIn = true;
          if (rememberMe) {
            localStorage.setItem('fitsense_admin_token', response.data.access_token);
            localStorage.setItem('fitsense_admin_user', JSON.stringify(response.data.user));
          }
          onLoginSuccess(response.data.user, response.data.access_token);
          break;
        }
      } catch (err: any) {
        if (err.response?.data?.message) {
          lastErrorMsg = Array.isArray(err.response.data.message)
            ? err.response.data.message.join(', ')
            : err.response.data.message;
        }

        // If route was 404, check /auth/login fallback
        if (err.response?.status === 404) {
          try {
            const fallbackRes = await axios.post(
              `${baseUrl}/auth/login`,
              { email: cleanEmail, password },
              { timeout: 45000, headers: { 'Content-Type': 'application/json', 'Bypass-Tunnel-Reminder': 'true' } }
            );
            if (fallbackRes.data?.access_token) {
              loggedIn = true;
              if (rememberMe) {
                localStorage.setItem('fitsense_admin_token', fallbackRes.data.access_token);
                localStorage.setItem('fitsense_admin_user', JSON.stringify(fallbackRes.data.user));
              }
              onLoginSuccess(fallbackRes.data.user, fallbackRes.data.access_token);
              break;
            }
          } catch { /* continue */ }
        }
      }
    }

    if (!loggedIn) {
      setErrorMessage(lastErrorMsg || 'Could not connect to backend server. Make sure the backend is running.');
    }

    setIsLoading(false);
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

        {/* Slogan — bottom right */}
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
