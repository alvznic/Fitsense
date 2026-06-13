import React, { useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Animated, ScrollView, SafeAreaView, Dimensions } from 'react-native';

const { width } = Dimensions.get('window');

export type ExerciseMetadata = {
    id: string;
    title: string;
    description: string;
    color: string;
    shadowColor: string;
};

const EXERCISES: ExerciseMetadata[] = [
    {
        id: 'bicep_curl',
        title: 'BICEP CURLS',
        description: 'Build massive arms. Keep elbows tucked in and avoid swinging your body.',
        color: '#1E1E24',
        shadowColor: '#00F0FF', // Cyan glow
    },
    {
        id: 'lateral_raise',
        title: 'LATERAL RAISES',
        description: 'Target your side delts. Lift smoothly and control the descent.',
        color: '#1E1E24',
        shadowColor: '#FF0055', // Neon Pink glow
    },
    {
        id: 'shoulder_press',
        title: 'SHOULDER PRESS',
        description: 'Complete shoulder development. Push overhead with full range of motion.',
        color: '#1E1E24',
        shadowColor: '#7000FF', // Purple glow
    },
    {
        id: 'pushup',
        title: 'PUSH UPS',
        description: 'The ultimate chest builder. Keep your core tight and body straight.',
        color: '#1E1E24',
        shadowColor: '#FFB800', // Gold/Orange glow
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
                style={[
                    styles.card, 
                    { 
                        backgroundColor: exercise.color,
                        shadowColor: exercise.shadowColor,
                    }
                ]}
            >
                {/* Glow Effect / Border Substitute */}
                <View style={[styles.glowBorder, { borderColor: exercise.shadowColor }]} />
                
                <Text style={styles.cardTitle}>{exercise.title}</Text>
                <Text style={styles.cardDescription}>{exercise.description}</Text>
                
                <View style={styles.startButton}>
                    <Text style={[styles.startButtonText, { color: exercise.shadowColor }]}>
                        START TRACKING →
                    </Text>
                </View>
            </TouchableOpacity>
        </Animated.View>
    );
};

export const HomeScreen = ({ onSelectExercise }: { onSelectExercise: (exercise: ExerciseMetadata) => void }) => {
    return (
        <SafeAreaView style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                <View style={styles.header}>
                    <Text style={styles.title}>FITSENSE</Text>
                    <Text style={styles.subtitle}>Select your workout</Text>
                </View>

                <View style={styles.grid}>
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

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#050505', // Deep dark theme
    },
    scrollContent: {
        padding: 20,
        paddingTop: 60,
    },
    header: {
        marginBottom: 40,
        alignItems: 'center',
    },
    title: {
        fontSize: 42,
        fontWeight: '900',
        color: '#FFFFFF',
        letterSpacing: 4,
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 16,
        color: '#A0A0A0',
        letterSpacing: 1,
        textTransform: 'uppercase',
    },
    grid: {
        flexDirection: 'column',
        gap: 24,
    },
    card: {
        borderRadius: 24,
        padding: 24,
        width: '100%',
        minHeight: 160,
        elevation: 15, // Android shadow
        shadowOffset: { width: 0, height: 10 }, // iOS shadow
        shadowOpacity: 0.3,
        shadowRadius: 20,
        justifyContent: 'space-between',
        position: 'relative',
        overflow: 'hidden',
    },
    glowBorder: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderWidth: 2,
        borderRadius: 24,
        opacity: 0.4,
    },
    cardTitle: {
        fontSize: 28,
        fontWeight: '800',
        color: '#FFFFFF',
        letterSpacing: 1,
        marginBottom: 12,
    },
    cardDescription: {
        fontSize: 14,
        color: '#CCCCCC',
        lineHeight: 20,
        marginBottom: 20,
    },
    startButton: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    startButtonText: {
        fontSize: 14,
        fontWeight: '700',
        letterSpacing: 2,
    }
});
