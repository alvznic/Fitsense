import React, { createContext, useContext, useState, ReactNode } from 'react';

interface OnboardingData {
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
}

const defaultData: OnboardingData = {};

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

export const OnboardingProvider = ({ children }: { children: ReactNode }) => {
  const [data, setData] = useState<OnboardingData>({});

  const updateData = (newData: Partial<OnboardingData>) => {
    setData((prev) => ({ ...prev, ...newData }));
  };

  return (
    <OnboardingContext.Provider value={{ data, updateData }}>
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
