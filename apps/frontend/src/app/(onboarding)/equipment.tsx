import { View, Text, TouchableOpacity, ScrollView, TextInput, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

import { useOnboarding } from '../../context/OnboardingContext';

type EquipmentType = 'Bodyweight only' | 'Dumbbells' | 'Barbells' | 'Resistance Bands';

export default function EquipmentScreen() {
  const { data, updateData } = useOnboarding();
  const [selected, setSelected] = useState<EquipmentType[]>(['Bodyweight only']);
  const DUMBBELL_SIZES_KG = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22.5, 25, 27.5, 30, 35, 40];
  const DUMBBELL_SIZES_LBS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 90, 100];
  const BARBELL_PLATES_KG = [1.25, 2.5, 5, 10, 15, 20, 25];
  const BARBELL_PLATES_LBS = [2.5, 5, 10, 25, 35, 45];

  const [selectedDumbbells, setSelectedDumbbells] = useState<number[]>([]);
  const [plateCounts, setPlateCounts] = useState<Record<number, number>>({});
  const [selectedBenches, setSelectedBenches] = useState<string[]>([]);
  const [selectedKettlebells, setSelectedKettlebells] = useState<number[]>([]);
  const [localUnit, setLocalUnit] = useState<'kg' | 'lbs'>(data.weightUnit === 'lbs' ? 'lbs' : 'kg');

  const BENCH_TYPES = ['Flat', 'Incline', 'Decline', 'Adjustable'];
  const KETTLEBELL_SIZES_KG = [4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 36, 40];
  const KETTLEBELL_SIZES_LBS = [9, 13, 18, 22, 26, 31, 35, 44, 53, 62, 70, 79, 88];

  const handleUnitToggle = (unit: 'kg' | 'lbs') => {
    if (unit !== localUnit) {
      setLocalUnit(unit);
    }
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

  const equipmentOptions: { label: EquipmentType; iconSet: 'ion' | 'mci'; iconName: any }[] = [
    { label: 'Bodyweight only', iconSet: 'ion', iconName: 'accessibility' },
    { label: 'Dumbbells', iconSet: 'mci', iconName: 'dumbbell' },
    { label: 'Barbells', iconSet: 'ion', iconName: 'barbell' },
    { label: 'Resistance Bands', iconSet: 'mci', iconName: 'all-inclusive' },
    { label: 'Kettlebells', iconSet: 'mci', iconName: 'kettlebell' },
    { label: 'Pull-up Bar', iconSet: 'mci', iconName: 'arm-flex' },
    { label: 'Bench', iconSet: 'mci', iconName: 'bench' }



  ];

  const toggleSelection = (item: EquipmentType) => {
    if (selected.includes(item)) {
      setSelected(selected.filter((i) => i !== item));
    } else {
      setSelected([...selected, item]);
    }
  };

  const handleNext = async () => {
    const formattedEquipment = selected.map(item => {
      if (item === 'Dumbbells' && selectedDumbbells.length > 0) {
        return `Dumbbells (Pairs of ${selectedDumbbells.join(', ')} ${localUnit})`;
      }
      if (item === 'Barbells' && Object.keys(plateCounts).length > 0) {
        const platesStr = Object.entries(plateCounts).map(([weight, count]) => `${count}x${weight}${localUnit}`).join(', ');
        return `Barbells (Plates: ${platesStr})`;
      }
      if (item === 'Bench' && selectedBenches.length > 0) {
        return `Bench (Types: ${selectedBenches.join(', ')})`;
      }
      if (item === 'Kettlebells' && selectedKettlebells.length > 0) {
        return `Kettlebells (Sizes: ${selectedKettlebells.join(', ')} ${localUnit})`;
      }
      return item;
    });

    const payload = { ...data, equipment: formattedEquipment, weightUnit: localUnit };
    updateData(payload);
    router.push('/(onboarding)/injuries');
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-16 flex-1">

        {/* Progress Bar */}
        <View className="flex-row items-center mb-10">
          <View className="flex-1 h-1.5 bg-gray-300 rounded-full relative">
            {/* 100% full since it's the last step */}
            <View className="absolute left-0 top-0 bottom-0 w-full bg-[#990F02] rounded-full" />
          </View>
        </View>

        {/* Title & Unit Toggle */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
          <View style={{ flex: 1, marginRight: 16 }}>
            <Text style={{ fontSize: 30, fontWeight: 'bold', color: '#990F02', marginBottom: 12 }}>
              What's in your home{"\n"}gym?
            </Text>
          </View>
          <View style={{ flexDirection: 'row', backgroundColor: '#E5E7EB', borderRadius: 999, padding: 4, marginTop: 8 }}>
            <Pressable
              onPress={() => handleUnitToggle('kg')}
              style={{
                paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999,
                backgroundColor: localUnit === 'kg' ? 'white' : 'transparent',
              }}
            >
              <Text style={{ fontWeight: 'bold', fontSize: 12, color: localUnit === 'kg' ? '#990F02' : '#6B7280' }}>KG</Text>
            </Pressable>
            <Pressable
              onPress={() => handleUnitToggle('lbs')}
              style={{
                paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999,
                backgroundColor: localUnit === 'lbs' ? 'white' : 'transparent',
              }}
            >
              <Text style={{ fontWeight: 'bold', fontSize: 12, color: localUnit === 'lbs' ? '#990F02' : '#6B7280' }}>LBS</Text>
            </Pressable>
          </View>
        </View>

        {/* Subtitle */}
        <View className="mb-8">
          <Text className="text-gray-500 text-base">
            Select all the equipment you have available. We'll personalize your workout plan accordingly.
          </Text>
        </View>

        {/* Equipment Grid */}
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="flex-row flex-wrap justify-between">
            {equipmentOptions.map((item) => {
              const isSelected = selected.includes(item.label);
              return (
                <TouchableOpacity
                  key={item.label}
                  activeOpacity={0.8}
                  onPress={() => toggleSelection(item.label)}
                  style={{
                    width: '48%',
                    aspectRatio: 1, // Make them perfectly square
                    backgroundColor: isSelected ? 'rgba(153, 15, 2, 0.05)' : '#F9F9F9',
                    borderWidth: 2,
                    borderColor: isSelected ? '#990F02' : '#E5E7EB',
                    borderRadius: 16,
                    marginBottom: 16,
                  }}
                  className="items-center justify-center p-4"
                >
                  <View className="mb-4">
                    {item.iconSet === 'ion' ? (
                      <Ionicons
                        name={item.iconName}
                        size={64}
                        color={isSelected ? '#990F02' : '#6B7280'}
                      />
                    ) : (
                      <MaterialCommunityIcons
                        name={item.iconName}
                        size={64}
                        color={isSelected ? '#990F02' : '#6B7280'}
                      />
                    )}
                  </View>
                  <Text
                    className="text-center text-sm font-semibold"
                    style={{ color: isSelected ? '#990F02' : '#4B5563' }}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {selected.includes('Dumbbells') && (
            <View className="mb-6 bg-white p-5 rounded-3xl border-2 border-[#E5E7EB] shadow-sm">
              <Text className="text-gray-700 font-bold mb-1 text-center text-lg">Select Your Dumbbells ({localUnit})</Text>
              <Text className="text-gray-400 font-medium mb-4 text-center text-xs">(Assuming you have pairs)</Text>

              <View className="flex-row flex-wrap justify-center">
                {(localUnit === 'kg' ? DUMBBELL_SIZES_KG : DUMBBELL_SIZES_LBS).map(w => {
                  const isActive = selectedDumbbells.includes(w);
                  return (
                    <TouchableOpacity
                      key={w}
                      onPress={() => toggleDumbbell(w)}
                      className={`w-14 h-14 rounded-2xl m-1 items-center justify-center border-2 ${isActive ? 'bg-[#990F02] border-[#990F02]' : 'bg-gray-50 border-gray-200'}`}
                    >
                      <Text className={`font-bold text-base ${isActive ? 'text-white' : 'text-gray-500'}`}>{w}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {selected.includes('Kettlebells') && (
            <View className="mb-6 bg-white p-5 rounded-3xl border-2 border-[#E5E7EB] shadow-sm">
              <Text className="text-gray-700 font-bold mb-1 text-center text-lg">Select Your Kettlebells ({localUnit})</Text>
              <Text className="text-gray-400 font-medium mb-4 text-center text-xs">Select the sizes you have</Text>

              <View className="flex-row flex-wrap justify-center">
                {(localUnit === 'kg' ? KETTLEBELL_SIZES_KG : KETTLEBELL_SIZES_LBS).map(w => {
                  const isActive = selectedKettlebells.includes(w);
                  return (
                    <TouchableOpacity
                      key={w}
                      onPress={() => toggleKettlebell(w)}
                      className={`w-14 h-14 rounded-2xl m-1 items-center justify-center border-2 ${isActive ? 'bg-[#990F02] border-[#990F02]' : 'bg-gray-50 border-gray-200'}`}
                    >
                      <Text className={`font-bold text-base ${isActive ? 'text-white' : 'text-gray-500'}`}>{w}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {selected.includes('Barbells') && (
            <View className="mb-6 bg-white p-5 rounded-3xl border-2 border-[#E5E7EB] shadow-sm">
              <View className="flex-row items-center justify-between mb-1 px-2">
                <Text className="text-gray-700 font-bold text-lg text-center flex-1">Select Your Plates ({localUnit})</Text>
                {Object.keys(plateCounts).length > 0 && (
                  <Pressable onPress={() => setPlateCounts({})} className="absolute right-2">
                    <Text className="text-[#990F02] font-semibold text-sm">Clear</Text>
                  </Pressable>
                )}
              </View>
              <Text className="text-gray-400 font-medium mb-4 text-center text-xs">Tap to add pairs (0x, 2x, 4x...)</Text>

              <View className="flex-row flex-wrap justify-center">
                {(localUnit === 'kg' ? BARBELL_PLATES_KG : BARBELL_PLATES_LBS).map(w => {
                  const count = plateCounts[w] || 0;
                  const isActive = count > 0;
                  return (
                    <Pressable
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
                      className={`w-14 h-14 rounded-2xl m-1 items-center justify-center border-2 ${isActive ? 'bg-[#990F02] border-[#990F02]' : 'bg-gray-50 border-gray-200'} relative`}
                    >
                      <Text className={`font-bold text-base ${isActive ? 'text-white' : 'text-gray-500'}`}>{w}</Text>
                      {isActive && (
                        <View className="absolute -top-2 -right-2 bg-black rounded-full w-5 h-5 items-center justify-center border-2 border-white">
                          <Text className="text-white text-[9px] font-black">{count}</Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {/* Bench Selector */}
          {selected.includes('Bench') && (
            <View className="mb-6 bg-white p-5 rounded-3xl border-2 border-[#E5E7EB] shadow-sm">
              <Text className="text-gray-700 font-bold mb-1 text-center text-lg">Select Bench Types</Text>
              <Text className="text-gray-400 font-medium mb-4 text-center text-xs">Select all benches you have available</Text>
              <View className="flex-row flex-wrap justify-center">
                {BENCH_TYPES.map(b => {
                  const sel = selectedBenches.includes(b);
                  return (
                    <TouchableOpacity
                      key={b} onPress={() => toggleBench(b)}
                      className={`mr-2 mb-2 px-4 py-2 rounded-xl border-2 ${sel ? 'bg-[#990F02] border-[#990F02]' : 'bg-gray-50 border-gray-200'}`}
                    >
                      <Text className={`font-bold text-sm ${sel ? 'text-white' : 'text-gray-600'}`}>{b}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Bottom Navigation Buttons */}
        <View className="pt-4 pb-8 flex-row items-center">
          {/* Back Button */}
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-14 h-14 bg-[#A3A3A3] rounded-full items-center justify-center mr-auto"
          >
            <Ionicons name="arrow-back" size={28} color="white" />
          </TouchableOpacity>

          {/* Next Button */}
          <TouchableOpacity
            onPress={handleNext}
            className="bg-[#990F02] rounded-full h-14 px-8 flex-row items-center justify-center"
          >
            <Text className="text-white font-bold text-xl mr-2">Next</Text>
            <Ionicons name="chevron-forward" size={24} color="white" />
          </TouchableOpacity>
        </View>

      </View>
    </SafeAreaView>
  );
}
