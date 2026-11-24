import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ProgressionEvaluation } from '../../services/mesocycleProgression';

interface ProgressionRecalibrationModalProps {
  visible: boolean;
  evaluation: ProgressionEvaluation | null;
  isLoading?: boolean;
  onClose: () => void;
  onSelectDecision: (
    decision: 'apply_overload' | 'deload' | 'swap_variations' | 'repeat_phase'
  ) => void;
}

export const ProgressionRecalibrationModal: React.FC<ProgressionRecalibrationModalProps> = ({
  visible,
  evaluation,
  isLoading = false,
  onClose,
  onSelectDecision,
}) => {
  if (!evaluation) return null;

  const isSuccess = evaluation.hasImprovement;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-black/60 justify-end">
        <View className="bg-white rounded-t-[32px] p-6 max-h-[90%] border-t border-slate-100 shadow-2xl">
          {/* Header */}
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-row items-center flex-1 pr-2">
              <View
                className={`w-10 h-10 rounded-2xl items-center justify-center mr-3 border ${
                  isSuccess
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-amber-50 border-amber-200'
                }`}
              >
                <Ionicons
                  name={isSuccess ? 'trophy-outline' : 'fitness-outline'}
                  size={20}
                  color={isSuccess ? '#059669' : '#D97706'}
                />
              </View>
              <View className="flex-1">
                <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider">
                  28-Day Mesocycle Assessment
                </Text>
                <Text className="text-slate-900 text-lg font-black tracking-tight" numberOfLines={1}>
                  {evaluation.headline}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onClose}
              disabled={isLoading}
              className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
            >
              <Ionicons name="close" size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} className="space-y-4">
            {/* 1. Comparison Scorecard */}
            <View className="bg-slate-50 rounded-2xl p-4 border border-slate-200/70 mb-3.5">
              <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-2">
                Physique & Posture Deltas ({evaluation.daysApart} Days Apart)
              </Text>

              <View className="flex-row justify-between pt-1">
                <View className="items-center flex-1">
                  <Text className="text-slate-500 text-[11px] font-semibold">Lean Mass</Text>
                  <Text
                    className={`text-base font-black font-mono mt-0.5 ${
                      evaluation.leanMassDelta >= 0 ? 'text-emerald-700' : 'text-slate-700'
                    }`}
                  >
                    {evaluation.leanMassDelta >= 0
                      ? `+${evaluation.leanMassDelta}`
                      : evaluation.leanMassDelta}{' '}
                    kg
                  </Text>
                </View>

                <View className="w-px h-8 bg-slate-200 my-auto" />

                <View className="items-center flex-1">
                  <Text className="text-slate-500 text-[11px] font-semibold">V-Taper</Text>
                  <Text
                    className={`text-base font-black font-mono mt-0.5 ${
                      evaluation.vTaperDelta >= 0 ? 'text-emerald-700' : 'text-slate-700'
                    }`}
                  >
                    {evaluation.vTaperDelta >= 0
                      ? `+${evaluation.vTaperDelta}`
                      : evaluation.vTaperDelta}
                  </Text>
                </View>

                <View className="w-px h-8 bg-slate-200 my-auto" />

                <View className="items-center flex-1">
                  <Text className="text-slate-500 text-[11px] font-semibold">Posture</Text>
                  <Text
                    className={`text-base font-black font-mono mt-0.5 ${
                      evaluation.postureScoreDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {evaluation.postureScoreDelta >= 0
                      ? `+${evaluation.postureScoreDelta}`
                      : evaluation.postureScoreDelta}{' '}
                    pts
                  </Text>
                </View>
              </View>
            </View>

            {/* 2. Coach Diagnostic Insight */}
            <View
              className={`rounded-2xl p-4 border mb-4 ${
                isSuccess
                  ? 'bg-emerald-50/60 border-emerald-200/80'
                  : 'bg-amber-50/60 border-amber-200/80'
              }`}
            >
              <View className="flex-row items-center mb-1.5">
                <Ionicons
                  name="bulb-outline"
                  size={16}
                  color={isSuccess ? '#059669' : '#B45309'}
                  style={{ marginRight: 6 }}
                />
                <Text
                  className={`text-xs font-black uppercase tracking-wider ${
                    isSuccess ? 'text-emerald-800' : 'text-amber-800'
                  }`}
                >
                  AI Coach Assessment
                </Text>
              </View>
              <Text className="text-slate-700 text-xs font-medium leading-5">
                {evaluation.summaryMessage}
              </Text>
            </View>

            {isLoading && (
              <View className="py-6 items-center justify-center">
                <ActivityIndicator size="large" color="#8B0000" />
                <Text className="text-slate-600 font-bold text-xs mt-2 uppercase tracking-wider">
                  Recalibrating Next Mesocycle Plan...
                </Text>
              </View>
            )}

            {!isLoading && (
              <>
                <Text className="text-slate-900 text-xs font-black uppercase tracking-wider mb-2">
                  Select Action for Next 4 Weeks
                </Text>

                {isSuccess ? (
                  /* Success Path */
                  <View className="gap-2.5 mb-2">
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => onSelectDecision('apply_overload')}
                      className="bg-[#8B0000] p-4 rounded-2xl items-center justify-center flex-row shadow-sm"
                    >
                      <Ionicons name="rocket-outline" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                      <Text className="text-white font-black text-xs uppercase tracking-wider">
                        Apply Progressive Overload to Next Plan
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => onSelectDecision('deload')}
                      className="bg-slate-100 p-3.5 rounded-2xl items-center justify-center border border-slate-200"
                    >
                      <Text className="text-slate-700 font-bold text-xs">
                        Take 1-Week Active Deload First
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  /* Stalled / Plateau Path: 3 science-backed options */
                  <View className="gap-2.5 mb-2">
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => onSelectDecision('swap_variations')}
                      className="bg-[#8B0000] p-4 rounded-2xl flex-row items-center justify-between shadow-sm"
                    >
                      <View className="flex-1 pr-2">
                        <Text className="text-white font-black text-xs uppercase tracking-wide">
                          🔄 Swap Exercise Angles & Variations
                        </Text>
                        <Text className="text-rose-100 text-[11px] mt-0.5">
                          Change movement angles to break adaptive resistance.
                        </Text>
                      </View>
                      <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => onSelectDecision('deload')}
                      className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-2xl flex-row items-center justify-between"
                    >
                      <View className="flex-1 pr-2">
                        <Text className="text-emerald-900 font-black text-xs uppercase tracking-wide">
                          🌿 1-Week Deload & Recovery Week
                        </Text>
                        <Text className="text-emerald-700 text-[11px] mt-0.5">
                          Reduce load by 30% to clear joint and CNS fatigue.
                        </Text>
                      </View>
                      <Ionicons name="arrow-forward" size={16} color="#059669" />
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => onSelectDecision('repeat_phase')}
                      className="bg-slate-100 border border-slate-200 p-3.5 rounded-2xl flex-row items-center justify-between"
                    >
                      <View className="flex-1 pr-2">
                        <Text className="text-slate-800 font-black text-xs uppercase tracking-wide">
                          🔁 Repeat Current Phase (2 More Weeks)
                        </Text>
                        <Text className="text-slate-500 text-[11px] mt-0.5">
                          Consolidate form and build motor volume before changes.
                        </Text>
                      </View>
                      <Ionicons name="arrow-forward" size={16} color="#475569" />
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
