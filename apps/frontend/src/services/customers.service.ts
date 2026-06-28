import { api } from './api';
import { DashboardData } from '../types/dashboard';

export const getDashboardData = async (): Promise<DashboardData> => {
  try {
    // 1. Fetch the real AI-generated workout plans from our new backend endpoint!
    const response = await api.get('/workouts');
    const plans = response.data; // Array of WorkoutPlan with exercises

    // 2. We map the first generated plan as the "Next Session"
    const nextPlan = plans.length > 0 ? plans[0] : null;

    return {
      totalWeeklyBurn: 18500,
      weeklyBurnPercentage: 6,
      weeklyBurnChart: [
        { day: 'S', kcal: 2000 },
        { day: 'M', kcal: 2800 },
        { day: 'T', kcal: 4200 },
        { day: 'W', kcal: 2100 },
        { day: 'Th', kcal: 3100 },
        { day: 'F', kcal: 2300 },
        { day: 'S', kcal: 2300 },
      ],
      nextSession: nextPlan ? {
        id: nextPlan.id.toString(),
        title: nextPlan.name,
        durationMins: 45, // Could calculate this based on exercises duration
        focus: nextPlan.description || 'Custom AI Plan',
        intensity: 'Medium',
      } : {
        id: 'no-session',
        title: 'No Workouts Generated',
        durationMins: 0,
        focus: 'Finish onboarding to generate plans',
        intensity: 'Low'
      },
      // 3. Render the specific AI exercises for the upcoming session
      upcomingExercises: nextPlan ? nextPlan.exercises.map((ex: any) => ({
        id: ex.id.toString(),
        title: ex.name,
        sets: ex.sets,
        reps: ex.reps || 0,
        category: ex.notes || 'AI Recommendation',
        imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=300&auto=format&fit=crop',
      })) : [],
      // 4. Render the rest of the week's AI plans as recommended workouts
      recommendedWorkouts: plans.map((p: any) => ({
        id: p.id.toString(),
        title: p.name,
        level: p.day || 'AI Plan',
        durationMins: 45,
        focus: p.description || 'Custom',
        imageUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?q=80&w=400&auto=format&fit=crop',
      }))
    };
  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    throw error;
  }
};

export const getWorkoutPlanById = async (id: string): Promise<any> => {
  try {
    const response = await api.get(`/workouts/${id}`);
    return response.data;
  } catch (error) {
    console.error(`Error fetching workout plan ${id}:`, error);
    throw error;
  }
};
