import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text, Platform } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

// Custom Floating Center Tab Button for AI SCAN
const CustomAiScanButton = ({ onPress }: any) => (
  <TouchableOpacity
    style={styles.scanButtonContainer}
    onPress={onPress}
    activeOpacity={0.85}
  >
    <View style={styles.scanOuterGlow}>
      <View style={styles.scanButtonInner}>
        <Ionicons name="scan-outline" size={28} color="#FFFFFF" />
      </View>
    </View>
    <Text style={styles.scanButtonLabel}>AI SCAN</Text>
  </TouchableOpacity>
);

export default function TabsLayout() {
  const router = useRouter();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarStyle: {
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          elevation: 12,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#F1F5F9',
          height: Platform.OS === 'ios' ? 88 : 74,
          paddingBottom: Platform.OS === 'ios' ? 24 : 10,
          paddingTop: 8,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.05,
          shadowRadius: 10,
        },
        tabBarActiveTintColor: '#E61E4D',
        tabBarInactiveTintColor: '#94A3B8',
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
          marginTop: 2,
          letterSpacing: 0.4,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'HOME',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'grid' : 'grid-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="workouts"
        options={{
          title: 'WORKOUTS',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'barbell' : 'barbell-outline'} size={24} color={color} />
          ),
        }}
      />
      
      {/* AI SCAN Center Floating Button */}
      <Tabs.Screen
        name="scan"
        listeners={{
          tabPress: (e) => {
            // Can open directly or let router handle it
          },
        }}
        options={{
          title: '',
          tabBarLabel: () => null,
          tabBarButton: (props) => <CustomAiScanButton {...props} />,
        }}
      />
      
      <Tabs.Screen
        name="history"
        options={{
          title: 'HISTORY',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'stats-chart' : 'stats-chart-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'PROFILE',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={22} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  scanButtonContainer: {
    top: -18,
    justifyContent: 'center',
    alignItems: 'center',
    width: 76,
  },
  scanOuterGlow: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFE4E9',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#E61E4D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  scanButtonInner: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#E61E4D',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  scanButtonLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#E61E4D',
    marginTop: 4,
    letterSpacing: 0.3,
  },
});
