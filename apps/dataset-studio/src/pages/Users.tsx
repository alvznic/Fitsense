import React, { useState, useEffect } from 'react';
import {
  Search,
  Filter,
  X,
  ChevronRight,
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

const ALL_WEEKDAYS = [
  { full: 'Monday', short: 'MON' },
  { full: 'Tuesday', short: 'TUE' },
  { full: 'Wednesday', short: 'WED' },
  { full: 'Thursday', short: 'THU' },
  { full: 'Friday', short: 'FRI' },
  { full: 'Saturday', short: 'SAT' },
  { full: 'Sunday', short: 'SUN' },
];

const COMMON_EQUIPMENT = [
  'Dumbbells',
  'Barbell',
  'Kettlebell',
  'Resistance Bands',
  'Pull-up Bar',
  'Workout Bench',
  'Bodyweight Only',
];

const COMMON_TARGET_AREAS = [
  'Chest',
  'Back',
  'Shoulders',
  'Arms',
  'Biceps',
  'Triceps',
  'Legs',
  'Core / Abs',
  'Glutes',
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

  // Edit Form Fields
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editGender, setEditGender] = useState('Male');
  const [editAge, setEditAge] = useState<number | string>(25);
  const [editHeight, setEditHeight] = useState<number | string>('');
  const [editWeight, setEditWeight] = useState<number | string>('');
  const [editWeightUnit, setEditWeightUnit] = useState('kg');
  const [editGoal, setEditGoal] = useState('I wanna get bulks');
  const [editFitnessLevel, setEditFitnessLevel] = useState('Intermediate');
  const [editCommitmentDays, setEditCommitmentDays] = useState<number | string>(4);
  const [editWorkoutDuration, setEditWorkoutDuration] = useState('30-45 mins');
  const [editEnvironment, setEditEnvironment] = useState('Home Gym');
  const [editPacing, setEditPacing] = useState('Standard');
  const [editAvailableDays, setEditAvailableDays] = useState<string[]>([]);
  const [editEquipment, setEditEquipment] = useState<string[]>([]);
  const [editTargetAreas, setEditTargetAreas] = useState<string[]>([]);
  const [editInjuries, setEditInjuries] = useState('');
  const [editDislikes, setEditDislikes] = useState('');

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const res = await axios.get(`${BACKEND_URL}/admin/users`, {
        headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
        timeout: 45000,
      });
      setUsers(res.data);
      if (selectedUser) {
        const refreshed = res.data.find((u: User) => u.id === selectedUser.id);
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

  // Open Edit Modal with full introduction data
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
    setEditGender(user.gender && user.gender !== '-' && user.gender !== '—' ? user.gender : 'Male');
    setEditAge(user.age && user.age !== '-' && user.age !== '—' ? user.age : 22);
    setEditHeight(user.height ?? '');
    setEditWeight(user.weight ?? '');
    setEditWeightUnit(user.weightUnit || 'kg');
    setEditGoal(user.goal && user.goal !== '-' && user.goal !== '—' ? user.goal : 'I wanna get bulks');
    setEditFitnessLevel(user.fitnessLevel && user.fitnessLevel !== 'Unknown' ? user.fitnessLevel : 'Intermediate');
    setEditCommitmentDays(user.commitmentDays ?? 4);
    setEditWorkoutDuration(user.workoutDuration || '30-45 mins');
    setEditEnvironment(user.environment || 'Home Gym');
    setEditPacing(user.pacing || 'Standard');
    setEditAvailableDays(Array.isArray(user.availableDays) ? [...user.availableDays] : []);
    setEditEquipment(Array.isArray(user.equipment) ? [...user.equipment] : []);
    setEditTargetAreas(Array.isArray(user.targetAreas) ? [...user.targetAreas] : []);
    setEditInjuries(Array.isArray(user.injuries) ? user.injuries.join(', ') : '');
    setEditDislikes(Array.isArray(user.dislikes) ? user.dislikes.join(', ') : '');
    setActionError(null);
  };

  const toggleEditDay = (dayName: string) => {
    setEditAvailableDays((prev) =>
      prev.includes(dayName) ? prev.filter((d) => d !== dayName) : [...prev, dayName]
    );
  };

  const toggleEditEquipment = (item: string) => {
    setEditEquipment((prev) =>
      prev.includes(item) ? prev.filter((eq) => eq !== item) : [...prev, item]
    );
  };

  const toggleEditTargetArea = (area: string) => {
    setEditTargetAreas((prev) =>
      prev.includes(area) ? prev.filter((ta) => ta !== area) : [...prev, area]
    );
  };

  // Submit Edit with all customer fields
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    setActionLoading(true);
    setActionError(null);

    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const payload = {
        firstName: editFirstName.trim(),
        lastName: editLastName.trim(),
        email: editEmail.trim(),
        gender: editGender,
        age: Number(editAge) || 20,
        height: editHeight ? Number(editHeight) : null,
        weight: editWeight ? Number(editWeight) : null,
        weightUnit: editWeightUnit,
        goal: editGoal.trim(),
        fitnessLevel: editFitnessLevel,
        commitmentDays: editCommitmentDays ? Number(editCommitmentDays) : null,
        workoutDuration: editWorkoutDuration,
        environment: editEnvironment,
        pacing: editPacing,
        availableDays: editAvailableDays,
        equipment: editEquipment,
        targetAreas: editTargetAreas,
        injuries: editInjuries
          ? editInjuries.split(',').map((s) => s.trim()).filter(Boolean)
          : [],
        dislikes: editDislikes
          ? editDislikes.split(',').map((s) => s.trim()).filter(Boolean)
          : [],
      };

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
      setToastMessage(`Account & onboarding data for "${updated.name}" updated successfully!`);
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
              {filtered.length} Athletes
            </span>
          </div>
          <p className="text-sm text-zinc-500 mt-1">
            Athletes registered in customer table with complete onboarding parameters, biometrics, goals, and equipment.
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

      <div className="flex flex-col xl:flex-row gap-6 items-start">
        {/* Table Panel */}
        <div className="flex-1 min-w-0 w-full">
          {/* Filters */}
          <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-4 mb-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
                type="text"
                placeholder="Search by name, email, or fitness goal..."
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

          {/* Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-xs border-collapse">
                <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
                  <tr>
                    <th className="px-5 py-3.5">Athlete</th>
                    <th className="px-4 py-3.5">Biometrics</th>
                    <th className="px-4 py-3.5">Goal</th>
                    <th className="px-4 py-3.5">Level</th>
                    <th className="px-4 py-3.5">Schedule & Gear</th>
                    <th className="px-4 py-3.5">Sessions</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={8} className="text-center py-16">
                        <div className="flex flex-col items-center gap-2 text-zinc-400">
                          <RefreshCw className="w-6 h-6 animate-spin" />
                          <span className="text-sm">Loading athletes and onboarding parameters...</span>
                        </div>
                      </td>
                    </tr>
                  )}
                  {!loading &&
                    filtered.map((user) => {
                      const hasBiometrics = user.height || user.weight;
                      const gearCount = user.equipment?.length || 0;
                      const daysCount = user.availableDays?.length || user.commitmentDays || 0;

                      return (
                        <tr
                          key={user.id}
                          className={cn(
                            'border-b border-zinc-50 last:border-0 hover:bg-zinc-50/80 transition-colors cursor-pointer group',
                            selectedUser?.id === user.id && 'bg-[#8B0000]/5'
                          )}
                          onClick={() => setSelectedUser(user)}
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <div className="w-9 h-9 rounded-full bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center text-xs font-bold flex-shrink-0 border border-[#8B0000]/20 shadow-xs">
                                {user.name[0] || 'U'}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-zinc-900 group-hover:text-[#8B0000] transition-colors truncate">
                                  {user.name}
                                </p>
                                <p className="text-xs text-zinc-400 truncate">{user.email}</p>
                              </div>
                            </div>
                          </td>

                          {/* Biometrics */}
                          <td className="px-4 py-3.5 text-xs text-zinc-600">
                            <div className="font-medium text-zinc-800">
                              {user.gender && user.gender !== '-' ? user.gender : 'Unspecified'}, {user.age} yrs
                            </div>
                            <div className="text-[11px] text-zinc-400 mt-0.5">
                              {hasBiometrics ? (
                                <span>
                                  {user.height ? `${user.height} cm` : ''}
                                  {user.height && user.weight ? ' • ' : ''}
                                  {user.weight ? `${user.weight} ${user.weightUnit || 'kg'}` : ''}
                                </span>
                              ) : (
                                <span className="italic text-zinc-300">No height/weight</span>
                              )}
                            </div>
                          </td>

                          {/* Goal */}
                          <td className="px-4 py-3.5 text-xs text-zinc-700 max-w-[170px] truncate" title={user.goal}>
                            <span className="font-medium">{user.goal}</span>
                          </td>

                          {/* Level */}
                          <td className="px-4 py-3.5">
                            <span
                              className={cn(
                                'text-[11px] font-semibold px-2.5 py-0.5 rounded-full border',
                                user.fitnessLevel === 'Beginner'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : user.fitnessLevel === 'Intermediate'
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : user.fitnessLevel === 'Advanced'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                              )}
                            >
                              {user.fitnessLevel}
                            </span>
                          </td>

                          {/* Schedule & Gear */}
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {daysCount > 0 && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-zinc-200">
                                  <Calendar className="w-3 h-3 text-zinc-400" />
                                  {daysCount}d/wk
                                </span>
                              )}
                              {gearCount > 0 ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-red-50 text-[#8B0000] border border-red-100">
                                  <Dumbbell className="w-3 h-3 text-[#8B0000]" />
                                  {gearCount} gear
                                </span>
                              ) : (
                                <span className="text-[10px] text-zinc-400 font-medium">Bodyweight</span>
                              )}
                            </div>
                          </td>

                          {/* Sessions */}
                          <td className="px-4 py-3.5 text-xs text-zinc-600 font-mono">
                            <span className="font-semibold text-zinc-800">{user.sessionCount}</span> sess
                          </td>

                          {/* Status */}
                          <td className="px-4 py-3.5">
                            <span
                              className={cn(
                                'text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider',
                                user.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                              )}
                            >
                              {user.status}
                            </span>
                          </td>

                          {/* Actions */}
                          <td className="px-5 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={(e) => openEditModal(user, e)}
                                title="Edit user"
                                className="p-1.5 rounded-lg text-blue-700 bg-blue-50/70 hover:bg-blue-100 transition-colors border border-blue-200 cursor-pointer shadow-2xs"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={(e) => openDeleteModal(user, e)}
                                title="Delete user"
                                className="p-1.5 rounded-lg text-red-600 bg-red-50 hover:bg-red-100 transition-colors border border-red-200 cursor-pointer shadow-2xs"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              <ChevronRight className="w-4 h-4 text-zinc-300 ml-1" />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  {!loading && filtered.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center py-12 text-zinc-400 text-sm">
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

        {/* ── USER DETAIL PANEL (Responsive Modal on Mobile, Sticky Drawer on Desktop) ── */}
        {selectedUser && (
          <div
            className="fixed inset-0 z-50 p-4 bg-black/60 backdrop-blur-xs flex items-center justify-center xl:static xl:z-auto xl:p-0 xl:bg-transparent xl:backdrop-blur-none xl:block xl:w-[410px] flex-shrink-0 animate-in fade-in duration-150"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedUser(null);
            }}
          >
            <div className="bg-white rounded-2xl shadow-2xl xl:shadow-sm border border-zinc-100 overflow-hidden xl:sticky xl:top-6 w-full max-w-lg xl:max-w-none max-h-[92vh] xl:max-h-[calc(100vh-3rem)] flex flex-col">
              {/* Profile Header */}
              <div className="bg-gradient-to-br from-[#8B0000] via-[#750000] to-[#500000] px-6 py-6 relative text-white flex-shrink-0">
                <button
                  onClick={() => setSelectedUser(null)}
                  className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
                  title="Close details"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-3.5 mb-3">
                  <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md text-white text-2xl font-black flex items-center justify-center shadow-inner border border-white/20">
                    {selectedUser.name[0] || 'U'}
                  </div>
                  <div>
                    <h3 className="font-bold text-lg leading-tight tracking-tight">{selectedUser.name}</h3>
                    <p className="text-white/75 text-xs mt-0.5 font-mono">{selectedUser.email}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/20 text-white border border-white/25">
                        {selectedUser.provider}
                      </span>
                      <span
                        className={cn(
                          'text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider',
                          selectedUser.status === 'Active'
                            ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/30'
                            : 'bg-white/10 text-white/70'
                        )}
                      >
                        {selectedUser.status} Athlete
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Scrollable Content Body */}
              <div className="overflow-y-auto flex-1">
                {/* Quick Biometrics Grid */}
                <div className="p-4 grid grid-cols-3 gap-2.5 bg-zinc-50 border-b border-zinc-100 text-center">
                  <div className="bg-white p-2.5 rounded-xl border border-zinc-200/60 shadow-2xs">
                    <p className="text-[10px] uppercase font-bold text-zinc-400">Height</p>
                    <p className="text-sm font-bold text-zinc-800 mt-0.5">
                      {selectedUser.height ? `${selectedUser.height} cm` : '-'}
                  </p>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-zinc-200/60 shadow-2xs">
                  <p className="text-[10px] uppercase font-bold text-zinc-400">Weight</p>
                  <p className="text-sm font-bold text-zinc-800 mt-0.5">
                    {selectedUser.weight ? `${selectedUser.weight} ${selectedUser.weightUnit || 'kg'}` : '-'}
                  </p>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-zinc-200/60 shadow-2xs">
                  <p className="text-[10px] uppercase font-bold text-zinc-400">BMI</p>
                  <p className="text-sm font-bold text-zinc-800 mt-0.5">
                    {selectedBMI ? (
                      <span className="text-emerald-700">{selectedBMI.value}</span>
                    ) : (
                      '-'
                    )}
                  </p>
                </div>
              </div>

              {/* Detail Content Sections */}
              <div className="p-5 space-y-5 text-xs text-zinc-700">
                {/* 1. Goals & Training Parameters */}
                <div>
                  <h4 className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-[#8B0000]" />
                    Training Goals & Intensity
                  </h4>
                  <div className="bg-zinc-50/80 rounded-xl p-3 border border-zinc-200/60 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500 font-medium">Primary Goal</span>
                      <span className="font-semibold text-zinc-900 text-right">{selectedUser.goal}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500 font-medium">Fitness Level</span>
                      <span className="font-semibold text-zinc-900">{selectedUser.fitnessLevel}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500 font-medium">Weekly Commitment</span>
                      <span className="font-semibold text-zinc-900">
                        {selectedUser.commitmentDays
                          ? `${selectedUser.commitmentDays} days / week`
                          : selectedUser.availableDays?.length
                            ? `${selectedUser.availableDays.length} days / week`
                            : 'Not set'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500 font-medium">Workout Duration</span>
                      <span className="font-semibold text-zinc-900">
                        {selectedUser.workoutDuration || '30-45 mins (Default)'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500 font-medium">Workout Environment</span>
                      <span className="font-semibold text-zinc-900">
                        {selectedUser.environment || 'Home Gym'}
                      </span>
                    </div>
                    {selectedUser.pacing && (
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-500 font-medium">Pacing Preference</span>
                        <span className="font-semibold text-zinc-900">{selectedUser.pacing}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. Schedule & Availability (Selected Days) */}
                <div>
                  <h4 className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#8B0000]" />
                    Training Availability (Selected Schedule)
                  </h4>
                  <div className="grid grid-cols-7 gap-1.5">
                    {ALL_WEEKDAYS.map((day) => {
                      const isAvailable = (selectedUser.availableDays || []).some(
                        (d) => d.toLowerCase() === day.full.toLowerCase()
                      );
                      return (
                        <div
                          key={day.full}
                          className={cn(
                            'py-2 rounded-lg text-center font-bold text-[10px] transition-all',
                            isAvailable
                              ? 'bg-[#8B0000] text-white shadow-xs'
                              : 'bg-zinc-100 text-zinc-400'
                          )}
                          title={`${day.full}: ${isAvailable ? 'Training Day' : 'Rest Day'}`}
                        >
                          {day.short}
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-1.5 text-center">
                    {(selectedUser.availableDays || []).length > 0
                      ? `${selectedUser.availableDays?.length} training days selected in onboarding`
                      : 'No specific schedule selected'}
                  </p>
                </div>

                {/* 3. Available Equipment */}
                <div>
                  <h4 className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Dumbbell className="w-3.5 h-3.5 text-[#8B0000]" />
                    Available Equipment
                  </h4>
                  {selectedUser.equipment && selectedUser.equipment.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedUser.equipment.map((eq, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-800 font-medium text-xs flex items-center gap-1"
                        >
                          <Check className="w-3 h-3 text-[#8B0000]" />
                          {eq}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-500 text-xs italic">
                      Bodyweight only (No equipment selected during introduction)
                    </div>
                  )}
                </div>

                {/* 4. Target Muscle Areas */}
                <div>
                  <h4 className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-[#8B0000]" />
                    Target Muscle Areas
                  </h4>
                  {selectedUser.targetAreas && selectedUser.targetAreas.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedUser.targetAreas.map((area, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200/60 text-[#8B0000] font-semibold text-xs"
                        >
                          {area}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-500 text-xs italic">
                      Full Body / Balanced Routine
                    </div>
                  )}
                </div>

                {/* 5. Health, Injuries & Dislikes */}
                <div>
                  <h4 className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <HeartPulse className="w-3.5 h-3.5 text-[#8B0000]" />
                    Health Limitations & Dislikes
                  </h4>
                  <div className="space-y-2">
                    <div className="p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/60">
                      <div className="flex items-center gap-1.5 font-semibold text-zinc-800 mb-1">
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                        Injuries / Limitations:
                      </div>
                      {selectedUser.injuries && selectedUser.injuries.length > 0 ? (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {selectedUser.injuries.map((inj, i) => (
                            <span
                              key={i}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium"
                            >
                              {inj}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-zinc-500 text-[11px]">None reported during introduction</p>
                      )}
                    </div>

                    <div className="p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/60">
                      <div className="flex items-center gap-1.5 font-semibold text-zinc-800 mb-1">
                        <AlertCircle className="w-3.5 h-3.5 text-zinc-400" />
                        Exercise Dislikes:
                      </div>
                      {selectedUser.dislikes && selectedUser.dislikes.length > 0 ? (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {selectedUser.dislikes.map((dis, i) => (
                            <span
                              key={i}
                              className="px-2.5 py-1 rounded-lg bg-zinc-200 text-zinc-700 text-[11px] font-medium"
                            >
                              {dis}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-zinc-500 text-[11px]">None reported</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Account Metadata */}
                <div className="pt-2 border-t border-zinc-100 text-[11px] text-zinc-400 space-y-1">
                  <div className="flex justify-between">
                    <span>Athlete ID / DB Customer ID</span>
                    <span className="font-mono text-zinc-600">#{selectedUser.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Account Created</span>
                    <span className="text-zinc-600">{selectedUser.registered}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Completed Workouts</span>
                    <span className="text-zinc-600 font-semibold">{selectedUser.sessionCount} sessions</span>
                  </div>
                </div>
              </div>
              {/* End Scrollable Content Body */}
              </div>

              {/* Action Buttons in Panel */}
              <div className="p-5 border-t border-zinc-100 bg-zinc-50 flex flex-col gap-2 flex-shrink-0">
                <button
                  onClick={() => openEditModal(selectedUser)}
                  className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-xs tracking-wide flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit Athlete Profile & Introduction Data
                </button>
                <button
                  onClick={() => openDeleteModal(selectedUser)}
                  className="w-full py-2.5 px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 font-semibold text-xs tracking-wide flex items-center justify-center gap-2 border border-red-200/60 transition-all cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Athlete Account
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── EDIT USER MODAL (With Full Introduction Data) ── */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !actionLoading) setEditingUser(null);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-zinc-200 animate-in zoom-in-95 duration-150 my-8 max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 pb-4 border-b border-zinc-100 flex-shrink-0 bg-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center font-bold">
                  <Edit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-zinc-900">Edit Athlete Account</h3>
                  <p className="text-xs text-zinc-500">
                    Modify profile parameters, biometrics, schedule, and onboarding selections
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

            {/* Scrollable Form Body */}
            <div className="p-6 pt-4 overflow-y-auto flex-1">
              {/* Error Banner inside Modal */}
              {actionError && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{actionError}</span>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSaveEdit} className="space-y-4">
              {/* Personal Info */}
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

              {/* Email */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full px-3.5 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 transition-all shadow-2xs"
                />
              </div>

              {/* Gender, Age & Biometrics */}
              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Gender</label>
                  <select
                    value={editGender}
                    onChange={(e) => setEditGender(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer shadow-2xs"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Age</label>
                  <input
                    type="number"
                    min={12}
                    max={100}
                    required
                    value={editAge}
                    onChange={(e) => setEditAge(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] transition-all shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Height (cm)</label>
                  <input
                    type="number"
                    min={50}
                    max={250}
                    value={editHeight}
                    onChange={(e) => setEditHeight(e.target.value)}
                    placeholder="175"
                    className="w-full px-3 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] transition-all shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Weight ({editWeightUnit})</label>
                  <input
                    type="number"
                    step="0.1"
                    min={20}
                    max={300}
                    value={editWeight}
                    onChange={(e) => setEditWeight(e.target.value)}
                    placeholder="70"
                    className="w-full px-3 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] transition-all shadow-2xs"
                  />
                </div>
              </div>

              {/* Fitness Goal & Level */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Fitness Goal</label>
                  <input
                    type="text"
                    required
                    value={editGoal}
                    onChange={(e) => setEditGoal(e.target.value)}
                    placeholder="e.g. I wanna get bulks"
                    className="w-full px-3.5 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] transition-all shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Fitness Level</label>
                  <select
                    value={editFitnessLevel}
                    onChange={(e) => setEditFitnessLevel(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer shadow-2xs"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
              </div>

              {/* Workout Duration & Environment */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Commitment Days</label>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={editCommitmentDays}
                    onChange={(e) => setEditCommitmentDays(e.target.value)}
                    placeholder="4"
                    className="w-full px-3 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] transition-all shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Session Duration</label>
                  <select
                    value={editWorkoutDuration}
                    onChange={(e) => setEditWorkoutDuration(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer shadow-2xs"
                  >
                    <option value="15-30 mins">15-30 mins</option>
                    <option value="30-45 mins">30-45 mins</option>
                    <option value="45-60 mins">45-60 mins</option>
                    <option value="60+ mins">60+ mins</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Environment</label>
                  <select
                    value={editEnvironment}
                    onChange={(e) => setEditEnvironment(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer shadow-2xs"
                  >
                    <option value="Home Gym">Home Gym</option>
                    <option value="Commercial Gym">Commercial Gym</option>
                    <option value="Outdoors">Outdoors</option>
                  </select>
                </div>
              </div>

              {/* Available Days Selector */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Available Training Days (Onboarding Schedule)
                </label>
                <div className="grid grid-cols-7 gap-1.5">
                  {ALL_WEEKDAYS.map((day) => {
                    const isSelected = editAvailableDays.includes(day.full);
                    return (
                      <button
                        type="button"
                        key={day.full}
                        onClick={() => toggleEditDay(day.full)}
                        className={cn(
                          'py-2 rounded-lg text-xs font-bold transition-all border cursor-pointer',
                          isSelected
                            ? 'bg-[#8B0000] text-white border-[#8B0000] shadow-xs'
                            : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                        )}
                      >
                        {day.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Equipment Selector */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Available Equipment (Select all that apply)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_EQUIPMENT.map((eq) => {
                    const isSelected = editEquipment.includes(eq);
                    return (
                      <button
                        type="button"
                        key={eq}
                        onClick={() => toggleEditEquipment(eq)}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-xs font-medium transition-all border cursor-pointer',
                          isSelected
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                        )}
                      >
                        {eq}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Target Areas Selector */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Target Muscle Areas
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_TARGET_AREAS.map((area) => {
                    const isSelected = editTargetAreas.includes(area);
                    return (
                      <button
                        type="button"
                        key={area}
                        onClick={() => toggleEditTargetArea(area)}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-xs font-medium transition-all border cursor-pointer',
                          isSelected
                            ? 'bg-[#8B0000] text-white border-[#8B0000]'
                            : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                        )}
                      >
                        {area}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Injuries & Dislikes Text Inputs */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Injuries / Physical Limitations
                  </label>
                  <input
                    type="text"
                    value={editInjuries}
                    onChange={(e) => setEditInjuries(e.target.value)}
                    placeholder="e.g. Lower Back, Left Knee"
                    className="w-full px-3 py-2 text-xs font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] transition-all shadow-2xs"
                  />
                  <span className="text-[10px] text-zinc-400">Separate items with commas</span>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Exercise Dislikes
                  </label>
                  <input
                    type="text"
                    value={editDislikes}
                    onChange={(e) => setEditDislikes(e.target.value)}
                    placeholder="e.g. Burpees, Running"
                    className="w-full px-3 py-2 text-xs font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] transition-all shadow-2xs"
                  />
                  <span className="text-[10px] text-zinc-400">Separate items with commas</span>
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
                      <span>Saving Changes...</span>
                    </>
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </form>
            {/* End Scrollable Form Body */}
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
