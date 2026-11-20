import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  DeviceEventEmitter,
  Linking,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  REMINDER_MESSAGES,
  ReminderKind,
  ReminderPermission,
  ReminderPrefs,
  SnoozedReminderState,
  cancelSnoozedReminder,
  disableWorkoutReminders,
  enableWorkoutReminders,
  formatReminderTime,
  getActiveSnoozeReminder,
  getReminderPermission,
  getReminderPrefs,
  updateReminderTime,
  updateReminderTypeToggle,
} from '../../services/workoutReminders';
import RemindMeLaterModal from './RemindMeLaterModal';

const formatHour12 = (hour24: number): number => hour24 % 12 || 12;

const toHour24 = (hour12: number, wantPM: boolean): number => {
  const clamped = Math.min(12, Math.max(1, hour12));
  return wantPM ? (clamped === 12 ? 12 : clamped + 12) : clamped === 12 ? 0 : clamped;
};

const formatNextReminderText = (nextDate: Date): string => {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const nextStart = new Date(nextDate.getFullYear(), nextDate.getMonth(), nextDate.getDate()).getTime();
  const diffDays = Math.round((nextStart - todayStart) / 86_400_000);
  const weekday = nextDate.toLocaleDateString('en-US', { weekday: 'long' });
  const dayLabel =
    diffDays === 0
      ? 'Today'
      : diffDays >= 7
        ? nextDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
        : weekday;
  return `Scheduled! Next reminder: ${dayLabel} at ${formatReminderTime(
    nextDate.getHours(),
    nextDate.getMinutes()
  )}`;
};

const REMINDER_TYPE_ITEMS: {
  kind: ReminderKind;
  title: string;
  scheduleHint: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
    {
      kind: 'reminder',
      title: 'Workout Reminder',
      scheduleHint: 'Training days at your reminder time (never on rest days)',
      icon: 'alarm-outline',
    },
    {
      kind: 'consistency',
      title: 'Workout Consistency',
      scheduleHint: 'At most once per week on a mid-week rest day',
      icon: 'sparkles-outline',
    },
    {
      kind: 'followup',
      title: 'Workout Follow-up',
      scheduleHint: '2 hours after reminder if workout is not logged yet',
      icon: 'refresh-circle-outline',
    },
  ];

