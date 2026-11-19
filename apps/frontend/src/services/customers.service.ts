import { api } from './api';
import { DashboardData } from '../types/dashboard';
import { resolveExerciseWeight } from './exerciseWeight';
import { estimateExerciseBurn, estimateExerciseDuration, estimateCompletedBurn } from './exerciseCalorie';
import { getDynamicExerciseImage, fetchExerciseImages } from './exerciseCatalog';

const EXERCISE_IMAGES: Record<string, string> = {
  // Bodyweight
  'bodyweight push-ups': '1598971639058-fab3c3109a00',
  'push-ups': '1598971639058-fab3c3109a00',
  'bodyweight pike push-ups': '1571019614242-c5c5dee9f50b',
  'pike push-ups': '1571019614242-c5c5dee9f50b',
  'bodyweight triceps dips': '1598971484544-577cfa90a1dc',
  'dips': '1598971484544-577cfa90a1dc',
  'bodyweight squats': '1566241142559-40e1dab266c6',
  'squats': '1566241142559-40e1dab266c6',
  'squat': '1566241142559-40e1dab266c6',
  'bodyweight bulgarian split squats': '1583454110551-21f2fa2afe61',
  'bodyweight forward lunges': '1583454110551-21f2fa2afe61',
  'forward lunges': '1583454110551-21f2fa2afe61',
  'bodyweight reverse lunges': '1583454110551-21f2fa2afe61',
  'reverse lunges': '1583454110551-21f2fa2afe61',
  'bodyweight walking lunges': '1583454110551-21f2fa2afe61',
  'glute bridges': '1518611012118-696072aa579a',
  'bodyweight calf raises': '1536922246292-22a483d20f17',
  'calf raises': '1536922246292-22a483d20f17',

  // Dumbbell
  'dumbbell bicep curls': '1581009146145-b5ef050c2e1e',
  'bicep curls': '1581009146145-b5ef050c2e1e',
  'dumbbell hammer curls': '1581009146145-b5ef050c2e1e',
  'dumbbell lateral raises': '1581009137042-c552e48ce397',
  'lateral raises': '1581009137042-c552e48ce397',
  'dumbbell shoulder press': '1571019613454-1cb2f99b2d8b',
  'dumbbell skull crushers': '1581009146145-b5ef050c2e1e',
  'dumbbell tricep extensions': '1581009146145-b5ef050c2e1e',
  'tricep extensions': '1581009146145-b5ef050c2e1e',
  'dumbbell rows': '1541534741688-6078c6bfb5c5',
  'dumbbell goblet squats': '1534438327276-14e5300c3a48',
  'goblet squats': '1534438327276-14e5300c3a48',
  'dumbbell forward lunges': '1583454110551-21f2fa2afe61',
  'dumbbell reverse lunges': '1583454110551-21f2fa2afe61',
  'dumbbell walking lunges': '1583454110551-21f2fa2afe61',
  'dumbbell lunges': '1583454110551-21f2fa2afe61',
  'dumbbell bulgarian split squats': '1583454110551-21f2fa2afe61',
  'bulgarian split squats': '1583454110551-21f2fa2afe61',
  'dumbbell calf raises': '1536922246292-22a483d20f17',

  // Kettlebell
  'goblet squats kettlebell': '1534438327276-14e5300c3a48',
  'kettlebell swings': '1518611012118-696072aa579a',
  'kettlebell forward lunges': '1583454110551-21f2fa2afe61',
  'kettlebell reverse lunges': '1583454110551-21f2fa2afe61',
  'kettlebell walking lunges': '1583454110551-21f2fa2afe61',
  'kettlebell bulgarian split squats': '1583454110551-21f2fa2afe61',
  'kettlebell tricep extensions': '1581009146145-b5ef050c2e1e',
  'kettlebell calf raises': '1536922246292-22a483d20f17',

  // Barbell & Pull-Up Bar
  'barbell bench press': '1574680096145-d05b474e2155',
  'barbell overhead press': '1534438327276-14e5300c3a48',
  'barbell bent-over row': '1541534741688-6078c6bfb5c5',
  'barbell back squat': '1534438327276-14e5300c3a48',
  'barbell deadlift': '1541534741688-6078c6bfb5c5',
  'barbell romanian deadlift': '1541534741688-6078c6bfb5c5',
  'pull-up bar pull-ups': '1541534741688-6078c6bfb5c5',
  'pull-up bar hanging leg raises': '1571019614242-c5c5dee9f50b',

  // Resistance Band
  'banded pull-aparts': '1598971484544-577cfa90a1dc',
  'resistance band bicep curls': '1581009146145-b5ef050c2e1e',
  'banded face pulls': '1598971484544-577cfa90a1dc',
  'resistance band lateral raises': '1581009137042-c552e48ce397',
  'resistance band shoulder press': '1541534741688-6078c6bfb5c5',
  'shoulder press resistance band': '1541534741688-6078c6bfb5c5',
  'banded glute bridges': '1518611012118-696072aa579a',
  'banded lateral walks': '1534438327276-14e5300c3a48',

  // Core & Cardio
  'bodyweight plank': '1571019614242-c5c5dee9f50b',
  'plank': '1571019614242-c5c5dee9f50b',
  'bodyweight crunches': '1571019613454-1cb2f99b2d8b',
  'crunches': '1571019613454-1cb2f99b2d8b',
  'bodyweight bicycle crunches': '1518611012118-696072aa579a',
  'bicycle crunches': '1518611012118-696072aa579a',
  'leg raises': '1571019614242-c5c5dee9f50b',
  'bodyweight hollow body hold': '1571019614242-c5c5dee9f50b',
  'bodyweight superman': '1571019614242-c5c5dee9f50b',
  'kettlebell russian twists': '1571019613454-1cb2f99b2d8b',
  'russian twists': '1571019613454-1cb2f99b2d8b',
  'bodyweight jumping jacks': '1552674605-152f90786815',
  'jumping jacks': '1552674605-152f90786815',
  'bodyweight high knees': '1552674605-152f90786815',
  'high knees': '1552674605-152f90786815',
  'bodyweight burpees': '1552674605-152f90786815',
  'burpees': '1552674605-152f90786815',
  'bodyweight mountain climbers': '1552674605-152f90786815',
  'mountain climbers': '1552674605-152f90786815'
};

