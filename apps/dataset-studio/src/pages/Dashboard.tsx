import React, { useEffect, useState, useMemo, useRef } from 'react';
import { Users, Dumbbell, Activity, Target, ChevronRight, Calendar, ArrowUpRight } from 'lucide-react';
import { cn } from '../utils/cn';
import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'https://fit-sense-mobile-app-vsvn.onrender.com';

// ── Smooth Spline Geometry Helpers ─────────────────────────────────────────────
interface Point {
  x: number;
  y: number;
  value: number;
  label: string;
}

function getSmoothSplinePath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function getSplineAreaPath(points: { x: number; y: number }[], zeroY: number): string {
  if (points.length === 0) return '';
  const linePath = getSmoothSplinePath(points);
  const first = points[0];
  const last = points[points.length - 1];
  return `${linePath} L ${last.x.toFixed(1)} ${zeroY.toFixed(1)} L ${first.x.toFixed(1)} ${zeroY.toFixed(1)} Z`;
}

// ── FitSense Workout & Accuracy Trend Data ─────────────────────────────────────
export interface WorkoutTrendPoint {
  date: string;
  accuracy: number;     // Form Accuracy % (e.g., 78 - 95%)
  formErrors: number;   // AI Form Mistakes/Warnings Detected (e.g., 3 - 22)
  completedReps: number;// Reps in tens (e.g., 14 = 140 reps)
}

