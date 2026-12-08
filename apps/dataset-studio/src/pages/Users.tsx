import React, { useState, useEffect } from 'react';
import {
  Search,
  Filter,
  X,
  Dumbbell,
  Calendar,
  RefreshCw,
  AlertCircle,
  Edit2,
  Trash2,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  Target,
  ShieldAlert,
  Flame,
  HeartPulse,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Activity,
  CreditCard,
  Sparkles,
  Clock,
} from 'lucide-react';
import { cn } from '../utils/cn';
import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'https://fit-sense-mobile-app-vsvn.onrender.com';

export interface User {
  id: number;
  name: string;
  firstName?: string;
  lastName?: string;
  email: string;
  gender: string;
  age: number | string;
  weight?: number | null;
  weightUnit?: string | null;
  height?: number | null;
  somatotype?: string | null;
  postureAssessment?: string | null;
  latestScan?: {
    postureScore?: number | null;
    scannedAt?: string | null;
    somatotype?: string | null;
    shoulderStatus?: string | null;
    vTaperRatio?: number | null;
    armSymmetryScore?: number | null;
  } | null;
  goal: string;
  fitnessLevel: string;
  fitnessLevelNum?: number;
  commitmentDays?: number | null;
  equipment?: string[];
  availableDays?: string[];
  injuries?: string[];
  workoutDuration?: string | null;
  targetAreas?: string[];
  environment?: string | null;
  dislikes?: string[];
  pacing?: string | null;
  registered: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  provider: string;
  sessionCount: number;
  status: 'Active' | 'Inactive';
  subscriptionTier?: string;
  subscriptionStatus?: string;
  isSubscribed?: boolean;
  trialStartDate?: string | null;
  trialEndDate?: string | null;
  subscriptionStartDate?: string | null;
  subscriptionEndDate?: string | null;
}

function calculateBMI(heightCm?: number | null, weightKg?: number | null, weightUnit?: string | null) {
  if (!heightCm || !weightKg || heightCm <= 0 || weightKg <= 0) return null;
  let weightInKg = weightKg;
  if (weightUnit?.toLowerCase() === 'lbs') {
    weightInKg = weightKg * 0.453592;
  }
  const heightM = heightCm / 100;
  const bmi = weightInKg / (heightM * heightM);
  if (isNaN(bmi) || !isFinite(bmi)) return null;
  const formatted = bmi.toFixed(1);
  let category = 'Normal';
  let color = 'text-emerald-700 bg-emerald-50 border-emerald-200';
  if (bmi < 18.5) {
    category = 'Underweight';
    color = 'text-amber-700 bg-amber-50 border-amber-200';
  } else if (bmi >= 25 && bmi < 30) {
    category = 'Overweight';
    color = 'text-amber-700 bg-amber-50 border-amber-200';
  } else if (bmi >= 30) {
    category = 'Obese';
    color = 'text-rose-700 bg-rose-50 border-rose-200';
  }
  return { value: formatted, category, color };
}

