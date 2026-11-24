import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export interface PreScanCheckinData {
  weight: number;
  weightUnit: 'kg' | 'lbs';
  rpeRating: 'too_easy' | 'just_right' | 'exhausting';
  jointAches: string[];
}

interface PreScanCheckinModalProps {
  visible: boolean;
  initialWeight?: number;
  initialUnit?: 'kg' | 'lbs';
  allowUpload?: boolean;
  onClose: () => void;
  onConfirm: (data: PreScanCheckinData, method?: 'camera' | 'upload') => void;
}

const JOINT_OPTIONS = ['None', 'Shoulders', 'Knees', 'Lower Back', 'Wrists'];

export const PreScanCheckinModal: React.FC<PreScanCheckinModalProps> = ({
  visible,
  initialWeight = 70,
  initialUnit = 'kg',
  allowUpload = false,
  onClose,
  onConfirm,
}) => {
  const [weightStr, setWeightStr] = useState<string>(String(initialWeight));
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lbs'>(initialUnit);
  const [rpeRating, setRpeRating] = useState<'too_easy' | 'just_right' | 'exhausting'>('just_right');
  const [selectedJoints, setSelectedJoints] = useState<string[]>(['None']);

  useEffect(() => {
    if (visible && initialWeight && initialWeight > 0) {
      setWeightStr(String(initialWeight));
      if (initialUnit) setWeightUnit(initialUnit);
    }
  }, [visible, initialWeight, initialUnit]);

  const handleToggleJoint = (joint: string) => {
    if (joint === 'None') {
      setSelectedJoints(['None']);
      return;
    }
    const filtered = selectedJoints.filter((j) => j !== 'None');
    if (filtered.includes(joint)) {
      const next = filtered.filter((j) => j !== joint);
      setSelectedJoints(next.length === 0 ? ['None'] : next);
    } else {
      setSelectedJoints([...filtered, joint]);
    }
  };

  const handleConfirm = (method: 'camera' | 'upload' = 'camera') => {
    const parsedWeight = parseFloat(weightStr);
    const validWeight = !isNaN(parsedWeight) && parsedWeight > 20 && parsedWeight < 300 ? parsedWeight : initialWeight;
    onConfirm(
      {
        weight: validWeight,
        weightUnit,
        rpeRating,
        jointAches: selectedJoints.filter((j) => j !== 'None'),
      },
      method
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 bg-black/60 justify-end"
      >
        <View className="bg-white rounded-t-[32px] p-6 max-h-[85%] border-t border-slate-100 shadow-2xl">
          {/* Header */}
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center">
              <View className="w-10 h-10 rounded-2xl bg-rose-50 items-center justify-center border border-rose-100 mr-3">
                <Ionicons name="scale-outline" size={20} color="#8B0000" />
              </View>
              <View>
                <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider">
                  28-Day Milestone Check-In
                </Text>
                <Text className="text-slate-900 text-lg font-black tracking-tight">
                  Pre-Scan Biometric Calibration
                </Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
            >
              <Ionicons name="close" size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <Text className="text-slate-500 text-xs mb-5 font-medium leading-4">
            Takes 20 seconds. Calibrates ground-truth lean mass, somatotype, and next month&apos;s weights.
          </Text>

          <ScrollView showsVerticalScrollIndicator={false} className="space-y-4">
            {/* 1. Scale Weight */}
            <View className="bg-slate-50 rounded-2xl p-4 border border-slate-200/70 mb-3.5">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-slate-900 text-xs font-black uppercase tracking-wider">
                  1. Current Scale Weight Today
                </Text>
                <View className="flex-row bg-slate-200 rounded-lg p-0.5">
                  <TouchableOpacity
                    onPress={() => setWeightUnit('kg')}
                    className={`px-2.5 py-1 rounded-md ${weightUnit === 'kg' ? 'bg-white' : ''}`}
                  >
                    <Text className={`text-[10px] font-black ${weightUnit === 'kg' ? 'text-slate-900' : 'text-slate-500'}`}>
                      KG
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setWeightUnit('lbs')}
                    className={`px-2.5 py-1 rounded-md ${weightUnit === 'lbs' ? 'bg-white' : ''}`}
                  >
                    <Text className={`text-[10px] font-black ${weightUnit === 'lbs' ? 'text-slate-900' : 'text-slate-500'}`}>
                      LBS
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View className="flex-row items-center">
                <TextInput
                  value={weightStr}
                  onChangeText={setWeightStr}
                  keyboardType="numeric"
                  placeholder="70.0"
                  className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-3 text-lg font-black text-slate-900 font-mono"
                />
                <Text className="text-slate-400 font-black text-sm ml-3 uppercase">
                  {weightUnit}
                </Text>
              </View>
              <Text className="text-slate-400 text-[10px] mt-1.5 font-medium">
                Anchor for estimating lean muscle mass vs body fat percentage.
              </Text>
            </View>

            {/* 2. RPE Perceived Difficulty */}
            <View className="bg-slate-50 rounded-2xl p-4 border border-slate-200/70 mb-3.5">
              <Text className="text-slate-900 text-xs font-black uppercase tracking-wider mb-2">
                2. How did your workouts feel this month?
              </Text>

              <View className="gap-2">
                {[
                  {
                    id: 'too_easy',
                    label: 'Too Light',
                    sub: 'Easily completed all sets with reps to spare',
                    color: 'text-emerald-700',
                  },
                  {
                    id: 'just_right',
                    label: 'Challenging & Doable',
                    sub: 'Solid effort, last 1-2 reps were tough',
                    color: 'text-amber-700',
                  },
                  {
                    id: 'exhausting',
                    label: 'Too Heavy / Exhausting',
                    sub: 'Struggled to complete prescribed reps',
                    color: 'text-rose-700',
                  },
                ].map((item) => {
                  const isSelected = rpeRating === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.8}
                      onPress={() => setRpeRating(item.id as any)}
                      className={`p-3 rounded-xl border flex-row items-center justify-between ${
                        isSelected
                          ? 'bg-rose-50/80 border-[#8B0000]'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <View className="flex-1 pr-2">
                        <Text className={`font-black text-xs ${item.color}`}>
                          {item.label}
                        </Text>
                        <Text className="text-slate-500 text-[11px] mt-0.5">
                          {item.sub}
                        </Text>
                      </View>
                      <Ionicons
                        name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                        size={18}
                        color={isSelected ? '#8B0000' : '#94A3B8'}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 3. Joint Discomfort / Injury Check */}
            <View className="bg-slate-50 rounded-2xl p-4 border border-slate-200/70 mb-5">
              <Text className="text-slate-900 text-xs font-black uppercase tracking-wider mb-2">
                3. Any joint pain or discomfort?
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {JOINT_OPTIONS.map((joint) => {
                  const isSelected = selectedJoints.includes(joint);
                  return (
                    <TouchableOpacity
                      key={joint}
                      activeOpacity={0.8}
                      onPress={() => handleToggleJoint(joint)}
                      className={`px-3 py-2 rounded-xl border ${
                        isSelected
                          ? 'bg-[#8B0000] border-[#8B0000]'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          isSelected ? 'text-white' : 'text-slate-700'
                        }`}
                      >
                        {joint}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Confirm Actions */}
            {allowUpload ? (
              <View className="mb-2 pt-1">
                <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider text-center mb-2.5">
                  Choose Scan Method
                </Text>
                <View className="flex-row gap-2.5">
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => handleConfirm('camera')}
                    className="flex-1 bg-[#11172E] py-4 px-3 rounded-2xl flex-row items-center justify-center border border-slate-700 active:bg-slate-800"
                  >
                    <Ionicons name="camera" size={17} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text className="text-white font-extrabold text-xs uppercase tracking-wider">
                      Live Camera
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => handleConfirm('upload')}
                    className="flex-1 bg-rose-50 py-4 px-3 rounded-2xl flex-row items-center justify-center border border-rose-200 active:bg-rose-100"
                  >
                    <Ionicons name="cloud-upload-outline" size={17} color="#8B0000" style={{ marginRight: 6 }} />
                    <Text className="text-[#8B0000] font-extrabold text-xs uppercase tracking-wider">
                      Upload Photo
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => handleConfirm('camera')}
                className="bg-[#8B0000] py-4 rounded-2xl items-center justify-center flex-row shadow-sm mb-2"
              >
                <Text className="text-white font-black text-sm uppercase tracking-wider mr-2">
                  Confirm & Launch Camera Scan
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
