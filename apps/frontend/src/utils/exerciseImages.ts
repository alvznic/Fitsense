import { getDynamicExerciseImage } from '../services/exerciseCatalog';

const EXERCISE_IMAGES: Record<string, string> = {
  // Bodyweight
  'bodyweight push-ups': '1598971639058-fab3c3109a00',
  'push-ups': '1598971639058-fab3c3109a00',
  'bodyweight pike push-ups': '1571019614242-c5c5dee9f50b',
  'pike push-ups': '1571019614242-c5c5dee9f50b',
  'bodyweight triceps dips': '1598971484544-577cfa90a1dc',
  'dips': '1598971484544-577cfa90a1dc',
  'bodyweight squats': '1566241142559-40e1dab266c6',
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
  'bicep curls': '1581009146145-b5ef050c2e1e',
  'dumbbell bicep curls': '1581009146145-b5ef050c2e1e',
  'dumbbell hammer curls': '1581009146145-b5ef050c2e1e',
  'lateral raises': '1571019613454-1cb2f99b2d8b',
  'dumbbell lateral raises': '1571019613454-1cb2f99b2d8b',
  'dumbbell shoulder press': '1571019613454-1cb2f99b2d8b',
  'shoulder press': '1571019613454-1cb2f99b2d8b',
  'overhead shoulder press': '1571019613454-1cb2f99b2d8b',
  'dumbbell skull crushers': '1581009146145-b5ef050c2e1e',
  'dumbbell tricep extensions': '1581009146145-b5ef050c2e1e',
  'tricep extensions': '1581009146145-b5ef050c2e1e',
  'triceps extensions': '1581009146145-b5ef050c2e1e',
  'dumbbell rows': '1541534741688-6078c6bfb5c5',
  'dumbbell goblet squats': '1566241142559-40e1dab266c6',
  'goblet squats': '1566241142559-40e1dab266c6',
  'dumbbell forward lunges': '1583454110551-21f2fa2afe61',
  'dumbbell reverse lunges': '1583454110551-21f2fa2afe61',
  'dumbbell walking lunges': '1583454110551-21f2fa2afe61',
  'dumbbell lunges': '1583454110551-21f2fa2afe61',
  'dumbbell bulgarian split squats': '1583454110551-21f2fa2afe61',
  'bulgarian split squats': '1583454110551-21f2fa2afe61',
  'dumbbell calf raises': '1536922246292-22a483d20f17',

  // Kettlebell
  'goblet squats kettlebell': '1566241142559-40e1dab266c6',
  'kettlebell swings': '1518611012118-696072aa579a',
  'kettlebell forward lunges': '1583454110551-21f2fa2afe61',
  'kettlebell reverse lunges': '1583454110551-21f2fa2afe61',
  'kettlebell walking lunges': '1583454110551-21f2fa2afe61',
  'kettlebell bulgarian split squats': '1583454110551-21f2fa2afe61',
  'kettlebell tricep extensions': '1581009146145-b5ef050c2e1e',
  'kettlebell calf raises': '1536922246292-22a483d20f17',

  // Barbell & Pull-Up Bar
  'barbell bench press': '1574680096145-d05b474e2155',
  'barbell overhead press': '1571019613454-1cb2f99b2d8b',
  'barbell bent-over row': '1541534741688-6078c6bfb5c5',
  'barbell back squat': '1566241142559-40e1dab266c6',
  'barbell back squats': '1566241142559-40e1dab266c6',
  'squats': '1566241142559-40e1dab266c6',
  'barbell deadlift': '1541534741688-6078c6bfb5c5',
  'barbell romanian deadlift': '1541534741688-6078c6bfb5c5',
  'pull-up bar pull-ups': '1541534741688-6078c6bfb5c5',
  'pull-up bar hanging leg raises': '1571019614242-c5c5dee9f50b',

  // Resistance Band
  'banded pull-aparts': '1598971484544-577cfa90a1dc',
  'resistance band bicep curls': '1581009146145-b5ef050c2e1e',
  'banded face pulls': '1598971484544-577cfa90a1dc',
  'resistance band lateral raises': '1571019613454-1cb2f99b2d8b',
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

const DIVERSE_PHOTOS = [
  'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=600&auto=format&fit=crop', // Arms & Biceps
  'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?q=80&w=600&auto=format&fit=crop', // Shoulders & Delts
  'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=600&auto=format&fit=crop', // Squats & Legs
  'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?q=80&w=600&auto=format&fit=crop', // Chest & Pushups
  'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?q=80&w=600&auto=format&fit=crop', // Back & Rows
  'https://images.unsplash.com/photo-1574680096145-d05b474e2155?q=80&w=600&auto=format&fit=crop', // Bench & Weights
  'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=600&auto=format&fit=crop', // Core & Calisthenics
];

export const getExerciseImage = (title: string, index?: number): string => {
  // 1. Dynamic uploaded Cloudinary photo from backend / dataset studio
  const dynamic = getDynamicExerciseImage(title);
  if (dynamic) return dynamic;

  const t = title?.toLowerCase().trim() || '';
  const id = EXERCISE_IMAGES[t];
  
  if (id) {
    return `https://images.unsplash.com/photo-${id}?q=80&w=600&auto=format&fit=crop`;
  }
  
  // Specific keyword logic
  if (t.includes('lateral') || t.includes('raise') || t.includes('delt')) {
    return 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('shoulder') || t.includes('press') || t.includes('overhead')) {
    return 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('curl') || t.includes('bicep')) {
    return 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('tricep') || t.includes('extension')) {
    return 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('push-up') || t.includes('dip') || t.includes('chest')) {
    return 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('row') || t.includes('pull') || t.includes('deadlift') || t.includes('back')) {
    return 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('squat')) {
    return 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('lunge') || t.includes('glute') || t.includes('leg') || t.includes('quad')) {
    return 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('plank') || t.includes('crunch') || t.includes('core') || t.includes('ab')) {
    return 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('jump') || t.includes('cardio') || t.includes('hiit')) {
    return 'https://images.unsplash.com/photo-1552674605-152f90786815?q=80&w=600&auto=format&fit=crop';
  }
  
  if (typeof index === 'number') {
    return DIVERSE_PHOTOS[index % DIVERSE_PHOTOS.length];
  }

  return 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=600&auto=format&fit=crop';
};

export const getWorkoutImage = (title: string, index?: number): string => {
  const t = title.toLowerCase();
  
  if (t.includes('shoulder') || t.includes('delt') || t.includes('lateral')) {
    return 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('upper body') || t.includes('arm') || t.includes('bicep') || t.includes('curl')) {
    return 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('squat')) {
    return 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('lower body') || t.includes('leg') || t.includes('quad')) {
    return 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('chest') || t.includes('push') || t.includes('blitz')) {
    return 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('back') || t.includes('pull') || t.includes('row')) {
    return 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('hiit') || t.includes('burn') || t.includes('cardio')) {
    return 'https://images.unsplash.com/photo-1552674605-152f90786815?q=80&w=600&auto=format&fit=crop';
  }
  if (t.includes('core') || t.includes('abs') || t.includes('shred')) {
    return 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=600&auto=format&fit=crop';
  }
  
  if (typeof index === 'number') {
    return DIVERSE_PHOTOS[index % DIVERSE_PHOTOS.length];
  }

  // Hash-like deterministic diversity based on title characters
  const charSum = t.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return DIVERSE_PHOTOS[charSum % DIVERSE_PHOTOS.length];
};