function getBodyTypeInfo(
  heightCm?: number | null,
  weightKg?: number | null,
  weightUnit?: string | null,
  somatotype?: string | null,
  latestScan?: User['latestScan']
) {
  const scannedSoma = (somatotype || latestScan?.somatotype || '').trim();
  if (scannedSoma) {
    const lower = scannedSoma.toLowerCase();
    const scanDetails: string[] = [];
    if (latestScan?.shoulderStatus) scanDetails.push(`Alignment: ${latestScan.shoulderStatus}`);
    if (latestScan?.vTaperRatio != null) scanDetails.push(`V-Taper: ${latestScan.vTaperRatio}`);
    if (latestScan?.armSymmetryScore != null) scanDetails.push(`Symmetry: ${latestScan.armSymmetryScore}%`);
    if (latestScan?.postureScore != null) scanDetails.push(`Score: ${latestScan.postureScore}/100`);

    if (lower.includes('ecto')) {
      return {
        type: scannedSoma.includes('(') ? scannedSoma : 'Ectomorph (Lean / Fast Metabolism)',
        category: latestScan ? 'AI Biometric Scan · Lean / Fast Metabolism' : 'Lean / Fast Metabolism',
        desc:
          scanDetails.length > 0
            ? `${scanDetails.join(' · ')}. Naturally slender frame with fast metabolic rate.`
            : 'Naturally slender frame with fast metabolic rate. Responds best to hypertrophy training with high caloric density.',
        badgeColor: 'text-amber-700 bg-amber-50 border-amber-200',
      };
    }
    if (lower.includes('endo-meso') || (lower.includes('endo') && lower.includes('meso'))) {
      return {
        type: scannedSoma,
        category: latestScan ? 'AI Biometric Scan · Solid / High Strength Density' : 'Solid / High Strength Density',
        desc:
          scanDetails.length > 0
            ? `${scanDetails.join(' · ')}. Naturally powerful frame with higher strength density.`
            : 'Naturally powerful frame with higher bone and muscle mass density. Benefits from balanced strength and cardiovascular conditioning.',
        badgeColor: 'text-blue-700 bg-blue-50 border-blue-200',
      };
    }
    if (lower.includes('endo')) {
      return {
        type: scannedSoma.includes('(') ? scannedSoma : 'Endomorph (Solid / Strength-Oriented)',
        category: latestScan ? 'AI Biometric Scan · Solid / Strength-Oriented' : 'Solid / Strength-Oriented',
        desc:
          scanDetails.length > 0
            ? `${scanDetails.join(' · ')}. Solid strength-oriented frame calibrated from the latest AI body scan.`
            : 'Substantial mass frame. Training emphasizes sustained cardiovascular volume, joint-friendly mechanics, and metabolic conditioning.',
        badgeColor: 'text-rose-700 bg-rose-50 border-rose-200',
      };
    }
    if (lower.includes('meso')) {
      return {
        type: scannedSoma.includes('(') ? scannedSoma : 'Mesomorph (Athletic / V-Taper)',
        category: latestScan ? 'AI Biometric Scan · Athletic / Balanced Frame' : 'Athletic / Balanced Frame',
        desc:
          scanDetails.length > 0
            ? `${scanDetails.join(' · ')}. Balanced athletic frame calibrated from the latest AI body scan.`
            : 'Balanced muscle-to-fat distribution and solid frame density. Highly responsive to strength hypertrophy and athletic conditioning.',
        badgeColor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
      };
    }
    return {
      type: scannedSoma,
      category: latestScan ? 'AI Biometric Scan' : 'Recorded Somatotype',
      desc:
        scanDetails.length > 0
          ? scanDetails.join(' · ')
          : 'Body type synced from the athlete profile and biometric scan.',
      badgeColor: 'text-zinc-700 bg-zinc-100 border-zinc-200',
    };
  }

  const bmiInfo = calculateBMI(heightCm, weightKg, weightUnit);
  if (!bmiInfo) {
    return {
      type: 'Unspecified Body Type',
      category: 'Pending Biometrics',
      desc: 'Height and weight have not been recorded yet.',
      badgeColor: 'text-zinc-600 bg-zinc-100 border-zinc-200',
    };
  }
  const bmi = parseFloat(bmiInfo.value);
  if (bmi < 18.5) {
    return {
      type: 'Ectomorph Build',
      category: 'Estimated from BMI · Lean / Fast Metabolism',
      desc: 'Naturally slender frame with fast metabolic rate. Responds best to hypertrophy training with high caloric density.',
      badgeColor: 'text-amber-700 bg-amber-50 border-amber-200',
    };
  } else if (bmi >= 18.5 && bmi < 25) {
    return {
      type: 'Mesomorph Build',
      category: 'Estimated from BMI · Athletic / Balanced Frame',
      desc: 'Balanced muscle-to-fat distribution and solid frame density. Highly responsive to strength hypertrophy and athletic conditioning.',
      badgeColor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    };
  } else if (bmi >= 25 && bmi < 30) {
    return {
      type: 'Endo-Mesomorph Build',
      category: 'Estimated from BMI · Solid / High Strength Density',
      desc: 'Naturally powerful frame with higher bone and muscle mass density. Benefits from balanced strength and cardiovascular conditioning.',
      badgeColor: 'text-blue-700 bg-blue-50 border-blue-200',
    };
  } else {
    return {
      type: 'Endomorph Build',
      category: 'Estimated from BMI · High Mass Density',
      desc: 'Substantial mass frame. Training emphasizes sustained cardiovascular volume, joint-friendly mechanics, and metabolic conditioning.',
      badgeColor: 'text-rose-700 bg-rose-50 border-rose-200',
    };
  }
}