const getExerciseImage = (title: string): string => {
  const dynamic = getDynamicExerciseImage(title);
  if (dynamic) return dynamic;

  const t = title?.toLowerCase().trim() || '';
  const id = EXERCISE_IMAGES[t];

  if (id) {
    return `https://images.unsplash.com/photo-${id}?q=80&w=600&auto=format&fit=crop`;
  }

  // Fallback keyword logic for generated variations
  if (t.includes('squat')) return 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?q=80&w=600&auto=format&fit=crop';
  if (t.includes('push-up') || t.includes('dip') || t.includes('press')) return 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?q=80&w=600&auto=format&fit=crop';
  if (t.includes('row') || t.includes('pull') || t.includes('deadlift')) return 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?q=80&w=600&auto=format&fit=crop';
  if (t.includes('lunge') || t.includes('glute') || t.includes('leg')) return 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=600&auto=format&fit=crop';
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

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const startOfWeek = (offsetWeeks = 0): Date => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay() + offsetWeeks * 7);
  return d;
};

const summarizeWeeklyBurn = (sessions: any[]) => {
  const thisWeekStart = startOfWeek(0);
  const lastWeekStart = startOfWeek(-1);
  const nextWeekStart = startOfWeek(1);

  const perDay = DAY_LETTERS.map((day) => ({ day, kcal: 0 }));
  let lastWeekTotal = 0;
  let sessionsThisWeek = 0;

  for (const s of sessions) {
    if (!s?.completedAt) continue;
    const completed = new Date(s.completedAt);
    let kcal = Number(s.energyKcal) || 0;

    // Recalculate from completed exercises if available to ensure exact completed burn
    if (Array.isArray(s.exercises) && s.exercises.length > 0) {
      const calculatedKcal = s.exercises.reduce((sum: number, ex: any) => {
        const est = estimateCompletedBurn(
          ex.exerciseName || '',
          ex.sets || 1,
          ex.targetSets || null,
          ex.repsCompleted || 12
        );
        return sum + est.completedKcal;
      }, 0);
      if (calculatedKcal > 0) {
        kcal = calculatedKcal;
      }
    }

    if (completed >= thisWeekStart && completed < nextWeekStart) {
      perDay[completed.getDay()].kcal += kcal;
      sessionsThisWeek += 1;
    } else if (completed >= lastWeekStart && completed < thisWeekStart) {
      lastWeekTotal += kcal;
    }
  }

  const total = perDay.reduce((sum, d) => sum + d.kcal, 0);
  const percentage = lastWeekTotal > 0
    ? Math.round(((total - lastWeekTotal) / lastWeekTotal) * 100)
    : null;

  return { perDay, total, percentage, sessionsThisWeek };
};