export default function WorkoutReminderCard() {
  const [prefs, setPrefs] = useState<ReminderPrefs | null>(null);
  const [draftHour, setDraftHour] = useState<number>(18);
  const [draftMinute, setDraftMinute] = useState<number>(0);
  const [hourInput, setHourInput] = useState<string>('6');
  const [minuteInput, setMinuteInput] = useState<string>('00');
  const [permission, setPermission] = useState<ReminderPermission>('undetermined');
  const [isToggling, setIsToggling] = useState(false);
  const [isSavingTime, setIsSavingTime] = useState(false);
  const [activeSnooze, setActiveSnooze] = useState<SnoozedReminderState | null>(null);
  const [snoozeModalVisible, setSnoozeModalVisible] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'success' | 'warning' | 'error'>('success');

  const syncDraftFromPrefs = useCallback((loaded: ReminderPrefs) => {
    setDraftHour(loaded.hour);
    setDraftMinute(loaded.minute);
    setHourInput(String(formatHour12(loaded.hour)));
    setMinuteInput(String(loaded.minute).padStart(2, '0'));
  }, []);

  const load = useCallback(async () => {
    const [loadedPrefs, loadedPermission, loadedSnooze] = await Promise.all([
      getReminderPrefs(),
      getReminderPermission(),
      getActiveSnoozeReminder(),
    ]);
    setPrefs(loadedPrefs);
    setPermission(loadedPermission);
    setActiveSnooze(loadedSnooze);
    syncDraftFromPrefs(loadedPrefs);
  }, [syncDraftFromPrefs]);

  useEffect(() => {
    let active = true;
    Promise.all([getReminderPrefs(), getReminderPermission(), getActiveSnoozeReminder()]).then(
      ([loadedPrefs, loadedPermission, loadedSnooze]) => {
        if (!active) return;
        setPrefs(loadedPrefs);
        setPermission(loadedPermission);
        setActiveSnooze(loadedSnooze);
        syncDraftFromPrefs(loadedPrefs);
      }
    );
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    const reminderSub = DeviceEventEmitter.addListener('REMINDERS_UPDATED', () => {
      load();
    });
    return () => {
      active = false;
      sub.remove();
      reminderSub.remove();
    };
  }, [load, syncDraftFromPrefs]);

  const promptSettingsIfDenied = () => {
    Alert.alert(
      'Notifications are off',
      'Allow notifications for FitSense in your device settings to receive workout reminders.',
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]
    );
  };

  const handleMasterToggle = async (next: boolean) => {
    if (!prefs || isToggling) return;
    setIsToggling(true);
    setStatusMessage(null);
    try {
      if (next) {
        const result = await enableWorkoutReminders();
        setPermission(result.permission);
        if (result.permission !== 'granted') {
          promptSettingsIfDenied();
          return;
        }
        const refreshed = await getReminderPrefs();
        setPrefs(refreshed);
        if (refreshed.timeConfigured !== true) {
          setStatusTone('warning');
          setStatusMessage('Set your preferred reminder time below and tap Done to schedule.');
        } else if (result.scheduled > 0 && result.nextScheduledAt) {
          setStatusTone('success');
          setStatusMessage(formatNextReminderText(new Date(result.nextScheduledAt)));
        }
      } else {
        await disableWorkoutReminders();
        setPrefs({ ...prefs, enabled: false });
        setStatusMessage(null);
      }
    } finally {
      setIsToggling(false);
    }
  };

  const handleKindToggle = async (kind: ReminderKind, nextValue: boolean) => {
    if (!prefs || isToggling) return;
    setIsToggling(true);
    setStatusMessage(null);
    try {
      const result = await updateReminderTypeToggle(kind, nextValue);
      setPermission(result.permission);
      if (nextValue && result.permission !== 'granted') {
        promptSettingsIfDenied();
        return;
      }
      const refreshed = await getReminderPrefs();
      setPrefs(refreshed);
      if (nextValue && refreshed.timeConfigured !== true) {
        setStatusTone('warning');
        setStatusMessage('Set your preferred reminder time below and tap Done to schedule.');
      }
    } finally {
      setIsToggling(false);
    }
  };

  const setDraftTime = (hour: number, minute: number) => {
    const safeH = ((hour % 24) + 24) % 24;
    const safeM = ((minute % 60) + 60) % 60;
    setDraftHour(safeH);
    setDraftMinute(safeM);
    setHourInput(String(formatHour12(safeH)));
    setMinuteInput(String(safeM).padStart(2, '0'));
    setStatusMessage(null);
  };

  const resolveDraftInputs = () => {
    const wantPM = draftHour >= 12;
    const rawHour = parseInt(hourInput, 10);
    const h12 =
      hourInput.trim().length > 0 && !Number.isNaN(rawHour)
        ? Math.min(12, Math.max(1, rawHour))
        : formatHour12(draftHour);
    const rawMin = parseInt(minuteInput, 10);
    const min =
      minuteInput.trim().length > 0 && !Number.isNaN(rawMin)
        ? Math.min(59, Math.max(0, rawMin))
        : draftMinute;
    return {
      h12,
      hour24: toHour24(h12, wantPM),
      minute: min,
    };
  };

  const handleHourTextChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '').slice(0, 2);
    setHourInput(digits);
    if (digits.length > 0) {
      const parsed = parseInt(digits, 10);
      if (parsed >= 1 && parsed <= 12) {
        setDraftHour(toHour24(parsed, draftHour >= 12));
        setStatusMessage(null);
      }
    }
  };

  const handleHourBlur = () => {
    const { h12, hour24 } = resolveDraftInputs();
    setDraftHour(hour24);
    setHourInput(String(h12));
  };

  const handleMinuteTextChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '').slice(0, 2);
    setMinuteInput(digits);
    if (digits.length > 0) {
      const parsed = Math.min(59, Math.max(0, parseInt(digits, 10)));
      setDraftMinute(parsed);
      setStatusMessage(null);
    }
  };

  const handleMinuteBlur = () => {
    const { minute } = resolveDraftInputs();
    setDraftMinute(minute);
    setMinuteInput(String(minute).padStart(2, '0'));
  };

  const handleStepHour = (delta: number) => {
    const current12 = formatHour12(draftHour);
    const next12 = ((current12 - 1 + delta + 12) % 12) + 1;
    setDraftTime(toHour24(next12, draftHour >= 12), draftMinute);
  };

  const handleStepMinute = (delta: number) => {
    const nextMin = (draftMinute + delta + 60) % 60;
    setDraftTime(draftHour, nextMin);
  };

  const handleDoneSaveTime = async () => {
    if (!prefs || isSavingTime) return;
    const { h12, hour24, minute } = resolveDraftInputs();
    setDraftHour(hour24);
    setDraftMinute(minute);
    setHourInput(String(h12));
    setMinuteInput(String(minute).padStart(2, '0'));

    setIsSavingTime(true);
    setStatusMessage(null);
    try {
      const result = await updateReminderTime(hour24, minute);
      setPermission(result.permission);
      if (result.permission !== 'granted') {
        promptSettingsIfDenied();
        return;
      }
      const refreshed = await getReminderPrefs();
      setPrefs(refreshed);
      syncDraftFromPrefs(refreshed);

      const formattedTime = formatReminderTime(refreshed.hour, refreshed.minute);
      if (result.error) {
        setStatusTone('error');
        setStatusMessage(`Could not schedule reminder: ${result.error}`);
      } else if (result.scheduled > 0 && result.nextScheduledAt) {
        setStatusTone('success');
        setStatusMessage(formatNextReminderText(new Date(result.nextScheduledAt)));
      } else if (result.skipped === 'no-schedule') {
        setStatusTone('warning');
        setStatusMessage(`Saved for ${formattedTime}, but no training days are set in your routine yet.`);
      } else if (result.skipped === 'profile-unavailable') {
        setStatusTone('warning');
        setStatusMessage(`Saved for ${formattedTime}, but could not load your training schedule yet.`);
      } else {
        setStatusTone('warning');
        setStatusMessage(`Saved for ${formattedTime}, but no upcoming reminder could be scheduled.`);
      }
    } finally {
      setIsSavingTime(false);
    }
  };

  if (!prefs) return null;

  const blocked = permission === 'denied';
  const enabled = prefs.enabled && !blocked;
  const hasUnconfirmedTime = enabled && prefs.timeConfigured !== true;
  const hasPendingChanges = draftHour !== prefs.hour || draftMinute !== prefs.minute || hasUnconfirmedTime;

  const isKindEnabled = (kind: ReminderKind): boolean => {
    if (!enabled) return false;
    if (kind === 'reminder') return prefs.workoutReminderEnabled !== false;
    if (kind === 'consistency') return prefs.consistencyReminderEnabled !== false;
    return prefs.followUpReminderEnabled !== false;
  };

  const isPM = draftHour >= 12;

  const handleSelectPeriod = (wantPM: boolean) => {
    if (wantPM === isPM) return;
    const nextHour24 = toHour24(formatHour12(draftHour), wantPM);
    setDraftTime(nextHour24, draftMinute);
  };

  return (
    <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
      {/* Header Row */}
      <View className="flex-row items-center justify-between mb-4">
        <View className="flex-row items-center flex-1 mr-3">
          <View className="w-10 h-10 rounded-2xl bg-[#FFF1F2] items-center justify-center mr-3 border border-[#FECDD3]/50">
            <Ionicons name="alarm-outline" size={19} color="#E61E4D" />
          </View>
          <View className="flex-1">
            <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
              WORKOUT REMINDERS
            </Text>
            <Text className="text-slate-400 text-xs font-medium">
              Device push reminders for your training schedule
            </Text>
          </View>
        </View>
        {isToggling ? (
          <ActivityIndicator size="small" color="#E61E4D" />
        ) : (
          <Switch
            value={enabled}
            onValueChange={handleMasterToggle}
            trackColor={{ false: '#E2E8F0', true: '#E61E4D' }}
            thumbColor="#FFFFFF"
            accessibilityLabel="Enable all workout reminders"
          />
        )}
      </View>

      {blocked && (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => Linking.openSettings()}
          className="bg-[#FFF1F2] border border-[#FECDD3] rounded-2xl px-4 py-3 mb-3 flex-row items-center"
        >
          <Ionicons name="alert-circle-outline" size={16} color="#E61E4D" style={{ marginRight: 8 }} />
          <Text className="flex-1 text-[#991B1B] text-xs font-semibold leading-4">
            Notifications are blocked for FitSense. Tap to open settings and allow them.
          </Text>
        </TouchableOpacity>
      )}

      {/* 1. Three Individual Reminder Type Toggles */}
      <View
        style={{
          borderTopWidth: 1,
          borderTopColor: '#F1F5F9',
          borderBottomWidth: 1,
          borderBottomColor: '#F1F5F9',
          paddingVertical: 10,
          gap: 10,
        }}
      >
        <Text style={{ color: '#94A3B8', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 }}>
          REMINDER CATEGORIES
        </Text>

        {REMINDER_TYPE_ITEMS.map((item) => {
          const active = isKindEnabled(item.kind);
          const msg = REMINDER_MESSAGES[item.kind];
          return (
            <View
              key={item.kind}
              style={{
                backgroundColor: active ? '#FFF1F2' : '#F8FAFC',
                borderColor: active ? '#FECDD3' : '#E2E8F0',
                borderWidth: 1,
                borderRadius: 18,
                padding: 12,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 10 }}>
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 10,
                      backgroundColor: active ? '#FFFFFF' : '#E2E8F0',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginRight: 10,
                    }}
                  >
                    <Ionicons
                      name={item.icon}
                      size={16}
                      color={active ? '#E61E4D' : '#475569'}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#0F172A', fontSize: 13, fontWeight: '800' }}>
                      {item.title}
                    </Text>
                    <Text style={{ color: '#64748B', fontSize: 10, fontWeight: '600', marginTop: 1 }}>
                      {item.scheduleHint}
                    </Text>
                  </View>
                </View>

                <Switch
                  value={active}
                  disabled={isToggling}
                  onValueChange={(val) => handleKindToggle(item.kind, val)}
                  trackColor={{ false: '#CBD5E1', true: '#E61E4D' }}
                  thumbColor="#FFFFFF"
                  accessibilityLabel={`Toggle ${item.title}`}
                />
              </View>

              <Text
                style={{
                  color: '#475569',
                  fontSize: 11,
                  fontWeight: '500',
                  marginTop: 8,
                  lineHeight: 15,
                  fontStyle: 'italic',
                }}
              >
                &ldquo;{msg.body}&rdquo;
              </Text>
            </View>
          );
        })}
      </View>

      {/* 2. Preferred Reminder Time Section */}
      <View
        style={{
          opacity: enabled ? 1 : 0.45,
          paddingTop: 14,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 10,
          }}
        >
          <Text style={{ color: '#94A3B8', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 }}>
            PREFERRED REMINDER TIME
          </Text>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 4,
              paddingHorizontal: 10,
              borderRadius: 10,
              backgroundColor: hasPendingChanges ? '#FFF1F2' : '#F8FAFC',
              borderWidth: 1,
              borderColor: hasPendingChanges ? '#FECDD3' : '#E2E8F0',
            }}
          >
            <Ionicons
              name="time-outline"
              size={13}
              color={hasPendingChanges ? '#E61E4D' : '#475569'}
              style={{ marginRight: 5 }}
            />
            <Text
              style={{
                color: hasPendingChanges ? '#E61E4D' : '#0F172A',
                fontSize: 12,
                fontWeight: '900',
              }}
            >
              {hasPendingChanges
                ? `Selected: ${formatReminderTime(draftHour, draftMinute)}`
                : formatReminderTime(draftHour, draftMinute)}
            </Text>
          </View>
        </View>

        {/* Clean Manual Hour : Minute + AM/PM Time Input */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#F8FAFC',
            borderRadius: 20,
            paddingVertical: 12,
            paddingHorizontal: 14,
            borderWidth: 1,
            borderColor: hasPendingChanges ? '#FECDD3' : '#E2E8F0',
          }}
        >
          {/* Hour Input */}
          <View style={{ alignItems: 'center', flex: 1 }}>
            <TouchableOpacity
              activeOpacity={0.75}
              disabled={!enabled}
              onPress={() => handleStepHour(1)}
              accessibilityRole="button"
              accessibilityLabel="Increase hour"
              style={{ width: 64, height: 32, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="chevron-up" size={18} color="#475569" />
            </TouchableOpacity>
            <View
              style={{
                width: 68,
                height: 50,
                borderRadius: 14,
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: '#E2E8F0',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <TextInput
                editable={enabled}
                value={hourInput}
                onChangeText={handleHourTextChange}
                onBlur={handleHourBlur}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
                placeholder="12"
                placeholderTextColor="#94A3B8"
                accessibilityLabel="Hour from 1 to 12"
                style={{
                  width: '100%',
                  color: '#0F172A',
                  fontSize: 22,
                  fontWeight: '900',
                  textAlign: 'center',
                  paddingVertical: 0,
                }}
              />
            </View>
            <TouchableOpacity
              activeOpacity={0.75}
              disabled={!enabled}
              onPress={() => handleStepHour(-1)}
              accessibilityRole="button"
              accessibilityLabel="Decrease hour"
              style={{ width: 64, height: 32, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="chevron-down" size={18} color="#475569" />
            </TouchableOpacity>
            <Text style={{ color: '#94A3B8', fontSize: 9, fontWeight: '800', letterSpacing: 0.6 }}>
              HOUR
            </Text>
          </View>

          <Text
            style={{
              color: '#0F172A',
              fontSize: 24,
              fontWeight: '900',
              marginHorizontal: 2,
              marginBottom: 14,
            }}
          >
            :
          </Text>

          {/* Minute Input */}
          <View style={{ alignItems: 'center', flex: 1 }}>
            <TouchableOpacity
              activeOpacity={0.75}
              disabled={!enabled}
              onPress={() => handleStepMinute(1)}
              accessibilityRole="button"
              accessibilityLabel="Increase minute"
              style={{ width: 64, height: 32, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="chevron-up" size={18} color="#475569" />
            </TouchableOpacity>
            <View
              style={{
                width: 68,
                height: 50,
                borderRadius: 14,
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: '#E2E8F0',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <TextInput
                editable={enabled}
                value={minuteInput}
                onChangeText={handleMinuteTextChange}
                onBlur={handleMinuteBlur}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
                placeholder="00"
                placeholderTextColor="#94A3B8"
                accessibilityLabel="Minute from 00 to 59"
                style={{
                  width: '100%',
                  color: '#0F172A',
                  fontSize: 22,
                  fontWeight: '900',
                  textAlign: 'center',
                  paddingVertical: 0,
                }}
              />
            </View>
            <TouchableOpacity
              activeOpacity={0.75}
              disabled={!enabled}
              onPress={() => handleStepMinute(-1)}
              accessibilityRole="button"
              accessibilityLabel="Decrease minute"
              style={{ width: 64, height: 32, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="chevron-down" size={18} color="#475569" />
            </TouchableOpacity>
            <Text style={{ color: '#94A3B8', fontSize: 9, fontWeight: '800', letterSpacing: 0.6 }}>
              MIN
            </Text>
          </View>

          {/* AM / PM Switch */}
          <View
            style={{
              marginLeft: 10,
              marginBottom: 14,
              backgroundColor: '#FFFFFF',
              borderRadius: 14,
              padding: 4,
              borderWidth: 1,
              borderColor: '#E2E8F0',
              gap: 4,
            }}
          >
            <TouchableOpacity
              activeOpacity={0.8}
              disabled={!enabled}
              onPress={() => handleSelectPeriod(false)}
              accessibilityRole="button"
              accessibilityLabel="AM"
              style={{
                minWidth: 52,
                height: 40,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: !isPM ? '#0F172A' : 'transparent',
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '900',
                  color: !isPM ? '#FFFFFF' : '#475569',
                }}
              >
                AM
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.8}
              disabled={!enabled}
              onPress={() => handleSelectPeriod(true)}
              accessibilityRole="button"
              accessibilityLabel="PM"
              style={{
                minWidth: 52,
                height: 40,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isPM ? '#0F172A' : 'transparent',
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '900',
                  color: isPM ? '#FFFFFF' : '#475569',
                }}
              >
                PM
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Done Button to Confirm & Save Manually Selected Time */}
        <TouchableOpacity
          activeOpacity={0.85}
          disabled={!enabled || isSavingTime}
          onPress={handleDoneSaveTime}
          accessibilityRole="button"
          accessibilityLabel={`Done, save reminder time ${formatReminderTime(draftHour, draftMinute)}`}
          style={{
            marginTop: 12,
            minHeight: 46,
            borderRadius: 16,
            backgroundColor: '#E61E4D',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 16,
          }}
        >
          {isSavingTime ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>
                Done
              </Text>
            </>
          )}
        </TouchableOpacity>

        {/* Active One-Time Snooze Banner or Remind Me Later Trigger */}
        {enabled && prefs.timeConfigured === true && (
          activeSnooze ? (
            <View
              style={{
                marginTop: 10,
                paddingHorizontal: 12,
                paddingVertical: 10,
                borderRadius: 14,
                backgroundColor: '#FFF1F2',
                borderWidth: 1,
                borderColor: '#FECDD3',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Ionicons name="timer-outline" size={16} color="#E61E4D" style={{ marginRight: 6 }} />
                <Text style={{ flex: 1, color: '#991B1B', fontSize: 12, fontWeight: '700' }}>
                  Postponed today: {formatReminderTime(
                    new Date(activeSnooze.scheduledAt).getHours(),
                    new Date(activeSnooze.scheduledAt).getMinutes()
                  )}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setSnoozeModalVisible(true)}
                accessibilityRole="button"
                accessibilityLabel="Change postponed reminder time"
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 10,
                  backgroundColor: '#FFFFFF',
                  borderWidth: 1,
                  borderColor: '#FECDD3',
                }}
              >
                <Text style={{ color: '#E61E4D', fontSize: 11, fontWeight: '800' }}>Change</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={async () => {
                  await cancelSnoozedReminder();
                  setStatusTone('warning');
                  setStatusMessage('Postponed reminder canceled. Regular schedule unchanged.');
                }}
                accessibilityRole="button"
                accessibilityLabel="Cancel postponed reminder"
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 10,
                  backgroundColor: '#FFFFFF',
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                }}
              >
                <Text style={{ color: '#475569', fontSize: 11, fontWeight: '800' }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setSnoozeModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Remind me later today"
              style={{
                marginTop: 10,
                minHeight: 42,
                borderRadius: 14,
                backgroundColor: '#F8FAFC',
                borderWidth: 1,
                borderColor: '#E2E8F0',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 14,
              }}
            >
              <Ionicons name="timer-outline" size={16} color="#E61E4D" style={{ marginRight: 6 }} />
              <Text style={{ color: '#0F172A', fontSize: 12, fontWeight: '800' }}>
                Remind Me Later
              </Text>
            </TouchableOpacity>
          )
        )}

        {/* Schedule Confirmation / Feedback Banner */}
        {statusMessage && (
          <View
            style={{
              marginTop: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderRadius: 12,
              backgroundColor:
                statusTone === 'error' ? '#FEF2F2' : statusTone === 'warning' ? '#FFFBEB' : '#ECFDF5',
              borderWidth: 1,
              borderColor:
                statusTone === 'error' ? '#FECACA' : statusTone === 'warning' ? '#FDE68A' : '#A7F3D0',
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <Ionicons
              name={
                statusTone === 'error'
                  ? 'alert-circle-outline'
                  : statusTone === 'warning'
                    ? 'information-circle-outline'
                    : 'checkmark-circle-outline'
              }
              size={16}
              color={statusTone === 'error' ? '#DC2626' : statusTone === 'warning' ? '#D97706' : '#059669'}
              style={{ marginRight: 6 }}
            />
            <Text
              style={{
                flex: 1,
                color: statusTone === 'error' ? '#991B1B' : statusTone === 'warning' ? '#92400E' : '#065F46',
                fontSize: 12,
                fontWeight: '700',
              }}
            >
              {statusMessage}
            </Text>
          </View>
        )}
      </View>

      <RemindMeLaterModal
        visible={snoozeModalVisible}
        onClose={() => setSnoozeModalVisible(false)}
        onSnoozed={(scheduledAt) => {
          setStatusTone('success');
          setStatusMessage(
            `Postponed! One-time reminder today at ${formatReminderTime(
              scheduledAt.getHours(),
              scheduledAt.getMinutes()
            )}`
          );
        }}
      />
    </View>
  );
}
