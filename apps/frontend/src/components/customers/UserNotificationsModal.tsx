import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  UserNotificationCategory,
  UserNotificationItem,
  formatNotificationDateTime,
} from '../../services/userNotifications';

interface UserNotificationsModalProps {
  visible: boolean;
  notifications: UserNotificationItem[];
  isLoading: boolean;
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDelete: (id: string) => void;
  onPressNotification: (item: UserNotificationItem) => void;
  onOpenReminderSettings: () => void;
}

const CATEGORY_META: Record<
  UserNotificationCategory,
  {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    accent: string;
    softBgLight: string;
    softBgDark: string;
  }
> = {
  workout_plan: {
    label: 'Workout Plan',
    icon: 'barbell-outline',
    accent: '#E61E4D',
    softBgLight: '#FFF1F2',
    softBgDark: 'rgba(230, 30, 77, 0.18)',
  },
  performance_report: {
    label: 'Performance Report',
    icon: 'stats-chart-outline',
    accent: '#2563EB',
    softBgLight: '#EFF6FF',
    softBgDark: 'rgba(37, 99, 235, 0.18)',
  },
  achievement: {
    label: 'Achievement',
    icon: 'trophy-outline',
    accent: '#059669',
    softBgLight: '#ECFDF5',
    softBgDark: 'rgba(5, 150, 105, 0.18)',
  },
  subscription: {
    label: 'Subscription',
    icon: 'card-outline',
    accent: '#D97706',
    softBgLight: '#FFFBEB',
    softBgDark: 'rgba(217, 119, 6, 0.18)',
  },
  account: {
    label: 'Account',
    icon: 'person-circle-outline',
    accent: '#7C3AED',
    softBgLight: '#F5F3FF',
    softBgDark: 'rgba(124, 58, 237, 0.18)',
  },
  announcement: {
    label: 'FitSense Update',
    icon: 'megaphone-outline',
    accent: '#0891B2',
    softBgLight: '#ECFEFF',
    softBgDark: 'rgba(8, 145, 178, 0.18)',
  },
};

