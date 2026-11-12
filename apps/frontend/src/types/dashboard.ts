export interface WeeklyBurnData {
  day: string; // 'S', 'M', 'T', etc.
  kcal: number;
}

export interface NextSession {
  id: string;
  title: string;
  focus: string;
  exerciseCount: number;
  totalSets: number;
  durationMins?: number;
  estimatedKcal?: number;
  intensity?: 'Low' | 'Medium' | 'High';
  isRestDay: boolean;
  nextWorkoutDay?: string;
  nextWorkoutTitle?: string;
}

export interface UpcomingExercise {
  id: string;
  title: string;
  sets: number;
  reps: number | string;
  restSecs?: number;
  weight?: string;
  category: string; // e.g. 'Strength Phase', 'Vertical Push'
  imageUrl: string;
  estimatedKcal?: number;
  estimatedDurationMins?: number;
}

export interface RecommendedWorkout {
  id: string;
  title: string;
  level: string; // e.g. 'ADVANCED', 'INTERMEDIATE'
  durationMins: number;
  exerciseCount?: number;
  focus: string; // e.g. 'Focus on chest, back & shoulders'
  imageUrl: string;
}

export interface DashboardData {
  totalWeeklyBurn: number;
  /** Percent change vs. last week. Null when last week has no logged sessions to compare against. */
  weeklyBurnPercentage: number | null;
  weeklyBurnChart: WeeklyBurnData[];
  sessionsThisWeek: number;
  trainingDays: string[];
  nextSession: NextSession;
  upcomingExercises: UpcomingExercise[];
  recommendedWorkouts: RecommendedWorkout[];
}
