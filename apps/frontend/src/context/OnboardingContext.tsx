import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface OnboardingData {
  gender?: string;
  age?: number;
  weight?: number;
  height?: number;
  goal?: string;
  fitnessLevel?: number;
  commitmentDays?: number;
  equipment?: string[];
  availableDays?: string[];
  injuries?: string[];
  workoutDuration?: string;
  targetAreas?: string[];
  environment?: string;
  dislikes?: string[];
  pacing?: string;
  weightUnit?: 'kg' | 'lbs';
  somatotype?: string;
  postureAssessment?: string;
}

interface OnboardingContextType {
  data: OnboardingData;
  updateData: (newData: Partial<OnboardingData>) => void;
  clearData: () => Promise<void>;
  isLoadingDraft: boolean;
}

const ONBOARDING_STORAGE_KEY = '@fitsense_onboarding_draft_v1';

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

export const OnboardingProvider = ({ children }: { children: ReactNode }) => {
  const [data, setData] = useState<OnboardingData>({});
  const [isLoadingDraft, setIsLoadingDraft] = useState(true);

  // Rehydrate draft on mount so navigating to the camera scan and back preserves all answers
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(ONBOARDING_STORAGE_KEY);
        if (raw && isMounted) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            setData((prev) => ({ ...parsed, ...prev }));
          }
        }
      } catch (err) {
        console.warn('Failed to rehydrate onboarding draft:', err);
      } finally {
        if (isMounted) setIsLoadingDraft(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  const updateData = (newData: Partial<OnboardingData>) => {
    setData((prev) => {
      const merged = { ...prev, ...newData };
      AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(merged)).catch((err) => {
        console.warn('Failed to persist onboarding draft:', err);
      });
      return merged;
    });
  };

  const clearData = async () => {
    setData({});
    try {
      await AsyncStorage.removeItem(ONBOARDING_STORAGE_KEY);
    } catch (err) {
      console.warn('Failed to clear onboarding draft:', err);
    }
  };

  return (
    <OnboardingContext.Provider value={{ data, updateData, clearData, isLoadingDraft }}>
      {children}
    </OnboardingContext.Provider>
  );
};

export const useOnboarding = () => {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
};
