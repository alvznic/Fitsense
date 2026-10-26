import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WeeklyBurnData } from '../../types/dashboard';

interface Props {
  totalBurn: number;
  percentage: number | null;
  chartData: WeeklyBurnData[];
  isLoading?: boolean;
}

export const WeeklyBurnChart: React.FC<Props> = ({
  totalBurn,
  percentage,
  chartData,
  isLoading,
}) => {
  const currentDayOfWeek = new Date().getDay(); // 0: Sunday ... 6: Saturday
  const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  // Map real data strictly from logged sessions (/workouts/sessions)
  const displayDays = dayLetters.map((letter, i) => {
    const dayData = chartData && chartData[i];
    const kcal = dayData?.kcal || 0;
    return {
      day: letter,
      kcal,
      isCurrent: i === currentDayOfWeek,
    };
  });

  // Calculate proportional height based on real max kcal (minimum scale denominator of 100)
  const maxKcal = Math.max(...displayDays.map((d) => d.kcal), 100);

  return (
    <View className="bg-white rounded-[28px] p-6 mb-5 shadow-sm border border-slate-100/80">
      {/* Header Row */}
      <View className="flex-row justify-between items-start mb-6">
        <View>
          <View className="flex-row items-center mb-1.5">
            <Ionicons name="flame" size={16} color="#E61E4D" style={{ marginRight: 4 }} />
            <Text className="text-slate-400 text-[11px] font-extrabold tracking-wider uppercase">
              WEEKLY ENERGY BURN
            </Text>
          </View>
          <View className="flex-row items-baseline">
            <Text className="text-3xl font-black text-slate-900 tracking-tight">
              {totalBurn.toLocaleString()}
            </Text>
            <Text className="text-xs text-slate-400 font-medium ml-1.5">kcal</Text>
          </View>
        </View>

        {/* Growth pill */}
        <View className="bg-[#ECFDF5] px-3 py-1.5 rounded-full flex-row items-center border border-[#A7F3D0]/50">
          <Ionicons 
            name={percentage !== null && percentage < 0 ? "trending-down-outline" : "trending-up-outline"} 
            size={14} 
            color={percentage !== null && percentage < 0 ? "#64748B" : "#059669"} 
            style={{ marginRight: 3 }} 
          />
          <Text className={`${percentage !== null && percentage < 0 ? 'text-slate-600' : 'text-[#059669]'} text-xs font-black`}>
            {percentage !== null ? (percentage >= 0 ? `+${percentage}%` : `${percentage}%`) : '+0%'}
          </Text>
        </View>
      </View>

      {/* 7-day Bar Chart */}
      <View className="flex-row justify-between items-end h-28 pt-2 px-1">
        {displayDays.map((item, index) => {
          // Real proportional height from logged kcal. 
          // Resting pill height (14%) preserves the capsule shape even when kcal is 0.
          const heightPercent = item.kcal > 0 
            ? Math.max(18, Math.min(100, Math.round((item.kcal / maxKcal) * 100))) 
            : 14;
          const isToday = !!item.isCurrent;

          return (
            <View key={index} className="items-center flex-1 mx-1">
              <View 
                className="w-full max-w-[28px] rounded-2xl overflow-hidden"
                style={{ 
                  height: `${heightPercent}%`,
                  backgroundColor: isToday ? '#E61E4D' : '#E2E8F0',
                  shadowColor: isToday ? '#E61E4D' : 'transparent',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: isToday ? 0.35 : 0,
                  shadowRadius: 6,
                  elevation: isToday ? 4 : 0,
                }}
              />
              <Text 
                className={`text-xs mt-3 font-bold ${isToday ? 'text-[#E61E4D]' : 'text-slate-400'}`}
              >
                {item.day}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};
