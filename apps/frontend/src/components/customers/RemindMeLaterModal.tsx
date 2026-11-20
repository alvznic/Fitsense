import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  SnoozePresetOption,
  formatReminderTime,
  resolveSnoozeOptionDate,
  scheduleSnoozedWorkoutReminder,
} from '../../services/workoutReminders';

interface RemindMeLaterModalProps {
  visible: boolean;
  onClose: () => void;
  onSnoozed?: (scheduledAt: Date) => void;
}

const formatHour12 = (hour24: number): number => hour24 % 12 || 12;

const toHour24 = (hour12: number, wantPM: boolean): number => {
  const clamped = Math.min(12, Math.max(1, hour12));
  return wantPM ? (clamped === 12 ? 12 : clamped + 12) : clamped === 12 ? 0 : clamped;
};

export default function RemindMeLaterModal({
  visible,
  onClose,
  onSnoozed,
}: RemindMeLaterModalProps) {
  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [draftHour, setDraftHour] = useState(19);
  const [draftMinute, setDraftMinute] = useState(0);
  const [hourInput, setHourInput] = useState('7');
  const [minuteInput, setMinuteInput] = useState('00');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isScheduling, setIsScheduling] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const soon = new Date(Date.now() + 30 * 60_000);
    const now = new Date();
    const sameDay =
      soon.getFullYear() === now.getFullYear() &&
      soon.getMonth() === now.getMonth() &&
      soon.getDate() === now.getDate();
    const initH = sameDay ? soon.getHours() : 23;
    const initM = sameDay ? soon.getMinutes() : 59;
    setDraftHour(initH);
    setDraftMinute(initM);
    setHourInput(String(formatHour12(initH)));
    setMinuteInput(String(initM).padStart(2, '0'));
    setShowCustomPicker(false);
    setErrorMessage(null);
    setIsScheduling(false);
  }, [visible]);

  const setDraftTime = (hour: number, minute: number) => {
    const safeH = ((hour % 24) + 24) % 24;
    const safeM = ((minute % 60) + 60) % 60;
    setDraftHour(safeH);
    setDraftMinute(safeM);
    setHourInput(String(formatHour12(safeH)));
    setMinuteInput(String(safeM).padStart(2, '0'));
    setErrorMessage(null);
  };

  const resolveDraftInputs = () => {
    const wantPM = draftHour >= 12;
    const rawHour = parseInt(hourInput, 10);
    const h12 =
      hourInput.trim().length > 0 && !Number.isNaN(rawHour)
        ? Math.min(12, Math.max(1, rawHour))
        : formatHour12(draftHour);
    const rawMin = parseInt(minuteInput, 10);
    const minute =
      minuteInput.trim().length > 0 && !Number.isNaN(rawMin)
        ? Math.min(59, Math.max(0, rawMin))
        : draftMinute;
    return {
      h12,
      hour24: toHour24(h12, wantPM),
      minute,
    };
  };

  const handleScheduleDate = async (targetDate: Date) => {
    if (isScheduling) return;
    setIsScheduling(true);
    setErrorMessage(null);
    try {
      const result = await scheduleSnoozedWorkoutReminder(targetDate);
      if (result.permission !== 'granted') {
        Alert.alert(
          'Notifications are off',
          'Allow notifications for FitSense in your device settings to receive snoozed reminders.',
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]
        );
        return;
      }
      if (result.error || !result.scheduledAt) {
        setErrorMessage(result.error ?? 'Could not schedule reminder for that time.');
        return;
      }
      onSnoozed?.(result.scheduledAt);
      onClose();
    } finally {
      setIsScheduling(false);
    }
  };

  const handlePresetPress = async (option: SnoozePresetOption) => {
    const resolved = resolveSnoozeOptionDate(option, new Date());
    if (resolved.error || !resolved.date) {
      setErrorMessage(resolved.error ?? 'That option is not available later today.');
      return;
    }
    await handleScheduleDate(resolved.date);
  };

  const handleConfirmCustomTime = async () => {
    const { h12, hour24, minute } = resolveDraftInputs();
    setDraftHour(hour24);
    setDraftMinute(minute);
    setHourInput(String(h12));
    setMinuteInput(String(minute).padStart(2, '0'));

    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour24, minute, 0, 0);
    await handleScheduleDate(target);
  };

  const now = new Date();
  const preview30 = resolveSnoozeOptionDate('30m', now);
  const preview1h = resolveSnoozeOptionDate('1h', now);
  const previewTonight = resolveSnoozeOptionDate('tonight', now);

  const presetItems: {
    key: SnoozePresetOption;
    label: string;
    subtitle: string;
    icon: keyof typeof Ionicons.glyphMap;
    disabled: boolean;
  }[] = [
    {
      key: '30m',
      label: 'In 30 minutes',
      subtitle: preview30.date
        ? `Today at ${formatReminderTime(preview30.date.getHours(), preview30.date.getMinutes())}`
        : 'Past midnight today',
      icon: 'timer-outline',
      disabled: !preview30.date,
    },
    {
      key: '1h',
      label: 'In 1 hour',
      subtitle: preview1h.date
        ? `Today at ${formatReminderTime(preview1h.date.getHours(), preview1h.date.getMinutes())}`
        : 'Past midnight today',
      icon: 'hourglass-outline',
      disabled: !preview1h.date,
    },
    {
      key: 'tonight',
      label: 'Tonight',
      subtitle: previewTonight.date
        ? `Today at ${formatReminderTime(previewTonight.date.getHours(), previewTonight.date.getMinutes())}`
        : 'Evening window has passed',
      icon: 'moon-outline',
      disabled: !previewTonight.date,
    },
  ];

  const isPM = draftHour >= 12;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          backgroundColor: 'rgba(15, 23, 42, 0.5)',
          justifyContent: 'center',
          paddingHorizontal: 20,
        }}
      >
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 28,
            padding: 20,
            borderWidth: 1,
            borderColor: '#F1F5F9',
            maxHeight: '88%',
          }}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 10 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  backgroundColor: '#FFF1F2',
                  borderWidth: 1,
                  borderColor: '#FECDD3',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 12,
                }}
              >
                <Ionicons name="alarm-outline" size={20} color="#E61E4D" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#0F172A', fontSize: 15, fontWeight: '900' }}>
                  Remind Me Later
                </Text>
                <Text style={{ color: '#64748B', fontSize: 11, fontWeight: '600', marginTop: 1 }}>
                  One-time snooze for today only
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close remind me later options"
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                backgroundColor: '#F8FAFC',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="close" size={18} color="#475569" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={{ gap: 8 }}>
              {presetItems.map((item) => (
                <TouchableOpacity
                  key={item.key}
                  activeOpacity={0.8}
                  disabled={item.disabled || isScheduling}
                  onPress={() => handlePresetPress(item.key)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.label}, ${item.subtitle}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: '#F8FAFC',
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    borderRadius: 16,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    opacity: item.disabled ? 0.45 : 1,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 11,
                        backgroundColor: '#FFFFFF',
                        borderWidth: 1,
                        borderColor: '#E2E8F0',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: 10,
                      }}
                    >
                      <Ionicons name={item.icon} size={17} color="#E61E4D" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#0F172A', fontSize: 13, fontWeight: '800' }}>
                        {item.label}
                      </Text>
                      <Text style={{ color: '#64748B', fontSize: 11, fontWeight: '600', marginTop: 1 }}>
                        {item.subtitle}
                      </Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </TouchableOpacity>
              ))}

              {/* Choose Time Option */}
              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isScheduling}
                onPress={() => {
                  setShowCustomPicker((prev) => !prev);
                  setErrorMessage(null);
                }}
                accessibilityRole="button"
                accessibilityLabel="Choose custom time later today"
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: showCustomPicker ? '#FFF1F2' : '#F8FAFC',
                  borderWidth: 1,
                  borderColor: showCustomPicker ? '#FECDD3' : '#E2E8F0',
                  borderRadius: 16,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 11,
                      backgroundColor: '#FFFFFF',
                      borderWidth: 1,
                      borderColor: showCustomPicker ? '#FECDD3' : '#E2E8F0',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginRight: 10,
                    }}
                  >
                    <Ionicons name="time-outline" size={17} color="#E61E4D" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#0F172A', fontSize: 13, fontWeight: '800' }}>
                      Choose Time
                    </Text>
                    <Text style={{ color: '#64748B', fontSize: 11, fontWeight: '600', marginTop: 1 }}>
                      Pick a manual time later today
                    </Text>
                  </View>
                </View>
                <Ionicons
                  name={showCustomPicker ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color="#E61E4D"
                />
              </TouchableOpacity>
            </View>

            {/* Manual Time Picker for Choose Time */}
            {showCustomPicker && (
              <View
                style={{
                  marginTop: 10,
                  backgroundColor: '#F8FAFC',
                  borderRadius: 18,
                  padding: 12,
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  {/* Hour */}
                  <View style={{ alignItems: 'center', flex: 1 }}>
                    <TouchableOpacity
                      onPress={() => {
                        const next12 = (formatHour12(draftHour) % 12) + 1;
                        setDraftTime(toHour24(next12, isPM), draftMinute);
                      }}
                      style={{ width: 54, height: 28, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Ionicons name="chevron-up" size={17} color="#475569" />
                    </TouchableOpacity>
                    <View
                      style={{
                        width: 62,
                        height: 46,
                        borderRadius: 12,
                        backgroundColor: '#FFFFFF',
                        borderWidth: 1,
                        borderColor: '#E2E8F0',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <TextInput
                        value={hourInput}
                        onChangeText={(text) => {
                          const digits = text.replace(/[^0-9]/g, '').slice(0, 2);
                          setHourInput(digits);
                          if (digits.length > 0) {
                            const parsed = parseInt(digits, 10);
                            if (parsed >= 1 && parsed <= 12) {
                              setDraftHour(toHour24(parsed, isPM));
                              setErrorMessage(null);
                            }
                          }
                        }}
                        onBlur={() => {
                          const { h12, hour24 } = resolveDraftInputs();
                          setDraftHour(hour24);
                          setHourInput(String(h12));
                        }}
                        keyboardType="number-pad"
                        maxLength={2}
                        selectTextOnFocus
                        style={{
                          width: '100%',
                          color: '#0F172A',
                          fontSize: 20,
                          fontWeight: '900',
                          textAlign: 'center',
                          paddingVertical: 0,
                        }}
                      />
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        const cur = formatHour12(draftHour);
                        const next12 = cur === 1 ? 12 : cur - 1;
                        setDraftTime(toHour24(next12, isPM), draftMinute);
                      }}
                      style={{ width: 54, height: 28, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Ionicons name="chevron-down" size={17} color="#475569" />
                    </TouchableOpacity>
                  </View>

                  <Text style={{ color: '#0F172A', fontSize: 22, fontWeight: '900' }}>:</Text>

                  {/* Minute */}
                  <View style={{ alignItems: 'center', flex: 1 }}>
                    <TouchableOpacity
                      onPress={() => setDraftTime(draftHour, (draftMinute + 1) % 60)}
                      style={{ width: 54, height: 28, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Ionicons name="chevron-up" size={17} color="#475569" />
                    </TouchableOpacity>
                    <View
                      style={{
                        width: 62,
                        height: 46,
                        borderRadius: 12,
                        backgroundColor: '#FFFFFF',
                        borderWidth: 1,
                        borderColor: '#E2E8F0',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <TextInput
                        value={minuteInput}
                        onChangeText={(text) => {
                          const digits = text.replace(/[^0-9]/g, '').slice(0, 2);
                          setMinuteInput(digits);
                          if (digits.length > 0) {
                            const parsed = Math.min(59, Math.max(0, parseInt(digits, 10)));
                            setDraftMinute(parsed);
                            setErrorMessage(null);
                          }
                        }}
                        onBlur={() => {
                          const { minute } = resolveDraftInputs();
                          setDraftMinute(minute);
                          setMinuteInput(String(minute).padStart(2, '0'));
                        }}
                        keyboardType="number-pad"
                        maxLength={2}
                        selectTextOnFocus
                        style={{
                          width: '100%',
                          color: '#0F172A',
                          fontSize: 20,
                          fontWeight: '900',
                          textAlign: 'center',
                          paddingVertical: 0,
                        }}
                      />
                    </View>
                    <TouchableOpacity
                      onPress={() => setDraftTime(draftHour, (draftMinute + 59) % 60)}
                      style={{ width: 54, height: 28, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Ionicons name="chevron-down" size={17} color="#475569" />
                    </TouchableOpacity>
                  </View>

                  {/* AM / PM */}
                  <View
                    style={{
                      marginLeft: 8,
                      backgroundColor: '#FFFFFF',
                      borderRadius: 12,
                      padding: 3,
                      borderWidth: 1,
                      borderColor: '#E2E8F0',
                      gap: 4,
                    }}
                  >
                    <TouchableOpacity
                      onPress={() => setDraftTime(toHour24(formatHour12(draftHour), false), draftMinute)}
                      style={{
                        minWidth: 46,
                        height: 36,
                        borderRadius: 9,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: !isPM ? '#0F172A' : 'transparent',
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '900', color: !isPM ? '#FFFFFF' : '#475569' }}>
                        AM
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setDraftTime(toHour24(formatHour12(draftHour), true), draftMinute)}
                      style={{
                        minWidth: 46,
                        height: 36,
                        borderRadius: 9,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isPM ? '#0F172A' : 'transparent',
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '900', color: isPM ? '#FFFFFF' : '#475569' }}>
                        PM
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={isScheduling}
                  onPress={handleConfirmCustomTime}
                  accessibilityRole="button"
                  accessibilityLabel={`Schedule snoozed reminder for ${formatReminderTime(draftHour, draftMinute)}`}
                  style={{
                    marginTop: 10,
                    minHeight: 44,
                    borderRadius: 14,
                    backgroundColor: '#E61E4D',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                  }}
                >
                  {isScheduling ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle" size={17} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>
                        Schedule for {formatReminderTime(draftHour, draftMinute)}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {errorMessage && (
              <View
                style={{
                  marginTop: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: '#FEF2F2',
                  borderWidth: 1,
                  borderColor: '#FECACA',
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                <Ionicons name="alert-circle-outline" size={16} color="#DC2626" style={{ marginRight: 6 }} />
                <Text style={{ flex: 1, color: '#991B1B', fontSize: 12, fontWeight: '700' }}>
                  {errorMessage}
                </Text>
              </View>
            )}
          </ScrollView>

          <TouchableOpacity
            activeOpacity={0.8}
            disabled={isScheduling}
            onPress={onClose}
            style={{
              marginTop: 12,
              minHeight: 42,
              borderRadius: 14,
              backgroundColor: '#F1F5F9',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#475569', fontSize: 12, fontWeight: '800' }}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