const SectionCard: React.FC<{ icon: React.ReactNode; title: string; children: React.ReactNode }> = ({
  icon,
  title,
  children,
}) => (
  <div className="bg-white rounded-2xl border border-zinc-200 p-4">
    <div className="flex items-center gap-2.5 mb-3">
      <div className="h-7 w-7 shrink-0 rounded-lg bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center">
        {icon}
      </div>
      <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-600">{title}</h4>
    </div>
    {children}
  </div>
);

const DetailRow: React.FC<{ label: string; value: React.ReactNode; mono?: boolean }> = ({ label, value, mono }) => (
  <div className="flex items-center justify-between gap-4 py-2 border-b border-zinc-100 last:border-0 text-xs">
    <span className="text-zinc-500 font-medium whitespace-nowrap">{label}</span>
    <span className={cn('font-semibold text-zinc-900 text-right truncate', mono && 'font-mono')} title={typeof value === 'string' ? value : undefined}>
      {value}
    </span>
  </div>
);


const ALL_WEEKDAYS = [
  { full: 'Monday', short: 'MON' },
  { full: 'Tuesday', short: 'TUE' },
  { full: 'Wednesday', short: 'WED' },
  { full: 'Thursday', short: 'THU' },
  { full: 'Friday', short: 'FRI' },
  { full: 'Saturday', short: 'SAT' },
  { full: 'Sunday', short: 'SUN' },
];

