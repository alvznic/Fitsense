import React, { useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Animated, ScrollView, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

export type ExerciseMetadata = {
    id: string;
    title: string;
    description: string;
    color: string;
    shadowColor: string;
};

export const EXERCISES: ExerciseMetadata[] = [
    {
        id: 'dumbbell_bicep_curls',
        title: 'DUMBBELL BICEP CURLS',
        description: 'Build massive arms. Keep elbows tucked in and avoid swinging your body.',
        color: '#1E1E24',
        shadowColor: '#00F0FF', // Cyan glow
    },
    {
        id: 'dumbbell_lateral_raises',
        title: 'DUMBBELL LATERAL RAISES',
        description: 'Target your side delts. Lift smoothly and control the descent.',
        color: '#1E1E24',
        shadowColor: '#FF0055', // Neon Pink glow
    },
    {
        id: 'dumbbell_shoulder_press',
        title: 'DUMBBELL SHOULDER PRESS',
        description: 'Complete shoulder development. Push overhead with full range of motion.',
        color: '#1E1E24',
        shadowColor: '#7000FF', // Purple glow
    },
    {
        id: 'bodyweight_push_ups',
        title: 'BODYWEIGHT PUSH-UPS',
        description: 'The ultimate chest builder. Keep your core tight and body straight.',
        color: '#1E1E24',
        shadowColor: '#FFB800', // Gold/Orange glow
    },
    {
        id: 'dumbbell_shrugs',
        title: 'DUMBBELL SHRUGS',
        description: 'Isolate your upper traps. Elevate your shoulders high without bending your arms.',
        color: '#1E1E24',
        shadowColor: '#10B981', // Emerald Green glow
    },
    {
        id: 'bodyweight_calf_raises',
        title: 'BODYWEIGHT CALF RAISES',
        description: 'Build strong calves and ankle stability. Rise high onto your toes with straight knees.',
        color: '#1E1E24',
        shadowColor: '#14B8A6', // Teal glow
    }
];

// Reusable Animated Card Component
const ExerciseCard = ({ exercise, onPress }: { exercise: ExerciseMetadata, onPress: () => void }) => {
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => {
        Animated.spring(scaleAnim, {
            toValue: 0.95,
            useNativeDriver: true,
            speed: 20,
            bounciness: 10,
        }).start();
    };

    const handlePressOut = () => {
        Animated.spring(scaleAnim, {
            toValue: 1,
            useNativeDriver: true,
            speed: 20,
            bounciness: 10,
        }).start();
    };

    return (
        <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
            <TouchableOpacity
                activeOpacity={1}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                onPress={onPress}
                className="rounded-3xl p-6 w-full min-h-[160px] justify-between relative overflow-hidden shadow-lg shadow-black/30"
                style={{
                    backgroundColor: exercise.color,
                    shadowColor: exercise.shadowColor,
                    elevation: 15
                }}
            >
                {/* Glow Effect / Border Substitute */}
                <View className="absolute top-0 left-0 right-0 bottom-0 border-2 rounded-3xl opacity-40" style={{ borderColor: exercise.shadowColor }} />

                <Text className="text-3xl font-extrabold text-white tracking-[1px] mb-3">{exercise.title}</Text>
                <Text className="text-sm text-[#CCCCCC] leading-5 mb-5">{exercise.description}</Text>

                <View className="flex-row items-center">
                    <Text className="text-sm font-bold tracking-[2px]" style={{ color: exercise.shadowColor }}>
                        START TRACKING →
                    </Text>
                </View>
            </TouchableOpacity>
        </Animated.View>
    );
};

export const HomeScreen = ({ onSelectExercise }: { onSelectExercise: (exercise: ExerciseMetadata) => void }) => {
    return (
        <SafeAreaView className="flex-1 bg-[#050505]">
            <ScrollView contentContainerClassName="p-5 pt-15" showsVerticalScrollIndicator={false}>
                <View className="mb-10 items-center">
                    <Text className="text-[42px] font-black text-white tracking-[4px] mb-2">FITSENSE</Text>
                    <Text className="text-base text-[#A0A0A0] tracking-[1px] uppercase">Select your workout</Text>
                </View>

                <View className="flex-col gap-6">
                    {EXERCISES.map((ex) => (
                        <ExerciseCard
                            key={ex.id}
                            exercise={ex}
                            onPress={() => onSelectExercise(ex)}
                        />
                    ))}
                </View>

                <View style={{ height: 40 }} />
            </ScrollView>
        </SafeAreaView>
    );
};
