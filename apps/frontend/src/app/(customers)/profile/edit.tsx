import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, TextInput, Pressable, Alert, StatusBar, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const COMMON_EQUIPMENT = ['Bodyweight only', 'Dumbbells', 'Barbells', 'Kettlebells', 'Resistance Bands', 'Pull-up Bar', 'Bench'];
const COMMON_INJURIES = ['None', 'Lower Back', 'Knees', 'Shoulders', 'Wrists', 'Ankles', 'Neck', 'Chests', 'Elbows', 'Obliques', 'Abs', 'Hips'];
const TARGET_AREAS = ['Full Body', 'Upper Body', 'Lower Body', 'Core', 'Chest', 'Back', 'Arms', 'Legs'];
const GOALS = ['I wanna lose weight', 'I wanna get lean', 'I wanna build muscle'];
const FITNESS_LEVELS = [1, 2, 3, 4, 5];

const DUMBBELL_SIZES_KG = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22.5, 25, 27.5, 30, 35, 40];
const DUMBBELL_SIZES_LBS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 90, 100];
const BARBELL_PLATES_KG = [1.25, 2.5, 5, 10, 15, 20, 25];
const BARBELL_PLATES_LBS = [2.5, 5, 10, 25, 35, 45];
const KETTLEBELL_SIZES_KG = [4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 36, 40];
const KETTLEBELL_SIZES_LBS = [9, 13, 18, 22, 26, 31, 35, 44, 53, 62, 70, 79, 88];

