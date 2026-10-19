import React from 'react';
import { View } from 'react-native';

interface Props {
  step: number; // 1 to 15
  totalSteps?: number;
}

export const OnboardingProgressBar: React.FC<Props> = ({ step, totalSteps = 15 }) => {
  const percentage = Math.min(100, Math.max(0, (step / totalSteps) * 100));

  return (
    <View className="flex-1 h-1.5 bg-gray-300 rounded-full relative overflow-hidden">
      <View
        style={{ width: `${percentage}%` }}
        className="absolute left-0 top-0 bottom-0 bg-[#990F02] rounded-full"
      />
    </View>
  );
};
