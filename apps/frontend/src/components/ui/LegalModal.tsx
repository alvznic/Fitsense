import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Platform,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

export type LegalTab = 'terms' | 'privacy';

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

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <View className="flex-1 bg-black/80 justify-end">
        <TouchableOpacity
          className="flex-1"
          activeOpacity={1}
          onPress={handleClose}
          accessibilityLabel="Dismiss modal backdrop"
        />

        <View className="bg-[#121215] border-t border-zinc-800 rounded-t-[32px] h-[90%] max-h-[92%] flex flex-col shadow-2xl">
          {/* Drag Handle Indicator */}
          <View className="items-center pt-3 pb-1">
            <View className="w-12 h-1.5 rounded-full bg-zinc-700/80" />
          </View>

          {/* Modal Header */}
          <View className="flex-row items-center justify-between px-6 pt-3 pb-4 border-b border-zinc-800/80">
            <View className="flex-1 pr-3">
              <Text className="text-white font-black text-xl tracking-tight">
                FitSense Legal & Privacy
              </Text>
              <Text className="text-zinc-400 text-xs mt-0.5">
                Effective date: November 2026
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
              <TouchableOpacity
                onPress={() => handleTabChange('terms')}
                activeOpacity={0.8}
                className={`flex-1 py-2.5 rounded-xl items-center justify-center ${
                  activeTab === 'terms' ? 'bg-[#CC0000]' : 'bg-transparent'
                }`}
                accessibilityRole="tab"
                accessibilityState={{ selected: activeTab === 'terms' }}
              >
                <Text
                  className={`text-xs font-bold tracking-wide ${
                    activeTab === 'terms' ? 'text-white' : 'text-zinc-400'
                  }`}
                >
                  Terms of Service
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handleTabChange('privacy')}
                activeOpacity={0.8}
                className={`flex-1 py-2.5 rounded-xl items-center justify-center ${
                  activeTab === 'privacy' ? 'bg-[#CC0000]' : 'bg-transparent'
                }`}
                accessibilityRole="tab"
                accessibilityState={{ selected: activeTab === 'privacy' }}
              >
                <Text
                  className={`text-xs font-bold tracking-wide ${
                    activeTab === 'privacy' ? 'text-white' : 'text-zinc-400'
                  }`}
                >
                  Privacy Policy
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Scrollable Document Content */}
          <ScrollView
            className="flex-1 px-6"
            contentContainerStyle={{ paddingBottom: 32 }}
            showsVerticalScrollIndicator={true}
          >
            {activeTab === 'terms' ? (
              <View className="py-2">
                {/* Health Warning Banner */}
                <View className="bg-amber-950/40 border border-amber-600/40 rounded-2xl p-4 mb-5 flex-row items-start">
                  <Ionicons
                    name="warning-outline"
                    size={22}
                    color="#FBBF24"
                    style={{ marginRight: 10, marginTop: 1 }}
                  />
                  <View className="flex-1">
                    <Text className="text-amber-300 font-bold text-xs uppercase tracking-wider mb-1">
                      Important Health & Medical Disclaimer
                    </Text>
                    <Text className="text-amber-100/90 text-xs leading-5">
                      FitSense is an AI-driven fitness coaching and motion tracking tool, not a licensed medical provider. Always consult a physician prior to starting any physical exercise program.
                    </Text>
                  </View>
                </View>

                {/* Section 1 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    1. Acceptance of Terms
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    By downloading, installing, accessing, or creating an account on the FitSense mobile application ("FitSense", "we", "our", or "us"), you agree to be legally bound by these Terms of Service. If you do not agree to these terms, you must not use or access FitSense. You confirm that you are at least 18 years of age or possess legal parental/guardian consent.
                  </Text>
                </View>

                {/* Section 2 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    2. AI Coaching & Exercise Assumption of Risk
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5 mb-2">
                    FitSense uses computer vision and automated motion tracking to estimate joint angles, count exercise repetitions, and offer automated form cues. These recommendations are purely automated guidance and do not replace personalized professional athletic or physical therapy supervision.
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    Physical exercise carries inherent risks, including but not limited to muscle strain, joint injury, cardiovascular complications, or bodily harm. You voluntarily assume full responsibility for all activities, workouts, and routines performed while using FitSense.
                  </Text>
                </View>

                {/* Section 3 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    3. Real-Time Camera Feed & Processing
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    FitSense requires camera access during workout sessions to identify skeletal joint coordinates in real time. We do not use your camera feed for unauthorized surveillance, and camera tracking executes only when you actively initiate a tracking session. You can revoke camera permissions at any time via your device settings.
                  </Text>
                </View>

                {/* Section 4 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    4. User Accounts & Security
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    When registering an account, you must provide accurate, current, and complete information. You are solely responsible for maintaining the confidentiality of your credentials and password, as well as for all activities conducted under your account.
                  </Text>
                </View>

                {/* Section 5 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    5. Prohibited Conduct
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    You agree not to reverse engineer, decompile, modify, or extract the source code or machine learning models powering FitSense; not to circumvent any security features or rate limits; and not to utilize the platform for unlawful, harmful, or fraudulent activities.
                  </Text>
                </View>

                {/* Section 6 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    6. Subscriptions & Payments
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    Premium subscription features and coaching plans are billed through authorized payment processors (including PayMongo). Subscription fees, renewal terms, and cancellation policies are presented at checkout. Subscriptions renew automatically unless cancelled before the end of the current billing cycle.
                  </Text>
                </View>

                {/* Section 7 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    7. Intellectual Property
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    All software, visual interfaces, graphics, AI models, workout algorithms, audio cues, logos, and trademarks are the exclusive property of FitSense and its licensors. You are granted a limited, personal, non-exclusive, non-transferable license to use the app for personal, non-commercial fitness purposes.
                  </Text>
                </View>

                {/* Section 8 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    8. Limitation of Liability
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    To the maximum extent permitted by applicable law, FitSense, its developers, officers, and affiliates shall not be liable for any direct, indirect, incidental, punitive, or consequential damages resulting from your use or inability to use the platform, including any physical injury, equipment damage, or data loss.
                  </Text>
                </View>

                {/* Section 9 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    9. Contact & Inquiries
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    If you have questions or concerns regarding these Terms of Service, please contact our support team at support@fitsense.app.
                  </Text>
                </View>
              </View>
            ) : (
              <View className="py-2">
                {/* Privacy Guarantee Banner */}
                <View className="bg-emerald-950/40 border border-emerald-600/40 rounded-2xl p-4 mb-5 flex-row items-start">
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={22}
                    color="#34D399"
                    style={{ marginRight: 10, marginTop: 1 }}
                  />
                  <View className="flex-1">
                    <Text className="text-emerald-300 font-bold text-xs uppercase tracking-wider mb-1">
                      Our Privacy Commitment
                    </Text>
                    <Text className="text-emerald-100/90 text-xs leading-5">
                      FitSense processes real-time camera frames into biomechanical coordinates. We NEVER sell your video feeds, biometric data, or personal records to data brokers or third-party advertisers.
                    </Text>
                  </View>
                </View>

                {/* Section 1 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    1. Information We Collect
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5 mb-2">
                    We collect personal and fitness information necessary to create your athletic profile and calibrate training routines:
                  </Text>
                  <View className="space-y-1.5 pl-2">
                    <Text className="text-zinc-300 text-xs leading-5">
                      • <Text className="font-semibold text-zinc-100">Account Details:</Text> First name, last name, email address, and encrypted credentials.
                    </Text>
                    <Text className="text-zinc-300 text-xs leading-5">
                      • <Text className="font-semibold text-zinc-100">Fitness Profile:</Text> Biological sex, height, weight, target fitness goal, workout frequency, and injury flags used to generate safe exercise routines.
                    </Text>
                    <Text className="text-zinc-300 text-xs leading-5">
                      • <Text className="font-semibold text-zinc-100">Workout Performance:</Text> Completed sets, rep counts, form scores, and workout timestamps.
                    </Text>
                  </View>
                </View>

                {/* Section 2 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    2. Camera & Pose Landmark Data Processing
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5 mb-2">
                    During active workout tracking, FitSense accesses your camera to extract 2D/3D skeletal landmark coordinates (e.g., knee flexion, hip angle, shoulder alignment) to evaluate form and count repetitions.
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    These landmark calculations are computed dynamically. Raw video streams are not retained or archived on external servers without your affirmative consent.
                  </Text>
                </View>

                {/* Section 3 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    3. How We Use Information
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5 mb-2">
                    Your data is strictly utilized to:
                  </Text>
                  <View className="space-y-1.5 pl-2">
                    <Text className="text-zinc-300 text-xs leading-5">
                      • Deliver personalized workout splits, volume progression, and real-time audio guidance.
                    </Text>
                    <Text className="text-zinc-300 text-xs leading-5">
                      • Calculate accurate calorie expenditure and athletic streaks.
                    </Text>
                    <Text className="text-zinc-300 text-xs leading-5">
                      • Provide technical support and maintain platform security.
                    </Text>
                  </View>
                </View>

                {/* Section 4 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    4. Data Sharing & Third Parties
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    We do not sell, rent, or trade your personal information. We partner only with reputable service providers necessary for app operations: Google Sign-In (identity verification) and PayMongo (secure, PCI-compliant payment gateways). These partners are bound by strict confidentiality and security agreements.
                  </Text>
                </View>

                {/* Section 5 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    5. Data Security & Encryption
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    FitSense enforces robust industry-standard safeguards. All communication between the mobile client and backend services is encrypted using TLS 1.3 / HTTPS. Stored user passwords are one-way hashed using secure cryptographic algorithms.
                  </Text>
                </View>

                {/* Section 6 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    6. Your Data Rights & Deletion
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    You have the right to request access to your stored personal information, request corrections, or request complete deletion of your account and associated workout logs. To submit a data deletion request, email privacy@fitsense.app.
                  </Text>
                </View>

                {/* Section 7 */}
                <View className="mb-5">
                  <Text className="text-white font-bold text-sm uppercase tracking-wider mb-1.5 text-zinc-200">
                    7. Privacy Contact
                  </Text>
                  <Text className="text-zinc-300 text-xs leading-5">
                    For any privacy questions or requests regarding your personal information, contact our data protection team at privacy@fitsense.app.
                  </Text>
                </View>
              </View>
            )}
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
