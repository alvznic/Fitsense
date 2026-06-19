import './global.css';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import React, { useState } from 'react';
import { WorkoutScreen } from './src/screens/WorkoutScreen';
import { HomeScreen, ExerciseMetadata } from './src/screens/HomeScreen';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<'Home' | 'Workout'>('Home');
  const [selectedExercise, setSelectedExercise] = useState<ExerciseMetadata | null>(null);

  const handleSelectExercise = (exercise: ExerciseMetadata) => {
    setSelectedExercise(exercise);
    setCurrentScreen('Workout');
  };

  const handleBackToMenu = () => {
    setCurrentScreen('Home');
    setSelectedExercise(null);
  };

  return (
    <View style={styles.container}>
      {currentScreen === 'Home' ? (
        <HomeScreen onSelectExercise={handleSelectExercise} />
      ) : (
        <WorkoutScreen 
          exercise={selectedExercise!} 
          onBack={handleBackToMenu} 
        />
      )}
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
});
