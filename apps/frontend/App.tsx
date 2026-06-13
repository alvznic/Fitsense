import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { WorkoutScreen } from './src/screens/WorkoutScreen';

export default function App() {
  return (
    <View style={styles.container}>
      <WorkoutScreen />
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
});
