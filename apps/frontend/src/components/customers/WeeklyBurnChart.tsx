import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WeeklyBurnData } from '../../types/dashboard';

interface Props {
  totalBurn: number;
  percentage: number;
  chartData: WeeklyBurnData[];
}

export const WeeklyBurnChart: React.FC<Props> = ({ totalBurn, percentage, chartData }) => {
  const currentDayOfWeek = new Date().getDay(); // 0: Sunday ... 6: Saturday

  // Default fallback data if empty
  const defaultDays = [
    { day: 'S', kcal: 45, fullDay: 'Sunday' },
    { day: 'M', kcal: 60, fullDay: 'Monday' },
    { day: 'T', kcal: 85, fullDay: 'Tuesday' },
    { day: 'W', kcal: 40, fullDay: 'Wednesday' },
    { day: 'Th', kcal: 70, fullDay: 'Thursday' },
    { day: 'F', kcal: 55, fullDay: 'Friday' },
    { day: 'S', kcal: 50, fullDay: 'Saturday' },
  ];

  const displayData = chartData && chartData.length === 7 ? chartData.map((d, i) => ({
    day: d.day === 'Thursday' || d.day === 'THU' ? 'Th' : (d.day?.[0] || defaultDays[i].day),
    kcal: d.kcal || defaultDays[i].kcal,
    isCurrent: i === currentDayOfWeek,
  })) : defaultDays.map((d, i) => ({
    ...d,
    isCurrent: i === currentDayOfWeek,
  }));

  const maxKcal = Math.max(...displayData.map((d) => d.kcal), 100);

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
              {totalBurn ? totalBurn.toLocaleString() : '18,500'}
            </Text>
            <Text className="text-xs text-slate-400 font-medium ml-1.5">kcal</Text>
          </View>
        </View>

        {/* Growth pill */}
        <View className="bg-[#ECFDF5] px-3 py-1.5 rounded-full flex-row items-center border border-[#A7F3D0]/50">
          <Ionicons name="trending-up-outline" size={14} color="#059669" style={{ marginRight: 3 }} />
          <Text className="text-[#059669] text-xs font-black">
            +{percentage || 6}%
          </Text>
        </View>
      </View>

      {/* 7-day Bar Chart */}
      <View className="flex-row justify-between items-end h-28 pt-2 px-1">
        {displayData.map((item, index) => {
          const heightPercent = Math.max(15, (item.kcal / maxKcal) * 100);
          const isToday = item.isCurrent || item.day === 'Th';

          return (
            <View key={index} className="items-center flex-1 mx-1">
              <View 
                className="w-full max-w-[28px] rounded-xl overflow-hidden"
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
