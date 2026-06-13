// apps/frontend/src/components/HUD.tsx

import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import * as Speech from 'expo-speech';
import { FeedbackData } from '../services/websocket';

const { width, height } = Dimensions.get('window');

type HUDProps = {
    data: FeedbackData | null;
    isConnected: boolean;
};

// Colors based on form state
const getFeedbackColor = (label: string) => {
    switch (label) {
        case 'good_form': return '#4CAF50'; // Green
        case 'idling': return '#9E9E9E';    // Grey
        default: return '#F44336';          // Red for mistakes
    }
};

const POSE_CONNECTIONS = [
    // Face
    [0, 1], [1, 2], [2, 3], [3, 7],
    [0, 4], [4, 5], [5, 6], [6, 8],
    [9, 10],
    // Torso
    [11, 12],
    // Left arm
    [11, 13], [13, 15],
    // Right arm
    [12, 14], [14, 16],
    // Left hand
    [15, 17], [15, 19], [15, 21],
    // Right hand
    [16, 18], [16, 20], [16, 22],
    // Torso to hips
    [11, 23], [12, 24],
    [23, 24],
    // Left leg
    [23, 25], [25, 27],
    // Right leg
    [24, 26], [26, 28],
    // Left foot
    [27, 29], [29, 31], [27, 31],
    // Right foot
    [28, 30], [30, 32], [28, 32],
];

export const HUD: React.FC<HUDProps> = ({ data, isConnected }) => {
    if (!isConnected) {
        return (
            <View style={styles.overlay}>
                <View style={[styles.pill, { backgroundColor: '#FF9800' }]}>
                    <Text style={styles.pillText}>Connecting to AI Engine...</Text>
                </View>
            </View>
        );
    }

    // Voice Feedback Effect
    const lastSpoken = React.useRef('');
    React.useEffect(() => {
        if (data && data.feedback && data.feedback !== lastSpoken.current && data.raw_label !== "idling") {
            lastSpoken.current = data.feedback;
            Speech.stop(); // Stop any currently playing speech to avoid overlap
            Speech.speak(data.feedback, { rate: 1.05 });
        }
    }, [data?.feedback, data?.raw_label]);

    if (!data) return null;

    const feedbackColor = getFeedbackColor(data.raw_label);

    return (
        <View style={styles.overlay} pointerEvents="none">
            
            {/* Draw Skeleton */}
            <View style={StyleSheet.absoluteFill as any}>
                <Svg height="100%" width="100%">
                    {/* Draw Lines */}
                    {POSE_CONNECTIONS.map(([start, end], idx) => {
                        const p1 = data.skeleton[start];
                        const p2 = data.skeleton[end];
                        // Only draw if confidence/visibility is decent
                        if (p1 && p2 && p1.v > 0.5 && p2.v > 0.5) {
                            return (
                                <Line
                                    key={`line-${idx}`}
                                    x1={p1.x * width}
                                    y1={p1.y * height}
                                    x2={p2.x * width}
                                    y2={p2.y * height}
                                    stroke="rgba(230, 66, 245, 0.7)"
                                    strokeWidth="3"
                                />
                            );
                        }
                        return null;
                    })}
                    
                    {/* Draw Dots */}
                    {data.skeleton.map((p, idx) => {
                        if (p.v > 0.5) {
                            return (
                                <Circle
                                    key={`dot-${idx}`}
                                    cx={p.x * width}
                                    cy={p.y * height}
                                    r="4"
                                    fill="rgba(66, 117, 245, 0.9)"
                                />
                            );
                        }
                        return null;
                    })}
                </Svg>
            </View>

            {/* Dashboard UI */}
            <View style={styles.dashboard}>
                {/* Rep Counter */}
                <View style={styles.repContainer}>
                    <Text style={styles.repLabel}>REPS</Text>
                    <Text style={styles.repCount}>{data.reps}</Text>
                </View>

                {/* State & Feedback */}
                <View style={styles.infoContainer}>
                    <View style={styles.statePill}>
                        <Text style={styles.stateText}>{data.state.toUpperCase()}</Text>
                    </View>
                    <View style={[styles.feedbackPill, { backgroundColor: feedbackColor }]}>
                        <Text style={styles.feedbackText}>{data.feedback}</Text>
                    </View>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    overlay: {
        ...(StyleSheet.absoluteFill as any),
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingBottom: 40,
        paddingHorizontal: 20,
    },
    pill: {
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 20,
        marginBottom: 'auto',
        marginTop: 50,
    },
    pillText: {
        color: '#FFF',
        fontWeight: 'bold',
        fontSize: 16,
    },
    dashboard: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
    },
    repContainer: {
        backgroundColor: 'rgba(0,0,0,0.6)',
        padding: 15,
        borderRadius: 15,
        alignItems: 'center',
        minWidth: 100,
    },
    repLabel: {
        color: '#A0A0A0',
        fontSize: 14,
        fontWeight: '700',
        letterSpacing: 1,
    },
    repCount: {
        color: '#FFF',
        fontSize: 48,
        fontWeight: '900',
    },
    infoContainer: {
        flex: 1,
        marginLeft: 15,
        alignItems: 'flex-end',
        justifyContent: 'flex-end',
    },
    statePill: {
        backgroundColor: 'rgba(0,0,0,0.6)',
        paddingHorizontal: 15,
        paddingVertical: 8,
        borderRadius: 10,
        marginBottom: 10,
    },
    stateText: {
        color: '#FFF',
        fontSize: 14,
        fontWeight: 'bold',
    },
    feedbackPill: {
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 12,
        maxWidth: '100%',
    },
    feedbackText: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: '800',
        textAlign: 'center',
    },
});
