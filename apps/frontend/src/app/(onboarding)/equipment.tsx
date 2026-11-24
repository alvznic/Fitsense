import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Pressable,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

import { useOnboarding } from '../../context/OnboardingContext';
import { OnboardingProgressBar } from '../../components/OnboardingProgressBar';

type EquipmentType =
  | 'Bodyweight only'
  | 'Dumbbells'
  | 'Barbells'
  | 'Resistance Bands'
  | 'Kettlebells'
  | 'Pull-up Bar'
  | 'Bench';

const KNOWN_LABELS: EquipmentType[] = [
  'Bodyweight only',
  'Dumbbells',
  'Barbells',
  'Resistance Bands',
  'Kettlebells',
  'Pull-up Bar',
  'Bench',
];

export default function EquipmentScreen() {
  const { data, updateData } = useOnboarding();

  const [localUnit, setLocalUnit] = useState<'kg' | 'lbs'>(
    (data.weightUnit as 'kg' | 'lbs') || 'kg'
  );

  const initialSelected: EquipmentType[] = (() => {
    if (Array.isArray(data.equipment) && data.equipment.length > 0) {
      const parsed: EquipmentType[] = [];
      data.equipment.forEach((raw) => {
        const lower = String(raw).toLowerCase();
        const matched = KNOWN_LABELS.find((l) => lower.startsWith(l.toLowerCase()));
        if (matched && !parsed.includes(matched)) parsed.push(matched);
      });
      if (parsed.length > 0) return parsed;
    }
    return ['Bodyweight only'];
  })();

  const [selected, setSelected] = useState<EquipmentType[]>(initialSelected);

  const equipmentOptions: {
    label: EquipmentType;
    iconSet: 'ion' | 'mci';
    iconName: any;
    desc: string;
  }[] = [
    {
      label: 'Bodyweight only',
      iconSet: 'ion',
      iconName: 'accessibility',
      desc: 'No equipment · Calisthenics & core',
    },
    {
      label: 'Dumbbells',
      iconSet: 'mci',
      iconName: 'dumbbell',
      desc: 'Free weights for strength & isolation',
    },
    {
      label: 'Barbells',
      iconSet: 'ion',
      iconName: 'barbell',
      desc: 'Olympic or standard barbell',
    },
    {
      label: 'Resistance Bands',
      iconSet: 'mci',
      iconName: 'all-inclusive',
      desc: 'Loop or tube progressive tension bands',
    },
    {
      label: 'Kettlebells',
      iconSet: 'mci',
      iconName: 'kettlebell',
      desc: 'Ballistic compound & functional strength',
    },
    {
      label: 'Pull-up Bar',
      iconSet: 'mci',
      iconName: 'arm-flex',
      desc: 'Doorway or wall mounted bar',
    },
    {
      label: 'Bench',
      iconSet: 'mci',
      iconName: 'bench',
      desc: 'Flat or adjustable workout bench',
    },
  ];

  const toggleSelection = (item: EquipmentType) => {
    if (item === 'Bodyweight only') {
      setSelected(['Bodyweight only']);
      return;
    }

    let next = selected.filter((i) => i !== 'Bodyweight only');
    if (next.includes(item)) {
      next = next.filter((i) => i !== item);
    } else {
      next.push(item);
    }

    if (next.length === 0) {
      setSelected(['Bodyweight only']);
    } else {
      setSelected(next);
    }
  };

  const handleNext = async () => {
    if (selected.length === 0) {
      Alert.alert(
        'Equipment Required',
        'Please select at least one equipment option before continuing.'
      );
      return;
    }

    const payload = {
      ...data,
      equipment: selected,
      weightUnit: localUnit,
    };
    updateData(payload);
    router.push('/(onboarding)/injuries');
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      <View className="px-6 pt-16 flex-1">
        {/* Progress Bar */}
        <View className="flex-row items-center mb-10">
          <OnboardingProgressBar step={9} />
        </View>

        {/* Title & Unit Toggle */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            marginBottom: 8,
          }}
        >
          <View style={{ flex: 1, marginRight: 16 }}>
            <Text
              style={{
                fontSize: 30,
                fontWeight: 'bold',
                color: '#990F02',
                marginBottom: 8,
              }}
            >
              What's in your{"\n"}gym?
            </Text>
          </View>
          <View
            style={{
              flexDirection: 'row',
              backgroundColor: '#E5E7EB',
              borderRadius: 999,
              padding: 4,
              marginTop: 4,
            }}
          >
            <Pressable
              onPress={() => setLocalUnit('kg')}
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
              <Text
                style={{
                  fontWeight: 'bold',
                  fontSize: 12,
                  color: localUnit === 'kg' ? '#990F02' : '#374151',
                }}
              >
                KG
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setLocalUnit('lbs')}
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
              <Text
                style={{
                  fontWeight: 'bold',
                  fontSize: 12,
                  color: localUnit === 'lbs' ? '#990F02' : '#374151',
                }}
              >
                LBS
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Subtitle */}
        <View className="mb-6">
          <Text className="text-gray-600 text-base">
            Select the equipment you have access to. Your workout routines and calibrated weights will adapt automatically.
          </Text>
        </View>

        {/* Equipment Grid */}
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="flex-row flex-wrap justify-between pb-4">
            {equipmentOptions.map((item) => {
              const isSelected = selected.includes(item.label);
              return (
                <TouchableOpacity
                  key={item.label}
                  activeOpacity={0.8}
                  onPress={() => toggleSelection(item.label)}
                  style={{
                    width: '48%',
                    aspectRatio: 1,
                    backgroundColor: isSelected ? 'rgba(153, 15, 2, 0.05)' : '#F9F9F9',
                    borderWidth: 2,
                    borderColor: isSelected ? '#990F02' : '#E5E7EB',
                    borderRadius: 16,
                    marginBottom: 14,
                  }}
                  className="items-center justify-center p-3.5 relative"
                >
                  {isSelected && (
                    <View className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#990F02] items-center justify-center">
                      <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                    </View>
                  )}
                  <View className="mb-2">
                    {item.iconSet === 'ion' ? (
                      <Ionicons
                        name={item.iconName}
                        size={52}
                        color={isSelected ? '#990F02' : '#4B5563'}
                      />
                    ) : (
                      <MaterialCommunityIcons
                        name={item.iconName}
                        size={52}
                        color={isSelected ? '#990F02' : '#4B5563'}
                      />
                    )}
                  </View>
                  <Text
                    className="text-center text-sm font-bold"
                    style={{ color: isSelected ? '#990F02' : '#374151' }}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* Bottom Navigation Buttons */}
        <View className="pt-4 pb-8 flex-row items-center">
          {/* Back Button */}
          <TouchableOpacity
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/(onboarding)/available-days')
            }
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
    </SafeAreaView>
  );
}