const WorkoutPerformanceChart: React.FC<{ data: WorkoutTrendPoint[] }> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="w-full h-64 flex flex-col items-center justify-center text-zinc-400 gap-2 border border-dashed border-zinc-200 rounded-xl bg-zinc-50/50">
        <Activity className="w-8 h-8 text-zinc-300" />
        <p className="text-sm font-medium text-zinc-600">No workout performance data for this period</p>
        <p className="text-xs text-zinc-400">Recorded sessions from athletes will populate this graph in real-time.</p>
      </div>
    );
  }

  const w = 720;
  const h = 260;
  const padLeft = 55;
  const padRight = 25;
  const padTop = 25;
  const padBottom = 45;

  const yMax = 100;
  const yMin = 0;
  const yRange = 100;

  const getY = (val: number) => {
    const clamped = Math.max(yMin, Math.min(yMax, val));
    const ratio = (clamped - yMin) / yRange;
    return padTop + (1 - ratio) * (h - padTop - padBottom);
  };

  const getX = (idx: number) => {
    if (data.length <= 1) return padLeft + (w - padLeft - padRight) / 2;
    return padLeft + (idx / (data.length - 1)) * (w - padLeft - padRight);
  };

  const zeroY = getY(0);

  const accPoints: Point[] = data.map((d, i) => ({ x: getX(i), y: getY(d.accuracy), value: d.accuracy, label: d.date }));
  const errPoints: Point[] = data.map((d, i) => ({ x: getX(i), y: getY(d.formErrors * 2.5), value: d.formErrors, label: d.date }));
  const repPoints: Point[] = data.map((d, i) => ({ x: getX(i), y: getY(d.completedReps * 1.8), value: d.completedReps * 10, label: d.date }));

  const accLinePath = getSmoothSplinePath(accPoints);
  const errLinePath = getSmoothSplinePath(errPoints);
  const repLinePath = getSmoothSplinePath(repPoints);

  const accAreaPath = getSplineAreaPath(accPoints, zeroY);
  const errAreaPath = getSplineAreaPath(errPoints, zeroY);
  const repAreaPath = getSplineAreaPath(repPoints, zeroY);

  const yTicks = [100, 80, 60, 40, 20, 0];

  return (
    <div className="relative w-full select-none">
      {/* Floating Hover Tooltip */}
      {hoveredIdx !== null && data[hoveredIdx] && (
        <div
          className="absolute -top-12 z-30 pointer-events-none -translate-x-1/2 bg-zinc-900 text-white px-3.5 py-2 rounded-xl border border-zinc-700 shadow-xl flex items-center gap-3 animate-in fade-in zoom-in-95 duration-150"
          style={{
            left: `${((getX(hoveredIdx) - padLeft) / (w - padLeft - padRight)) * 80 + 10}%`,
          }}
        >
          <span className="font-bold text-xs text-zinc-300 border-r border-zinc-700 pr-2.5">{data[hoveredIdx].date}</span>
          <div className="flex items-center gap-3 text-[11px] font-mono">
            <span className="flex items-center gap-1 text-[#0088ff] font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#0088ff]" />
              Accuracy: {data[hoveredIdx].accuracy}%
            </span>
            <span className="flex items-center gap-1 text-[#e11d48] font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#e11d48]" />
              Errors: {data[hoveredIdx].formErrors}
            </span>
            <span className="flex items-center gap-1 text-[#00a86b] font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#00a86b]" />
              Reps: {data[hoveredIdx].completedReps * 10}
            </span>
          </div>
        </div>
      )}

      {/* SVG Canvas */}
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-64 overflow-visible" preserveAspectRatio="none">
        <defs>
          <linearGradient id="gradAccLight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0088ff" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0088ff" stopOpacity="0.0" />
          </linearGradient>

          <linearGradient id="gradErrLight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e11d48" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#e11d48" stopOpacity="0.0" />
          </linearGradient>

          <linearGradient id="gradRepLight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00a86b" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#00a86b" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal Gridlines & Y-Axis Labels */}
        {yTicks.map((val) => {
          const yPos = getY(val);
          const isZero = val === 0;
          return (
            <g key={val}>
              <text
                x={padLeft - 12}
                y={yPos + 4}
                textAnchor="end"
                className="text-[10px] fill-zinc-400 font-mono font-medium"
              >
                {val}%
              </text>
              <line
                x1={padLeft}
                y1={yPos}
                x2={w - padRight}
                y2={yPos}
                stroke={isZero ? '#0088ff' : '#E5E7EB'}
                strokeWidth={isZero ? 1.5 : 1}
                strokeDasharray={isZero ? 'none' : '4 4'}
                opacity={isZero ? 0.7 : 0.8}
              />
            </g>
          );
        })}

        {/* Filled Spline Gradient Areas */}
        <path d={accAreaPath} fill="url(#gradAccLight)" />
        <path d={repAreaPath} fill="url(#gradRepLight)" />
        <path d={errAreaPath} fill="url(#gradErrLight)" />

        {/* 1. Completed Reps Line (Teal/Emerald Green) */}
        <path
          d={repLinePath}
          fill="none"
          stroke="#00a86b"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* 2. Form Errors Line (Red Dashed) */}
        <path
          d={errLinePath}
          fill="none"
          stroke="#e11d48"
          strokeWidth="2.5"
          strokeDasharray="4 4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* 3. Accuracy Line (Electric Blue Solid) */}
        <path
          d={accLinePath}
          fill="none"
          stroke="#0088ff"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* X-Axis Dates */}
        {data.map((d, i) => {
          const x = getX(i);
          return (
            <text
              key={d.date + i}
              x={x}
              y={h - 10}
              textAnchor="middle"
              className="text-[10px] fill-zinc-500 font-medium"
            >
              {d.date}
            </text>
          );
        })}

        {/* Interactive Hover Dots & Vertical Guide */}
        {data.map((_, i) => {
          const x = getX(i);
          const isHovered = hoveredIdx === i;
          return (
            <g
              key={i}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <rect
                x={x - (w - padLeft - padRight) / Math.max(1, data.length - 1) / 2}
                y={padTop}
                width={(w - padLeft - padRight) / Math.max(1, data.length - 1)}
                height={h - padTop - padBottom}
                fill="transparent"
              />

              {isHovered && (
                <line
                  x1={x}
                  y1={padTop}
                  x2={x}
                  y2={h - padBottom}
                  stroke="#71717a"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                  opacity="0.4"
                />
              )}

              {/* Accuracy Dot */}
              <circle
                cx={accPoints[i].x}
                cy={accPoints[i].y}
                r={isHovered ? 5.5 : 3.5}
                fill={isHovered ? '#ffffff' : '#0088ff'}
                stroke="#0088ff"
                strokeWidth={isHovered ? 2.5 : 1.5}
                className="transition-all duration-150"
                style={{
                  filter: isHovered ? 'drop-shadow(0 2px 5px rgba(0,136,255,0.4))' : 'none',
                }}
              />

              {/* Form Errors Dot */}
              <circle
                cx={errPoints[i].x}
                cy={errPoints[i].y}
                r={isHovered ? 5.5 : 3.5}
                fill={isHovered ? '#ffffff' : '#e11d48'}
                stroke="#e11d48"
                strokeWidth={isHovered ? 2.5 : 1.5}
                className="transition-all duration-150"
                style={{
                  filter: isHovered ? 'drop-shadow(0 2px 5px rgba(225,29,72,0.4))' : 'none',
                }}
              />

              {/* Completed Reps Dot */}
              <circle
                cx={repPoints[i].x}
                cy={repPoints[i].y}
                r={isHovered ? 5.5 : 3.5}
                fill={isHovered ? '#ffffff' : '#00a86b'}
                stroke="#00a86b"
                strokeWidth={isHovered ? 2.5 : 1.5}
                className="transition-all duration-150"
                style={{
                  filter: isHovered ? 'drop-shadow(0 2px 5px rgba(0,168,107,0.4))' : 'none',
                }}
              />
            </g>
          );
        })}
      </svg>

      {/* Bottom Chart Legend */}
      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6 mt-2 text-[11px] sm:text-xs">
        <div className="flex items-center gap-1.5 sm:gap-2 text-zinc-700 font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0088ff]" />
          <span>Form Accuracy (%)</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 text-zinc-700 font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-[#e11d48]" />
          <span>Form Corrections</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 text-zinc-700 font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-[#00a86b]" />
          <span>Completed Reps</span>
        </div>
      </div>
    </div>
  );
};

