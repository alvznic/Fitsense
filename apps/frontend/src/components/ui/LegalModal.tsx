import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  StyleSheet,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  TERMS_OF_SERVICE,
  PRIVACY_POLICY,
  REFUND_POLICY,
  LegalDocument,
} from '../../constants/legalContent';

export type LegalTab = 'terms' | 'privacy' | 'refund';

const LEGAL_DOC_MAP: Record<LegalTab, LegalDocument> = {
  terms: TERMS_OF_SERVICE,
  privacy: PRIVACY_POLICY,
  refund: REFUND_POLICY,
};

const LEGAL_TABS: Array<{ key: LegalTab; label: string }> = [
  { key: 'terms', label: 'Terms' },
  { key: 'privacy', label: 'Privacy' },
  { key: 'refund', label: 'Refund Policy' },
];

interface LegalModalProps {
  visible: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
  onAccept?: () => void;
  showAcceptButton?: boolean;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  visible,
  initialTab = 'terms',
  onClose,
  onAccept,
  showAcceptButton = true,
}) => {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (visible) {
      setActiveTab(initialTab);
    }
  }, [visible, initialTab]);

  const handleTabChange = (tab: LegalTab) => {
    Haptics.selectionAsync().catch(() => {});
    setActiveTab(tab);
  };

  const handleAccept = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (onAccept) {
      onAccept();
    }
    onClose();
  };

  const handleClose = () => {
    Haptics.selectionAsync().catch(() => {});
    onClose();
  };

  const doc: LegalDocument = LEGAL_DOC_MAP[activeTab] || TERMS_OF_SERVICE;
  const screenHeight = Dimensions.get('window').height;
  const modalHeight = Math.min(Math.round(screenHeight * 0.88), 750);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <View style={styles.modalOverlay}>
        {/* Full-screen backdrop tap handler */}
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={handleClose}
          accessibilityLabel="Dismiss modal backdrop"
        />

        {/* Modal Bottom Sheet */}
        <View style={[styles.modalSheet, { height: modalHeight }]}>
          {/* Top Sheet Drag Indicator */}
          <View className="items-center pt-3 pb-1">
            <View className="w-12 h-1.5 rounded-full bg-zinc-700/80" />
          </View>

          {/* Modal Header */}
          <View className="flex-row items-center justify-between px-6 pt-3 pb-4 border-b border-zinc-800/80">
            <View className="flex-1 pr-3">
              <Text className="text-white font-black text-xl tracking-tight">
                {doc.title}
              </Text>
              <Text className="text-zinc-400 text-xs mt-0.5 font-medium">
                Version {doc.version} · Last updated: {doc.lastUpdated}
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleClose}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              activeOpacity={0.7}
              className="w-10 h-10 rounded-full bg-zinc-800/90 items-center justify-center border border-zinc-700/60"
              accessibilityLabel="Close legal documents modal"
              accessibilityRole="button"
            >
              <Ionicons name="close" size={20} color="#E4E4E7" />
            </TouchableOpacity>
          </View>

          {/* Segmented Tab Switcher */}
          <View className="px-6 pt-4 pb-3">
            <View className="flex-row p-1 bg-zinc-900/90 rounded-2xl border border-zinc-800">
              {LEGAL_TABS.map((tab) => {
                const isSelected = activeTab === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    onPress={() => handleTabChange(tab.key)}
                    activeOpacity={0.8}
                    className={`flex-1 py-2.5 px-1 rounded-xl items-center justify-center ${
                      isSelected ? 'bg-[#CC0000]' : 'bg-transparent'
                    }`}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text
                      numberOfLines={1}
                      className={`text-[11px] font-bold tracking-wide ${
                        isSelected ? 'text-white' : 'text-zinc-400'
                      }`}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Scrollable Document Content */}
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 36, paddingTop: 8 }}
            showsVerticalScrollIndicator={true}
          >
            {/* Context Summary */}
            <Text className="text-zinc-400 text-xs leading-5 mb-4 font-normal">
              {doc.summary}
            </Text>

            {/* Document Banner Callout */}
            {doc.callout && (
              <View
                className={`rounded-2xl p-4 mb-6 flex-row items-start border ${
                  doc.callout.type === 'warning'
                    ? 'bg-amber-950/40 border-amber-600/40'
                    : doc.callout.type === 'info'
                    ? 'bg-sky-950/40 border-sky-500/40'
                    : 'bg-emerald-950/40 border-emerald-600/40'
                }`}
              >
                <Ionicons
                  name={
                    doc.callout.type === 'warning'
                      ? 'warning-outline'
                      : doc.callout.type === 'info'
                      ? 'receipt-outline'
                      : 'shield-checkmark-outline'
                  }
                  size={22}
                  color={
                    doc.callout.type === 'warning'
                      ? '#FBBF24'
                      : doc.callout.type === 'info'
                      ? '#38BDF8'
                      : '#34D399'
                  }
                  style={{ marginRight: 10, marginTop: 1 }}
                />
                <View className="flex-1">
                  <Text
                    className={`font-bold text-xs uppercase tracking-wider mb-1 ${
                      doc.callout.type === 'warning'
                        ? 'text-amber-300'
                        : doc.callout.type === 'info'
                        ? 'text-sky-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    {doc.callout.title}
                  </Text>
                  <Text
                    className={`text-xs leading-5 ${
                      doc.callout.type === 'warning'
                        ? 'text-amber-100/90'
                        : doc.callout.type === 'info'
                        ? 'text-sky-100/90'
                        : 'text-emerald-100/90'
                    }`}
                  >
                    {doc.callout.message}
                  </Text>
                </View>
              </View>
            )}

            {/* Document Sections */}
            {doc.sections.map((section) => (
              <View key={section.id} className="mb-6">
                <Text className="text-white font-bold text-sm uppercase tracking-wider mb-2 text-zinc-100">
                  {section.title}
                </Text>

                {section.paragraphs.map((p, idx) => (
                  <Text
                    key={`${section.id}-p-${idx}`}
                    className="text-zinc-300 text-xs leading-5 mb-2 font-normal"
                  >
                    {p}
                  </Text>
                ))}

                {section.bulletPoints && section.bulletPoints.length > 0 && (
                  <View className="pl-2 space-y-2 mt-1">
                    {section.bulletPoints.map((point, bIdx) => (
                      <View
                        key={`${section.id}-b-${bIdx}`}
                        className="flex-row items-start mb-1.5"
                      >
                        <Text className="text-[#CC0000] text-sm leading-5 mr-2">
                          •
                        </Text>
                        <Text className="text-zinc-300 text-xs leading-5 flex-1">
                          {point}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            ))}

            {/* Official Contact Footer */}
            {doc.contactEmail ? (
              <View className="mt-4 p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800">
                <Text className="text-zinc-400 text-xs">
                  For formal legal notices or data inquiries, contact:{' '}
                  <Text className="text-white font-semibold">
                    {doc.contactEmail}
                  </Text>
                </Text>
              </View>
            ) : null}
          </ScrollView>

          {/* Bottom Action Footer */}
          <View className="px-6 py-4 border-t border-zinc-800/80 bg-[#0F0F12]">
            {showAcceptButton && onAccept ? (
              <View className="flex-row items-center gap-3">
                <TouchableOpacity
                  onPress={handleClose}
                  activeOpacity={0.75}
                  className="px-5 py-3.5 rounded-2xl bg-zinc-800/80 items-center justify-center border border-zinc-700/60"
                  accessibilityRole="button"
                  accessibilityLabel="Close without accepting"
                >
                  <Text className="text-zinc-300 font-bold text-xs">Close</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleAccept}
                  activeOpacity={0.85}
                  className="flex-1 py-3.5 rounded-2xl bg-[#CC0000] items-center justify-center shadow-lg shadow-red-950/60"
                  accessibilityRole="button"
                  accessibilityLabel="I Understand and Agree"
                >
                  <Text className="text-white font-extrabold text-xs tracking-wider uppercase">
                    I Understand & Agree
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                onPress={handleClose}
                activeOpacity={0.85}
                className="w-full py-3.5 rounded-2xl bg-[#CC0000] items-center justify-center shadow-lg shadow-red-950/60"
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Text className="text-white font-extrabold text-xs tracking-wider uppercase">
                  Close
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    width: '100%',
    backgroundColor: '#121215',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderColor: '#27272A',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },
});
