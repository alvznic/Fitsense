import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUserScopedKey } from './auth';

const CHECKLIST_STORAGE_KEY = '@fitsense_workout_completed_sets_v1';

/**
 * Retrieve all completed sets from AsyncStorage.
 * Key format: `${exerciseId}-${setIndex}` (e.g., '1-0', 'squat-1')
 */
export const getCompletedSets = async (): Promise<Record<string, boolean>> => {
  try {
    const { key } = await getUserScopedKey(CHECKLIST_STORAGE_KEY);
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.error('[Checklist] Failed to load completed sets:', e);
    return {};
  }
};

/**
 * Mark a specific set as completed.
 */
export const markSetCompleted = async (setKey: string): Promise<Record<string, boolean>> => {
  try {
    const { key } = await getUserScopedKey(CHECKLIST_STORAGE_KEY);
    const current = await getCompletedSets();
    current[setKey] = true;
    await AsyncStorage.setItem(key, JSON.stringify(current));
    return current;
  } catch (e) {
    console.error('[Checklist] Failed to mark set completed:', e);
    return {};
  }
};

/**
 * Toggle a specific set's completion status.
 */
export const toggleSetCompleted = async (setKey: string): Promise<Record<string, boolean>> => {
  try {
    const { key } = await getUserScopedKey(CHECKLIST_STORAGE_KEY);
    const current = await getCompletedSets();
    current[setKey] = !current[setKey];
    await AsyncStorage.setItem(key, JSON.stringify(current));
    return current;
  } catch (e) {
    console.error('[Checklist] Failed to toggle set:', e);
    return {};
  }
};

/**
 * Clear all completed sets (e.g., when starting a brand new workout or resetting day).
 */
export const clearCompletedSets = async (): Promise<void> => {
  try {
    const { key } = await getUserScopedKey(CHECKLIST_STORAGE_KEY);
    await AsyncStorage.removeItem(key);
  } catch (e) {
    console.error('[Checklist] Failed to clear completed sets:', e);
  }
};