export const Users: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  // Modals & Action States
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Edit Form Fields (Basic Account Credentials only: Name, Email, Password)
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const res = await axios.get(`${BACKEND_URL}/admin/users`, {
        headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
        timeout: 45000,
      });
      let localSubs: Record<string, any> = {};
      try {
        localSubs = JSON.parse(localStorage.getItem('fitsense_user_subscriptions') || '{}');
      } catch {}

      const mergedUsers = (res.data || []).map((u: User) => {
        const emailKey = u.email?.toLowerCase();
        const idKey = String(u.id);
        const subRecord = (emailKey && localSubs[emailKey]) || localSubs[idKey];
        if (subRecord) {
          return {
            ...u,
            subscriptionTier: subRecord.subscriptionTier || u.subscriptionTier,
            subscriptionStatus: subRecord.subscriptionStatus || u.subscriptionStatus,
            isSubscribed: Boolean(subRecord.isSubscribed),
            subscriptionStartDate: subRecord.subscriptionStartDate || u.subscriptionStartDate,
            subscriptionEndDate: subRecord.subscriptionEndDate || u.subscriptionEndDate,
          };
        }
        return u;
      });

      setUsers(mergedUsers);
      if (selectedUser) {
        const refreshed = mergedUsers.find((u: User) => u.id === selectedUser.id);
        if (refreshed) setSelectedUser(refreshed);
      }
    } catch (err: any) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError('Authentication expired or unauthorized. Please log out and log in again.');
      } else {
        const msg = err.response?.data?.message || err.message || 'Failed to load users';
        setError(Array.isArray(msg) ? msg.join(', ') : msg);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  // Clear toast automatically
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const handleRelogin = () => {
    localStorage.removeItem('fitsense_admin_token');
    localStorage.removeItem('fitsense_admin_user');
    window.location.reload();
  };

  // Open Edit Credentials Modal (name, email, password only)
  const openEditModal = (user: User, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    let fName = user.firstName || '';
    let lName = user.lastName || '';
    if (!fName && !lName && user.name) {
      const parts = user.name.split(' ');
      fName = parts[0] || '';
      lName = parts.slice(1).join(' ') || '';
    }

    setEditingUser(user);
    setEditFirstName(fName);
    setEditLastName(lName);
    setEditEmail(user.email || '');
    setEditPassword('');
    setShowPassword(false);
    setActionError(null);
  };

  // Submit Edit with only basic account credentials
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    setActionLoading(true);
    setActionError(null);

    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const payload: any = {
        firstName: editFirstName.trim(),
        lastName: editLastName.trim(),
        email: editEmail.trim(),
      };

      if (editPassword.trim()) {
        if (editPassword.trim().length < 6) {
          setActionError('Password must be at least 6 characters long.');
          setActionLoading(false);
          return;
        }
        payload.password = editPassword.trim();
      }

      const res = await axios.patch(
        `${BACKEND_URL}/admin/users/${editingUser.id}`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Bypass-Tunnel-Reminder': 'true',
            'Content-Type': 'application/json',
          },
          timeout: 45000,
        }
      );

      const updated = res.data;
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
      if (selectedUser?.id === updated.id) {
        setSelectedUser((prev) => (prev ? { ...prev, ...updated } : null));
      }

      setEditingUser(null);
      setToastMessage(`Account credentials for "${updated.name}" updated successfully!`);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to update user account';
      setActionError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setActionLoading(false);
    }
  };

  // Open Delete Modal
  const openDeleteModal = (user: User, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDeletingUser(user);
    setActionError(null);
  };

  // Confirm Delete
  const handleConfirmDelete = async () => {
    if (!deletingUser) return;

    setActionLoading(true);
    setActionError(null);

    try {
      const token = localStorage.getItem('fitsense_admin_token');
      await axios.delete(`${BACKEND_URL}/admin/users/${deletingUser.id}`, {
        headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
        timeout: 45000,
      });

      const deletedName = deletingUser.name;
      setUsers((prev) => prev.filter((u) => u.id !== deletingUser.id));
      if (selectedUser?.id === deletingUser.id) {
        setSelectedUser(null);
      }

      setDeletingUser(null);
      setToastMessage(`User "${deletedName}" has been deleted.`);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to delete user account';
      setActionError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setActionLoading(false);
    }
  };

  const filtered = users.filter((u) => {
    const matchSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.goal && u.goal.toLowerCase().includes(search.toLowerCase()));
    const matchStatus = filterStatus === 'All' || u.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const selectedBMI = selectedUser
    ? calculateBMI(selectedUser.height, selectedUser.weight, selectedUser.weightUnit)
    : null;

  const selectedBodyType = selectedUser
    ? getBodyTypeInfo(
        selectedUser.height,
        selectedUser.weight,
        selectedUser.weightUnit,
        selectedUser.somatotype,
        selectedUser.latestScan
      )
    : null;

  return (
    <div className="p-4 sm:p-6 lg:p-8 relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 bg-zinc-900 text-white rounded-xl shadow-2xl border border-zinc-700 animate-in slide-in-from-bottom-5 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span className="text-sm font-medium">{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="ml-2 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Users</h1>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-[#8B0000]/10 text-[#8B0000] border border-[#8B0000]/20 shadow-xs">
              {filtered.length} Users
            </span>
          </div>
          <p className="text-sm text-zinc-500 mt-1">
            Registered user accounts directory. Click View on any user to inspect their full profile, body type, and fitness data.
          </p>
        </div>
        <button
          onClick={fetchUsers}
          disabled={loading}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-700 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 transition-all cursor-pointer disabled:opacity-50 shadow-sm"
        >
          <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
          Refresh
        </button>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="mb-5 flex items-center justify-between gap-3 px-4 py-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-3">
            {error.includes('expired') || error.includes('unauthorized') ? (
              <button
                onClick={handleRelogin}
                className="font-semibold underline text-red-700 hover:text-red-900 cursor-pointer"
              >
                Log In Again
              </button>
            ) : null}
            <button
              onClick={fetchUsers}
              className="font-semibold underline text-red-600 cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
        {[
          { label: 'Total Users', value: users.length, tone: 'from-[#8B0000] to-[#5c0000] text-white', sub: 'text-white/70', icon: <ShieldCheck className="w-5 h-5" /> },
          { label: 'Active', value: users.filter((u) => u.status === 'Active').length, tone: 'from-emerald-500 to-emerald-700 text-white', sub: 'text-white/75', icon: <Activity className="w-5 h-5" /> },
          { label: 'Inactive', value: users.filter((u) => u.status !== 'Active').length, tone: 'from-amber-400 to-orange-500 text-white', sub: 'text-white/80', icon: <AlertCircle className="w-5 h-5" /> },
        ].map((c) => (
          <div key={c.label} className={cn('rounded-2xl bg-gradient-to-br px-5 py-4 shadow-md flex items-center justify-between', c.tone)}>
            <div>
              <p className={cn('text-[11px] font-bold uppercase tracking-wider', c.sub)}>{c.label}</p>
              <p className="text-3xl font-black leading-tight">{c.value}</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-white/20 flex items-center justify-center">{c.icon}</div>
          </div>
        ))}
      </div>

      {/* Table Panel */}
      <div className="w-full">
        {/* Filters */}
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-4 mb-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <input
              type="text"
              placeholder="Search by user name or email address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm border border-zinc-200 rounded-lg bg-zinc-50 text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="w-4 h-4 text-zinc-400" />
            {(['All', 'Active', 'Inactive'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                  filterStatus === s
                    ? 'bg-[#8B0000] text-white'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Clean User Credentials Table */}
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
                <tr>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Email Address</th>
                  <th className="px-4 py-3.5">Provider</th>
                  <th className="px-4 py-3.5">Account Status</th>
                  <th className="px-4 py-3.5">Subscription</th>
                  <th className="px-4 py-3.5">Registered</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={7} className="text-center py-16">
                      <div className="flex flex-col items-center gap-2 text-zinc-400">
                        <RefreshCw className="w-6 h-6 animate-spin" />
                        <span className="text-sm">Loading users...</span>
                      </div>
                    </td>
                  </tr>
                )}
                {!loading &&
                  filtered.map((user) => {
                    return (
                      <tr
                        key={user.id}
                        className={cn(
                          'border-b border-zinc-100 last:border-0 hover:bg-[#8B0000]/[0.04] transition-colors cursor-pointer group',
                          selectedUser?.id === user.id && 'bg-[#8B0000]/5'
                        )}
                        onClick={() => setSelectedUser(user)}
                      >
                        {/* User Name & Initial */}
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 aspect-square rounded-xl bg-gradient-to-br from-[#b30000] to-[#5c0000] text-white flex items-center justify-center text-sm font-bold uppercase flex-shrink-0 shadow-md shadow-[#8B0000]/25">
                              {user.name[0] || 'U'}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-zinc-900 group-hover:text-[#8B0000] transition-colors truncate">
                                {user.name}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Email Address */}
                        <td className="px-5 py-3.5 text-xs text-zinc-600 font-medium">
                          <div className="flex items-center gap-1.5 font-mono">
                            <Mail className="w-3.5 h-3.5 text-zinc-400 flex-shrink-0" />
                            <span className="truncate max-w-[260px]">{user.email}</span>
                          </div>
                        </td>

                        {/* Sign-in Provider */}
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider">
                            {user.provider || 'LOCAL'}
                          </span>
                        </td>

                        {/* Account Status */}
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-flex items-center gap-1.5',
                              user.status === 'Active'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            )}
                          >
                            <span
                              className={cn(
                                'w-1.5 h-1.5 rounded-full',
                                user.status === 'Active' ? 'bg-emerald-500' : 'bg-amber-500'
                              )}
                            />
                            {user.status}
                          </span>
                        </td>

                        {/* Subscription Tier */}
                        <td className="px-4 py-3.5">
                          {user.subscriptionTier === 'YEARLY' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <Sparkles className="w-3 h-3 text-emerald-500" />
                              Yearly (₱2,388)
                            </span>
                          ) : user.subscriptionTier === 'MONTHLY' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                              <CreditCard className="w-3 h-3 text-blue-500" />
                              Monthly (₱299)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600 border border-zinc-200">
                              <Clock className="w-3 h-3 text-zinc-400" />
                              14d Free Trial
                            </span>
                          )}
                        </td>

                        {/* Registered Date */}
                        <td className="px-4 py-3.5 text-xs text-zinc-500">
                          {user.registered}
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => setSelectedUser(user)}
                              title="View complete user details"
                              className="px-2.5 py-1.5 rounded-lg text-zinc-600 bg-zinc-50/80 hover:bg-zinc-100 hover:text-zinc-900 transition-colors border border-zinc-200 cursor-pointer shadow-2xs flex items-center gap-1 font-semibold text-xs"
                            >
                              <Eye className="w-3.5 h-3.5 text-zinc-500" />
                              <span>View</span>
                            </button>
                            <button
                              onClick={(e) => openEditModal(user, e)}
                              title="Edit account credentials"
                              className="px-2.5 py-1.5 rounded-lg text-blue-700 bg-blue-50/80 hover:bg-blue-100 transition-colors border border-blue-200 cursor-pointer shadow-2xs flex items-center gap-1 font-semibold text-xs"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={(e) => openDeleteModal(user, e)}
                              title="Delete user account"
                              className="p-1.5 rounded-lg text-red-600 bg-red-50 hover:bg-red-100 transition-colors border border-red-200 cursor-pointer shadow-2xs"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                {!loading && filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-zinc-400 text-sm">
                      {users.length === 0
                        ? 'No users registered yet.'
                        : 'No users match your search.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── COMPLETE USER INFORMATION MODAL (Triggered on "View") ── */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 p-4 bg-black/60 backdrop-blur-sm flex items-center justify-center animate-in fade-in duration-150 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedUser(null);
          }}
        >
          <div className="bg-zinc-50 rounded-3xl shadow-2xl border border-zinc-200 overflow-hidden w-full max-w-3xl max-h-[90vh] flex flex-col my-8 animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="relative flex-shrink-0 overflow-hidden bg-gradient-to-br from-[#9b0000] via-[#7a0000] to-[#430000] px-7 pt-7 pb-16 text-white">
              <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
              <div className="pointer-events-none absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-black/20 blur-2xl" />
              <button
                onClick={() => setSelectedUser(null)}
                className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="relative flex items-center gap-5">
                <div className="h-[72px] w-[72px] aspect-square shrink-0 rounded-2xl bg-gradient-to-br from-white/30 to-white/5 border border-white/30 shadow-lg shadow-black/20 backdrop-blur-md flex items-center justify-center text-[34px] leading-none font-black uppercase">
                  {(selectedUser.name[0] || 'U').toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-2xl font-bold leading-tight tracking-tight truncate">{selectedUser.name}</h3>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm text-white/75 truncate">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{selectedUser.email}</span>
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-white/15 border border-white/25 uppercase tracking-wider">
                      {selectedUser.provider || 'LOCAL'}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider border',
                        selectedUser.status === 'Active'
                          ? 'bg-emerald-400/20 text-emerald-100 border-emerald-300/40'
                          : 'bg-white/10 text-white/70 border-white/20'
                      )}
                    >
                      <span
                        className={cn(
                          'w-1.5 h-1.5 rounded-full',
                          selectedUser.status === 'Active' ? 'bg-emerald-300' : 'bg-white/50'
                        )}
                      />
                      {selectedUser.status}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Scrollable body */}
            <div className="overflow-y-auto flex-1 px-6 pb-6 -mt-9 space-y-4">
              {/* Stat strip overlapping header */}
              <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Customer ID', value: `#${selectedUser.id}`, mono: true },
                  { label: 'Sessions', value: String(selectedUser.sessionCount ?? 0) },
                  {
                    label: 'BMI',
                    value: selectedBMI ? selectedBMI.value : '—',
                  },
                  { label: 'Registered', value: selectedUser.registered },
                ].map((s) => (
                  <div key={s.label} className="bg-white rounded-2xl border border-zinc-200 shadow-md shadow-zinc-900/5 px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">{s.label}</p>
                    <p className={cn('mt-0.5 text-base font-bold text-zinc-900 truncate', s.mono && 'font-mono')}>{s.value}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <SectionCard icon={<ShieldCheck className="w-4 h-4" />} title="Account">
                  <DetailRow label="Full name" value={selectedUser.name} />
                  <DetailRow label="Email" value={selectedUser.email} mono />
                  <DetailRow
                    label="Sign-in"
                    value={selectedUser.provider === 'GOOGLE' ? 'Google OAuth' : 'Email & Password'}
                  />
                  <DetailRow label="Workouts logged" value={`${selectedUser.sessionCount ?? 0} sessions`} />
                </SectionCard>

                <SectionCard icon={<Activity className="w-4 h-4" />} title="Personal & Body">
                  <DetailRow
                    label="Gender"
                    value={selectedUser.gender && selectedUser.gender !== '-' ? selectedUser.gender : 'Unspecified'}
                  />
                  <DetailRow
                    label="Age"
                    value={selectedUser.age && selectedUser.age !== '-' ? `${selectedUser.age} yrs` : 'Unspecified'}
                  />
                  <DetailRow label="Height" value={selectedUser.height ? `${selectedUser.height} cm` : '—'} />
                  <DetailRow
                    label="Weight"
                    value={selectedUser.weight ? `${selectedUser.weight} ${selectedUser.weightUnit || 'kg'}` : '—'}
                  />
                </SectionCard>
              </div>

              {/* Body type */}
              <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex items-center gap-3 sm:min-w-[14rem] sm:max-w-[18rem] shrink-0">
                  <div className="h-11 w-11 shrink-0 rounded-xl bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Body type</p>
                    <span className={cn('mt-1 inline-block text-xs font-bold px-2.5 py-0.5 rounded-md border leading-snug', selectedBodyType?.badgeColor)}>
                      {selectedBodyType?.type}
                    </span>
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    {selectedBMI && (
                      <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border', selectedBMI.color)}>
                        BMI {selectedBMI.value} · {selectedBMI.category}
                      </span>
                    )}
                    <span className="text-[11px] font-semibold text-zinc-500">{selectedBodyType?.category}</span>
                  </div>
                  <p className="text-xs text-zinc-500 leading-relaxed">{selectedBodyType?.desc}</p>
                </div>
              </div>

              <SectionCard icon={<Target className="w-4 h-4" />} title="Fitness Goals & Training">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
                  <DetailRow label="Primary goal" value={selectedUser.goal || 'General Health'} />
                  <DetailRow label="Experience" value={selectedUser.fitnessLevel} />
                  <DetailRow
                    label="Weekly commitment"
                    value={
                      selectedUser.commitmentDays
                        ? `${selectedUser.commitmentDays} days / week`
                        : selectedUser.availableDays?.length
                          ? `${selectedUser.availableDays.length} days / week`
                          : 'Not set'
                    }
                  />
                  <DetailRow label="Session length" value={selectedUser.workoutDuration || '30-45 mins (Default)'} />
                  <DetailRow label="Environment" value={selectedUser.environment || 'Home Gym'} />
                  {selectedUser.pacing && <DetailRow label="Pacing" value={selectedUser.pacing} />}
                </div>
              </SectionCard>

              <SectionCard icon={<Calendar className="w-4 h-4" />} title="Weekly Schedule">
                <div className="grid grid-cols-7 gap-1.5">
                  {ALL_WEEKDAYS.map((day) => {
                    const isAvailable = (selectedUser.availableDays || []).some(
                      (d) => d.toLowerCase() === day.full.toLowerCase()
                    );
                    return (
                      <div
                        key={day.full}
                        className={cn(
                          'py-2.5 rounded-xl text-center font-bold text-[10px] tracking-wide',
                          isAvailable
                            ? 'bg-[#8B0000] text-white shadow-sm shadow-[#8B0000]/30'
                            : 'bg-zinc-100 text-zinc-400'
                        )}
                        title={`${day.full}: ${isAvailable ? 'Training day' : 'Rest day'}`}
                      >
                        {day.short}
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-zinc-400 mt-2">
                  {(selectedUser.availableDays || []).length > 0
                    ? `${selectedUser.availableDays?.length} training days per week`
                    : 'No weekly days selected'}
                </p>
              </SectionCard>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <SectionCard icon={<Dumbbell className="w-4 h-4" />} title="Equipment">
                  {selectedUser.equipment && selectedUser.equipment.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedUser.equipment.map((eq, i) => (
                        <span key={i} className="px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-800 font-medium text-xs flex items-center gap-1">
                          <Check className="w-3 h-3 text-[#8B0000]" />
                          {eq}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-zinc-400">Bodyweight only</p>
                  )}
                </SectionCard>

                <SectionCard icon={<Flame className="w-4 h-4" />} title="Target Muscles">
                  {selectedUser.targetAreas && selectedUser.targetAreas.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedUser.targetAreas.map((area, i) => (
                        <span key={i} className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200/60 text-[#8B0000] font-semibold text-xs">
                          {area}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-zinc-400">Full body / balanced</p>
                  )}
                </SectionCard>
              </div>

              <SectionCard icon={<HeartPulse className="w-4 h-4" />} title="Health & Preferences">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 mb-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" /> Injuries
                    </p>
                    {selectedUser.injuries && selectedUser.injuries.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedUser.injuries.map((inj, i) => (
                          <span key={i} className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium">
                            {inj}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-400">None reported</p>
                    )}
                  </div>
                  <div>
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                      <AlertCircle className="w-3.5 h-3.5" /> Dislikes
                    </p>
                    {selectedUser.dislikes && selectedUser.dislikes.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedUser.dislikes.map((dis, i) => (
                          <span key={i} className="px-2.5 py-1 rounded-lg bg-zinc-200 text-zinc-700 text-[11px] font-medium">
                            {dis}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-400">None reported</p>
                    )}
                  </div>
                </div>
              </SectionCard>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-zinc-200 bg-white flex items-center justify-between gap-3 flex-shrink-0">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openEditModal(selectedUser)}
                  className="py-2 px-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit Credentials
                </button>
                <button
                  onClick={() => openDeleteModal(selectedUser)}
                  className="py-2 px-3.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 font-semibold text-xs flex items-center gap-1.5 border border-red-200 transition-all cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Account
                </button>
              </div>
              <button
                onClick={() => setSelectedUser(null)}
                className="py-2 px-4 rounded-xl border border-zinc-300 text-zinc-700 font-semibold text-xs hover:bg-zinc-100 transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── EDIT USER CREDENTIALS MODAL (Basic Account Credentials Only: Name, Email, Password) ── */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !actionLoading) setEditingUser(null);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-zinc-200 animate-in zoom-in-95 duration-150 my-8 flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 pb-4 border-b border-zinc-100 flex-shrink-0 bg-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center font-bold">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-zinc-900">Edit Account Credentials</h3>
                  <p className="text-xs text-zinc-500">
                    Update basic account login details for <span className="font-semibold text-zinc-700">{editingUser.name}</span>
                  </p>
                </div>
              </div>
              <button
                disabled={actionLoading}
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Body */}
            <div className="p-6 pt-4 flex-1">
              {/* Error Banner inside Modal */}
              {actionError && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{actionError}</span>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSaveEdit} className="space-y-4">
                {/* Name Fields */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">First Name</label>
                    <input
                      type="text"
                      required
                      value={editFirstName}
                      onChange={(e) => setEditFirstName(e.target.value)}
                      placeholder="First name"
                      className="w-full px-3.5 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 transition-all shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Last Name</label>
                    <input
                      type="text"
                      required
                      value={editLastName}
                      onChange={(e) => setEditLastName(e.target.value)}
                      placeholder="Last name"
                      className="w-full px-3.5 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 transition-all shadow-2xs"
                    />
                  </div>
                </div>

                {/* Email Address */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <input
                      type="email"
                      required
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      placeholder="athlete@example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 transition-all shadow-2xs"
                    />
                  </div>
                </div>

                {/* Password Field */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-zinc-700">Password</label>
                    <span className="text-[11px] text-zinc-400 font-medium">Leave blank to keep current</span>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={editPassword}
                      onChange={(e) => setEditPassword(e.target.value)}
                      placeholder="Enter new password (optional)"
                      className="w-full pl-10 pr-10 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 transition-all shadow-2xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 cursor-pointer p-1"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-1.5 leading-relaxed">
                    Enter at least 6 characters to reset or change the password. If left blank, the existing password is preserved.
                  </p>
                </div>

                {/* Account Summary Info */}
                <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200/70 text-xs text-zinc-600 space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-400 font-medium">Sign-in Provider</span>
                    <span className="font-semibold text-zinc-800 bg-white px-2 py-0.5 rounded border border-zinc-200 text-[10px]">
                      {editingUser.provider || 'LOCAL'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-400 font-medium">Athlete ID</span>
                    <span className="font-mono font-semibold text-zinc-700 text-[10px]">#{editingUser.id}</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-3 flex items-center justify-end gap-3 border-t border-zinc-100">
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => setEditingUser(null)}
                    className="py-2.5 px-4 rounded-xl border border-zinc-300 text-zinc-700 font-medium text-xs hover:bg-zinc-100 transition-all cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="py-2.5 px-5 rounded-xl bg-[#8B0000] hover:bg-[#a00000] text-white font-semibold text-xs tracking-wide shadow-md hover:shadow-red-900/20 transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
                  >
                    {actionLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving Credentials...</span>
                      </>
                    ) : (
                      <span>Save Credentials</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ── DELETE USER MODAL ── */}
      {deletingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget && !actionLoading) setDeletingUser(null);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-zinc-200 animate-in zoom-in-95 duration-150 text-center">
            {/* Warning Icon */}
            <div className="w-14 h-14 rounded-full bg-red-50 text-red-600 border border-red-100 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <h3 className="text-lg font-bold text-zinc-900 mb-1">Delete Athlete Account?</h3>
            <p className="text-sm text-zinc-500 mb-4 leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <span className="font-semibold text-zinc-800">{deletingUser.name}</span> (
              {deletingUser.email})?
            </p>

            <div className="p-3 mb-5 bg-red-50/70 border border-red-200/70 rounded-xl text-left text-xs text-red-700">
              <p className="font-semibold mb-0.5">⚠️ This action cannot be undone:</p>
              <ul className="list-disc list-inside space-y-0.5 text-[11px] text-red-600">
                <li>Customer profile, biometrics, and credentials will be removed.</li>
                <li>All completed workout history & accuracy stats will be erased.</li>
                <li>Any generated workout plans will be deleted.</li>
              </ul>
            </div>

            {actionError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs text-left flex items-start gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{actionError}</span>
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setDeletingUser(null)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-zinc-300 text-zinc-700 font-medium text-xs hover:bg-zinc-100 transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-xs tracking-wide shadow-md hover:shadow-red-700/20 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {actionLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Yes, Delete Account</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