export const UserNotificationsModal: React.FC<UserNotificationsModalProps> = ({
  visible,
  notifications,
  isLoading,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onPressNotification,
  onOpenReminderSettings,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const isDark = false;

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const displayedList = useMemo(
    () => (filter === 'unread' ? notifications.filter((n) => !n.read) : notifications),
    [notifications, filter]
  );

  const palette = isDark
    ? {
        sheetBg: '#0F172A',
        sheetBorder: '#1E293B',
        cardUnreadBg: '#1E293B',
        cardUnreadBorder: '#E61E4D',
        cardReadBg: '#111827',
        cardReadBorder: '#1E293B',
        titleText: '#F8FAFC',
        bodyText: '#CBD5E1',
        mutedText: '#94A3B8',
        pillTrack: '#1E293B',
        pillActiveBg: '#E61E4D',
        pillActiveText: '#FFFFFF',
        pillInactiveText: '#94A3B8',
        iconBtnBg: '#1E293B',
        iconBtnBorder: '#334155',
        handleColor: '#475569',
      }
    : {
        sheetBg: '#F8FAFC',
        sheetBorder: '#E2E8F0',
        cardUnreadBg: '#FFFFFF',
        cardUnreadBorder: '#FECDD3',
        cardReadBg: '#F8FAFC',
        cardReadBorder: '#E2E8F0',
        titleText: '#0F172A',
        bodyText: '#334155',
        mutedText: '#64748B',
        pillTrack: '#E2E8F0',
        pillActiveBg: '#0F172A',
        pillActiveText: '#FFFFFF',
        pillInactiveText: '#475569',
        iconBtnBg: '#FFFFFF',
        iconBtnBorder: '#E2E8F0',
        handleColor: '#CBD5E1',
      };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          backgroundColor: 'rgba(15, 23, 42, 0.55)',
        }}
      >
        <Pressable style={{ flex: 1 }} onPress={onClose} />

        <View
          style={{
            maxHeight: '88%',
            backgroundColor: palette.sheetBg,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            paddingHorizontal: 20,
            paddingTop: 14,
            paddingBottom: 28,
            borderTopWidth: 1,
            borderTopColor: palette.sheetBorder,
          }}
        >
          {/* Sheet Drag Handle */}
          <View
            style={{
              width: 40,
              height: 4,
              backgroundColor: palette.handleColor,
              borderRadius: 999,
              alignSelf: 'center',
              marginBottom: 14,
            }}
          />

          {/* Header Row */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
            }}
          >
            <View style={{ flex: 1, marginRight: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text
                  style={{
                    color: palette.titleText,
                    fontWeight: '900',
                    fontSize: 19,
                    marginRight: 8,
                  }}
                >
                  Notifications
                </Text>
                {unreadCount > 0 && (
                  <View
                    style={{
                      backgroundColor: '#E61E4D',
                      borderRadius: 999,
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                    }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>
                      {unreadCount} NEW
                    </Text>
                  </View>
                )}
              </View>
              <Text
                style={{
                  color: palette.mutedText,
                  fontSize: 11,
                  fontWeight: '500',
                  marginTop: 2,
                }}
              >
                Account, plan, performance, and membership updates
              </Text>
            </View>

            {/* Close Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close notifications"
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: palette.iconBtnBg,
                borderWidth: 1,
                borderColor: palette.iconBtnBorder,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="close" size={20} color={palette.titleText} />
            </TouchableOpacity>
          </View>

          {/* Filter Tabs & Mark All as Read Bar */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
              gap: 10,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: palette.pillTrack,
                borderRadius: 12,
                padding: 3,
              }}
            >
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setFilter('all')}
                accessibilityRole="button"
                accessibilityLabel="Show all notifications"
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 9,
                  backgroundColor: filter === 'all' ? palette.pillActiveBg : 'transparent',
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    color: filter === 'all' ? palette.pillActiveText : palette.pillInactiveText,
                  }}
                >
                  All ({notifications.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setFilter('unread')}
                accessibilityRole="button"
                accessibilityLabel="Show unread notifications"
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 9,
                  backgroundColor: filter === 'unread' ? palette.pillActiveBg : 'transparent',
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    color: filter === 'unread' ? palette.pillActiveText : palette.pillInactiveText,
                  }}
                >
                  Unread ({unreadCount})
                </Text>
              </TouchableOpacity>
            </View>

            {unreadCount > 0 && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={onMarkAllRead}
                accessibilityRole="button"
                accessibilityLabel="Mark all notifications as read"
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  borderRadius: 10,
                  backgroundColor: isDark ? 'rgba(230, 30, 77, 0.16)' : '#FFF1F2',
                  borderWidth: 1,
                  borderColor: isDark ? '#E61E4D' : '#FECDD3',
                }}
              >
                <Ionicons
                  name="checkmark-done-outline"
                  size={14}
                  color="#E61E4D"
                  style={{ marginRight: 4 }}
                />
                <Text style={{ color: '#E61E4D', fontSize: 11, fontWeight: '800' }}>
                  Mark all as read
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Notification List */}
          {isLoading ? (
            <View style={{ paddingVertical: 48, alignItems: 'center', justifyContent: 'center' }}>
              <ActivityIndicator size="large" color="#E61E4D" />
              <Text
                style={{
                  color: palette.mutedText,
                  fontSize: 12,
                  fontWeight: '600',
                  marginTop: 10,
                }}
              >
                Loading your notifications...
              </Text>
            </View>
          ) : displayedList.length === 0 ? (
            <View
              style={{
                paddingVertical: 40,
                paddingHorizontal: 20,
                borderRadius: 22,
                backgroundColor: palette.cardReadBg,
                borderWidth: 1,
                borderColor: palette.cardReadBorder,
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <Ionicons
                name="notifications-off-outline"
                size={30}
                color={palette.mutedText}
                style={{ marginBottom: 8 }}
              />
              <Text
                style={{
                  color: palette.titleText,
                  fontSize: 14,
                  fontWeight: '800',
                  marginBottom: 4,
                }}
              >
                {filter === 'unread' ? 'All Caught Up' : 'No Notifications'}
              </Text>
              <Text
                style={{
                  color: palette.mutedText,
                  fontSize: 12,
                  textAlign: 'center',
                  lineHeight: 17,
                }}
              >
                {filter === 'unread'
                  ? 'You have read all of your account and performance notifications.'
                  : 'Account updates, completed workout reports, and achievements will appear here.'}
              </Text>
            </View>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 12, gap: 10 }}
            >
              {displayedList.map((item) => {
                const meta = CATEGORY_META[item.category] || CATEGORY_META.announcement;
                const { dateLabel, timeLabel } = formatNotificationDateTime(item.createdAt);
                const isUnread = !item.read;

                return (
                  <View
                    key={item.id}
                    style={{
                      backgroundColor: isUnread ? palette.cardUnreadBg : palette.cardReadBg,
                      borderColor: isUnread ? palette.cardUnreadBorder : palette.cardReadBorder,
                      borderWidth: 1,
                      borderRadius: 20,
                      padding: 14,
                    }}
                  >
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => onPressNotification(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.title}. ${item.message}`}
                    >
                      {/* Top Category + Date/Time Row */}
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: 8,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <View
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 9,
                              backgroundColor: isDark ? meta.softBgDark : meta.softBgLight,
                              alignItems: 'center',
                              justifyContent: 'center',
                              marginRight: 8,
                            }}
                          >
                            <Ionicons name={meta.icon} size={15} color={meta.accent} />
                          </View>
                          <Text
                            style={{
                              color: meta.accent,
                              fontSize: 10,
                              fontWeight: '900',
                              letterSpacing: 0.6,
                              textTransform: 'uppercase',
                            }}
                          >
                            {meta.label}
                          </Text>
                          {isUnread && (
                            <View
                              style={{
                                width: 7,
                                height: 7,
                                borderRadius: 999,
                                backgroundColor: '#E61E4D',
                                marginLeft: 6,
                              }}
                            />
                          )}
                        </View>

                        <Text
                          style={{
                            color: palette.mutedText,
                            fontSize: 10,
                            fontWeight: '700',
                          }}
                        >
                          {dateLabel}
                          {timeLabel ? ` · ${timeLabel}` : ''}
                        </Text>
                      </View>

                      {/* Title & Message */}
                      <Text
                        style={{
                          color: palette.titleText,
                          fontSize: 14,
                          fontWeight: isUnread ? '900' : '700',
                          marginBottom: 4,
                        }}
                      >
                        {item.title}
                      </Text>
                      <Text
                        style={{
                          color: palette.bodyText,
                          fontSize: 12,
                          fontWeight: '500',
                          lineHeight: 17,
                        }}
                      >
                        {item.message}
                      </Text>
                    </TouchableOpacity>

                    {/* Bottom Action Bar: Open, Mark Read, Delete */}
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: 10,
                        paddingTop: 9,
                        borderTopWidth: 1,
                        borderTopColor: palette.sheetBorder,
                      }}
                    >
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => onPressNotification(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${item.title}`}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          paddingVertical: 4,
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
                          View details
                        </Text>
                        <Ionicons name="arrow-forward" size={12} color="#E61E4D" />
                      </TouchableOpacity>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        {isUnread && (
                          <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => onMarkRead(item.id)}
                            accessibilityRole="button"
                            accessibilityLabel={`Mark ${item.title} as read`}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              paddingHorizontal: 9,
                              paddingVertical: 5,
                              borderRadius: 8,
                              backgroundColor: palette.iconBtnBg,
                              borderWidth: 1,
                              borderColor: palette.iconBtnBorder,
                            }}
                          >
                            <Ionicons
                              name="checkmark-outline"
                              size={13}
                              color={palette.titleText}
                              style={{ marginRight: 3 }}
                            />
                            <Text
                              style={{
                                color: palette.titleText,
                                fontSize: 10,
                                fontWeight: '800',
                              }}
                            >
                              Mark read
                            </Text>
                          </TouchableOpacity>
                        )}

                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => onDelete(item.id)}
                          accessibilityRole="button"
                          accessibilityLabel={`Delete ${item.title}`}
                          style={{
                            paddingHorizontal: 9,
                            paddingVertical: 5,
                            borderRadius: 8,
                            backgroundColor: palette.iconBtnBg,
                            borderWidth: 1,
                            borderColor: palette.iconBtnBorder,
                            flexDirection: 'row',
                            alignItems: 'center',
                          }}
                        >
                          <Ionicons name="trash-outline" size={13} color="#E61E4D" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}

          {/* Footer Shortcut to Profile Workout Reminders */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onOpenReminderSettings}
            accessibilityRole="button"
            accessibilityLabel="Configure workout reminders in Profile Settings"
            style={{
              marginTop: 8,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: 16,
              backgroundColor: palette.iconBtnBg,
              borderWidth: 1,
              borderColor: palette.iconBtnBorder,
            }}
          >
            <Ionicons
              name="settings-outline"
              size={15}
              color={palette.titleText}
              style={{ marginRight: 7 }}
            />
            <Text style={{ color: palette.titleText, fontWeight: '800', fontSize: 12 }}>
              Workout Reminder Settings in Profile
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

