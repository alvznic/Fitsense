import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Pressable,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

import { useOnboarding } from '../../context/OnboardingContext';
import { OnboardingProgressBar } from '../../components/OnboardingProgressBar';

type EquipmentType = 'Bodyweight only' | 'Dumbbells' | 'Barbells' | 'Resistance Bands' | 'Kettlebells' | 'Pull-up Bar' | 'Bench';

const DUMBBELL_SIZES_KG = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22.5, 25, 27.5, 30, 35, 40];
const DUMBBELL_SIZES_LBS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 90, 100];
const BARBELL_PLATES_KG = [1.25, 2.5, 5, 10, 15, 20, 25];
const BARBELL_PLATES_LBS = [2.5, 5, 10, 25, 35, 45];
const BENCH_TYPES = ['Flat', 'Incline', 'Decline', 'Adjustable'];
const KETTLEBELL_SIZES_KG = [4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 36, 40];
const KETTLEBELL_SIZES_LBS = [9, 13, 18, 22, 26, 31, 35, 44, 53, 62, 70, 79, 88];

function validateCustomWeightInput(
  raw: string,
  unit: 'kg' | 'lbs',
  existingWeights: number[]
): { value?: number; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { error: `Enter a weight in ${unit}.` };
  }
  if (trimmed.startsWith('-')) {
    return { error: 'Weight must be greater than 0.' };
  }
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(trimmed)) {
    return { error: `Enter a valid number (e.g. ${unit === 'kg' ? '7.5' : '12.5'}).` };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) {
    return { error: 'Weight must be greater than 0.' };
  }
  if (num > 500) {
    return { error: `Enter a weight up to 500 ${unit}.` };
  }
  const clean = Math.round(num * 100) / 100;
  if (existingWeights.some((w) => Math.abs(w - clean) < 0.001)) {
    return { error: `${clean} ${unit} is already in your options.` };
  }
  return { value: clean };
}

function convertCustomWeightValue(value: number, fromUnit: 'kg' | 'lbs', toUnit: 'kg' | 'lbs'): number {
  if (fromUnit === toUnit) return value;
  const raw = fromUnit === 'kg' ? value * 2.20462 : value / 2.20462;
  return Math.max(0.5, Math.round(raw * 2) / 2);
}

const KNOWN_LABELS: EquipmentType[] = [
  'Bodyweight only',
  'Dumbbells',
  'Barbells',
  'Resistance Bands',
  'Kettlebells',
  'Pull-up Bar',
  'Bench',
];

function snapConvertedValue(value: number, fromUnit: 'kg' | 'lbs', toUnit: 'kg' | 'lbs', targetOptions: number[]): number {
  const converted = fromUnit === toUnit ? value : fromUnit === 'kg' ? value * 2.20462 : value / 2.20462;
  return targetOptions.reduce((best, candidate) =>
    Math.abs(candidate - converted) < Math.abs(best - converted) ? candidate : best,
    targetOptions[0]
  );
}

function convertWeightList(values: number[], fromUnit: 'kg' | 'lbs', toUnit: 'kg' | 'lbs', targetOptions: number[]): number[] {
  const mapped = values.map((v) => snapConvertedValue(v, fromUnit, toUnit, targetOptions));
  return Array.from(new Set(mapped)).sort((a, b) => a - b);
}

