import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  DeviceEventEmitter,
  Linking,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  REMINDER_MESSAGES,
  ReminderKind,
  ReminderPermission,
  ReminderPrefs,
  disableWorkoutReminders,
  enableWorkoutReminders,
  formatReminderTime,
  getReminderPermission,
  getReminderPrefs,
  updateReminderTime,
  updateReminderTypeToggle,
} from '../../services/workoutReminders';

const TIME_STEP_MINUTES = 15;

const TIME_PRESETS: { label: string; timeLabel: string; hour: number; minute: number }[] = [
  { label: 'Morning', timeLabel: '7:00 AM', hour: 7, minute: 0 },
  { label: 'Midday', timeLabel: '12:00 PM', hour: 12, minute: 0 },
  { label: 'Afternoon', timeLabel: '4:00 PM', hour: 16, minute: 0 },
  { label: 'Evening', timeLabel: '6:00 PM', hour: 18, minute: 0 },
  { label: 'Night', timeLabel: '8:00 PM', hour: 20, minute: 0 },
];

const HOUR_ROWS: number[][] = [
  [1, 2, 3, 4, 5, 6],
  [7, 8, 9, 10, 11, 12],
];
const MINUTE_OPTIONS = [0, 15, 30, 45];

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

interface WorkoutReminderCardProps {
  trainingDays: string[];
  onEditDays?: () => void;
}

