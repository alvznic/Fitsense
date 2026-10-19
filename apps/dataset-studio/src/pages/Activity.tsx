import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Filter,
  Calendar,
  RefreshCw,
  AlertCircle,
  Activity as ActivityIcon,
  Flame,
  Clock,
  Award,
  Eye,
  X,
  Dumbbell,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';
import { cn } from '../utils/cn';
import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'https://fit-sense-mobile-app-vsvn.onrender.com';

export interface ExerciseTelemetry {
  id: number;
  workoutExerciseId?: number | null;
  exerciseName: string;
  repsCompleted: number;
  accuracyScore: number;
  createdAt?: string;
}

export interface PrescribedExercise {
  id: number;
  name: string;
  sets: number;
  reps?: number | null;
  targetWeight?: string | null;
}

export interface ActivityRow {
  id: number;
  customerId?: number;
  user: string;
  email: string;
  fitnessLevel?: string;
  goal?: string;
  workout: string;
  plan: string;
  workoutPlanId?: number | null;
  scheduledDay?: string | null;
  programName?: string;
  status: 'Completed';
  accuracy: number;
  durationMins: number;
  durationSecs?: number;
  energyKcal: number;
  date: string;
  time: string;
  completedAt: string;
  prescribedCount: number;
  completedCount: number;
  complianceRate: number;
  prescribedExercises?: PrescribedExercise[];
  exercises?: ExerciseTelemetry[];
}