function hydrateInitialEquipment(rawEquipment: unknown, fallbackUnit: 'kg' | 'lbs') {
  const items = Array.isArray(rawEquipment) ? rawEquipment.filter((x): x is string => typeof x === 'string') : [];
  if (items.length === 0) {
    return {
      selected: ['Bodyweight only'] as EquipmentType[],
      dumbbells: [] as number[],
      customDumbbells: [] as number[],
      kettlebells: [] as number[],
      plates: {} as Record<number, number>,
      customPlates: [] as number[],
      benches: [] as string[],
      unit: fallbackUnit,
    };
  }

  const selected: EquipmentType[] = [];
  let dumbbells: number[] = [];
  let kettlebells: number[] = [];
  const plates: Record<number, number> = {};
  let benches: string[] = [];
  let detectedUnit: 'kg' | 'lbs' = fallbackUnit;

  for (const entry of items) {
    const lower = entry.toLowerCase();
    if (lower.includes('lbs')) detectedUnit = 'lbs';
    else if (lower.includes('kg')) detectedUnit = 'kg';

    const matchedLabel = KNOWN_LABELS.find((label) => lower.startsWith(label.toLowerCase()));
    if (matchedLabel && !selected.includes(matchedLabel)) {
      selected.push(matchedLabel);
    }

    if (lower.startsWith('dumbbells')) {
      const nums = (entry.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => !Number.isNaN(n) && n > 0);
      dumbbells = Array.from(new Set(nums)).sort((a, b) => a - b);
    } else if (lower.startsWith('kettlebells')) {
      const nums = (entry.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => !Number.isNaN(n) && n > 0);
      kettlebells = Array.from(new Set(nums)).sort((a, b) => a - b);
    } else if (lower.startsWith('barbells')) {
      const matches = entry.matchAll(/(\d+)\s*x\s*(\d+(?:\.\d+)?)/gi);
      for (const m of matches) {
        const count = parseInt(m[1], 10);
        const weight = parseFloat(m[2]);
        if (!Number.isNaN(count) && !Number.isNaN(weight) && count > 0 && weight > 0) {
          plates[weight] = count;
        }
      }
    } else if (lower.startsWith('bench') && lower.includes('types:')) {
      const inner = entry.split(/types:/i)[1]?.replace(/\)\s*$/, '') || '';
      benches = inner.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }

  const predefinedDb = detectedUnit === 'kg' ? DUMBBELL_SIZES_KG : DUMBBELL_SIZES_LBS;
  const predefinedPl = detectedUnit === 'kg' ? BARBELL_PLATES_KG : BARBELL_PLATES_LBS;
  const customDumbbells = dumbbells.filter((w) => !predefinedDb.includes(w));
  const customPlates = Object.keys(plates)
    .map(Number)
    .filter((w) => !predefinedPl.includes(w))
    .sort((a, b) => a - b);

  return {
    selected: selected.length > 0 ? selected : (['Bodyweight only'] as EquipmentType[]),
    dumbbells,
    customDumbbells,
    kettlebells,
    plates,
    customPlates,
    benches,
    unit: detectedUnit,
  };
}

