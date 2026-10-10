import React, { useState, useEffect } from 'react';
import { Search, Filter, Calendar, RefreshCw, AlertCircle } from 'lucide-react';
import { cn } from '../utils/cn';
import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'https://fit-sense-mobile-app-vsvn.onrender.com';

interface ActivityRow {
  id: number;
  user: string;
  email: string;
  workout: string;
  plan: string;
  status: 'Completed';
  accuracy: number;
  durationMins: number;
  energyKcal: number;
  date: string;
  time: string;
  completedAt: string;
}

const statusColor = {
  Completed: 'bg-green-50 text-green-600',
  Active: 'bg-blue-50 text-blue-600',
  Failed: 'bg-red-50 text-red-600',
};

export const Activity: React.FC = () => {
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterDate, setFilterDate] = useState('');

  const fetchActivity = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const res = await axios.get(`${BACKEND_URL}/admin/activity`, {
        headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
        timeout: 45000,
      });
      setRows(res.data);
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

  useEffect(() => { fetchActivity(); }, []);

  const handleRelogin = () => {
    localStorage.removeItem('fitsense_admin_token');
    localStorage.removeItem('fitsense_admin_user');
    window.location.reload();
  };

  const filtered = rows.filter(row => {
    const matchSearch =
      row.user.toLowerCase().includes(search.toLowerCase()) ||
      row.workout.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === 'All' || row.status === filterStatus;
    const matchDate = !filterDate || row.date === filterDate;
    return matchSearch && matchStatus && matchDate;
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900">Activity / History</h1>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-[#8B0000]/10 text-[#8B0000] border border-[#8B0000]/20 shadow-xs">
              {filtered.length} Workout Sessions
            </span>
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1">
            Live workout session stream, telemetry logs, completed routines, and athlete precision tracking.
          </p>
        </div>
        <button
          onClick={fetchActivity}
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
              <button onClick={handleRelogin} className="font-semibold underline text-red-700 hover:text-red-900 cursor-pointer">Log In Again</button>
            ) : null}
            <button onClick={fetchActivity} className="font-semibold underline text-red-600 cursor-pointer">Retry</button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm p-3.5 sm:p-4 mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <input
            type="text"
            placeholder="Search user or workout..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 pr-4 py-2 text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all w-full"
          />
        </div>

        <div className="relative flex-1 sm:flex-initial min-w-[140px]">
          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <input
            type="date"
            value={filterDate}
            onChange={e => setFilterDate(e.target.value)}
            className="pl-9 pr-4 py-2 text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-700 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all w-full"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <Filter className="w-4 h-4 text-zinc-400 flex-shrink-0" />
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
            className="text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-700 px-3 py-2 focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer font-medium">
            {['All', 'Completed'].map(s => <option key={s}>{s}</option>)}
          </select>
        </div>

        {(search || filterStatus !== 'All' || filterDate) && (
          <button
            onClick={() => { setSearch(''); setFilterStatus('All'); setFilterDate(''); }}
            className="text-xs font-semibold text-zinc-400 hover:text-[#8B0000] transition-colors cursor-pointer ml-auto"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm overflow-hidden">
        <div className="px-6 py-3 border-b border-zinc-100 flex items-center justify-between">
          <p className="text-xs text-zinc-400 font-medium">{filtered.length} entries</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
              <tr>
                {['User', 'Workout', 'Accuracy', 'Duration', 'Energy', 'Status', 'Date', 'Time'].map(h => (
                  <th key={h} className="px-5 py-3.5 first:pl-6">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={8} className="text-center py-16">
                    <div className="flex flex-col items-center gap-2 text-zinc-400">
                      <RefreshCw className="w-6 h-6 animate-spin" />
                      <span className="text-sm">Loading activity...</span>
                    </div>
                  </td>
                </tr>
              )}
              {!loading && filtered.map(row => (
                <tr key={row.id} className="border-b border-zinc-50 last:border-0 hover:bg-zinc-50/50 transition-colors">
                  <td className="pl-6 pr-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center text-xs font-bold flex-shrink-0">
                        {row.user[0]}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-zinc-800">{row.user}</p>
                        <p className="text-[11px] text-zinc-400">{row.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-sm text-zinc-600 max-w-[180px]">
                    <p className="truncate font-medium">{row.workout}</p>
                    {row.plan !== row.workout && (
                      <p className="text-[11px] text-zinc-400 truncate">{row.plan}</p>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={cn(
                      'text-xs font-bold px-2 py-1 rounded-md border',
                      row.accuracy >= 90 ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                        row.accuracy >= 75 ? 'bg-yellow-50 text-yellow-700 border-yellow-100' :
                          'bg-red-50 text-red-600 border-red-100'
                    )}>
                      {row.accuracy}%
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-sm text-zinc-500">{row.durationMins} min</td>
                  <td className="px-4 py-3.5 text-sm text-zinc-500">{row.energyKcal} kcal</td>
                  <td className="px-4 py-3.5">
                    <span className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full', statusColor[row.status])}>
                      {row.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-sm text-zinc-500">{row.date}</td>
                  <td className="px-4 py-3.5 text-sm text-zinc-400">{row.time}</td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-16 text-zinc-400 text-sm">
                    {rows.length === 0 ? 'No workout sessions recorded yet.' : 'No results match your filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