// ── FitSense Exercise Distribution Horizontal Bar Chart ────────────────────────
interface ExerciseDistributionItem {
  name: string;
  workouts: number;
  color: string;
}

const ExerciseDistributionChart: React.FC<{ items: ExerciseDistributionItem[] }> = ({ items }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (items.length === 0) {
    return (
      <div className="w-full min-h-[220px] flex flex-col items-center justify-center text-zinc-400 gap-2 border border-dashed border-zinc-200 rounded-xl bg-zinc-50/50">
        <Dumbbell className="w-8 h-8 text-zinc-300" />
        <p className="text-sm font-medium text-zinc-600">No exercise sessions logged yet</p>
        <p className="text-xs text-zinc-400">Exercise distribution updates automatically from athlete workouts.</p>
      </div>
    );
  }

  const max = Math.max(...items.map((s) => s.workouts), 1);

  return (
    <div className="w-full flex flex-col justify-center h-full min-h-[220px] pt-4 select-none">
      <div className="flex flex-col gap-4 relative">
        {/* Left Vertical Axis Line */}
        <div className="absolute left-[110px] top-0 bottom-0 w-[1.5px] bg-zinc-200" />

        {items.map((ex, i) => {
          const isHovered = hoveredIdx === i;
          const pct = Math.round((ex.workouts / max) * 100);

          return (
            <div
              key={ex.name}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="flex items-center gap-4 cursor-pointer group transition-all"
            >
              {/* Label */}
              <div className="w-24 text-right">
                <span
                  className={`text-xs font-semibold transition-colors truncate block ${
                    isHovered ? 'text-zinc-900 font-bold' : 'text-zinc-600'
                  }`}
                >
                  {ex.name}
                </span>
              </div>

              {/* Bar Track & Fill */}
              <div className="flex-1 h-10 bg-zinc-100 rounded-md relative overflow-hidden border border-zinc-200/60">
                <div
                  className="h-full transition-all duration-500 ease-out relative group-hover:brightness-95 rounded-sm"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: ex.color,
                    boxShadow: isHovered ? `0 2px 8px ${ex.color}50` : 'none',
                  }}
                >
                  <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>

              {/* Value / Badge */}
              <div className="w-14 text-left">
                <span
                  className={`text-xs font-mono font-bold transition-all ${
                    isHovered ? 'text-zinc-900 scale-105' : 'text-zinc-500'
                  }`}
                >
                  {ex.workouts}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ── Main Dashboard Component ───────────────────────────────────────────────────
interface DashboardProps {
  onNavigate: (page: any) => void;
}

// Returns today's date as YYYY-MM-DD in local time
const getTodayISO = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// Returns first day of current month as YYYY-MM-DD
const getStartOfMonthISO = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
};

export interface RecentActivityItem {
  id?: number;
  user: string;
  email?: string;
  workout: string;
  plan?: string;
  accuracy: number;
  status: 'Completed' | 'Active' | 'Info';
  time: string;
  date?: string;
  completedAt?: string;
}

export interface RecentSubscriberItem {
  id: number;
  name: string;
  email: string;
  subscriptionTier: string;
  subscriptionStatus: string;
  daysRemaining: number;
  subscriptionEndDate?: string | null;
  registered?: string;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const [baseStats, setBaseStats] = useState({ totalUsers: 0, activeUsers: 0, completedWorkouts: 0, avgAccuracy: 0 });
  const [recentActivity, setRecentActivity] = useState<RecentActivityItem[]>([]);
  const [recentSubscribers, setRecentSubscribers] = useState<RecentSubscriberItem[]>([]);
  const [startDate, setStartDate] = useState(getStartOfMonthISO);
  const [endDate, setEndDate] = useState(getTodayISO);
  const [trendData, setTrendData] = useState<WorkoutTrendPoint[]>([]);
  const [exerciseDistribution, setExerciseDistribution] = useState<ExerciseDistributionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const startInputRef = useRef<HTMLInputElement>(null);
  const endInputRef = useRef<HTMLInputElement>(null);

  // 1. Initial load for general stats and recent activity
  useEffect(() => {
    const token = localStorage.getItem('fitsense_admin_token');
    if (!token) return;

    // Fetch Stats
    axios
      .get(`${BACKEND_URL}/admin/stats`, {
        headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
        timeout: 45000,
      })
      .then((res) => {
        if (res.data) {
          setBaseStats({
            totalUsers: res.data.totalUsers ?? 0,
            activeUsers: res.data.activeUsers ?? 0,
            completedWorkouts: res.data.completedWorkouts ?? 0,
            avgAccuracy: res.data.avgAccuracy ?? 0,
          });
        }
      })
      .catch((err) => {
        console.error('Failed to load stats:', err);
      });

    // Fetch Recent Activity
    axios
      .get(`${BACKEND_URL}/admin/activity`, {
        headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
        timeout: 45000,
      })
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          const mapped: RecentActivityItem[] = res.data.slice(0, 5).map((item: any) => ({
            id: item.id,
            user: item.user || item.email || 'Athlete',
            email: item.email || '',
            workout: item.workout || 'Workout Routine',
            plan: item.plan || item.workout,
            accuracy: Math.round(item.accuracy ?? 0),
            status: item.status || 'Completed',
            time: item.time || 'Recent',
            date: item.date || (item.completedAt ? item.completedAt.split('T')[0] : ''),
            completedAt: item.completedAt,
          }));
          setRecentActivity(mapped);
        } else {
          setRecentActivity([]);
        }
      })
      .catch((err) => {
        console.error('Failed to load activity:', err);
      });

    // Fetch Recent Subscribed (Paid Pro Monthly & Yearly)
    axios
      .get(`${BACKEND_URL}/subscription/admin/stats`, {
        headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
        timeout: 45000,
      })
      .then((res) => {
        const list = Array.isArray(res.data?.subscribers) ? res.data.subscribers : [];
        const paid = list
          .filter((s: any) => {
            const tier = String(s.subscriptionTier || '').toUpperCase();
            return tier === 'MONTHLY' || tier === 'YEARLY';
          })
          .sort((a: any, b: any) => {
            const aTime = a.subscriptionEndDate
              ? new Date(a.subscriptionEndDate).getTime() - (a.subscriptionTier === 'YEARLY' ? 365 : 30) * 86400000
              : 0;
            const bTime = b.subscriptionEndDate
              ? new Date(b.subscriptionEndDate).getTime() - (b.subscriptionTier === 'YEARLY' ? 365 : 30) * 86400000
              : 0;
            if (bTime !== aTime) return bTime - aTime;
            return Number(b.id || 0) - Number(a.id || 0);
          })
          .slice(0, 5)
          .map((s: any) => ({
            id: Number(s.id),
            name: s.name || s.email || 'Athlete',
            email: s.email || '',
            subscriptionTier: String(s.subscriptionTier || '').toUpperCase(),
            subscriptionStatus: String(s.subscriptionStatus || 'ACTIVE').toUpperCase(),
            daysRemaining: Number(s.daysRemaining ?? 0),
            subscriptionEndDate: s.subscriptionEndDate || null,
            registered: s.registered || '-',
          }));
        setRecentSubscribers(paid);
      })
      .catch((err) => {
        console.error('Failed to load recent subscribers:', err);
      });
  }, []);

  // 2. Fetch Analytics (Trend & Exercise Distribution) whenever date range changes
  useEffect(() => {
    const token = localStorage.getItem('fitsense_admin_token');
    if (!token) return;

    setIsLoading(true);
    axios
      .get(`${BACKEND_URL}/admin/analytics`, {
        params: { startDate, endDate },
        headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
        timeout: 45000,
      })
      .then((res) => {
        if (res.data) {
          setTrendData(Array.isArray(res.data.trend) ? res.data.trend : []);
          setExerciseDistribution(Array.isArray(res.data.distribution) ? res.data.distribution : []);
        }
      })
      .catch((err) => {
        console.error('Failed to load analytics:', err);
        setTrendData([]);
        setExerciseDistribution([]);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [startDate, endDate]);

  // Format YYYY-MM-DD -> DD/MM/YYYY for UI display
  const formatDateDisplay = (isoStr: string) => {
    if (!isoStr) return '';
    const parts = isoStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return isoStr;
  };

  // Compute date range duration multiplier for live dynamic stats
  const daysDiff = useMemo(() => {
    const s = new Date(startDate);
    const e = new Date(endDate);
    if (isNaN(s.getTime()) || isNaN(e.getTime())) return 11;
    return Math.max(1, Math.round(Math.abs(e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1);
  }, [startDate, endDate]);

  const stats = useMemo(() => {
    return {
      totalUsers: baseStats.totalUsers.toLocaleString(),
      activeUsers: baseStats.activeUsers.toLocaleString(),
      completedWorkouts: baseStats.completedWorkouts.toLocaleString(),
      avgAccuracy: `${baseStats.avgAccuracy}%`,
    };
  }, [baseStats]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 sm:space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 flex items-center gap-2">
            Dashboard
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Live Overview
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-0.5 sm:mt-1">Exercise form accuracy, workout volume, and user progress metrics.</p>
        </div>

        {/* Date Range Picker (Light Mode & Fully Working) */}
        <div className="flex items-center justify-between gap-1.5 sm:gap-2.5 bg-white p-1 sm:p-1.5 rounded-2xl border border-zinc-200 shadow-sm w-full sm:w-auto">
          {/* Start Date Button / Input */}
          <div
            onClick={() => {
              if (startInputRef.current && 'showPicker' in HTMLInputElement.prototype) {
                try {
                  startInputRef.current.showPicker();
                } catch {}
              }
            }}
            className="relative flex-1 sm:flex-initial flex items-center justify-center gap-2 sm:gap-2.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-zinc-800 text-[11px] sm:text-xs font-mono font-semibold transition-all cursor-pointer group"
          >
            <span>{formatDateDisplay(startDate)}</span>
            <Calendar className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-700 transition-colors flex-shrink-0" />
            <input
              ref={startInputRef}
              type="date"
              value={startDate}
              onChange={(e) => {
                const newStart = e.target.value;
                setStartDate(newStart);
                if (newStart > endDate) setEndDate(newStart);
              }}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            />
          </div>

          {/* Separator */}
          <span className="text-[11px] sm:text-xs font-medium text-zinc-400 select-none px-0.5">to</span>

          {/* End Date Button / Input */}
          <div
            onClick={() => {
              if (endInputRef.current && 'showPicker' in HTMLInputElement.prototype) {
                try {
                  endInputRef.current.showPicker();
                } catch {}
              }
            }}
            className="relative flex-1 sm:flex-initial flex items-center justify-center gap-2 sm:gap-2.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-zinc-800 text-[11px] sm:text-xs font-mono font-semibold transition-all cursor-pointer group"
          >
            <span>{formatDateDisplay(endDate)}</span>
            <Calendar className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-700 transition-colors flex-shrink-0" />
            <input
              ref={endInputRef}
              type="date"
              value={endDate}
              min={startDate}
              onChange={(e) => {
                const newEnd = e.target.value;
                setEndDate(newEnd);
                if (newEnd < startDate) setStartDate(newEnd);
              }}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            />
          </div>
        </div>
      </div>

      {/* KPI Stats Row (Dynamically changes with date range) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl p-5 border border-zinc-100 shadow-sm hover:shadow-md hover:border-zinc-200 transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Total Users</span>
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-zinc-900 mt-2 tracking-tight">{stats.totalUsers}</p>
          <div className="flex items-center gap-1.5 mt-2 text-xs">
            <span className="text-blue-700 bg-blue-50 font-semibold px-1.5 py-0.5 rounded flex items-center">
              <ArrowUpRight className="w-3.5 h-3.5" /> Registered
            </span>
            <span className="text-zinc-400">Total Athletes</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-zinc-100 shadow-sm hover:shadow-md hover:border-zinc-200 transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Active Users</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 group-hover:scale-110 transition-transform">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-zinc-900 mt-2 tracking-tight">{stats.activeUsers}</p>
          <div className="flex items-center gap-1.5 mt-2 text-xs">
            <span className="text-emerald-700 bg-emerald-50 font-semibold px-1.5 py-0.5 rounded flex items-center">
              <ArrowUpRight className="w-3.5 h-3.5" /> In Range
            </span>
            <span className="text-zinc-400">{daysDiff} days</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-zinc-100 shadow-sm hover:shadow-md hover:border-zinc-200 transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Completed Workouts</span>
            <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 group-hover:scale-110 transition-transform">
              <Dumbbell className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-zinc-900 mt-2 tracking-tight">{stats.completedWorkouts}</p>
          <div className="flex items-center gap-1.5 mt-2 text-xs">
            <span className="text-purple-700 bg-purple-50 font-semibold px-1.5 py-0.5 rounded flex items-center">
              <ArrowUpRight className="w-3.5 h-3.5" /> Logged
            </span>
            <span className="text-zinc-400">Total Sessions</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-zinc-100 shadow-sm hover:shadow-md hover:border-zinc-200 transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Avg AI Form Accuracy</span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 group-hover:scale-110 transition-transform">
              <Target className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-zinc-900 mt-2 tracking-tight">{stats.avgAccuracy}</p>
          <div className="flex items-center gap-1.5 mt-2 text-xs">
            <span className="text-amber-700 bg-amber-50 font-semibold px-1.5 py-0.5 rounded flex items-center">
              <ArrowUpRight className="w-3.5 h-3.5" /> Overall
            </span>
            <span className="text-zinc-400">Average Score</span>
          </div>
        </div>
      </div>

      {/* ── Main Charts (Dynamically connected to selected date range) ─────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left: AI Performance & Workout Trend */}
        <div className="xl:col-span-2 bg-white rounded-2xl p-6 border border-zinc-100 shadow-sm flex flex-col justify-between">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <h2 className="text-base font-bold text-zinc-900 tracking-wide flex items-center gap-2">
                AI Form & Workout Performance Trend
                {isLoading && <span className="text-xs font-normal text-zinc-400 animate-pulse">(Updating...)</span>}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Showing data from <span className="font-semibold text-zinc-700">{formatDateDisplay(startDate)}</span> to{' '}
                <span className="font-semibold text-zinc-700">{formatDateDisplay(endDate)}</span> ({daysDiff} days)
              </p>
            </div>
          </div>

          <WorkoutPerformanceChart data={trendData} />
        </div>

        {/* Right: Exercise Distribution */}
        <div className="bg-white rounded-2xl p-6 border border-zinc-100 shadow-sm flex flex-col">
          <div className="mb-2">
            <h2 className="text-base font-bold text-zinc-900 tracking-wide">Exercise Distribution</h2>
            <p className="text-xs text-zinc-500 mt-0.5">Top exercises by completed sessions in range</p>
          </div>

          <div className="flex-1 flex items-center">
            <ExerciseDistributionChart items={exerciseDistribution} />
          </div>
        </div>
      </div>

      {/* ── Bottom Split: Recent Workout Activity (Left) + Recent Subscribed (Right) ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Left Half: Recent Workout Activity */}
        <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm overflow-hidden min-w-0 flex flex-col">
          <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-zinc-900">Recent Workout Activity</h2>
              <p className="text-xs text-zinc-500 mt-0.5 truncate">Live sessions, completed workouts, and form accuracy scores</p>
            </div>
            <button
              onClick={() => onNavigate('performance')}
              className="text-xs font-semibold text-[#8B0000] hover:text-[#700000] flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            >
              View All <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
                <tr>
                  <th className="px-4 py-3">Athlete</th>
                  <th className="px-3 py-3">Workout</th>
                  <th className="px-3 py-3">Accuracy</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {recentActivity.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-10 text-zinc-400 text-sm">
                      No workout activity recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentActivity.map((row, i) => {
                    const formattedDate = row.completedAt
                      ? new Date(row.completedAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : row.date
                      ? (() => {
                          const parts = row.date.split('-');
                          if (parts.length === 3) {
                            const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
                            return !isNaN(d.getTime())
                              ? d.toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })
                              : row.date;
                          }
                          return row.date;
                        })()
                      : 'Recent';

                    const formattedTime = row.completedAt
                      ? new Date(row.completedAt).toLocaleTimeString('en-US', {
                          hour: 'numeric',
                          minute: '2-digit',
                          hour12: true,
                        })
                      : row.time;

                    return (
                      <tr key={i} className="hover:bg-zinc-50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 rounded-full bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center text-xs font-bold flex-shrink-0">
                              {row.user[0]}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-zinc-800 truncate max-w-[120px]">{row.user}</p>
                              {row.email && <p className="text-[10px] text-zinc-400 truncate max-w-[120px]">{row.email}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs font-medium text-zinc-700">
                          <p className="truncate max-w-[140px]">{row.workout}</p>
                          {row.plan && row.plan !== row.workout && (
                            <p className="text-[10px] text-zinc-400 truncate max-w-[140px]">{row.plan}</p>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={cn(
                              'text-[11px] font-bold px-2 py-0.5 rounded-md border inline-block',
                              row.accuracy >= 90
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                : row.accuracy >= 75
                                ? 'bg-yellow-50 text-yellow-700 border-yellow-100'
                                : 'bg-red-50 text-red-600 border-red-100'
                            )}
                          >
                            {row.accuracy}%
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${
                              row.status === 'Completed'
                                ? 'bg-emerald-50 text-emerald-700'
                                : row.status === 'Active'
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-zinc-100 text-zinc-600'
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-[11px] font-semibold text-zinc-800">
                              {formattedDate}
                            </span>
                            <span className="text-[10px] text-zinc-400 font-mono mt-0.5">
                              {formattedTime}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Half: Recent Subscribed */}
        <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm overflow-hidden min-w-0 flex flex-col">
          <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-zinc-900">Recent Subscribed</h2>
              <p className="text-xs text-zinc-500 mt-0.5 truncate">Latest FitSense Pro Monthly &amp; Yearly subscribers</p>
            </div>
            <button
              onClick={() => onNavigate('subscriptions')}
              className="text-xs font-semibold text-[#8B0000] hover:text-[#700000] flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            >
              View All <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
                <tr>
                  <th className="px-4 py-3">Subscriber</th>
                  <th className="px-3 py-3">Plan</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3">Cycle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {recentSubscribers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-10 text-zinc-400 text-sm">
                      No paid subscribers yet.
                    </td>
                  </tr>
                ) : (
                  recentSubscribers.map((sub) => {
                    const isYearly = sub.subscriptionTier === 'YEARLY';
                    const formattedEnd = sub.subscriptionEndDate
                      ? new Date(sub.subscriptionEndDate).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : '-';

                    return (
                      <tr key={sub.id} className="hover:bg-zinc-50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 rounded-full bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center text-xs font-bold flex-shrink-0">
                              {(sub.name || 'A')[0]}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-zinc-800 truncate max-w-[140px]">{sub.name}</p>
                              {sub.email && <p className="text-[10px] text-zinc-400 truncate max-w-[140px]">{sub.email}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span
                            className={cn(
                              'text-[11px] font-bold px-2 py-0.5 rounded-md border inline-block',
                              isYearly
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-rose-50 text-[#8B0000] border-rose-200'
                            )}
                          >
                            {isYearly ? 'Pro Yearly · ₱2,388' : 'Pro Monthly · ₱299'}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={cn(
                              'text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap',
                              sub.subscriptionStatus === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700'
                                : sub.subscriptionStatus === 'EXPIRED'
                                ? 'bg-zinc-100 text-zinc-600'
                                : 'bg-rose-50 text-rose-700'
                            )}
                          >
                            {sub.subscriptionStatus === 'ACTIVE' ? 'Active' : sub.subscriptionStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-[11px] font-semibold text-zinc-800">
                              {sub.daysRemaining}d left
                            </span>
                            <span className="text-[10px] text-zinc-400 font-mono mt-0.5">
                              Ends {formattedEnd}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
