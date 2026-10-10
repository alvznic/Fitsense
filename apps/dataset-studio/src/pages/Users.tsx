import React, { useState, useEffect } from 'react';
import {
  Search,
  Filter,
  X,
  ChevronRight,
  User as UserIcon,
  Dumbbell,
  Calendar,
  MapPin,
  RefreshCw,
  AlertCircle,
  Edit2,
  Trash2,
  CheckCircle2,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { cn } from '../utils/cn';
import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'https://fit-sense-mobile-app-vsvn.onrender.com';

interface User {
  id: number;
  name: string;
  firstName?: string;
  lastName?: string;
  email: string;
  gender: string;
  age: number | string;
  goal: string;
  fitnessLevel: string;
  fitnessLevelNum?: number;
  registered: string;
  provider: string;
  sessionCount: number;
  status: 'Active' | 'Inactive';
}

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
  const [editGoal, setEditGoal] = useState('I wanna get bulks');
  const [editFitnessLevel, setEditFitnessLevel] = useState('Intermediate');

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

  // Open Edit Modal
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
    setEditGender(user.gender && user.gender !== '—' ? user.gender : 'Male');
    setEditAge(user.age && user.age !== '—' ? user.age : 22);
    setEditGoal(user.goal && user.goal !== '—' ? user.goal : 'I wanna get bulks');
    setEditFitnessLevel(user.fitnessLevel && user.fitnessLevel !== 'Unknown' ? user.fitnessLevel : 'Intermediate');
    setActionError(null);
  };

  // Submit Edit
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    setActionLoading(true);
    setActionError(null);

    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const res = await axios.patch(
        `${BACKEND_URL}/admin/users/${editingUser.id}`,
        {
          firstName: editFirstName.trim(),
          lastName: editLastName.trim(),
          email: editEmail.trim(),
          gender: editGender,
          age: Number(editAge) || 20,
          goal: editGoal.trim(),
          fitnessLevel: editFitnessLevel,
        },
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
      setToastMessage(`Account for "${updated.name}" updated successfully!`);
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
      u.email.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === 'All' || u.status === filterStatus;
    return matchSearch && matchStatus;
  });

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
            Manage registered athletes, profile parameters, training goals, and account access.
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
                placeholder="Search by name or email..."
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
              <table className="w-full min-w-[700px] text-left text-xs border-collapse">
                <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
                  <tr>
                    <th className="px-5 py-3.5">User</th>
                    <th className="px-4 py-3.5">Gender / Age</th>
                    <th className="px-4 py-3.5">Goal</th>
                    <th className="px-4 py-3.5">Level</th>
                    <th className="px-4 py-3.5">Sessions</th>
                    <th className="px-4 py-3.5">Registered</th>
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
                          <span className="text-sm">Loading users...</span>
                        </div>
                      </td>
                    </tr>
                  )}
                  {!loading &&
                    filtered.map((user) => (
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
                            <div className="w-8 h-8 rounded-full bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center text-xs font-bold flex-shrink-0">
                              {user.name[0]}
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-zinc-800">{user.name}</p>
                              <p className="text-xs text-zinc-400">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-sm text-zinc-600">
                          {user.gender}, {user.age}
                        </td>
                        <td className="px-4 py-3.5 text-sm text-zinc-600">{user.goal}</td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'text-[11px] font-semibold px-2 py-0.5 rounded-full',
                              user.fitnessLevel === 'Beginner'
                                ? 'bg-blue-50 text-blue-600'
                                : user.fitnessLevel === 'Intermediate'
                                  ? 'bg-yellow-50 text-yellow-700'
                                  : user.fitnessLevel === 'Advanced'
                                    ? 'bg-green-50 text-green-600'
                                    : 'bg-zinc-100 text-zinc-500'
                            )}
                          >
                            {user.fitnessLevel}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-sm text-zinc-500 font-mono">
                          {user.sessionCount}
                        </td>
                        <td className="px-4 py-3.5 text-sm text-zinc-500">{user.registered}</td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'text-[11px] font-semibold px-2 py-0.5 rounded-full',
                              user.status === 'Active'
                                ? 'bg-green-50 text-green-600'
                                : 'bg-zinc-100 text-zinc-500'
                            )}
                          >
                            {user.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={(e) => openEditModal(user, e)}
                              title="Edit user"
                              className="p-1.5 rounded-lg text-blue-700 bg-blue-50/60 hover:bg-blue-100 transition-colors border border-blue-200 cursor-pointer shadow-xs"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => openDeleteModal(user, e)}
                              title="Delete user"
                              className="p-1.5 rounded-lg text-red-600 bg-red-50 hover:bg-red-100 transition-colors border border-red-200 cursor-pointer shadow-xs"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <ChevronRight className="w-4 h-4 text-zinc-300 ml-1" />
                          </div>
                        </td>
                      </tr>
                    ))}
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

        {/* User Detail Panel (Responsive Modal on Mobile, Sidebar on Desktop) */}
        {selectedUser && (
          <div
            className="fixed inset-0 z-50 p-4 bg-black/60 backdrop-blur-xs flex items-center justify-center xl:static xl:z-auto xl:p-0 xl:bg-transparent xl:backdrop-blur-none xl:block xl:w-96 flex-shrink-0 animate-in fade-in duration-150"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedUser(null);
            }}
          >
            <div className="bg-white rounded-2xl shadow-2xl xl:shadow-sm border border-zinc-100 overflow-hidden xl:sticky xl:top-6 w-full max-w-lg xl:max-w-none max-h-[90vh] xl:max-h-[calc(100vh-3rem)] overflow-y-auto">
              {/* Profile Header */}
              <div className="bg-gradient-to-br from-[#8B0000] to-[#6a0000] px-6 py-6 relative">
                <button
                  onClick={() => setSelectedUser(null)}
                  className="absolute top-4 right-4 p-1 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
                  title="Close details"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="w-14 h-14 rounded-full bg-white/20 text-white text-2xl font-bold flex items-center justify-center mb-3 shadow-inner">
                  {selectedUser.name[0]}
                </div>
                <h3 className="text-white font-bold text-lg leading-tight">{selectedUser.name}</h3>
                <p className="text-white/75 text-xs mt-0.5">{selectedUser.email}</p>
                <span className="mt-2 inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/20 text-white/90">
                  via {selectedUser.provider}
                </span>
              </div>

              {/* Attributes Card */}
              <div className="px-5 pt-4">
                <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3.5">
                  {[
                    {
                      icon: <UserIcon className="w-4 h-4" />,
                      label: 'Gender / Age',
                      value: `${selectedUser.gender}, ${selectedUser.age} yrs`,
                    },
                    {
                      icon: <MapPin className="w-4 h-4" />,
                      label: 'Fitness Goal',
                      value: selectedUser.goal,
                    },
                    {
                      icon: <Dumbbell className="w-4 h-4" />,
                      label: 'Level',
                      value: selectedUser.fitnessLevel,
                    },
                    {
                      icon: <Calendar className="w-4 h-4" />,
                      label: 'Registered',
                      value: selectedUser.registered,
                    },
                    {
                      icon: <Dumbbell className="w-4 h-4" />,
                      label: 'Total Sessions',
                      value: `${selectedUser.sessionCount} completed`,
                    },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <span className="text-zinc-400 p-2 rounded-lg bg-zinc-50 border border-zinc-100">
                        {item.icon}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] text-zinc-400 font-semibold uppercase tracking-wider">
                          {item.label}
                        </p>
                        <p className="text-sm text-zinc-800 font-medium truncate">{item.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Admin Actions in Detail Panel */}
              <div className="p-5 border-t border-zinc-100 flex flex-col gap-2.5 mt-3">
                <button
                  onClick={() => openEditModal(selectedUser)}
                  className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-xs tracking-wide flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit User Details
                </button>
                <button
                  onClick={() => openDeleteModal(selectedUser)}
                  className="w-full py-2.5 px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 font-semibold text-xs tracking-wide flex items-center justify-center gap-2 border border-red-200/60 transition-all cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete User Account
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── EDIT USER MODAL ── */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget && !actionLoading) setEditingUser(null);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-zinc-200 animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center font-bold">
                  <Edit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-zinc-900">Edit User Account</h3>
                  <p className="text-xs text-zinc-500">Update account credentials & profile details</p>
                </div>
              </div>
              <button
                disabled={actionLoading}
                onClick={() => setEditingUser(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error Banner inside Modal */}
            {actionError && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{actionError}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSaveEdit} className="mt-5 space-y-4">
              {/* Names */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">First Name</label>
                  <input
                    type="text"
                    required
                    value={editFirstName}
                    onChange={(e) => setEditFirstName(e.target.value)}
                    placeholder="First name"
                    className="w-full px-3.5 py-2.5 text-sm font-medium text-zinc-900 placeholder-zinc-400 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 transition-all shadow-2xs"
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
                    className="w-full px-3.5 py-2.5 text-sm font-medium text-zinc-900 placeholder-zinc-400 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 transition-all shadow-2xs"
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
                  className="w-full px-3.5 py-2.5 text-sm font-medium text-zinc-900 placeholder-zinc-400 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 transition-all shadow-2xs"
                />
              </div>

              {/* Gender & Age */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Gender</label>
                  <select
                    value={editGender}
                    onChange={(e) => setEditGender(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 transition-all cursor-pointer shadow-2xs"
                  >
                    <option value="Male" className="text-zinc-900 bg-white">Male</option>
                    <option value="Female" className="text-zinc-900 bg-white">Female</option>
                    <option value="Other" className="text-zinc-900 bg-white">Other</option>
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
                    placeholder="25"
                    className="w-full px-3.5 py-2.5 text-sm font-medium text-zinc-900 placeholder-zinc-400 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 transition-all shadow-2xs"
                  />
                </div>
              </div>

              {/* Fitness Goal */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Fitness Goal</label>
                <input
                  type="text"
                  required
                  value={editGoal}
                  onChange={(e) => setEditGoal(e.target.value)}
                  placeholder="e.g. I wanna get bulks, I wanna get lean..."
                  className="w-full px-3.5 py-2.5 text-sm font-medium text-zinc-900 placeholder-zinc-400 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 transition-all shadow-2xs"
                />
              </div>

              {/* Fitness Level */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Fitness Level</label>
                <select
                  value={editFitnessLevel}
                  onChange={(e) => setEditFitnessLevel(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-medium text-zinc-900 border border-zinc-300 rounded-xl bg-zinc-50 focus:bg-white focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/30 transition-all cursor-pointer shadow-2xs"
                >
                  <option value="Beginner" className="text-zinc-900 bg-white">Beginner</option>
                  <option value="Intermediate" className="text-zinc-900 bg-white">Intermediate</option>
                  <option value="Advanced" className="text-zinc-900 bg-white">Advanced</option>
                </select>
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

            <h3 className="text-lg font-bold text-zinc-900 mb-1">Delete User Account?</h3>
            <p className="text-sm text-zinc-500 mb-4 leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <span className="font-semibold text-zinc-800">{deletingUser.name}</span> (
              {deletingUser.email})?
            </p>

            <div className="p-3 mb-5 bg-red-50/70 border border-red-200/70 rounded-xl text-left text-xs text-red-700">
              <p className="font-semibold mb-0.5">⚠️ This action cannot be undone:</p>
              <ul className="list-disc list-inside space-y-0.5 text-[11px] text-red-600">
                <li>User profile and credentials will be removed.</li>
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
