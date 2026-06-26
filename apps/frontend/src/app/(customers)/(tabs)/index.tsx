import React from 'react';
import { ScrollView, View, Text, ActivityIndicator, SafeAreaView, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useDashboard } from '../../../hooks/useDashboard';
import { WeeklyBurnChart } from '../../../components/customers/WeeklyBurnChart';
import { NextSessionCard } from '../../../components/customers/NextSessionCard';
import { UpcomingExerciseList } from '../../../components/customers/UpcomingExerciseList';
import { RecommendedWorkoutList } from '../../../components/customers/RecommendedWorkoutList';
import { ProfileModal } from '../../../components/customers/ProfileModal';
import { removeAuthToken, removeUser, getUser } from '../../../services/auth';

export default function DashboardScreen() {
  const router = useRouter();
  const { data, isLoading, error } = useDashboard();
  const [user, setUser] = React.useState<any>(null);
  const [isProfileVisible, setIsProfileVisible] = React.useState(false);

  React.useEffect(() => {
    getUser().then(setUser);
  }, []);

  const handleLogout = async () => {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { 
        text: "Log Out", 
        style: "destructive",
        onPress: async () => {
          await removeAuthToken();
          await removeUser();
          router.replace('/(auth)/login');
        }
      }
    ]);
  };

  if (isLoading) {
    return (
      <View className="flex-1 bg-[#F5F5F5] justify-center items-center">
        <ActivityIndicator size="large" color="#990F02" />
      </View>
    );
  }

  if (error || !data) {
    return (
      <View className="flex-1 bg-[#F5F5F5] justify-center items-center">
        <Text className="text-[#990F02] font-bold">{error || 'Failed to load dashboard'}</Text>
        <TouchableOpacity onPress={handleLogout} className="mt-4 bg-[#990F02] px-6 py-2 rounded-full">
          <Text className="text-white font-bold">Log Out</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      {/* Top Navigation Bar */}
      <View className="flex-row justify-between items-center px-6 pt-4 pb-6 bg-[#F5F5F5] z-10">
        <TouchableOpacity onPress={() => setIsProfileVisible(true)} className="flex-1">
          <Text className="text-xl font-black text-[#990F02] tracking-tighter italic">FITSENSE</Text>
          {user?.firstName && (
            <View className="flex-row items-center mt-1">
              <View className="w-6 h-6 bg-red-100 rounded-full items-center justify-center mr-2">
                <Text className="text-[#990F02] font-bold text-xs">{user.firstName[0]}</Text>
              </View>
              <Text className="text-gray-500 text-sm font-medium">Hello, {user.firstName}!</Text>
            </View>
          )}
        </TouchableOpacity>
        <View className="flex-row items-center">
          <TouchableOpacity onPress={handleLogout} className="bg-red-100 p-2 rounded-full mr-3">
            <Ionicons name="log-out-outline" size={20} color="#990F02" />
          </TouchableOpacity>
          <TouchableOpacity className="bg-red-100 p-2 rounded-full">
            <Ionicons name="notifications" size={20} color="#990F02" />
            <View className="absolute top-2 right-2 w-2 h-2 bg-red-600 rounded-full border border-white" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView 
        className="flex-1 px-6" 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }} // Space for absolute tab bar
      >
        <View className="flex-row justify-between items-end mb-4">
          <Text className="text-[#990F02] font-bold tracking-widest text-sm">WEEKLY DASHBOARD</Text>
          <TouchableOpacity>
            <Text className="text-gray-500 text-xs font-medium">View History</Text>
          </TouchableOpacity>
        </View>

        <WeeklyBurnChart 
          totalBurn={data.totalWeeklyBurn} 
          percentage={data.weeklyBurnPercentage} 
          chartData={data.weeklyBurnChart} 
        />

        <NextSessionCard session={data.nextSession} />

        <UpcomingExerciseList exercises={data.upcomingExercises} />

        <RecommendedWorkoutList workouts={data.recommendedWorkouts} />

      </ScrollView>

      <ProfileModal 
        visible={isProfileVisible} 
        onClose={() => setIsProfileVisible(false)} 
      />
    </SafeAreaView>
  );
}
