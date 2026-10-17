import { api } from './api';
import { DashboardData } from '../types/dashboard';
import { resolveExerciseWeight } from './exerciseWeight';

const EXERCISE_IMAGES: Record<string, string> = {
  // Bodyweight
  'push-ups': '1598971639058-fab3c3109a00',
  'pike push-ups': '1571019614242-c5c5dee9f50b',
  'dips': '1598971484544-577cfa90a1dc',
  'bodyweight squats': '1534438327276-14e5300c3a48',
  'forward lunges': '1583454110551-21f2fa2afe61',
  'reverse lunges': '1583454110551-21f2fa2afe61',
  'glute bridges': '1518611012118-696072aa579a',
  'calf raises': '1536922246292-22a483d20f17',

  // Dumbbell
  'bicep curls': '1581009146145-b5ef050c2e1e',
  'lateral raises': '1581009137042-c552e48ce397',
  'dumbbell shoulder press': '1571019613454-1cb2f99b2d8b',
  'tricep extensions': '1581009146145-b5ef050c2e1e',
  'dumbbell rows': '1541534741688-6078c6bfb5c5',
  'goblet squats': '1534438327276-14e5300c3a48',
  'dumbbell lunges': '1583454110551-21f2fa2afe61',
  'bulgarian split squats': '1583454110551-21f2fa2afe61',

  // Barbell
  'barbell bench press': '1574680096145-d05b474e2155',
  'barbell overhead press': '1534438327276-14e5300c3a48',
  'barbell bent-over row': '1541534741688-6078c6bfb5c5',
  'barbell back squat': '1534438327276-14e5300c3a48',
  'barbell deadlift': '1541534741688-6078c6bfb5c5',
  'barbell romanian deadlift': '1541534741688-6078c6bfb5c5',

  // Resistance Band
  'banded pull-aparts': '1598971484544-577cfa90a1dc',
  'resistance band bicep curls': '1581009146145-b5ef050c2e1e',
  'banded face pulls': '1598971484544-577cfa90a1dc',
  'resistance band lateral raises': '1581009137042-c552e48ce397',
  'banded glute bridges': '1518611012118-696072aa579a',
  'banded lateral walks': '1534438327276-14e5300c3a48',

  // Core & Cardio
  'plank': '1571019614242-c5c5dee9f50b',
  'crunches': '1571019613454-1cb2f99b2d8b',
  'bicycle crunches': '1518611012118-696072aa579a',
  'leg raises': '1571019614242-c5c5dee9f50b',
  'russian twists': '1571019613454-1cb2f99b2d8b',
  'jumping jacks': '1552674605-152f90786815',
  'high knees': '1552674605-152f90786815',
  'burpees': '1552674605-152f90786815',
  'mountain climbers': '1552674605-152f90786815'
};

const getExerciseImage = (title: string): string => {
  const t = title?.toLowerCase().trim() || '';
  const id = EXERCISE_IMAGES[t];

  if (id) {
    return `https://images.unsplash.com/photo-${id}?q=80&w=600&auto=format&fit=crop`;
  }

  // Fallback keyword logic for generated variations
  if (t.includes('push-up') || t.includes('dip') || t.includes('press')) return 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?q=80&w=600&auto=format&fit=crop';
  if (t.includes('row') || t.includes('pull') || t.includes('deadlift')) return 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?q=80&w=600&auto=format&fit=crop';
  if (t.includes('squat') || t.includes('lunge') || t.includes('glute') || t.includes('leg')) return 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=600&auto=format&fit=crop';
  if (t.includes('curl') || t.includes('tricep') || t.includes('extension')) return 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=600&auto=format&fit=crop';
  if (t.includes('plank') || t.includes('crunch') || t.includes('core')) return 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=600&auto=format&fit=crop';
  if (t.includes('jump') || t.includes('cardio')) return 'https://images.unsplash.com/photo-1552674605-152f90786815?q=80&w=600&auto=format&fit=crop';

  return 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?q=80&w=600&auto=format&fit=crop';
};

const getWorkoutImage = (title: string, _index?: number): string => {
  const t = title?.toLowerCase() || '';
  if (t.includes('hiit') || t.includes('burn') || t.includes('cardio')) return 'https://images.unsplash.com/photo-1601422407692-ec4eeec1d9b3?q=80&w=600&auto=format&fit=crop';
  if (t.includes('strength') || t.includes('power') || t.includes('muscle')) return 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=600&auto=format&fit=crop';
  if (t.includes('core') || t.includes('abs')) return 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=600&auto=format&fit=crop';
  return 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?q=80&w=600&auto=format&fit=crop';
};

export const getDashboardData = async (): Promise<DashboardData> => {
  try {
    // 1. Fetch the real AI-generated workout plans from backend
    const response = await api.get('/workouts');
    let plans = response.data || [];

    // If no plans exist yet, auto-trigger AI plan generation
    if (plans.length === 0) {
      try {
        const genRes = await api.post('/workouts/generate');
        if (genRes.data?.data && genRes.data.data.length > 0) {
          plans = genRes.data.data;
        }
      } catch (e) {
        console.warn('Auto-generating AI workout plans for dashboard:', e);
      }
    }

    // 2. Select today's plan if available, otherwise the first scheduled plan
    const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    const todayPlan = plans.find((p: any) => p.day?.toLowerCase() === todayName.toLowerCase());
    const nextPlan = todayPlan || (plans.length > 0 ? plans[0] : null);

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
        durationMins: 45,
        focus: nextPlan.description || 'AI Personalized Plan',
        intensity: 'Medium',
      } : {
        id: 'no-session',
        title: 'Rest & Recovery Day',
        durationMins: 0,
        focus: 'No workout scheduled for today',
        intensity: 'Low'
      },
      // 3. Render the specific AI exercises with realistic weights for the upcoming session
      upcomingExercises: nextPlan ? nextPlan.exercises.map((ex: any) => ({
        id: ex.id.toString(),
        title: ex.name,
        sets: ex.sets,
        reps: ex.reps || 0,
        weight: resolveExerciseWeight(ex.name, ex.targetWeight || ex.weight),
        category: ex.notes || 'AI Recommendation',
        imageUrl: getExerciseImage(ex.name),
      })) : [],
      // 4. Render the week's AI plans as recommended workouts
      recommendedWorkouts: plans.map((p: any, idx: number) => ({
        id: p.id.toString(),
        title: p.name,
        level: p.day || 'AI Plan',
        durationMins: 45,
        focus: p.description || 'Custom',
        imageUrl: getWorkoutImage(p.name, idx),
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
