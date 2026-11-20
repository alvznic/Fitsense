import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WorkoutScreen } from '../../../screens/WorkoutScreen';
import { EXERCISES, ExerciseMetadata } from '../../../screens/HomeScreen';
import { Ionicons } from '@expo/vector-icons';

export default function AITrackingScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    
    const metadata = EXERCISES.find(ex => ex.id === id);

    if (!metadata) {
        return (
            <SafeAreaView className="flex-1 bg-black justify-center items-center">
                <Text className="text-white text-lg font-bold">Unsupported AI Exercise Model</Text>
                <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/(customers)/(tabs)/workouts'))} className="mt-4 bg-[#990F02] px-6 py-2 rounded-full">
                    <Text className="text-white font-bold">Go Back</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    return (
        <View className="flex-1 bg-black">
            {/* Header Overlay */}
            <SafeAreaView edges={['top']} className="absolute top-0 w-full z-10 px-4 pt-4 flex-row justify-between items-center" pointerEvents="box-none">
                <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/(customers)/(tabs)/workouts'))} className="w-10 h-10 rounded-full bg-black/50 items-center justify-center">
                    <Ionicons name="close" size={24} color="white" />
                </TouchableOpacity>
                <Text className="text-white font-black text-lg" style={{ textShadowColor: metadata.shadowColor, textShadowRadius: 10 }}>
                    AI TRACKING
                </Text>
                <View className="w-10 h-10" />
            </SafeAreaView>

            {/* AI Tracker Camera Component */}
            <WorkoutScreen 
                exercise={metadata} 
                onBack={() => (router.canGoBack() ? router.back() : router.replace('/(customers)/(tabs)/workouts'))} 
            />
        </View>
    );
}
