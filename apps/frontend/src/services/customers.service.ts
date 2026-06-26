import { api } from './api';
import { DashboardData } from '../types/dashboard';

export const getDashboardData = async (): Promise<DashboardData> => {
  try {
    // In the future, this will be:
    // const response = await api.get('/customers/dashboard');
    // return response.data;
    
    // For now, we return mock data that matches the design
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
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
          nextSession: {
            id: 'session-1',
            title: 'Upper Body Power',
            durationMins: 45,
            focus: 'Hypertrophy',
            intensity: 'High',
          },
          upcomingExercises: [
            {
              id: 'ex-1',
              title: 'Bench Press',
              sets: 4,
              reps: 8,
              category: 'Strength Phase',
              imageUrl: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=300&auto=format&fit=crop', // Placeholder
            },
            {
              id: 'ex-2',
              title: 'Overhead Press',
              sets: 3,
              reps: 10,
              category: 'Vertical Push',
              imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=300&auto=format&fit=crop', // Placeholder
            },
            {
              id: 'ex-3',
              title: 'Weighted Pull-ups',
              sets: 3,
              reps: 8,
              category: 'Vertical Pull',
              imageUrl: 'https://images.unsplash.com/photo-1598971639058-fab354c622fc?q=80&w=300&auto=format&fit=crop', // Placeholder
            },
          ],
          recommendedWorkouts: [
            {
              id: 'rec-1',
              title: 'Upper Body Power',
              level: 'ADVANCED',
              durationMins: 45,
              focus: 'Focus on chest, back & shoulders',
              imageUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?q=80&w=400&auto=format&fit=crop',
            },
            {
              id: 'rec-2',
              title: 'Full Body HIIT',
              level: 'INTERMEDIATE',
              durationMins: 20,
              focus: 'Focus on chest, back & shoulders',
              imageUrl: 'https://images.unsplash.com/photo-1601422407692-ec4eeec1d9b3?q=80&w=400&auto=format&fit=crop',
            },
          ]
        });
      }, 500); // Simulate network delay
    });
  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    throw error;
  }
};