export const getDashboardData = async (): Promise<DashboardData> => {
  try {
    // 1. Fetch AI workout plans, customer profile and logged sessions in parallel
    const [workoutsRes, profileRes, sessionsRes] = await Promise.all([
      api.get('/workouts').catch((err) => {
        console.warn('Failed to fetch /workouts:', err?.message);
        return { data: [] };
      }),
      api.get('/auth/profile').catch((err) => {
        console.warn('Failed to fetch /auth/profile:', err?.message);
        return { data: {} };
      }),
      api.get('/workouts/sessions').catch((err) => {
        console.warn('Failed to fetch /workouts/sessions:', err?.message);
        return { data: [] };
      }),
      fetchExerciseImages().catch(() => ({})),
    ]);

    const burn = summarizeWeeklyBurn(Array.isArray(sessionsRes.data) ? sessionsRes.data : []);

    let plans = workoutsRes.data || [];
    const availableDays: string[] = profileRes.data?.availableDays || [];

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

    // 2. Select today's plan based on current day and user's scheduled training days
    const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

    // A day is considered a scheduled training day strictly if it's in availableDays
    const isTodayTrainingDay =
      availableDays.length > 0
        ? availableDays.some((d: string) => d.toLowerCase() === todayName.toLowerCase())
        : plans.some((p: any) => p.day?.toLowerCase() === todayName.toLowerCase());

    // Step A: Check exact day match only if today is an active training day
    let todayPlan = isTodayTrainingDay
      ? plans.find((p: any) => p.day?.toLowerCase() === todayName.toLowerCase())
      : null;

    // Step B: If today is a training day in profile but plan label differs (e.g. "Full Body" or index-based)
    if (!todayPlan && isTodayTrainingDay && plans.length > 0) {
      const dayIndex = availableDays.findIndex((d: string) => d.toLowerCase() === todayName.toLowerCase());
      if (dayIndex !== -1 && plans[dayIndex]) {
        todayPlan = plans[dayIndex];
      } else {
        todayPlan = plans.find((p: any) => !availableDays.some((d: string) => d.toLowerCase() === p.day?.toLowerCase())) || plans[0];
      }
    }

    // Chronologically next scheduled workout day from current day
    const DAY_ORDER: Record<string, number> = {
      sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6
    };
    const currentIdx = DAY_ORDER[todayName.toLowerCase()] ?? 0;
    const sortedUpcomingDays = [...availableDays].sort((a, b) => {
      const diffA = (DAY_ORDER[a.toLowerCase()] - currentIdx + 7) % 7 || 7;
      const diffB = (DAY_ORDER[b.toLowerCase()] - currentIdx + 7) % 7 || 7;
      return diffA - diffB;
    });
    const nextWorkoutDay = sortedUpcomingDays[0] || availableDays[0];
    const nextWorkoutPlan = plans.find((p: any) => p.day?.toLowerCase() === nextWorkoutDay?.toLowerCase()) || plans[0];

    const isRestDay = !isTodayTrainingDay || !todayPlan;

    const todayPlanExercises = todayPlan?.exercises || [];
    const todayPlanKcal = todayPlanExercises.reduce(
      (sum: number, ex: any) => sum + estimateExerciseBurn(ex.name, ex.sets || 4, ex.reps || 15).totalKcal,
      0
    );
    const todayPlanMins = todayPlanExercises.reduce(
      (sum: number, ex: any) =>
        sum + estimateExerciseDuration(ex.name, ex.sets || 4, ex.reps || 15, ex.restSecs || ex.restTime || 60).minutes,
      0
    );

    const resolvedTrainingDays: string[] =
      availableDays.length > 0
        ? availableDays
        : plans.map((p: any) => p?.day).filter((d: any) => typeof d === 'string' && d.length > 0);

    return {
      totalWeeklyBurn: burn.total,
      weeklyBurnPercentage: burn.percentage,
      weeklyBurnChart: burn.perDay,
      sessionsThisWeek: burn.sessionsThisWeek,
      trainingDays: resolvedTrainingDays,
      nextSession: !isRestDay && todayPlan ? {
        id: todayPlan.id.toString(),
        title: todayPlan.name,
        focus: todayPlan.description || 'Build foundational strength and core stability.',
        exerciseCount: todayPlanExercises.length,
        totalSets: todayPlanExercises.reduce((sum: number, ex: any) => sum + (Number(ex.sets) || 4), 0),
        durationMins: todayPlanMins,
        estimatedKcal: todayPlanKcal,
        intensity: 'Medium',
        isRestDay: false,
      } : {
        id: 'no-session',
        title: 'Rest & Recovery Day',
        focus: 'Muscles adapt and strengthen during rest. Stay hydrated and prioritize recovery today.',
        exerciseCount: 0,
        totalSets: 0,
        durationMins: 0,
        estimatedKcal: 0,
        intensity: 'Low',
        isRestDay: true,
        nextWorkoutDay: nextWorkoutDay,
        nextWorkoutTitle: nextWorkoutPlan?.name,
      },
      // 3. Render specific AI exercises for today's workout
      upcomingExercises: !isRestDay && todayPlan ? todayPlanExercises.map((ex: any) => {
        const restSecs = ex.restSecs || ex.restTime || 60;
        const dur = estimateExerciseDuration(ex.name, ex.sets || 4, ex.reps || 15, restSecs);
        return {
          id: ex.id.toString(),
          title: ex.name,
          sets: ex.sets || 4,
          reps: ex.reps || 15,
          restSecs,
          weight: resolveExerciseWeight(
            ex.name,
            ex.targetWeight || ex.weight,
            Array.isArray(profileRes.data?.equipment) ? profileRes.data.equipment : undefined,
            profileRes.data?.weightUnit === 'lbs' ? 'lbs' : 'kg'
          ),
          category: ex.notes || 'AI Recommendation',
          imageUrl: getExerciseImage(ex.name),
          estimatedKcal: estimateExerciseBurn(ex.name, ex.sets || 4, ex.reps || 15).totalKcal,
          estimatedDurationMins: dur.minutes,
        };
      }) : [],
      // 4. Render the week's AI plans as recommended workouts
      recommendedWorkouts: plans.map((p: any, idx: number) => {
        const pExs = p.exercises || [];
        const pMins = pExs.reduce(
          (sum: number, ex: any) =>
            sum + estimateExerciseDuration(ex.name, ex.sets || 4, ex.reps || 15, ex.restSecs || ex.restTime || 60).minutes,
          0
        );

        return {
          id: p.id.toString(),
          title: p.name,
          level: p.day || 'AI Plan',
          durationMins: pMins,
          exerciseCount: pExs.length,
          focus: p.description || '',
          imageUrl: getWorkoutImage(p.name, idx),
        };
      })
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