export default function EquipmentScreen() {
  const { data, updateData } = useOnboarding();
  const [initial] = useState(() =>
    hydrateInitialEquipment(data.equipment, data.weightUnit === 'lbs' ? 'lbs' : 'kg')
  );

  const scrollViewRef = useRef<ScrollView>(null);
  const sectionYRef = useRef<Partial<Record<EquipmentType, number>>>({});
  const pendingScrollRef = useRef<EquipmentType | null>(null);
  const focusedSectionRef = useRef<'Dumbbells' | 'Barbells' | null>(null);

  const [selected, setSelected] = useState<EquipmentType[]>(initial.selected);
  const [selectedDumbbells, setSelectedDumbbells] = useState<number[]>(initial.dumbbells);
  const [customDumbbells, setCustomDumbbells] = useState<number[]>(initial.customDumbbells);
  const [showCustomDumbbell, setShowCustomDumbbell] = useState(false);
  const [dumbbellInput, setDumbbellInput] = useState('');
  const [dumbbellInputError, setDumbbellInputError] = useState<string | null>(null);

  const [plateCounts, setPlateCounts] = useState<Record<number, number>>(initial.plates);
  const [customPlates, setCustomPlates] = useState<number[]>(initial.customPlates);
  const [showCustomPlate, setShowCustomPlate] = useState(false);
  const [plateInput, setPlateInput] = useState('');
  const [plateInputError, setPlateInputError] = useState<string | null>(null);

  const [selectedBenches, setSelectedBenches] = useState<string[]>(initial.benches);
  const [selectedKettlebells, setSelectedKettlebells] = useState<number[]>(initial.kettlebells);
  const [localUnit, setLocalUnit] = useState<'kg' | 'lbs'>(initial.unit);
  const [validationErrorFor, setValidationErrorFor] = useState<'Kettlebells' | 'Dumbbells' | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
        const target = focusedSectionRef.current;
        if (target) {
          setTimeout(() => scrollToEquipmentSection(target), 80);
        }
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
        focusedSectionRef.current = null;
      }
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const scrollToEquipmentSection = (item: EquipmentType) => {
    const y = sectionYRef.current[item];
    if (typeof y === 'number') {
      pendingScrollRef.current = null;
      scrollViewRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
      return;
    }
    pendingScrollRef.current = item;
  };

  const handleSectionLayout = (item: EquipmentType, y: number) => {
    sectionYRef.current[item] = y;
    if (pendingScrollRef.current === item) {
      pendingScrollRef.current = null;
      scrollViewRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
    }
  };

  const handleUnitToggle = (unit: 'kg' | 'lbs') => {
    if (unit === localUnit) return;
    const fromPredefinedDb = localUnit === 'kg' ? DUMBBELL_SIZES_KG : DUMBBELL_SIZES_LBS;
    const toPredefinedDb = unit === 'kg' ? DUMBBELL_SIZES_KG : DUMBBELL_SIZES_LBS;

    const convertedCustomDb = customDumbbells.map((w) => convertCustomWeightValue(w, localUnit, unit));
    const nextCustomDbSet = new Set(convertedCustomDb.filter((w) => !toPredefinedDb.includes(w)));
    if (selectedDumbbells.length > 0) {
      const nextSelectedDb = selectedDumbbells.map((w) => {
        const isPredefined = fromPredefinedDb.includes(w) && !customDumbbells.includes(w);
        return isPredefined ? snapConvertedValue(w, localUnit, unit, toPredefinedDb) : convertCustomWeightValue(w, localUnit, unit);
      });
      setSelectedDumbbells(Array.from(new Set(nextSelectedDb)).sort((a, b) => a - b));
    }
    setCustomDumbbells(Array.from(nextCustomDbSet).sort((a, b) => a - b));

    if (selectedKettlebells.length > 0) {
      setSelectedKettlebells(
        convertWeightList(selectedKettlebells, localUnit, unit, unit === 'kg' ? KETTLEBELL_SIZES_KG : KETTLEBELL_SIZES_LBS)
      );
    }

    const fromPredefinedPlates = localUnit === 'kg' ? BARBELL_PLATES_KG : BARBELL_PLATES_LBS;
    const toPredefinedPlates = unit === 'kg' ? BARBELL_PLATES_KG : BARBELL_PLATES_LBS;
    const nextCustomPlatesSet = new Set(
      customPlates
        .map((w) => convertCustomWeightValue(w, localUnit, unit))
        .filter((w) => !toPredefinedPlates.includes(w))
    );
    const existingPlateKeys = Object.keys(plateCounts).map(Number);
    if (existingPlateKeys.length > 0) {
      const nextPlates: Record<number, number> = {};
      for (const oldWeight of existingPlateKeys) {
        const isPredefined = fromPredefinedPlates.includes(oldWeight) && !customPlates.includes(oldWeight);
        const mappedWeight = isPredefined
          ? snapConvertedValue(oldWeight, localUnit, unit, toPredefinedPlates)
          : convertCustomWeightValue(oldWeight, localUnit, unit);
        if (!toPredefinedPlates.includes(mappedWeight)) {
          nextCustomPlatesSet.add(mappedWeight);
        }
        nextPlates[mappedWeight] = Math.max(nextPlates[mappedWeight] || 0, plateCounts[oldWeight]);
      }
      setPlateCounts(nextPlates);
    }
    setCustomPlates(Array.from(nextCustomPlatesSet).sort((a, b) => a - b));
    setDumbbellInputError(null);
    setPlateInputError(null);
    setLocalUnit(unit);
  };

  const predefinedDumbbells = localUnit === 'kg' ? DUMBBELL_SIZES_KG : DUMBBELL_SIZES_LBS;
  const allDumbbellOptions = Array.from(new Set([...predefinedDumbbells, ...customDumbbells])).sort((a, b) => a - b);

  const predefinedPlates = localUnit === 'kg' ? BARBELL_PLATES_KG : BARBELL_PLATES_LBS;
  const allPlateOptions = Array.from(new Set([...predefinedPlates, ...customPlates])).sort((a, b) => a - b);

  const toggleDumbbell = (w: number) => {
    if (validationErrorFor === 'Dumbbells') setValidationErrorFor(null);
    setSelectedDumbbells((prev) =>
      prev.includes(w) ? prev.filter((x) => x !== w) : [...prev, w].sort((a, b) => a - b)
    );
  };

  const handleAddCustomDumbbell = () => {
    const result = validateCustomWeightInput(dumbbellInput, localUnit, allDumbbellOptions);
    if (result.error || result.value === undefined) {
      setDumbbellInputError(result.error ?? `Enter a valid weight in ${localUnit}.`);
      return;
    }
    const added = result.value;
    setDumbbellInputError(null);
    if (validationErrorFor === 'Dumbbells') setValidationErrorFor(null);
    setCustomDumbbells((prev) => Array.from(new Set([...prev, added])).sort((a, b) => a - b));
    setSelectedDumbbells((prev) => Array.from(new Set([...prev, added])).sort((a, b) => a - b));
    setDumbbellInput('');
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

  const handleAddCustomPlate = () => {
    const result = validateCustomWeightInput(plateInput, localUnit, allPlateOptions);
    if (result.error || result.value === undefined) {
      setPlateInputError(result.error ?? `Enter a valid plate weight in ${localUnit}.`);
      return;
    }
    const added = result.value;
    setPlateInputError(null);
    setCustomPlates((prev) => Array.from(new Set([...prev, added])).sort((a, b) => a - b));
    setPlateCounts((prev) => ({ ...prev, [added]: prev[added] || 2 }));
    setPlateInput('');
  };

  const toggleBench = (b: string) => {
    if (selectedBenches.includes(b)) setSelectedBenches(selectedBenches.filter(x => x !== b));
    else setSelectedBenches([...selectedBenches, b]);
  };

  const toggleKettlebell = (w: number) => {
    if (validationErrorFor === 'Kettlebells') setValidationErrorFor(null);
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

  const getEquipmentBadge = (label: EquipmentType): { text: string; needsAction: boolean } | null => {
    if (!selected.includes(label)) return null;
    if (label === 'Kettlebells') {
      return selectedKettlebells.length > 0
        ? { text: `${[...selectedKettlebells].sort((a, b) => a - b).join(', ')} ${localUnit}`, needsAction: false }
        : { text: 'Select size below', needsAction: true };
    }
    if (label === 'Dumbbells') {
      return selectedDumbbells.length > 0
        ? { text: `${[...selectedDumbbells].sort((a, b) => a - b).join(', ')} ${localUnit}`, needsAction: false }
        : { text: 'Select weight below', needsAction: true };
    }
    if (label === 'Barbells' && Object.keys(plateCounts).length > 0) {
      const count = Object.keys(plateCounts).length;
      return { text: `${count} plate size${count > 1 ? 's' : ''}`, needsAction: false };
    }
    if (label === 'Bench' && selectedBenches.length > 0) {
      return { text: selectedBenches.join(', '), needsAction: false };
    }
    return null;
  };

  const toggleSelection = (item: EquipmentType) => {
    if (selected.includes(item)) {
      if (validationErrorFor === item) setValidationErrorFor(null);
      delete sectionYRef.current[item];
      if (pendingScrollRef.current === item) pendingScrollRef.current = null;
      setSelected(selected.filter((i) => i !== item));
    } else {
      setSelected([...selected, item]);
      if (item === 'Kettlebells' || item === 'Dumbbells' || item === 'Barbells' || item === 'Bench') {
        scrollToEquipmentSection(item);
      }
    }
  };

  const handleNext = async () => {
    if (selected.length === 0) {
      Alert.alert('Equipment Required', 'Please select at least one equipment option before continuing.');
      return;
    }

    if (selected.includes('Kettlebells') && selectedKettlebells.length === 0) {
      setValidationErrorFor('Kettlebells');
      scrollToEquipmentSection('Kettlebells');
      Alert.alert(
        'Kettlebell Weight Required',
        'Please select at least one kettlebell weight you have available so your AI workout plan uses realistic loads.'
      );
      return;
    }

    if (selected.includes('Dumbbells') && selectedDumbbells.length === 0) {
      setValidationErrorFor('Dumbbells');
      scrollToEquipmentSection('Dumbbells');
      Alert.alert(
        'Dumbbell Weight Required',
        'Please select or add at least one dumbbell pair weight you have available before continuing.'
      );
      return;
    }

    const formattedEquipment = selected.map(item => {
      if (item === 'Dumbbells' && selectedDumbbells.length > 0) {
        const sorted = [...selectedDumbbells].sort((a, b) => a - b);
        return `Dumbbells (Pairs of ${sorted.join(', ')} ${localUnit})`;
      }
      if (item === 'Barbells' && Object.keys(plateCounts).length > 0) {
        const platesStr = Object.entries(plateCounts)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([weight, count]) => `${count}x${weight}${localUnit}`)
          .join(', ');
        return `Barbells (Plates: ${platesStr})`;
      }
      if (item === 'Bench' && selectedBenches.length > 0) {
        return `Bench (Types: ${selectedBenches.join(', ')})`;
      }
      if (item === 'Kettlebells' && selectedKettlebells.length > 0) {
        const sorted = [...selectedKettlebells].sort((a, b) => a - b);
        return `Kettlebells (Sizes: ${sorted.join(', ')} ${localUnit})`;
      }
      return item;
    });

    const payload = { ...data, equipment: formattedEquipment, weightUnit: localUnit };
    updateData(payload);
    router.push('/(onboarding)/injuries');
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <View className="px-6 pt-16 flex-1">

          {/* Progress Bar */}
          <View className="flex-row items-center mb-10">
            <OnboardingProgressBar step={9} />
          </View>

          {/* Title & Unit Toggle */}
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
            <View style={{ flex: 1, marginRight: 16 }}>
              <Text style={{ fontSize: 30, fontWeight: 'bold', color: '#990F02', marginBottom: 12 }}>
                What&apos;s in your home{"\n"}gym?
              </Text>
            </View>
            <View style={{ flexDirection: 'row', backgroundColor: '#E5E7EB', borderRadius: 999, padding: 4, marginTop: 4 }}>
              <Pressable
                onPress={() => handleUnitToggle('kg')}
                accessibilityRole="button"
                accessibilityLabel="Use kilograms"
                style={{
                  minWidth: 44,
                  minHeight: 44,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: localUnit === 'kg' ? 'white' : 'transparent',
                }}
              >
                <Text style={{ fontWeight: 'bold', fontSize: 12, color: localUnit === 'kg' ? '#990F02' : '#374151' }}>KG</Text>
              </Pressable>
              <Pressable
                onPress={() => handleUnitToggle('lbs')}
                accessibilityRole="button"
                accessibilityLabel="Use pounds"
                style={{
                  minWidth: 44,
                  minHeight: 44,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: localUnit === 'lbs' ? 'white' : 'transparent',
                }}
              >
                <Text style={{ fontWeight: 'bold', fontSize: 12, color: localUnit === 'lbs' ? '#990F02' : '#374151' }}>LBS</Text>
              </Pressable>
            </View>
          </View>

          {/* Subtitle */}
          <View className="mb-8">
            <Text className="text-gray-600 text-base">
              Select all the equipment you have available. We&apos;ll personalize your workout plan accordingly.
            </Text>
          </View>

          {/* Equipment Grid */}
          <ScrollView
            ref={scrollViewRef}
            className="flex-1"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{ paddingBottom: keyboardHeight > 0 ? keyboardHeight + 24 : 12 }}
          >
            <View className="flex-row flex-wrap justify-between">
              {equipmentOptions.map((item) => {
                const isSelected = selected.includes(item.label);
                const badge = getEquipmentBadge(item.label);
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
                    <View className="mb-3">
                      {item.iconSet === 'ion' ? (
                        <Ionicons
                          name={item.iconName}
                          size={60}
                          color={isSelected ? '#990F02' : '#4B5563'}
                        />
                      ) : (
                        <MaterialCommunityIcons
                          name={item.iconName}
                          size={60}
                          color={isSelected ? '#990F02' : '#4B5563'}
                        />
                      )}
                    </View>
                    <Text
                      className="text-center text-sm font-semibold"
                      style={{ color: isSelected ? '#990F02' : '#374151' }}
                    >
                      {item.label}
                    </Text>
                    {badge && (
                      <View
                        className={`mt-2 px-2.5 py-1 rounded-full ${badge.needsAction ? 'bg-[#FEF2F2] border border-[#990F02]' : 'bg-[#990F02]'
                          }`}
                      >
                        <Text
                          numberOfLines={1}
                          className={`text-[11px] font-bold ${badge.needsAction ? 'text-[#990F02]' : 'text-white'
                            }`}
                        >
                          {badge.text}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {selected.includes('Dumbbells') && (
              <View
                onLayout={(e) => handleSectionLayout('Dumbbells', e.nativeEvent.layout.y)}
                className={`mb-6 bg-white p-5 rounded-3xl border-2 shadow-sm ${validationErrorFor === 'Dumbbells' ? 'border-[#990F02]' : 'border-[#E5E7EB]'
                  }`}
              >
                <Text className="text-gray-800 font-bold mb-1 text-center text-lg">
                  Select Your Dumbbells ({localUnit})
                </Text>
                <Text className="text-gray-600 font-medium mb-4 text-center text-xs">
                  (Assuming you have pairs)
                </Text>

                {validationErrorFor === 'Dumbbells' && (
                  <View className="mb-4 px-3 py-2.5 rounded-xl bg-[#FEF2F2] border border-[#990F02]">
                    <Text className="text-[#991B1B] text-xs font-semibold text-center">
                      Please select or add at least one dumbbell weight before tapping Next.
                    </Text>
                  </View>
                )}

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {allDumbbellOptions.map((w) => {
                    const isActive = selectedDumbbells.includes(w);
                    return (
                      <TouchableOpacity
                        key={w}
                        activeOpacity={0.8}
                        onPress={() => toggleDumbbell(w)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isActive }}
                        accessibilityLabel={`${w} ${localUnit} dumbbells`}
                        style={{
                          width: '22.5%',
                          margin: '1.25%',
                          height: 50,
                          borderRadius: 14,
                          borderWidth: 1.5,
                          alignItems: 'center',
                          justifyContent: 'center',
                          paddingHorizontal: 4,
                          backgroundColor: isActive ? '#990F02' : '#F9FAFB',
                          borderColor: isActive ? '#990F02' : '#E5E7EB',
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.75}
                          style={{
                            fontWeight: '700',
                            fontSize: 15,
                            color: isActive ? '#FFFFFF' : '#374151',
                          }}
                        >
                          {w}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    setShowCustomDumbbell((prev) => !prev);
                    setDumbbellInputError(null);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Add custom dumbbell weight"
                  style={{
                    marginTop: 10,
                    height: 44,
                    borderRadius: 14,
                    borderWidth: 1.5,
                    borderColor: showCustomDumbbell ? '#990F02' : '#FECACA',
                    backgroundColor: showCustomDumbbell ? '#FEF2F2' : '#FFF8F8',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Ionicons
                    name={showCustomDumbbell ? 'close-circle-outline' : 'add-circle-outline'}
                    size={17}
                    color="#990F02"
                  />
                  <Text style={{ fontWeight: '700', fontSize: 13, color: '#990F02' }}>
                    {showCustomDumbbell ? 'Close Custom' : 'Custom'}
                  </Text>
                </TouchableOpacity>

                {showCustomDumbbell && (
                  <CustomWeightInput
                    value={dumbbellInput}
                    unit={localUnit}
                    error={dumbbellInputError}
                    placeholder={localUnit === 'kg' ? 'e.g. 7.5' : 'e.g. 12.5'}
                    accessibilityLabel={`Custom dumbbell weight in ${localUnit}`}
                    onChangeText={(text) => {
                      setDumbbellInput(text);
                      if (dumbbellInputError) setDumbbellInputError(null);
                      if (validationErrorFor === 'Dumbbells') setValidationErrorFor(null);
                    }}
                    onFocus={() => {
                      focusedSectionRef.current = 'Dumbbells';
                      setTimeout(() => scrollToEquipmentSection('Dumbbells'), 100);
                    }}
                    onAdd={handleAddCustomDumbbell}
                  />
                )}
              </View>
            )}

            {selected.includes('Kettlebells') && (
              <View
                onLayout={(e) => handleSectionLayout('Kettlebells', e.nativeEvent.layout.y)}
                className={`mb-6 bg-white p-5 rounded-3xl border-2 shadow-sm ${validationErrorFor === 'Kettlebells' ? 'border-[#990F02]' : 'border-[#E5E7EB]'
                  }`}
              >
                <Text className="text-gray-800 font-bold mb-1 text-center text-lg">Select Your Kettlebells ({localUnit})</Text>
                <Text className="text-gray-600 font-medium mb-4 text-center text-xs">
                  Required: select the kettlebell size(s) you own
                </Text>

                {validationErrorFor === 'Kettlebells' && (
                  <View className="mb-4 px-3 py-2.5 rounded-xl bg-[#FEF2F2] border border-[#990F02]">
                    <Text className="text-[#991B1B] text-xs font-semibold text-center">
                      Please pick at least one kettlebell weight before tapping Next.
                    </Text>
                  </View>
                )}

                <View className="flex-row flex-wrap justify-center">
                  {(localUnit === 'kg' ? KETTLEBELL_SIZES_KG : KETTLEBELL_SIZES_LBS).map(w => {
                    const isActive = selectedKettlebells.includes(w);
                    return (
                      <TouchableOpacity
                        key={w}
                        onPress={() => toggleKettlebell(w)}
                        className={`w-14 h-14 rounded-2xl m-1 items-center justify-center border-2 ${isActive ? 'bg-[#990F02] border-[#990F02]' : 'bg-gray-50 border-gray-200'}`}
                      >
                        <Text className={`font-bold text-base ${isActive ? 'text-white' : 'text-gray-700'}`}>{w}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {selected.includes('Barbells') && (
              <View
                onLayout={(e) => handleSectionLayout('Barbells', e.nativeEvent.layout.y)}
                className="mb-6 bg-white p-5 rounded-3xl border-2 border-[#E5E7EB] shadow-sm"
              >
                <View className="flex-row items-center justify-between mb-1 px-2 min-h-[44px]">
                  <Text className="text-gray-800 font-bold text-lg text-center flex-1">Select Your Plates ({localUnit})</Text>
                  {Object.keys(plateCounts).length > 0 && (
                    <Pressable onPress={() => setPlateCounts({})} className="absolute right-1 min-h-[44px] px-3 justify-center">
                      <Text className="text-[#990F02] font-semibold text-sm">Clear</Text>
                    </Pressable>
                  )}
                </View>
                <Text className="text-gray-600 font-medium mb-4 text-center text-xs">Tap to add pairs (0x, 2x, 4x...)</Text>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {allPlateOptions.map(w => {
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
                        accessibilityRole="button"
                        accessibilityState={{ selected: isActive }}
                        accessibilityLabel={`${w} ${localUnit} plate, ${count} plates`}
                        style={{
                          width: '22.5%',
                          margin: '1.25%',
                          height: 50,
                          borderRadius: 14,
                          borderWidth: 1.5,
                          alignItems: 'center',
                          justifyContent: 'center',
                          paddingHorizontal: 4,
                          backgroundColor: isActive ? '#990F02' : '#F9FAFB',
                          borderColor: isActive ? '#990F02' : '#E5E7EB',
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.75}
                          style={{
                            fontWeight: '700',
                            fontSize: 15,
                            color: isActive ? '#FFFFFF' : '#374151',
                          }}
                        >
                          {w}
                        </Text>
                        {isActive && (
                          <View className="absolute -top-2 -right-2 bg-black rounded-full w-5 h-5 items-center justify-center border-2 border-white">
                            <Text className="text-white text-[9px] font-black">{count}</Text>
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    setShowCustomPlate((prev) => !prev);
                    setPlateInputError(null);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Add custom plate weight"
                  style={{
                    marginTop: 10,
                    height: 44,
                    borderRadius: 14,
                    borderWidth: 1.5,
                    borderColor: showCustomPlate ? '#990F02' : '#FECACA',
                    backgroundColor: showCustomPlate ? '#FEF2F2' : '#FFF8F8',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Ionicons
                    name={showCustomPlate ? 'close-circle-outline' : 'add-circle-outline'}
                    size={17}
                    color="#990F02"
                  />
                  <Text style={{ fontWeight: '700', fontSize: 13, color: '#990F02' }}>
                    {showCustomPlate ? 'Close Custom' : 'Custom'}
                  </Text>
                </TouchableOpacity>

                {showCustomPlate && (
                  <CustomWeightInput
                    value={plateInput}
                    unit={localUnit}
                    error={plateInputError}
                    placeholder={localUnit === 'kg' ? 'e.g. 3.75' : 'e.g. 7.5'}
                    accessibilityLabel={`Custom plate weight in ${localUnit}`}
                    onChangeText={(text) => {
                      setPlateInput(text);
                      if (plateInputError) setPlateInputError(null);
                    }}
                    onFocus={() => {
                      focusedSectionRef.current = 'Barbells';
                      setTimeout(() => scrollToEquipmentSection('Barbells'), 100);
                    }}
                    onAdd={handleAddCustomPlate}
                  />
                )}
              </View>
            )}

            {/* Bench Selector */}
            {selected.includes('Bench') && (
              <View
                onLayout={(e) => handleSectionLayout('Bench', e.nativeEvent.layout.y)}
                className="mb-6 bg-white p-5 rounded-3xl border-2 border-[#E5E7EB] shadow-sm"
              >
                <Text className="text-gray-800 font-bold mb-1 text-center text-lg">Select Bench Types</Text>
                <Text className="text-gray-600 font-medium mb-4 text-center text-xs">Select all benches you have available</Text>
                <View className="flex-row flex-wrap justify-center">
                  {BENCH_TYPES.map(b => {
                    const sel = selectedBenches.includes(b);
                    return (
                      <TouchableOpacity
                        key={b} onPress={() => toggleBench(b)}
                        className={`mr-2 mb-2 px-4 min-h-[44px] justify-center rounded-xl border-2 ${sel ? 'bg-[#990F02] border-[#990F02]' : 'bg-gray-50 border-gray-200'}`}
                      >
                        <Text className={`font-bold text-sm ${sel ? 'text-white' : 'text-gray-700'}`}>{b}</Text>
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
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(onboarding)/available-days'))}
              accessibilityLabel="Go back"
              className="w-14 h-14 bg-[#525252] rounded-full items-center justify-center mr-auto"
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
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

interface CustomWeightInputProps {
  value: string;
  unit: 'kg' | 'lbs';
  error: string | null;
  placeholder: string;
  accessibilityLabel: string;
  onChangeText: (text: string) => void;
  onFocus: () => void;
  onAdd: () => void;
}

function CustomWeightInput({
  value,
  unit,
  error,
  placeholder,
  accessibilityLabel,
  onChangeText,
  onFocus,
  onAdd,
}: CustomWeightInputProps) {
  return (
    <View className="mt-4 pt-3 border-t border-gray-100">
      <View className="flex-row items-center gap-2">
        <View className="flex-1 flex-row items-center bg-gray-50 border-2 border-gray-200 rounded-2xl px-3.5 min-h-[48px]">
          <TextInput
            value={value}
            onChangeText={onChangeText}
            onFocus={onFocus}
            onSubmitEditing={onAdd}
            keyboardType="decimal-pad"
            returnKeyType="done"
            placeholder={placeholder}
            placeholderTextColor="#9CA3AF"
            accessibilityLabel={accessibilityLabel}
            className="flex-1 text-gray-900 font-bold text-base py-2"
          />
          <Text className="text-gray-500 font-bold text-xs ml-2 uppercase">{unit}</Text>
        </View>
        <TouchableOpacity
          onPress={onAdd}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Add custom weight"
          className="bg-[#990F02] rounded-2xl px-4 min-h-[48px] flex-row items-center justify-center"
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text className="text-white font-bold text-sm ml-1">Add</Text>
        </TouchableOpacity>
      </View>
      {error && (
        <Text className="text-[#991B1B] text-xs font-semibold mt-2 ml-1">{error}</Text>
      )}
    </View>
  );
}
