import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { api } from '../../../services/api';
import { removeAuthToken, removeUser } from '../../../services/auth';

export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      fetchProfile();
    }, [])
  );

  const fetchProfile = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await api.get('/auth/profile');
      setProfile(response.data);
    } catch (err: any) {
      console.error('Error fetching profile:', err);
      setError(err.response?.data?.message || 'Failed to load profile');
    } finally {
      setIsLoading(false);
    }
  };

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

  const InfoRow = ({ label, value, icon }: { label: string, value: string, icon: any }) => (
    <View className="flex-row items-center justify-between border-b border-gray-100 py-4">
      <View className="flex-row items-center">
        <View className="bg-red-50 p-2 rounded-lg mr-3">
          <Ionicons name={icon} size={20} color="#990F02" />
        </View>
        <Text className="text-gray-500 font-medium">{label}</Text>
      </View>
      <Text className="text-gray-900 font-bold text-base">{value || 'N/A'}</Text>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F5]">
      {/* Header */}
      <View className="flex-row justify-between items-center px-6 pt-4 pb-4 bg-[#F5F5F5]">
        <Text className="text-2xl font-black text-gray-900">Your Profile</Text>
        <View className="flex-row space-x-3">
          <TouchableOpacity onPress={() => router.push('/profile/edit')} className="bg-white border border-gray-200 px-4 py-2 rounded-full flex-row items-center shadow-sm">
            <Ionicons name="pencil-outline" size={16} color="#111827" />
            <Text className="text-gray-900 font-bold ml-1 text-sm">Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleLogout} className="bg-red-100 p-2 rounded-full">
            <Ionicons name="log-out-outline" size={20} color="#990F02" />
          </TouchableOpacity>
        </View>
      </View>

      {isLoading ? (
        <View className="flex-1 justify-center items-center">
          <ActivityIndicator size="large" color="#990F02" />
        </View>
      ) : error ? (
        <View className="flex-1 justify-center items-center px-6">
          <Text className="text-red-500 font-bold text-center mb-4">{error}</Text>
          <TouchableOpacity onPress={fetchProfile} className="bg-[#990F02] px-6 py-3 rounded-xl">
            <Text className="text-white font-bold">Retry</Text>
          </TouchableOpacity>
        </View>
      ) : profile ? (
        <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
          
          {/* Profile Avatar Area */}
          <View className="items-center mb-8 pt-4">
            <View className="w-24 h-24 bg-red-100 rounded-full items-center justify-center mb-4 border-4 border-white shadow-sm">
              <Text className="text-4xl font-black text-[#990F02]">
                {profile.firstName?.[0]}{profile.lastName?.[0]}
              </Text>
            </View>
            <Text className="text-2xl font-bold text-gray-900">
              {profile.firstName} {profile.lastName}
            </Text>
            <Text className="text-gray-500 mt-1">Joined {new Date(profile.createdAt).getFullYear()}</Text>
          </View>

          <Text className="text-[#990F02] font-black tracking-widest text-xs mb-4">FITNESS PROFILE</Text>
          
          <View className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-6">
            <InfoRow label="Gender" value={profile.gender} icon="person-outline" />
            <InfoRow label="Age" value={`${profile.age} yrs`} icon="calendar-outline" />
            <InfoRow label="Weight" value={`${profile.weight} ${profile.weightUnit || 'kg'}`} icon="scale-outline" />
            <InfoRow label="Height" value={`${profile.height} cm`} icon="body-outline" />
          </View>

          <Text className="text-[#990F02] font-black tracking-widest text-xs mb-4">GOALS & COMMITMENT</Text>

          <View className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-6">
            <InfoRow label="Primary Goal" value={profile.goal} icon="trophy-outline" />
            <InfoRow label="Fitness Level" value={`Level ${profile.fitnessLevel} / 5`} icon="bar-chart-outline" />
            <InfoRow label="Commitment" value={`${profile.commitmentDays} days / week`} icon="calendar-number-outline" />
            <InfoRow label="Duration" value={profile.workoutDuration} icon="time-outline" />
            <InfoRow label="Environment" value={profile.environment || 'N/A'} icon="home-outline" />
            <InfoRow label="Pacing" value={profile.pacing || 'N/A'} icon="speedometer-outline" />
            
            <View className="py-4 border-b border-gray-100">
              <View className="flex-row items-center mb-3">
                <View className="bg-red-50 p-2 rounded-lg mr-3">
                  <Ionicons name="calendar-outline" size={20} color="#990F02" />
                </View>
                <Text className="text-gray-500 font-medium">Available Days</Text>
              </View>
              <View className="flex-row flex-wrap">
                {profile.availableDays?.map((day: string, index: number) => (
                  <View key={index} className="bg-gray-100 px-3 py-1.5 rounded-full mr-2 mb-2">
                    <Text className="text-gray-700 text-xs font-medium">{day}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View className="py-4 border-b border-gray-100">
              <View className="flex-row items-center mb-3">
                <View className="bg-red-50 p-2 rounded-lg mr-3">
                  <Ionicons name="body-outline" size={20} color="#990F02" />
                </View>
                <Text className="text-gray-500 font-medium">Target Areas</Text>
              </View>
              <View className="flex-row flex-wrap">
                {profile.targetAreas?.map((area: string, index: number) => (
                  <View key={index} className="bg-[#990F02] px-3 py-1.5 rounded-full mr-2 mb-2">
                    <Text className="text-white text-xs font-bold">{area}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View className="py-4 border-b border-gray-100">
              <View className="flex-row items-center mb-3">
                <View className="bg-red-50 p-2 rounded-lg mr-3">
                  <Ionicons name="close-circle-outline" size={20} color="#990F02" />
                </View>
                <Text className="text-gray-500 font-medium">Dislikes</Text>
              </View>
              <View className="flex-row flex-wrap">
                {profile.dislikes?.map((item: string, index: number) => (
                  <View key={index} className="bg-gray-100 px-3 py-1.5 rounded-full mr-2 mb-2 border border-gray-200">
                    <Text className="text-gray-700 text-xs font-bold">{item}</Text>
                  </View>
                ))}
              </View>
            </View>
            
            <View className="py-4 border-b border-gray-100">
              <View className="flex-row items-center mb-3">
                <View className="bg-red-50 p-2 rounded-lg mr-3">
                  <Ionicons name="barbell-outline" size={20} color="#990F02" />
                </View>
                <Text className="text-gray-500 font-medium">Available Equipment</Text>
              </View>
              <View className="flex-row flex-wrap">
                {profile.equipment?.map((eq: string, index: number) => (
                  <View key={index} className="bg-gray-100 px-3 py-1.5 rounded-full mr-2 mb-2">
                    <Text className="text-gray-700 text-xs font-medium">{eq}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View className="py-4">
              <View className="flex-row items-center mb-3">
                <View className="bg-red-50 p-2 rounded-lg mr-3">
                  <Ionicons name="medkit-outline" size={20} color="#990F02" />
                </View>
                <Text className="text-gray-500 font-medium">Injuries / Limitations</Text>
              </View>
              <View className="flex-row flex-wrap">
                {profile.injuries?.map((inj: string, index: number) => (
                  <View key={index} className="bg-red-100 px-3 py-1.5 rounded-full mr-2 mb-2 border border-red-200">
                    <Text className="text-red-700 text-xs font-bold">{inj}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}
