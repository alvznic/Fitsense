import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ScanScreen() {
  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5] items-center justify-center">
      <Text className="text-xl font-bold text-gray-500">AI Scan coming soon...</Text>
    </SafeAreaView>
  );
}