export const Activity: React.FC = () => {
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [filterDay, setFilterDay] = useState('All');
  const [filterAccuracy, setFilterAccuracy] = useState('All');
  const [filterDate, setFilterDate] = useState('');

  // Selected Session for Telemetry Modal
  const [selectedSession, setSelectedSession] = useState<ActivityRow | null>(null);

  // Normalization logic: seamlessly handles both legacy and updated backend formats
  const normalizeSessions = (data: any[]): ActivityRow[] => {
    if (!Array.isArray(data)) return [];

    return data.map((item) => {
      const prescribedExercises = item.prescribedExercises || [];
      const exercises = item.exercises || [];
      const prescribedCount = item.prescribedCount ?? (prescribedExercises.length || exercises.length || 1);
      const completedCount = item.completedCount ?? (exercises.length || 1);
      const complianceRate =
        item.complianceRate ??
        (prescribedCount > 0
          ? Math.min(100, Math.round((completedCount / prescribedCount) * 100))
          : 100);

      // Guess day from routine name or plan if not directly provided
      let scheduledDay = item.scheduledDay || null;
      if (!scheduledDay) {
        const text = `${item.workout} ${item.plan}`.toLowerCase();
        if (text.includes('monday') || text.includes('mon')) scheduledDay = 'Monday';
        else if (text.includes('tuesday') || text.includes('tue')) scheduledDay = 'Tuesday';
        else if (text.includes('wednesday') || text.includes('wed')) scheduledDay = 'Wednesday';
        else if (text.includes('thursday') || text.includes('thu')) scheduledDay = 'Thursday';
        else if (text.includes('friday') || text.includes('fri')) scheduledDay = 'Friday';
        else if (text.includes('saturday') || text.includes('sat')) scheduledDay = 'Saturday';
        else if (text.includes('sunday') || text.includes('sun')) scheduledDay = 'Sunday';
      }

      return {
        id: item.id,
        customerId: item.customerId,
        user: (item.user || 'Athlete').trim(),
        email: item.email || 'No email',
        fitnessLevel: item.fitnessLevel || 'Intermediate',
        goal: item.goal || 'Strength & Conditioning',
        workout: item.workout || 'Workout Session',
        plan: item.plan || item.workout || 'Custom Plan',
        workoutPlanId: item.workoutPlanId ?? null,
        scheduledDay,
        programName: item.programName || `${(item.user || 'Athlete').trim()}'s Weekly Program`,
        status: 'Completed',
        accuracy: typeof item.accuracy === 'number' ? item.accuracy : 85,
        durationMins: typeof item.durationMins === 'number' ? item.durationMins : Math.round((item.durationSecs || 0) / 60),
        durationSecs: item.durationSecs,
        energyKcal: item.energyKcal || 0,
        date: item.date || (item.completedAt ? item.completedAt.split('T')[0] : '2026-10-17'),
        time: item.time || '12:00 PM',
        completedAt: item.completedAt || new Date().toISOString(),
        prescribedCount,
        completedCount,
        complianceRate,
        prescribedExercises,
        exercises,
      };
    });
  };

  const fetchActivity = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const res = await axios.get(`${BACKEND_URL}/admin/activity`, {
        headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
        timeout: 45000,
      });
      setRows(normalizeSessions(res.data));
    } catch (err: any) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError('Authentication expired or unauthorized. Please log out and log in again.');
      } else {
        const msg = err.response?.data?.message || err.message || 'Failed to load activity';
        setError(Array.isArray(msg) ? msg.join(', ') : msg);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActivity();
  }, []);

  const handleRelogin = () => {
    localStorage.removeItem('fitsense_admin_token');
    localStorage.removeItem('fitsense_admin_user');
    window.location.reload();
  };

  // Filter logic
  const filtered = useMemo(() => {
    return rows.filter((row) => {
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        row.user.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.workout.toLowerCase().includes(q) ||
        row.plan.toLowerCase().includes(q) ||
        (row.scheduledDay || '').toLowerCase().includes(q) ||
        (row.exercises || []).some((e) => e.exerciseName.toLowerCase().includes(q));

      const matchDay =
        filterDay === 'All' ||
        (filterDay === 'Unscheduled' && !row.scheduledDay) ||
        (row.scheduledDay && row.scheduledDay.toLowerCase() === filterDay.toLowerCase());

      const matchAccuracy =
        filterAccuracy === 'All' ||
        (filterAccuracy === 'high' && row.accuracy >= 90) ||
        (filterAccuracy === 'good' && row.accuracy >= 75 && row.accuracy < 90) ||
        (filterAccuracy === 'low' && row.accuracy < 75);

      const matchDate = !filterDate || row.date === filterDate;

      return matchSearch && matchDay && matchAccuracy && matchDate;
    });
  }, [rows, search, filterDay, filterAccuracy, filterDate]);

  // Aggregate KPI Metrics
  const metrics = useMemo(() => {
    const totalSessions = rows.length;
    const avgAccuracy =
      totalSessions > 0 ? Math.round(rows.reduce((acc, r) => acc + (r.accuracy || 0), 0) / totalSessions) : 0;
    const totalMinutes = rows.reduce((acc, r) => acc + (r.durationMins || 0), 0);
    const totalKcal = rows.reduce((acc, r) => acc + (r.energyKcal || 0), 0);
    const avgCompliance =
      totalSessions > 0 ? Math.round(rows.reduce((acc, r) => acc + (r.complianceRate || 0), 0) / totalSessions) : 0;

    return { totalSessions, avgAccuracy, totalMinutes, totalKcal, avgCompliance };
  }, [rows]);

  const clearAllFilters = () => {
    setSearch('');
    setFilterDay('All');
    setFilterAccuracy('All');
    setFilterDate('');
  };

  const hasActiveFilters = search || filterDay !== 'All' || filterAccuracy !== 'All' || filterDate;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 w-full">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Session Execution & Telemetry</h1>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-[#8B0000]/10 text-[#8B0000] border border-[#8B0000]/20 shadow-xs">
              {filtered.length} Completed Sessions
            </span>
          </div>
          <p className="text-sm text-zinc-500 mt-1">
            Realized athlete workout executions, weekly plan compliance, AI camera form precision scores, and per-exercise telemetry.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchActivity}
            disabled={loading}
            className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-700 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 transition-all cursor-pointer disabled:opacity-50 shadow-sm"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
            Refresh Feed
          </button>
        </div>
      </div>

      {/* KPI Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <ActivityIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider">Logged Sessions</p>
            <h3 className="text-xl font-extrabold text-zinc-900 mt-0.5">{metrics.totalSessions}</h3>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider">Avg Camera Accuracy</p>
            <h3 className="text-xl font-extrabold text-emerald-600 mt-0.5">{metrics.avgAccuracy}%</h3>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider">Plan Compliance</p>
            <h3 className="text-xl font-extrabold text-amber-600 mt-0.5">{metrics.avgCompliance}%</h3>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider">Total Energy Expended</p>
            <h3 className="text-xl font-extrabold text-rose-600 mt-0.5">{metrics.totalKcal.toLocaleString()} kcal</h3>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-3">
            {error.includes('expired') || error.includes('unauthorized') ? (
              <button onClick={handleRelogin} className="font-semibold underline text-red-700 hover:text-red-900 cursor-pointer">
                Log In Again
              </button>
            ) : null}
            <button onClick={fetchActivity} className="font-semibold underline text-red-600 cursor-pointer">
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm p-3.5 sm:p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <input
            type="text"
            placeholder="Search athlete, weekly program, day split, or exercise..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 pr-4 py-2.5 text-xs sm:text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all w-full"
          />
        </div>

        {/* Day Split Filter */}
        <div className="flex items-center gap-1.5 min-w-[130px]">
          <Dumbbell className="w-4 h-4 text-zinc-400 flex-shrink-0" />
          <select
            value={filterDay}
            onChange={(e) => setFilterDay(e.target.value)}
            className="text-xs sm:text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-700 px-3 py-2.5 focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer font-medium w-full"
          >
            <option value="All">All Scheduled Days</option>
            <option value="Monday">Monday Split</option>
            <option value="Tuesday">Tuesday Split</option>
            <option value="Wednesday">Wednesday Split</option>
            <option value="Thursday">Thursday Split</option>
            <option value="Friday">Friday Split</option>
            <option value="Saturday">Saturday Split</option>
            <option value="Sunday">Sunday Split</option>
            <option value="Unscheduled">Quick Start / Unscheduled</option>
          </select>
        </div>

        {/* Camera Accuracy Filter */}
        <div className="flex items-center gap-1.5 min-w-[140px]">
          <Filter className="w-4 h-4 text-zinc-400 flex-shrink-0" />
          <select
            value={filterAccuracy}
            onChange={(e) => setFilterAccuracy(e.target.value)}
            className="text-xs sm:text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-700 px-3 py-2.5 focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer font-medium w-full"
          >
            <option value="All">All Accuracy Scores</option>
            <option value="high">High Precision (≥90%)</option>
            <option value="good">Good Form (75-89%)</option>
            <option value="low">Needs Attention (&lt;75%)</option>
          </select>
        </div>

        {/* Date Filter */}
        <div className="relative min-w-[140px]">
          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="pl-9 pr-3 py-2.5 text-xs sm:text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-700 focus:outline-none focus:border-[#8B0000] transition-all w-full cursor-pointer"
          />
        </div>

        {hasActiveFilters && (
          <button
            onClick={clearAllFilters}
            className="text-xs font-semibold text-zinc-400 hover:text-[#8B0000] transition-colors cursor-pointer ml-auto"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Main Execution Log Table */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm overflow-hidden">
        <div className="px-6 py-3.5 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
          <p className="text-xs text-zinc-500 font-semibold">{filtered.length} Executed Sessions</p>
          <span className="text-[11px] text-zinc-400">Click any session row to inspect camera telemetry</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
              <tr>
                <th className="pl-6 py-3.5">Athlete</th>
                <th className="px-4 py-3.5">Prescribed Weekly Plan & Day</th>
                <th className="px-4 py-3.5">Plan Compliance</th>
                <th className="px-4 py-3.5">AI Camera Form</th>
                <th className="px-4 py-3.5">Duration & Energy</th>
                <th className="px-4 py-3.5">Executed At</th>
                <th className="pr-6 py-3.5 text-right">Telemetry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading && (
                <tr>
                  <td colSpan={7} className="text-center py-20">
                    <div className="flex flex-col items-center gap-2 text-zinc-400">
                      <RefreshCw className="w-6 h-6 animate-spin text-[#8B0000]" />
                      <span className="text-sm font-medium">Streaming workout session logs...</span>
                    </div>
                  </td>
                </tr>
              )}

              {!loading &&
                filtered.map((row) => {
                  const initials = (row.user || 'A')
                    .trim()
                    .split(/\s+/)
                    .filter(Boolean)
                    .map((n) => n.charAt(0))
                    .slice(0, 2)
                    .join('')
                    .toUpperCase() || 'A';

                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedSession(row)}
                      className="hover:bg-zinc-50/70 transition-colors cursor-pointer group"
                    >
                      {/* Athlete */}
                      <td className="pl-6 pr-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#8B0000] to-rose-700 text-white flex items-center justify-center text-xs font-extrabold flex-shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-zinc-900 group-hover:text-[#8B0000] transition-colors truncate">
                              {row.user}
                            </p>
                            <p className="text-[11px] text-zinc-400 font-mono truncate">{row.email}</p>
                          </div>
                        </div>
                      </td>

                      {/* Prescribed Plan & Day Split */}
                      <td className="px-4 py-3.5 max-w-[240px]">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {row.scheduledDay ? (
                              <span className="px-2 py-0.5 rounded-md bg-[#8B0000]/10 text-[#8B0000] border border-[#8B0000]/20 font-bold text-[10px]">
                                {row.scheduledDay} Split
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-600 border border-zinc-200 font-bold text-[10px]">
                                Quick Start
                              </span>
                            )}
                            <span className="text-[11px] text-zinc-400 font-mono truncate">
                              {row.programName}
                            </span>
                          </div>
                          <p className="font-bold text-zinc-800 text-xs truncate">{row.workout}</p>
                        </div>
                      </td>

                      {/* Plan Compliance */}
                      <td className="px-4 py-3.5">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-zinc-700">
                              {row.completedCount} / {row.prescribedCount} Ex
                            </span>
                            <span className="font-mono text-zinc-500 font-semibold">{row.complianceRate}%</span>
                          </div>
                          <div className="w-24 h-1.5 bg-zinc-100 rounded-full overflow-hidden border border-zinc-200/60">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all',
                                row.complianceRate >= 100
                                  ? 'bg-emerald-500'
                                  : row.complianceRate >= 50
                                  ? 'bg-amber-500'
                                  : 'bg-zinc-400'
                              )}
                              style={{ width: `${Math.min(100, Math.max(10, row.complianceRate))}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* AI Camera Form Accuracy */}
                      <td className="px-4 py-3.5">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg border',
                            row.accuracy >= 90
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                              : row.accuracy >= 75
                              ? 'bg-amber-50 text-amber-700 border-amber-200/80'
                              : 'bg-rose-50 text-rose-700 border-rose-200/80'
                          )}
                        >
                          <Award className="w-3.5 h-3.5" />
                          {row.accuracy}% Form
                        </span>
                      </td>

                      {/* Duration & Energy */}
                      <td className="px-4 py-3.5">
                        <div className="space-y-0.5 text-xs text-zinc-600">
                          <p className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-zinc-400" />
                            <span>{row.durationMins} mins</span>
                          </p>
                          <p className="flex items-center gap-1 font-semibold text-rose-600">
                            <Flame className="w-3.5 h-3.5 text-rose-500" />
                            <span>{row.energyKcal} kcal</span>
                          </p>
                        </div>
                      </td>

                      {/* Timestamp */}
                      <td className="px-4 py-3.5 text-xs text-zinc-500">
                        <p className="font-semibold text-zinc-800">{row.date}</p>
                        <p className="text-[11px] text-zinc-400 font-mono">{row.time}</p>
                      </td>

                      {/* Action */}
                      <td className="pr-6 py-3.5 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedSession(row);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-700 hover:text-[#8B0000] hover:bg-zinc-100 transition-colors border border-zinc-200 cursor-pointer shadow-xs"
                        >
                          <Eye className="w-3.5 h-3.5" /> Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-20 text-zinc-400 text-sm">
                    {rows.length === 0 ? 'No workout sessions recorded yet.' : 'No sessions match your search or filter criteria.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Detailed Session Telemetry Inspection Modal ── */}
      {selectedSession && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col border border-zinc-100 animate-in zoom-in-95 duration-150 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-100 bg-white">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#8B0000] text-white font-extrabold text-sm flex items-center justify-center flex-shrink-0 shadow-sm">
                  {(selectedSession.user || 'A').trim().charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-zinc-900 text-lg leading-tight">
                      {selectedSession.user}'s Session Telemetry
                    </h2>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                      Completed
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {selectedSession.email} · {selectedSession.date} at {selectedSession.time}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedSession(null)}
                className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Scrollable Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Prescribed Plan Context Banner */}
              <div className="bg-zinc-50 rounded-2xl p-4 border border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#8B0000] text-white text-xs font-bold">
                      {selectedSession.scheduledDay ? `${selectedSession.scheduledDay} Split` : 'Quick Start Routine'}
                    </span>
                    <h4 className="font-bold text-zinc-900 text-sm">{selectedSession.workout}</h4>
                  </div>
                  <p className="text-xs text-zinc-500">
                    Linked to: {selectedSession.programName} · Goal: {selectedSession.goal} ({selectedSession.fitnessLevel})
                  </p>
                </div>
                <div className="flex items-center gap-3 border-t sm:border-t-0 sm:border-l border-zinc-200 sm:pl-4 pt-2 sm:pt-0">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-zinc-400">Compliance</p>
                    <p className="text-sm font-bold text-zinc-800">
                      {selectedSession.completedCount} of {selectedSession.prescribedCount} Exercises
                    </p>
                  </div>
                </div>
              </div>

              {/* Execution Biometrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-emerald-50/60 rounded-2xl p-3.5 border border-emerald-100">
                  <p className="text-[10px] text-emerald-700 font-bold uppercase tracking-wider">AI Form Precision</p>
                  <p className="text-xl font-extrabold text-emerald-800 mt-1">{selectedSession.accuracy}%</p>
                </div>
                <div className="bg-zinc-50 rounded-2xl p-3.5 border border-zinc-100">
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Duration</p>
                  <p className="text-xl font-extrabold text-zinc-800 mt-1">{selectedSession.durationMins} mins</p>
                </div>
                <div className="bg-rose-50/60 rounded-2xl p-3.5 border border-rose-100">
                  <p className="text-[10px] text-rose-700 font-bold uppercase tracking-wider">Energy Expended</p>
                  <p className="text-xl font-extrabold text-rose-800 mt-1">{selectedSession.energyKcal} kcal</p>
                </div>
                <div className="bg-blue-50/60 rounded-2xl p-3.5 border border-blue-100">
                  <p className="text-[10px] text-blue-700 font-bold uppercase tracking-wider">Completion Rate</p>
                  <p className="text-xl font-extrabold text-blue-800 mt-1">{selectedSession.complianceRate}%</p>
                </div>
              </div>

              {/* Executed Exercises Telemetry Breakdown */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    AI Camera Telemetry (Per-Exercise Breakdown)
                  </h4>
                  <span className="text-xs text-zinc-400">
                    {(selectedSession.exercises || []).length} Recorded Telemetry Events
                  </span>
                </div>

                {selectedSession.exercises && selectedSession.exercises.length > 0 ? (
                  <div className="space-y-2">
                    {selectedSession.exercises.map((ex, idx) => (
                      <div
                        key={ex.id || idx}
                        className="bg-white rounded-xl p-3.5 border border-zinc-200/90 shadow-2xs flex items-center justify-between gap-3 hover:border-zinc-300 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-lg bg-zinc-100 text-zinc-700 font-bold text-xs flex items-center justify-center flex-shrink-0">
                            {idx + 1}
                          </span>
                          <div>
                            <h5 className="text-sm font-bold text-zinc-900">{ex.exerciseName}</h5>
                            <p className="text-xs text-zinc-500 font-mono mt-0.5">
                              {ex.repsCompleted} Reps Completed via AI Vision Tracking
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span
                            className={cn(
                              'text-xs font-extrabold px-2.5 py-1 rounded-lg border font-mono',
                              ex.accuracyScore >= 90
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : ex.accuracyScore >= 75
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            )}
                          >
                            {ex.accuracyScore}% Form
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 bg-zinc-50 rounded-2xl border border-zinc-200/70 text-center text-xs text-zinc-500">
                    Individual exercise telemetry was summarized into overall session accuracy ({selectedSession.accuracy}%).
                  </div>
                )}
              </div>

              {/* Prescribed Plan Comparison */}
              {selectedSession.prescribedExercises && selectedSession.prescribedExercises.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-zinc-100">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Full Prescribed Routine Blueprint
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedSession.prescribedExercises.map((pex, pIdx) => {
                      const wasCompleted = (selectedSession.exercises || []).some(
                        (e) => e.exerciseName.toLowerCase() === pex.name.toLowerCase()
                      );

                      return (
                        <div
                          key={pex.id || pIdx}
                          className={cn(
                            'p-3 rounded-xl border text-xs flex items-center justify-between gap-2',
                            wasCompleted
                              ? 'bg-emerald-50/50 border-emerald-200/60 text-zinc-800'
                              : 'bg-zinc-50 border-zinc-200 text-zinc-500'
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {wasCompleted ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                            ) : (
                              <span className="w-4 h-4 rounded-full border border-zinc-300 flex-shrink-0" />
                            )}
                            <span className="font-semibold truncate">{pex.name}</span>
                          </div>
                          <span className="font-mono text-[11px] text-zinc-500 flex-shrink-0">
                            {pex.sets}×{pex.reps || 10}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-zinc-50 border-t border-zinc-100 flex items-center justify-end">
              <button
                onClick={() => setSelectedSession(null)}
                className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-sm"
              >
                Close Telemetry
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