export default function WorkoutReminderCard({ trainingDays, onEditDays }: WorkoutReminderCardProps) {
  const [prefs, setPrefs] = useState<ReminderPrefs | null>(null);
  const [permission, setPermission] = useState<ReminderPermission>('undetermined');
  const [isToggling, setIsToggling] = useState(false);
  const [pickerExpanded, setPickerExpanded] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    const [loadedPrefs, loadedPermission] = await Promise.all([getReminderPrefs(), getReminderPermission()]);
    setPrefs(loadedPrefs);
    setPermission(loadedPermission);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getReminderPrefs(), getReminderPermission()]).then(([loadedPrefs, loadedPermission]) => {
      if (!active) return;
      setPrefs(loadedPrefs);
      setPermission(loadedPermission);
    });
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
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [load]);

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
    try {
      if (next) {
        const result = await enableWorkoutReminders();
        setPermission(result.permission);
        if (result.permission !== 'granted') {
          promptSettingsIfDenied();
          return;
        }
        await load();
      } else {
        await disableWorkoutReminders();
        setPrefs({ ...prefs, enabled: false });
      }
    } finally {
      setIsToggling(false);
    }
  };

  const handleKindToggle = async (kind: ReminderKind, nextValue: boolean) => {
    if (!prefs || isToggling) return;
    setIsToggling(true);
    try {
      const result = await updateReminderTypeToggle(kind, nextValue);
      setPermission(result.permission);
      if (nextValue && result.permission !== 'granted') {
        promptSettingsIfDenied();
        return;
      }
      await load();
    } finally {
      setIsToggling(false);
    }
  };

  const applyTime = (hour: number, minute: number) => {
    if (!prefs) return;
    const nextPrefs = { ...prefs, hour, minute };
    setPrefs(nextPrefs);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      updateReminderTime(hour, minute);
    }, 300);
  };

  const handleShiftTime = (deltaMinutes: number) => {
    if (!prefs) return;
    const total = (prefs.hour * 60 + prefs.minute + deltaMinutes + 24 * 60) % (24 * 60);
    const hour = Math.floor(total / 60);
    const minute = total % 60;
    applyTime(hour, minute);
  };

  if (!prefs) return null;

  const blocked = permission === 'denied';
  const enabled = prefs.enabled && !blocked;

  const isKindEnabled = (kind: ReminderKind): boolean => {
    if (!enabled) return false;
    if (kind === 'reminder') return prefs.workoutReminderEnabled !== false;
    if (kind === 'consistency') return prefs.consistencyReminderEnabled !== false;
    return prefs.followUpReminderEnabled !== false;
  };

  const isPM = prefs.hour >= 12;
  const displayHour12 = prefs.hour % 12 || 12;

  const handleSelectHour12 = (h12: number) => {
    const nextHour24 = isPM ? (h12 === 12 ? 12 : h12 + 12) : h12 === 12 ? 0 : h12;
    applyTime(nextHour24, prefs.minute);
  };

  const handleSelectPeriod = (wantPM: boolean) => {
    if (wantPM === isPM) return;
    const nextHour24 = wantPM ? (prefs.hour + 12) % 24 : (prefs.hour - 12 + 24) % 24;
    applyTime(nextHour24, prefs.minute);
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
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: '#F1F5F9',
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
          <TouchableOpacity
            activeOpacity={0.8}
            disabled={!enabled}
            onPress={() => setPickerExpanded((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={pickerExpanded ? 'Hide custom time picker' : 'Open custom time picker'}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 4,
              paddingHorizontal: 8,
              borderRadius: 10,
              backgroundColor: pickerExpanded ? '#FFF1F2' : '#F8FAFC',
            }}
          >
            <Text
              style={{
                color: '#E61E4D',
                fontSize: 11,
                fontWeight: '800',
                marginRight: 4,
              }}
            >
              {pickerExpanded ? 'Done' : 'Pick exact time'}
            </Text>
            <Ionicons
              name={pickerExpanded ? 'chevron-up' : 'chevron-down'}
              size={14}
              color="#E61E4D"
            />
          </TouchableOpacity>
        </View>

        {/* Full-Width Time Control Bar */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#F8FAFC',
            borderRadius: 18,
            padding: 6,
            borderWidth: 1,
            borderColor: '#E2E8F0',
          }}
        >
          <TouchableOpacity
            activeOpacity={0.75}
            disabled={!enabled}
            onPress={() => handleShiftTime(-TIME_STEP_MINUTES)}
            accessibilityRole="button"
            accessibilityLabel="15 minutes earlier"
            style={{
              minWidth: 64,
              height: 44,
              borderRadius: 14,
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: '#E2E8F0',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 10,
            }}
          >
            <Ionicons name="remove" size={16} color="#0F172A" />
            <Text style={{ color: '#0F172A', fontSize: 12, fontWeight: '800', marginLeft: 2 }}>
              15m
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            disabled={!enabled}
            onPress={() => setPickerExpanded((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={`Selected reminder time ${formatReminderTime(prefs.hour, prefs.minute)}. Tap to pick hour and minute.`}
            style={{
              flex: 1,
              height: 44,
              marginHorizontal: 8,
              borderRadius: 14,
              backgroundColor: pickerExpanded ? '#FFF1F2' : 'transparent',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name="time-outline"
              size={17}
              color="#E61E4D"
              style={{ marginRight: 6 }}
            />
            <Text
              style={{
                color: '#0F172A',
                fontSize: 17,
                fontWeight: '900',
              }}
            >
              {formatReminderTime(prefs.hour, prefs.minute)}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            disabled={!enabled}
            onPress={() => handleShiftTime(TIME_STEP_MINUTES)}
            accessibilityRole="button"
            accessibilityLabel="15 minutes later"
            style={{
              minWidth: 64,
              height: 44,
              borderRadius: 14,
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: '#E2E8F0',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 10,
            }}
          >
            <Ionicons name="add" size={16} color="#0F172A" />
            <Text style={{ color: '#0F172A', fontSize: 12, fontWeight: '800', marginLeft: 2 }}>
              15m
            </Text>
          </TouchableOpacity>
        </View>

        {/* Quick Time-of-Day Presets */}
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            marginTop: 10,
            gap: 6,
          }}
        >
          {TIME_PRESETS.map((preset) => {
            const isSelected = prefs.hour === preset.hour && prefs.minute === preset.minute;
            return (
              <TouchableOpacity
                key={preset.label}
                activeOpacity={0.8}
                disabled={!enabled}
                onPress={() => applyTime(preset.hour, preset.minute)}
                accessibilityRole="button"
                accessibilityLabel={`Set reminder to ${preset.label} ${preset.timeLabel}`}
                style={{
                  paddingHorizontal: 11,
                  paddingVertical: 8,
                  borderRadius: 12,
                  borderWidth: 1,
                  backgroundColor: isSelected ? '#E61E4D' : '#FFFFFF',
                  borderColor: isSelected ? '#E61E4D' : '#E2E8F0',
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    color: isSelected ? '#FFFFFF' : '#334155',
                  }}
                >
                  {preset.label} · {preset.timeLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Expandable Direct Hour / Minute / AM-PM Picker */}
        {pickerExpanded && enabled && (
          <View
            style={{
              marginTop: 12,
              padding: 12,
              borderRadius: 18,
              backgroundColor: '#F8FAFC',
              borderWidth: 1,
              borderColor: '#E2E8F0',
            }}
          >
            {/* Hour Header + AM/PM Switch */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 10,
              }}
            >
              <Text style={{ color: '#64748B', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 }}>
                SELECT HOUR
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  backgroundColor: '#FFFFFF',
                  borderRadius: 12,
                  padding: 3,
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                }}
              >
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => handleSelectPeriod(false)}
                  accessibilityRole="button"
                  accessibilityLabel="AM"
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 6,
                    borderRadius: 9,
                    backgroundColor: !isPM ? '#0F172A' : 'transparent',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '900',
                      color: !isPM ? '#FFFFFF' : '#475569',
                    }}
                  >
                    AM
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => handleSelectPeriod(true)}
                  accessibilityRole="button"
                  accessibilityLabel="PM"
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 6,
                    borderRadius: 9,
                    backgroundColor: isPM ? '#0F172A' : 'transparent',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '900',
                      color: isPM ? '#FFFFFF' : '#475569',
                    }}
                  >
                    PM
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 2 Rows of 6 Hours (1-6, 7-12) using equal flex columns */}
            {HOUR_ROWS.map((row, rowIdx) => (
              <View
                key={rowIdx}
                style={{
                  flexDirection: 'row',
                  gap: 6,
                  marginBottom: rowIdx === 0 ? 6 : 12,
                }}
              >
                {row.map((h) => {
                  const activeHour = displayHour12 === h;
                  return (
                    <TouchableOpacity
                      key={h}
                      activeOpacity={0.8}
                      onPress={() => handleSelectHour12(h)}
                      accessibilityRole="button"
                      accessibilityLabel={`Hour ${h}`}
                      style={{
                        flex: 1,
                        height: 40,
                        borderRadius: 12,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 1,
                        backgroundColor: activeHour ? '#E61E4D' : '#FFFFFF',
                        borderColor: activeHour ? '#E61E4D' : '#E2E8F0',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '900',
                          color: activeHour ? '#FFFFFF' : '#0F172A',
                        }}
                      >
                        {h}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}

            {/* Minute Selector (:00, :15, :30, :45) */}
            <Text
              style={{
                color: '#64748B',
                fontSize: 10,
                fontWeight: '900',
                letterSpacing: 0.8,
                marginBottom: 8,
              }}
            >
              SELECT MINUTE
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {MINUTE_OPTIONS.map((m) => {
                const activeMin = prefs.minute === m;
                return (
                  <TouchableOpacity
                    key={m}
                    activeOpacity={0.8}
                    onPress={() => applyTime(prefs.hour, m)}
                    accessibilityRole="button"
                    accessibilityLabel={`Minute ${String(m).padStart(2, '0')}`}
                    style={{
                      flex: 1,
                      height: 40,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 1,
                      backgroundColor: activeMin ? '#0F172A' : '#FFFFFF',
                      borderColor: activeMin ? '#0F172A' : '#E2E8F0',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '900',
                        color: activeMin ? '#FFFFFF' : '#0F172A',
                      }}
                    >
                      :{String(m).padStart(2, '0')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}
      </View>

      {/* 3. Selected Training Days */}
      <View className="pt-3">
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 8,
          }}
        >
          <Text style={{ color: '#94A3B8', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 }}>
            SELECTED TRAINING DAYS
          </Text>
          {onEditDays && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={onEditDays}
              accessibilityRole="button"
              accessibilityLabel="Edit training days"
            >
              <Text style={{ color: '#E61E4D', fontSize: 11, fontWeight: '800' }}>
                Edit Days
              </Text>
            </TouchableOpacity>
          )}
        </View>
        {trainingDays.length > 0 ? (
          <View className="flex-row flex-wrap">
            {trainingDays.map((d) => (
              <View key={d} className="bg-slate-100 rounded-xl px-3.5 py-1.5 mr-2 mb-1 border border-slate-200/50">
                <Text className="text-slate-700 font-bold text-xs">{d}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text className="text-slate-500 text-xs font-medium">
            Choose your training days in your profile settings to receive scheduled reminders.
          </Text>
        )}
      </View>
    </View>
  );
}
