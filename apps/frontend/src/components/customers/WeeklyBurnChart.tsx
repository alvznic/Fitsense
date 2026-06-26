import React from 'react';
import { View, Text } from 'react-native';
import { WeeklyBurnData } from '../../types/dashboard';

interface Props {
  totalBurn: number;
  percentage: number;
  chartData: WeeklyBurnData[];
}

export const WeeklyBurnChart: React.FC<Props> = ({ totalBurn, percentage, chartData }) => {
  // Find the max value to scale the bars
  const maxKcal = Math.max(...chartData.map((d) => d.kcal), 1); // Avoid division by zero

  return (
    <View className="bg-white rounded-3xl p-5 mb-6 shadow-sm">
      <View className="flex-row justify-between items-start mb-6">
        <View>
          <Text className="text-gray-500 text-xs font-medium mb-1">Weekly Burn</Text>
          <Text className="text-2xl font-bold text-gray-900">
            {totalBurn.toLocaleString()} <Text className="text-sm text-gray-500 font-normal">kcal</Text>
          </Text>
        </View>
        <View className="bg-green-100 px-3 py-1 rounded-full">
          <Text className="text-green-600 text-xs font-bold">+{percentage}%</Text>
        </View>
      </View>

      <View className="flex-row justify-between items-end h-24">
        {chartData.map((item, index) => {
          // Calculate height relative to the container (e.g. 100% max)
          const heightPercentage = (item.kcal / maxKcal) * 100;
          
          // Make 'T' (index 2) the highlighted one as per design, or find max
          const isHighlighted = item.kcal === maxKcal;

          return (
            <View key={index} className="items-center flex-1">
              <View 
                className={`w-10 rounded-sm ${isHighlighted ? 'bg-[#990F02]' : 'bg-[#C77C76]'}`}
                style={{ height: `${heightPercentage}%` }}
              />
              <Text className="text-gray-400 text-xs mt-2 font-medium">{item.day}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};
