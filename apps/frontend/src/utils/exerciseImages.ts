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
  'dumbbell bicep curls': '1581009146145-b5ef050c2e1e',
  'lateral raises': '1571019613454-1cb2f99b2d8b',
  'dumbbell lateral raises': '1571019613454-1cb2f99b2d8b',
  'dumbbell shoulder press': '1571019613454-1cb2f99b2d8b',
  'shoulder press': '1571019613454-1cb2f99b2d8b',
  'overhead shoulder press': '1571019613454-1cb2f99b2d8b',
  'tricep extensions': '1581009146145-b5ef050c2e1e',
  'triceps extensions': '1581009146145-b5ef050c2e1e',
  'dumbbell rows': '1541534741688-6078c6bfb5c5',
  'goblet squats': '1534438327276-14e5300c3a48',
  'dumbbell lunges': '1583454110551-21f2fa2afe61',
  'bulgarian split squats': '1583454110551-21f2fa2afe61',

  // Barbell
  'barbell bench press': '1574680096145-d05b474e2155',
  'barbell overhead press': '1571019613454-1cb2f99b2d8b',
  'barbell bent-over row': '1541534741688-6078c6bfb5c5',
  'barbell back squat': '1534438327276-14e5300c3a48',
  'barbell back squats': '1534438327276-14e5300c3a48',
  'squats': '1534438327276-14e5300c3a48',
  'barbell deadlift': '1541534741688-6078c6bfb5c5',
  'barbell romanian deadlift': '1541534741688-6078c6bfb5c5',

  // Resistance Band
  'banded pull-aparts': '1598971484544-577cfa90a1dc',
  'resistance band bicep curls': '1581009146145-b5ef050c2e1e',
  'banded face pulls': '1598971484544-577cfa90a1dc',
  'resistance band lateral raises': '1571019613454-1cb2f99b2d8b',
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
  if (t.includes('squat') || t.includes('lunge') || t.includes('glute') || t.includes('leg') || t.includes('quad')) {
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
  if (t.includes('lower body') || t.includes('leg') || t.includes('squat') || t.includes('quad')) {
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
