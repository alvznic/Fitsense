export interface WeeklyBurnData {
  day: string; // 'S', 'M', 'T', etc.
  kcal: number;
}

export interface NextSession {
  id: string;
  title: string;
  durationMins: number;
  focus: string;
  intensity: 'Low' | 'Medium' | 'High';
}

export interface UpcomingExercise {
  id: string;
  title: string;
  sets: number;
  reps: number | string;
  weight?: string;
  category: string; // e.g. 'Strength Phase', 'Vertical Push'
  imageUrl: string;
}

export interface RecommendedWorkout {
  id: string;
  title: string;
  level: string; // e.g. 'ADVANCED', 'INTERMEDIATE'
  durationMins: number;
  focus: string; // e.g. 'Focus on chest, back & shoulders'
  imageUrl: string;
}

export interface DashboardData {
  totalWeeklyBurn: number;
  weeklyBurnPercentage: number;
  weeklyBurnChart: WeeklyBurnData[];
  nextSession: NextSession;
  upcomingExercises: UpcomingExercise[];
  recommendedWorkouts: RecommendedWorkout[];
}