export default function EditProfileScreen() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState<any>({
    goal: 'I wanna build muscle',
    fitnessLevel: 3,
    weight: '48',
    height: '142',
    availableDays: ['Saturday', 'Sunday', 'Thursday'],
    equipment: ['Bodyweight only'],
    injuries: ['None'],
    targetAreas: ['Upper Body'],
    environment: 'Outdoors',
    dislikes: ['None'],
    pacing: 'Balanced',
    workoutDuration: '< 20 mins',
  });

  const [localUnit, setLocalUnit] = useState<'kg' | 'lbs'>('kg');
  const [selectedDumbbells, setSelectedDumbbells] = useState<number[]>([]);
  const [plateCounts, setPlateCounts] = useState<Record<number, number>>({});
  const [selectedBenches, setSelectedBenches] = useState<string[]>([]);
  const [selectedKettlebells, setSelectedKettlebells] = useState<number[]>([]);

  const BENCH_TYPES = ['Flat', 'Incline', 'Decline', 'Adjustable'];

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setIsLoading(true);
      const response = await api.get('/auth/profile');
      const data = response.data;

      setLocalUnit(data.weightUnit === 'lbs' ? 'lbs' : 'kg');

      let parsedDumbbells: number[] = [];
      let parsedPlates: Record<number, number> = {};
      let parsedBenches: string[] = [];
      let parsedKettlebells: number[] = [];
      let cleanEquipment: string[] = [];

      data.equipment?.forEach((eq: string) => {
        if (eq.startsWith('Dumbbells (Pairs of')) {
          cleanEquipment.push('Dumbbells');
          const match = eq.match(/\(Pairs of ([\d, .]+) (kg|lbs)\)/);
          if (match) {
            parsedDumbbells = match[1].split(', ').map(Number);
          }
        } else if (eq.startsWith('Barbells (Plates:')) {
          cleanEquipment.push('Barbells');
          const match = eq.match(/\(Plates: ([^)]+)\)/);
          if (match) {
            const plates = match[1].split(', ');
            plates.forEach(p => {
              const [countStr, weightStr] = p.split('x');
              const weight = parseFloat(weightStr.replace('kg', '').replace('lbs', ''));
              parsedPlates[weight] = parseInt(countStr);
            });
          }
        } else if (eq.startsWith('Bench (Types:')) {
          cleanEquipment.push('Bench');
          const match = eq.match(/\(Types: ([^)]+)\)/);
          if (match) {
            parsedBenches = match[1].split(', ');
          }
        } else if (eq.startsWith('Kettlebells (Sizes:')) {
          cleanEquipment.push('Kettlebells');
          const match = eq.match(/\(Sizes: ([\d, .]+) (kg|lbs)\)/);
          if (match) {
            parsedKettlebells = match[1].split(', ').map(Number);
          }
        } else {
          cleanEquipment.push(eq);
        }
      });

      setSelectedDumbbells(parsedDumbbells);
      setPlateCounts(parsedPlates);
      setSelectedBenches(parsedBenches);
      setSelectedKettlebells(parsedKettlebells);

      // Map workout duration string cleanly
      let durationStr = '< 20 mins';
      if (data.sessionDuration) {
        durationStr = `< ${data.sessionDuration} mins`;
      } else if (data.workoutDuration) {
        durationStr = data.workoutDuration;
      }

      setFormData({
        goal: data.primaryGoal || data.goal || 'I wanna build muscle',
        fitnessLevel: data.fitnessLevel || 3,
        weight: data.weight?.toString() || data.weightKg?.toString() || '48',
        height: data.height?.toString() || data.heightCm?.toString() || '142',
        availableDays: data.availableDays || data.trainingDays || ['Saturday', 'Sunday', 'Thursday'],
        equipment: cleanEquipment.length > 0 ? cleanEquipment : ['Bodyweight only'],
        injuries: data.injuries || data.injuryProtections || ['None'],
        workoutDuration: durationStr,
        targetAreas: data.targetAreas?.length > 0 ? data.targetAreas : ['Upper Body'],
        environment: data.environment || 'Outdoors',
        dislikes: data.dislikes?.length > 0 ? data.dislikes : ['None'],
        pacing: data.pacing || 'Balanced',
      });
    } catch (err) {
      console.error('Error fetching profile:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleArrayItem = (field: string, item: string) => {
    setFormData((prev: any) => {
      const array = prev[field] || [];
      if (array.includes(item)) {
        return { ...prev, [field]: array.filter((i: string) => i !== item) };
      } else {
        return { ...prev, [field]: [...array, item] };
      }
    });
  };

  const handleUnitToggle = (unit: 'kg' | 'lbs') => {
    if (unit !== localUnit) setLocalUnit(unit);
  };

  const toggleTargetArea = (area: string) => {
    setFormData((prev: any) => {
      const current = prev.targetAreas || [];
      if (area === 'Full Body') return { ...prev, targetAreas: ['Full Body'] };

      let newSelected = current.includes('Full Body') ? [] : [...current];
      if (newSelected.includes(area)) {
        newSelected = newSelected.filter((i: string) => i !== area);
      } else {
        newSelected.push(area);
      }
      return { ...prev, targetAreas: newSelected.length === 0 ? ['Full Body'] : newSelected };
    });
  };

  const toggleDumbbell = (w: number) => {
    if (selectedDumbbells.includes(w)) setSelectedDumbbells(selectedDumbbells.filter(x => x !== w));
    else setSelectedDumbbells([...selectedDumbbells, w].sort((a, b) => a - b));
  };

  const togglePlate = (w: number) => {
    setPlateCounts(prev => {
      const current = prev[w] || 0;
      const next = current >= 10 ? 0 : current + 2;
      const copy = { ...prev };
      if (next === 0) delete copy[w];
      else copy[w] = next;
      return copy;
    });
  };

  const toggleBench = (b: string) => {
    if (selectedBenches.includes(b)) setSelectedBenches(selectedBenches.filter(x => x !== b));
    else setSelectedBenches([...selectedBenches, b]);
  };

  const toggleKettlebell = (w: number) => {
    if (selectedKettlebells.includes(w)) setSelectedKettlebells(selectedKettlebells.filter(x => x !== w));
    else setSelectedKettlebells([...selectedKettlebells, w].sort((a, b) => a - b));
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);

      const finalEquipment = formData.equipment.map((eq: string) => {
        if (eq === 'Dumbbells' && selectedDumbbells.length > 0) {
          return `Dumbbells (Pairs of ${selectedDumbbells.join(', ')} ${localUnit})`;
        }
        if (eq === 'Barbells' && Object.keys(plateCounts).length > 0) {
          const platesStr = Object.entries(plateCounts).map(([weight, count]) => `${count}x${weight}${localUnit}`).join(', ');
          return `Barbells (Plates: ${platesStr})`;
        }
        if (eq === 'Bench' && selectedBenches.length > 0) {
          return `Bench (Types: ${selectedBenches.join(', ')})`;
        }
        if (eq === 'Kettlebells' && selectedKettlebells.length > 0) {
          return `Kettlebells (Sizes: ${selectedKettlebells.join(', ')} ${localUnit})`;
        }
        return eq;
      });

      const parsedWeight = parseFloat(formData.weight) || 0;
      const parsedHeight = parseFloat(formData.height) || 0;
      const parsedFitness = Number(formData.fitnessLevel) || 1;
      const daysCount = Array.isArray(formData.availableDays) && formData.availableDays.length > 0 
        ? formData.availableDays.length 
        : 3;

      const payload = {
        goal: formData.goal || 'I wanna build muscle',
        fitnessLevel: parsedFitness,
        weight: parsedWeight,
        height: parsedHeight,
        weightUnit: localUnit,
        commitmentDays: daysCount,
        availableDays: formData.availableDays || ['Saturday', 'Sunday', 'Thursday'],
        equipment: finalEquipment,
        injuries: formData.injuries || ['None'],
        workoutDuration: formData.workoutDuration || '< 20 mins',
        targetAreas: formData.targetAreas || ['Upper Body'],
        environment: formData.environment || 'Outdoors',
        dislikes: formData.dislikes || ['None'],
        pacing: formData.pacing || 'Balanced',
      };

      await api.post('/auth/onboarding', payload);

      Alert.alert(
        "Profile Updated",
        "Your athlete profile changes have been saved successfully.",
        [{
          text: "OK", 
          onPress: async () => {
            try {
              // Trigger AI plan regeneration in background
              api.post('/workouts/generate').catch(() => {});
              router.back();
            } catch (e) {
              router.back();
            }
          }
        }]
      );
    } catch (err: any) {
      console.error('Error saving profile:', err?.response?.data || err?.message || err);
      const msg = err?.response?.data?.message || 'Failed to save profile changes. Please verify your inputs.';
      Alert.alert('Error', Array.isArray(msg) ? msg.join('\n') : msg);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 bg-[#F8FAFC] justify-center items-center">
        <ActivityIndicator size="large" color="#E61E4D" />
      </View>
    );
  }

  const isDumbbellsSelected = formData.equipment.includes('Dumbbells');
  const isBarbellsSelected = formData.equipment.includes('Barbells');
  const isKettlebellsSelected = formData.equipment.includes('Kettlebells');
  const dSizes = localUnit === 'kg' ? DUMBBELL_SIZES_KG : DUMBBELL_SIZES_LBS;
  const bPlates = localUnit === 'kg' ? BARBELL_PLATES_KG : BARBELL_PLATES_LBS;
  const kSizes = localUnit === 'kg' ? KETTLEBELL_SIZES_KG : KETTLEBELL_SIZES_LBS;

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Top Header */}
      <View className="flex-row justify-between items-center px-6 pt-3 pb-4 bg-white border-b border-slate-100 shadow-xs z-10">
        <TouchableOpacity 
          activeOpacity={0.8}
          onPress={() => router.back()} 
          disabled={isSaving}
          className="w-10 h-10 rounded-full bg-slate-100 items-center justify-center border border-slate-200"
        >
          <Ionicons name="close" size={20} color="#0F172A" />
        </TouchableOpacity>

        <View className="items-center">
          <Text className="text-slate-400 text-[10px] font-black tracking-widest uppercase">
            SETTINGS & PREFERENCES
          </Text>
          <Text className="text-lg font-black text-slate-900">
            Edit Athlete Profile
          </Text>
        </View>

        <TouchableOpacity 
          activeOpacity={0.85}
          onPress={handleSave} 
          disabled={isSaving}
          className="bg-[#E61E4D] px-4 py-2 rounded-full flex-row items-center shadow-sm shadow-red-500/30"
          style={{ backgroundColor: '#E61E4D' }}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text className="text-white font-extrabold text-xs tracking-wide">
              Save
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView 
        className="flex-1 px-6" 
        contentContainerStyle={{ paddingBottom: 120, paddingTop: 16 }} 
        showsVerticalScrollIndicator={false}
      >
        {/* 1. PRIMARY GOAL CARD */}
        <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
          <View className="flex-row items-center mb-3">
            <View className="w-8 h-8 rounded-xl bg-[#FFF1F2] items-center justify-center mr-2.5">
              <Text className="text-sm">🎯</Text>
            </View>
            <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
              PRIMARY GOAL
            </Text>
          </View>

          <View className="space-y-2">
            {GOALS.map((goal) => {
              const isSelected = formData.goal === goal;
              return (
                <TouchableOpacity
                  key={goal}
                  activeOpacity={0.8}
                  onPress={() => setFormData({ ...formData, goal })}
                  style={{
                    backgroundColor: isSelected ? '#E61E4D' : '#F8FAFC',
                    borderColor: isSelected ? '#E61E4D' : '#E2E8F0',
                  }}
                  className="py-3.5 px-4 rounded-2xl flex-row items-center justify-between border"
                >
                  <Text 
                    style={{ color: isSelected ? '#FFFFFF' : '#334155' }}
                    className="font-extrabold text-sm"
                  >
                    {goal}
                  </Text>
                  {isSelected && (
                    <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 2. FITNESS LEVEL (1 to 5) */}
        <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
          <View className="flex-row items-center mb-3">
            <View className="w-8 h-8 rounded-xl bg-amber-50 items-center justify-center mr-2.5">
              <Text className="text-sm">⚡</Text>
            </View>
            <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
              FITNESS LEVEL ({formData.fitnessLevel}/5)
            </Text>
          </View>

          <View className="flex-row justify-between mb-2.5">
            {FITNESS_LEVELS.map((level) => {
              const isSelected = formData.fitnessLevel === level;
              return (
                <TouchableOpacity
                  key={level}
                  activeOpacity={0.8}
                  onPress={() => setFormData({ ...formData, fitnessLevel: level })}
                  style={{
                    backgroundColor: isSelected ? '#E61E4D' : '#F8FAFC',
                    borderColor: isSelected ? '#E61E4D' : '#E2E8F0',
                  }}
                  className="w-[18%] aspect-square rounded-2xl items-center justify-center border-2"
                >
                  <Text 
                    style={{ color: isSelected ? '#FFFFFF' : '#64748B' }}
                    className="font-black text-lg"
                  >
                    {level}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View className="flex-row justify-between px-1">
            <Text className="text-[10px] text-slate-400 font-extrabold uppercase">Beginner</Text>
            <Text className="text-[10px] text-slate-400 font-extrabold uppercase">Elite</Text>
          </View>
        </View>

        {/* 3. BODY STATS */}
        <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
          <View className="flex-row items-center mb-3">
            <View className="w-8 h-8 rounded-xl bg-blue-50 items-center justify-center mr-2.5">
              <Text className="text-sm">📏</Text>
            </View>
            <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
              BODY STATS
            </Text>
          </View>

          <View className="flex-row space-x-3">
            <View className="flex-1 mr-2">
              <Text className="text-slate-400 text-[10px] font-extrabold uppercase tracking-wider mb-1.5">
                Weight ({localUnit})
              </Text>
              <View className="bg-slate-50 px-4 py-3 rounded-2xl border border-slate-200 flex-row items-center">
                <TextInput
                  value={formData.weight}
                  onChangeText={(text) => setFormData({ ...formData, weight: text })}
                  keyboardType="numeric"
                  className="flex-1 font-black text-slate-900 text-base"
                />
                <Text className="text-slate-400 font-bold text-xs uppercase">{localUnit}</Text>
              </View>
            </View>

            <View className="flex-1">
              <Text className="text-slate-400 text-[10px] font-extrabold uppercase tracking-wider mb-1.5">
                Height (cm)
              </Text>
              <View className="bg-slate-50 px-4 py-3 rounded-2xl border border-slate-200 flex-row items-center">
                <TextInput
                  value={formData.height}
                  onChangeText={(text) => setFormData({ ...formData, height: text })}
                  keyboardType="numeric"
                  className="flex-1 font-black text-slate-900 text-base"
                />
                <Text className="text-slate-400 font-bold text-xs">CM</Text>
              </View>
            </View>
          </View>
        </View>

        {/* 4. AVAILABLE TRAINING DAYS */}
        <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
          <View className="flex-row items-center mb-3">
            <View className="w-8 h-8 rounded-xl bg-purple-50 items-center justify-center mr-2.5">
              <Text className="text-sm">📅</Text>
            </View>
            <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
              AVAILABLE TRAINING DAYS
            </Text>
          </View>

          <View className="flex-row flex-wrap">
            {DAYS_OF_WEEK.map((day) => {
              const isSelected = (formData.availableDays || []).includes(day);
              return (
                <TouchableOpacity
                  key={day}
                  activeOpacity={0.8}
                  onPress={() => toggleArrayItem('availableDays', day)}
                  style={{
                    backgroundColor: isSelected ? '#E61E4D' : '#F8FAFC',
                    borderColor: isSelected ? '#E61E4D' : '#E2E8F0',
                  }}
                  className="px-3.5 py-2 rounded-full mr-2 mb-2 border"
                >
                  <Text 
                    style={{ color: isSelected ? '#FFFFFF' : '#334155' }}
                    className="font-bold text-xs"
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 5. WORKOUT ENVIRONMENT & DURATION */}
        <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
          <View className="flex-row items-center mb-3">
            <View className="w-8 h-8 rounded-xl bg-green-50 items-center justify-center mr-2.5">
              <Text className="text-sm">🌲</Text>
            </View>
            <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
              ENVIRONMENT & DURATION
            </Text>
          </View>

          <Text className="text-slate-400 text-[10px] font-extrabold uppercase tracking-wider mb-2">
            Environment
          </Text>
          <View className="flex-row flex-wrap mb-4">
            {['Commercial Gym', 'Home Gym', 'Apartment/Small Space', 'Outdoors'].map((env) => {
              const isSelected = formData.environment === env;
              return (
                <TouchableOpacity
                  key={env}
                  activeOpacity={0.8}
                  onPress={() => setFormData({ ...formData, environment: env })}
                  style={{
                    backgroundColor: isSelected ? '#0F172A' : '#F8FAFC',
                    borderColor: isSelected ? '#0F172A' : '#E2E8F0',
                  }}
                  className="px-3.5 py-2 rounded-xl mr-2 mb-2 border"
                >
                  <Text 
                    style={{ color: isSelected ? '#FFFFFF' : '#334155' }}
                    className="font-bold text-xs"
                  >
                    {env}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text className="text-slate-400 text-[10px] font-extrabold uppercase tracking-wider mb-2">
            Session Duration
          </Text>
          <View className="flex-row flex-wrap">
            {['< 20 mins', '15-30 min', '30-45 min', '45-60 min', '60+ min'].map((dur) => {
              const isSelected = formData.workoutDuration === dur;
              return (
                <TouchableOpacity
                  key={dur}
                  activeOpacity={0.8}
                  onPress={() => setFormData({ ...formData, workoutDuration: dur })}
                  style={{
                    backgroundColor: isSelected ? '#0F172A' : '#F8FAFC',
                    borderColor: isSelected ? '#0F172A' : '#E2E8F0',
                  }}
                  className="px-3.5 py-2 rounded-xl mr-2 mb-2 border"
                >
                  <Text 
                    style={{ color: isSelected ? '#FFFFFF' : '#334155' }}
                    className="font-bold text-xs"
                  >
                    {dur}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 6. EQUIPMENT SETUP */}
        <View className="bg-white rounded-[28px] p-5 mb-5 shadow-sm border border-slate-100">
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-row items-center">
              <View className="w-8 h-8 rounded-xl bg-cyan-50 items-center justify-center mr-2.5">
                <Text className="text-sm">🏋️</Text>
              </View>
              <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
                EQUIPMENT
              </Text>
            </View>

            {/* Unit Switcher */}
            <View className="flex-row bg-slate-100 rounded-full p-0.5 border border-slate-200">
              <Pressable
                onPress={() => handleUnitToggle('kg')}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: localUnit === 'kg' ? '#E61E4D' : 'transparent',
                }}
              >
                <Text style={{ color: localUnit === 'kg' ? '#FFFFFF' : '#64748B' }} className="font-black text-[10px]">
                  KG
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleUnitToggle('lbs')}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: localUnit === 'lbs' ? '#E61E4D' : 'transparent',
                }}
              >
                <Text style={{ color: localUnit === 'lbs' ? '#FFFFFF' : '#64748B' }} className="font-black text-[10px]">
                  LBS
                </Text>
              </Pressable>
            </View>
          </View>

          <View className="flex-row flex-wrap">
            {COMMON_EQUIPMENT.map((eq) => {
              const isSelected = (formData.equipment || []).includes(eq);
              return (
                <TouchableOpacity
                  key={eq}
                  activeOpacity={0.8}
                  onPress={() => toggleArrayItem('equipment', eq)}
                  style={{
                    backgroundColor: isSelected ? '#0F172A' : '#F8FAFC',
                    borderColor: isSelected ? '#0F172A' : '#E2E8F0',
                  }}
                  className="px-3.5 py-2 rounded-full mr-2 mb-2 border"
                >
                  <Text 
                    style={{ color: isSelected ? '#FFFFFF' : '#334155' }}
                    className="font-bold text-xs"
                  >
                    {eq}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Dumbbells Weights Picker */}
          {isDumbbellsSelected && (
            <View className="mt-3 p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <Text className="text-slate-900 font-extrabold text-xs mb-1">
                Dumbbell Pairs Available ({localUnit})
              </Text>
              <Text className="text-slate-400 text-[10px] font-semibold mb-3">
                Tap weights you currently own
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
                {dSizes.map(w => {
                  const sel = selectedDumbbells.includes(w);
                  return (
                    <TouchableOpacity
                      key={w} 
                      onPress={() => toggleDumbbell(w)}
                      style={{
                        backgroundColor: sel ? '#0F172A' : '#FFFFFF',
                        borderColor: sel ? '#0F172A' : '#CBD5E1',
                      }}
                      className="mr-2 w-12 h-12 rounded-full items-center justify-center border-2"
                    >
                      <Text 
                        style={{ color: sel ? '#FFFFFF' : '#334155' }}
                        className="font-black text-xs"
                      >
                        {w}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* Kettlebells Picker */}
          {isKettlebellsSelected && (
            <View className="mt-3 p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <Text className="text-slate-900 font-extrabold text-xs mb-1">
                Kettlebell Sizes ({localUnit})
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
                {kSizes.map(w => {
                  const sel = selectedKettlebells.includes(w);
                  return (
                    <TouchableOpacity
                      key={w} 
                      onPress={() => toggleKettlebell(w)}
                      style={{
                        backgroundColor: sel ? '#0F172A' : '#FFFFFF',
                        borderColor: sel ? '#0F172A' : '#CBD5E1',
                      }}
                      className="mr-2 w-12 h-12 rounded-full items-center justify-center border-2"
                    >
                      <Text 
                        style={{ color: sel ? '#FFFFFF' : '#334155' }}
                        className="font-black text-xs"
                      >
                        {w}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>

        {/* 7. INJURIES & RESTRICTIONS */}
        <View className="bg-white rounded-[28px] p-5 mb-8 shadow-sm border border-slate-100">
          <View className="flex-row items-center mb-3">
            <View className="w-8 h-8 rounded-xl bg-red-50 items-center justify-center mr-2.5">
              <Ionicons name="shield-checkmark" size={16} color="#E61E4D" />
            </View>
            <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
              INJURIES / RESTRICTIONS
            </Text>
          </View>

          <View className="flex-row flex-wrap">
            {COMMON_INJURIES.map((inj) => {
              const isSelected = (formData.injuries || []).includes(inj);
              return (
                <TouchableOpacity
                  key={inj}
                  activeOpacity={0.8}
                  onPress={() => {
                    if (inj === 'None') {
                      setFormData({ ...formData, injuries: ['None'] });
                    } else {
                      const current = (formData.injuries || []).filter((i: string) => i !== 'None');
                      if (current.includes(inj)) {
                        const updated = current.filter((i: string) => i !== inj);
                        setFormData({ ...formData, injuries: updated.length === 0 ? ['None'] : updated });
                      } else {
                        setFormData({ ...formData, injuries: [...current, inj] });
                      }
                    }
                  }}
                  style={{
                    backgroundColor: isSelected ? '#FFF1F2' : '#F8FAFC',
                    borderColor: isSelected ? '#FECDD3' : '#E2E8F0',
                  }}
                  className="px-3.5 py-2 rounded-full mr-2 mb-2 border"
                >
                  <Text 
                    style={{ color: isSelected ? '#E61E4D' : '#334155' }}
                    className="font-extrabold text-xs"
                  >
                    {inj}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 8. TARGET MUSCLE AREAS */}
        <View className="bg-white rounded-[28px] p-5 mb-8 shadow-sm border border-slate-100">
          <View className="flex-row items-center mb-3">
            <View className="w-8 h-8 rounded-xl bg-indigo-50 items-center justify-center mr-2.5">
              <Text className="text-sm">💪</Text>
            </View>
            <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
              TARGET MUSCLE AREAS
            </Text>
          </View>

          <View className="flex-row flex-wrap">
            {TARGET_AREAS.map((area) => {
              const isSelected = (formData.targetAreas || []).includes(area);
              return (
                <TouchableOpacity
                  key={area}
                  activeOpacity={0.8}
                  onPress={() => toggleTargetArea(area)}
                  style={{
                    backgroundColor: isSelected ? '#0F172A' : '#F8FAFC',
                    borderColor: isSelected ? '#0F172A' : '#E2E8F0',
                  }}
                  className="px-3.5 py-2 rounded-full mr-2 mb-2 border"
                >
                  <Text 
                    style={{ color: isSelected ? '#FFFFFF' : '#334155' }}
                    className="font-extrabold text-xs"
                  >
                    {area}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}
