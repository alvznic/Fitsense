import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, TextInput, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const COMMON_EQUIPMENT = ['Bodyweight only', 'Dumbbells', 'Barbells', 'Kettlebells', 'Resistance Bands', 'Pull-up Bar', 'Bench'];
const COMMON_INJURIES = ['None', 'Lower Back', 'Knees', 'Shoulders', 'Wrists', 'Ankles', 'Neck', 'Chests', 'Elbows', 'Obliques', 'Abs', 'Hips'];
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
    goal: '',
    fitnessLevel: 1,
    weight: 0,
    height: 0,
    availableDays: [],
    equipment: [],
    injuries: [],
    targetAreas: ['Full Body'],
    environment: 'Commercial Gym',
    dislikes: ['None'],
    pacing: 'Balanced',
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

      // Parse Equipment Strings back into state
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

      setFormData({
        goal: data.goal || '',
        fitnessLevel: data.fitnessLevel || 1,
        weight: data.weight?.toString() || '',
        height: data.height?.toString() || '',
        availableDays: data.availableDays || [],
        equipment: cleanEquipment,
        injuries: data.injuries || [],
        workoutDuration: data.workoutDuration || '',
        targetAreas: data.targetAreas?.length > 0 ? data.targetAreas : ['Full Body'],
        environment: data.environment || 'Commercial Gym',
        dislikes: data.dislikes?.length > 0 ? data.dislikes : ['None'],
        pacing: data.pacing || 'Balanced',
      });
    } catch (err) {
      console.error('Error fetching profile:', err);
      Alert.alert('Error', 'Failed to load profile for editing');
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

  const toggleDislike = (item: string) => {
    setFormData((prev: any) => {
      const current = prev.dislikes || [];
      if (item === 'None') return { ...prev, dislikes: ['None'] };

      let newSelected = current.includes('None') ? [] : [...current];
      if (newSelected.includes(item)) {
        newSelected = newSelected.filter((i: string) => i !== item);
      } else {
        newSelected.push(item);
      }
      return { ...prev, dislikes: newSelected.length === 0 ? ['None'] : newSelected };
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

      const payload = {
        ...formData,
        equipment: finalEquipment,
        weightUnit: localUnit,
        weight: Number(formData.weight),
        height: Number(formData.height),
      };

      await api.post('/auth/onboarding', payload);

      Alert.alert(
        "Profile Updated",
        "Because your settings have changed, we are regenerating your workout plan to keep it 100% accurate. Please wait a moment...",
        [{
          text: "OK", onPress: async () => {
            try {
              setIsSaving(true);
              await api.post('/workouts/generate');
              router.back();
            } catch (e) {
              console.error("Failed to regenerate plan:", e);
              Alert.alert("Error", "Failed to generate new plan.");
              setIsSaving(false);
            }
          }
        }]
      );
    } catch (err) {
      console.error('Error saving profile:', err);
      Alert.alert('Error', 'Failed to save profile changes');
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 bg-[#F5F5F5] justify-center items-center">
        <ActivityIndicator size="large" color="#990F02" />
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
    <SafeAreaView className="flex-1 bg-[#F5F5F5]" edges={['top']}>
      {/* Header */}
      <View className="flex-row justify-between items-center px-6 pt-4 pb-4 border-b border-gray-200 bg-white z-10">
        <TouchableOpacity onPress={() => router.back()} disabled={isSaving}>
          <Ionicons name="close-outline" size={28} color="#111827" />
        </TouchableOpacity>
        <Text className="text-xl font-black text-gray-900">Edit Profile</Text>
        <TouchableOpacity onPress={handleSave} disabled={isSaving}>
          {isSaving ? (
            <ActivityIndicator size="small" color="#990F02" />
          ) : (
            <Text className="text-[#990F02] font-bold text-base">Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1 px-6" contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>

        {/* Goal */}
        <Text className="text-[#990F02] font-black tracking-widest text-xs mt-6 mb-3">PRIMARY GOAL</Text>
        <View className="flex-row flex-wrap">
          {GOALS.map((goal) => (
            <TouchableOpacity
              key={goal}
              onPress={() => setFormData({ ...formData, goal })}
              className={`px-4 py-3 rounded-xl mr-2 mb-2 border ${formData.goal === goal ? 'bg-[#990F02] border-[#990F02]' : 'bg-white border-gray-200'}`}
            >
              <Text className={`font-bold ${formData.goal === goal ? 'text-white' : 'text-gray-700'}`}>{goal}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Fitness Level */}
        <Text className="text-[#990F02] font-black tracking-widest text-xs mt-6 mb-3">FITNESS LEVEL</Text>
        <View className="flex-row justify-between mb-2">
          {FITNESS_LEVELS.map((level) => (
            <TouchableOpacity
              key={level}
              onPress={() => setFormData({ ...formData, fitnessLevel: level })}
              className={`w-[18%] aspect-square rounded-2xl items-center justify-center border-2 ${formData.fitnessLevel === level ? 'bg-[#990F02] border-[#990F02]' : 'bg-white border-gray-200'}`}
            >
              <Text className={`font-bold text-lg ${formData.fitnessLevel === level ? 'text-white' : 'text-gray-500'}`}>{level}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View className="flex-row justify-between px-1">
          <Text className="text-xs text-gray-500 font-bold">Beginner</Text>
          <Text className="text-xs text-gray-500 font-bold">Advanced</Text>
        </View>

        {/* Workout Duration */}
        <Text className="text-[#990F02] font-black tracking-widest text-xs mt-8 mb-3">WORKOUT DURATION</Text>
        <View className="flex-row flex-wrap">
          {['15-30 min', '30-45 min', '45-60 min', '60-90 min', '90+ min'].map((dur) => (
            <TouchableOpacity
              key={dur}
              onPress={() => setFormData({ ...formData, workoutDuration: dur })}
              className={`px-4 py-3 rounded-xl mr-2 mb-2 border ${formData.workoutDuration === dur ? 'bg-[#990F02] border-[#990F02]' : 'bg-white border-gray-200'}`}
            >
              <Text className={`font-bold ${formData.workoutDuration === dur ? 'text-white' : 'text-gray-700'}`}>{dur}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Target Areas */}
        <Text className="text-[#990F02] font-black tracking-widest text-xs mt-8 mb-3">TARGET AREAS</Text>
        <View className="flex-row flex-wrap">
          {['Full Body', 'Upper Body', 'Core', 'Lower Body', 'Glutes', 'Chest', 'Back', 'Arms', 'Shoulders'].map((area) => {
            const isSelected = (formData.targetAreas || []).includes(area);
            return (
              <TouchableOpacity
                key={area}
                onPress={() => toggleTargetArea(area)}
                className={`px-4 py-3 rounded-xl mr-2 mb-2 border ${isSelected ? 'bg-[#990F02] border-[#990F02]' : 'bg-white border-gray-200'}`}
              >
                <Text className={`font-bold ${isSelected ? 'text-white' : 'text-gray-700'}`}>{area}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Workout Environment */}
        <Text className="text-[#990F02] font-black tracking-widest text-xs mt-8 mb-3">WORKOUT ENVIRONMENT</Text>
        <View className="flex-row flex-wrap">
          {['Commercial Gym', 'Home Gym', 'Apartment/Small Space', 'Outdoors'].map((env) => (
            <TouchableOpacity
              key={env}
              onPress={() => setFormData({ ...formData, environment: env })}
              className={`px-4 py-3 rounded-xl mr-2 mb-2 border ${formData.environment === env ? 'bg-[#990F02] border-[#990F02]' : 'bg-white border-gray-200'}`}
            >
              <Text className={`font-bold ${formData.environment === env ? 'text-white' : 'text-gray-700'}`}>{env}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Dislikes */}
        <Text className="text-[#990F02] font-black tracking-widest text-xs mt-8 mb-3">STYLES TO AVOID</Text>
        <View className="flex-row flex-wrap">
          {['Heavy Lifting', 'High-Intensity/Jumping', 'Long Cardio', 'None'].map((item) => {
            const isSelected = (formData.dislikes || []).includes(item);
            return (
              <TouchableOpacity
                key={item}
                onPress={() => toggleDislike(item)}
                className={`px-4 py-3 rounded-xl mr-2 mb-2 border ${isSelected ? 'bg-[#990F02] border-[#990F02]' : 'bg-white border-gray-200'}`}
              >
                <Text className={`font-bold ${isSelected ? 'text-white' : 'text-gray-700'}`}>{item}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Pacing */}
        <Text className="text-[#990F02] font-black tracking-widest text-xs mt-8 mb-3">PREFERRED PACING</Text>
        <View className="flex-row flex-wrap">
          {['Fast & Sweaty / Minimal Rest', 'Balanced', 'Slow & Heavy / Maximum Rest'].map((pace) => (
            <TouchableOpacity
              key={pace}
              onPress={() => setFormData({ ...formData, pacing: pace })}
              className={`px-4 py-3 rounded-xl mr-2 mb-2 border ${formData.pacing === pace ? 'bg-[#990F02] border-[#990F02]' : 'bg-white border-gray-200'}`}
            >
              <Text className={`font-bold ${formData.pacing === pace ? 'text-white' : 'text-gray-700'}`}>{pace}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Basic Stats */}
        <Text className="text-[#990F02] font-black tracking-widest text-xs mt-6 mb-3">BODY STATS</Text>
        <View className="flex-row justify-between space-x-4">
          <View className="flex-1">
            <Text className="text-gray-500 font-bold mb-2">Weight</Text>
            <View className="bg-white px-4 py-3 rounded-xl border border-gray-200 flex-row items-center">
              <TextInput
                value={formData.weight}
                onChangeText={(text) => setFormData({ ...formData, weight: text })}
                keyboardType="numeric"
                className="flex-1 font-bold text-gray-900 text-base"
              />
            </View>
          </View>
          <View className="flex-1">
            <Text className="text-gray-500 font-bold mb-2">Height (cm)</Text>
            <View className="bg-white px-4 py-3 rounded-xl border border-gray-200 flex-row items-center">
              <TextInput
                value={formData.height}
                onChangeText={(text) => setFormData({ ...formData, height: text })}
                keyboardType="numeric"
                className="flex-1 font-bold text-gray-900 text-base"
              />
            </View>
          </View>
        </View>

        {/* Available Days */}
        <Text className="text-[#990F02] font-black tracking-widest text-xs mt-8 mb-3">AVAILABLE DAYS</Text>
        <View className="flex-row flex-wrap">
          {DAYS_OF_WEEK.map((day) => {
            const isSelected = formData.availableDays.includes(day);
            return (
              <TouchableOpacity
                key={day}
                onPress={() => toggleArrayItem('availableDays', day)}
                className={`px-4 py-2 rounded-full mr-2 mb-2 border ${isSelected ? 'bg-[#990F02] border-[#990F02]' : 'bg-white border-gray-200'}`}
              >
                <Text className={`font-bold text-sm ${isSelected ? 'text-white' : 'text-gray-700'}`}>{day}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Equipment */}
        <View className="flex-row items-center justify-between mt-8 mb-3">
          <Text className="text-[#990F02] font-black tracking-widest text-xs">EQUIPMENT</Text>
          <View className="flex-row bg-gray-200 rounded-full p-1">
            <Pressable
              onPress={() => handleUnitToggle('kg')}
              style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: localUnit === 'kg' ? 'white' : 'transparent' }}
            >
              <Text className={`font-bold text-xs ${localUnit === 'kg' ? 'text-[#990F02]' : 'text-gray-500'}`}>KG</Text>
            </Pressable>
            <Pressable
              onPress={() => handleUnitToggle('lbs')}
              style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: localUnit === 'lbs' ? 'white' : 'transparent' }}
            >
              <Text className={`font-bold text-xs ${localUnit === 'lbs' ? 'text-[#990F02]' : 'text-gray-500'}`}>LBS</Text>
            </Pressable>
          </View>
        </View>

        <View className="flex-row flex-wrap">
          {COMMON_EQUIPMENT.map((eq) => {
            const isSelected = formData.equipment.includes(eq);
            return (
              <TouchableOpacity
                key={eq}
                onPress={() => toggleArrayItem('equipment', eq)}
                className={`px-4 py-2 rounded-full mr-2 mb-2 border ${isSelected ? 'bg-gray-800 border-gray-800' : 'bg-white border-gray-200'}`}
              >
                <Text className={`font-bold text-sm ${isSelected ? 'text-white' : 'text-gray-700'}`}>{eq}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Dumbbells Selector */}
        {isDumbbellsSelected && (
          <View className="mt-4 mb-4 p-4 bg-white rounded-xl border border-gray-200">
            <Text className="text-gray-900 font-bold mb-1">Dumbbell Pairs Available ({localUnit})</Text>
            <Text className="text-gray-500 text-xs mb-3">Select the specific weights you have, assume you have pair/s</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
              {dSizes.map(w => {
                const sel = selectedDumbbells.includes(w);
                return (
                  <TouchableOpacity
                    key={w} onPress={() => toggleDumbbell(w)}
                    className={`mr-2 w-14 h-14 rounded-full items-center justify-center border-2 ${sel ? 'bg-gray-800 border-gray-800' : 'bg-white border-gray-200'}`}
                  >
                    <Text className={`font-bold ${sel ? 'text-white' : 'text-gray-600'}`}>{w}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Barbells Selector */}
        {isBarbellsSelected && (
          <View className="mt-2 mb-4 p-4 bg-white rounded-xl border border-gray-200">
            <View className="flex-row items-center justify-between mb-1 px-2">
              <Text className="text-gray-900 font-bold flex-1">Barbell Plates ({localUnit})</Text>
              {Object.keys(plateCounts).length > 0 && (
                <Pressable onPress={() => setPlateCounts({})} className="absolute right-2">
                  <Text className="text-[#990F02] font-semibold text-sm">Clear</Text>
                </Pressable>
              )}
            </View>
            <Text className="text-gray-500 text-xs mb-3">Tap to increase pairs. Long press to remove.</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
              {bPlates.map(w => {
                const count = plateCounts[w] || 0;
                return (
                  <TouchableOpacity
                    key={w}
                    onPress={() => togglePlate(w)}
                    onLongPress={() => {
                      setPlateCounts(prev => {
                        const copy = { ...prev };
                        delete copy[w];
                        return copy;
                      });
                    }}
                    delayLongPress={400}
                    className={`mr-2 w-14 h-14 rounded-full items-center justify-center border-2 ${count > 0 ? 'bg-gray-800 border-gray-800' : 'bg-white border-gray-200'}`}
                  >
                    <Text className={`font-bold ${count > 0 ? 'text-white' : 'text-gray-600'}`}>{w}</Text>
                    {count > 0 && (
                      <View className="absolute -top-1 -right-1 bg-[#990F02] w-5 h-5 rounded-full items-center justify-center">
                        <Text className="text-white text-[10px] font-bold">{count}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Bench Selector */}
        {formData.equipment.includes('Bench') && (
          <View className="mt-2 mb-4 p-4 bg-white rounded-xl border border-gray-200">
            <Text className="text-gray-900 font-bold mb-1">Bench Types</Text>
            <Text className="text-gray-500 text-xs mb-3">Select the types of benches you have</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
              {BENCH_TYPES.map(b => {
                const sel = selectedBenches.includes(b);
                return (
                  <TouchableOpacity
                    key={b} onPress={() => toggleBench(b)}
                    className={`mr-2 px-4 py-2 rounded-full border-2 ${sel ? 'bg-gray-800 border-gray-800' : 'bg-white border-gray-200'}`}
                  >
                    <Text className={`font-bold ${sel ? 'text-white' : 'text-gray-600'}`}>{b}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Kettlebells Selector */}
        {isKettlebellsSelected && (
          <View className="mt-2 mb-4 p-4 bg-white rounded-xl border border-gray-200">
            <Text className="text-gray-900 font-bold mb-1">Kettlebell Sizes Available ({localUnit})</Text>
            <Text className="text-gray-500 text-xs mb-3">Select the specific weights you have</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
              {kSizes.map(w => {
                const sel = selectedKettlebells.includes(w);
                return (
                  <TouchableOpacity
                    key={w} onPress={() => toggleKettlebell(w)}
                    className={`mr-2 w-14 h-14 rounded-full items-center justify-center border-2 ${sel ? 'bg-gray-800 border-gray-800' : 'bg-white border-gray-200'}`}
                  >
                    <Text className={`font-bold ${sel ? 'text-white' : 'text-gray-600'}`}>{w}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Injuries */}
        <Text className="text-[#990F02] font-black tracking-widest text-xs mt-8 mb-3">INJURIES / LIMITATIONS</Text>
        <View className="flex-row flex-wrap mb-10">
          {COMMON_INJURIES.map((inj) => {
            const isSelected = formData.injuries.includes(inj);
            return (
              <TouchableOpacity
                key={inj}
                onPress={() => {
                  if (inj === 'None') {
                    setFormData({ ...formData, injuries: ['None'] });
                  } else {
                    const newInjuries = formData.injuries.filter((i: string) => i !== 'None');
                    if (newInjuries.includes(inj)) {
                      setFormData({ ...formData, injuries: newInjuries.filter((i: string) => i !== inj) });
                    } else {
                      setFormData({ ...formData, injuries: [...newInjuries, inj] });
                    }
                  }
                }}
                className={`px-4 py-2 rounded-full mr-2 mb-2 border ${isSelected ? 'bg-red-100 border-red-200' : 'bg-white border-gray-200'}`}
              >
                <Text className={`font-bold text-sm ${isSelected ? 'text-red-700' : 'text-gray-700'}`}>{inj}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}
