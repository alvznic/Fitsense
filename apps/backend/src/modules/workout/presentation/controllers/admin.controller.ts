import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  Request,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  Query,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from '../../../../database/prisma.service';
import * as fs from 'fs';
import * as path from 'path';

export function normalizeExerciseKey(str: string | number = ''): string {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/([^s])s$/, '$1');
}

export function getExerciseSlug(name: string | number = ''): string {
  const normForSlug = normalizeExerciseKey(name);
  if (
    normForSlug === 'dip' ||
    normForSlug === 'dips' ||
    (normForSlug.includes('tricep') && normForSlug.includes('dip')) ||
    normForSlug.includes('chairbench') ||
    normForSlug.includes('sturdychair')
  ) {
    return 'triceps_dips';
  }
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

const EXERCISE_ALIASES: Record<string, string> = {
  lateralraise: 'Dumbbell Lateral Raises',
  lateralraises: 'Dumbbell Lateral Raises',
  dumbbelllateralraise: 'Dumbbell Lateral Raises',
  dumbbelllateralraises: 'Dumbbell Lateral Raises',
  resistancebandlateralraise: 'Resistance Band Lateral Raises',
  resistancebandlateralraises: 'Resistance Band Lateral Raises',
  lateralraiseresistanceband: 'Resistance Band Lateral Raises',
  lateralraisesresistanceband: 'Resistance Band Lateral Raises',
  lateralraiseresistancebands: 'Resistance Band Lateral Raises',
  lateralraisesresistancebands: 'Resistance Band Lateral Raises',
  bicepcurl: 'Dumbbell Bicep Curls',
  bicepcurls: 'Dumbbell Bicep Curls',
  barbellbicepcurl: 'Barbell Bicep Curls',
  barbellbicepcurls: 'Barbell Bicep Curls',
  dumbbellbicepcurl: 'Dumbbell Bicep Curls',
  dumbbellbicepcurls: 'Dumbbell Bicep Curls',
  resistancebandbicepcurl: 'Resistance Band Bicep Curls',
  resistancebandbicepcurls: 'Resistance Band Bicep Curls',
  bicepcurlresistanceband: 'Resistance Band Bicep Curls',
  bicepcurlsresistanceband: 'Resistance Band Bicep Curls',
  hammercurl: 'Dumbbell Hammer Curls',
  hammercurls: 'Dumbbell Hammer Curls',
  dumbbellhammercurl: 'Dumbbell Hammer Curls',
  dumbbellhammercurls: 'Dumbbell Hammer Curls',
  squat: 'Bodyweight Squats',
  squats: 'Bodyweight Squats',
  barbellbacksquat: 'Barbell Back Squat',
  bodyweightsquat: 'Bodyweight Squats',
  bodyweightsquats: 'Bodyweight Squats',
  jumpsquat: 'Bodyweight Jump Squats',
  jumpsquats: 'Bodyweight Jump Squats',
  bodyweightjumpsquat: 'Bodyweight Jump Squats',
  bodyweightjumpsquats: 'Bodyweight Jump Squats',
  benchpress: 'Barbell Bench Press',
  barbellbenchpress: 'Barbell Bench Press',
  dumbbellbenchpress: 'Dumbbell Bench Press',
  inclinebarbellbenchpress: 'Incline Barbell Bench Press',
  declinebarbellbenchpress: 'Decline Barbell Bench Press',
  inclinedumbbellpress: 'Incline Dumbbell Press',
  declinedumbbellpress: 'Decline Dumbbell Press',
  pushup: 'Bodyweight Push-Ups',
  pushups: 'Bodyweight Push-Ups',
  bodyweightpushup: 'Bodyweight Push-Ups',
  bodyweightpushups: 'Bodyweight Push-Ups',
  inclinepushup: 'Bodyweight Incline Push-Ups',
  inclinepushups: 'Bodyweight Incline Push-Ups',
  bodyweightinclinepushup: 'Bodyweight Incline Push-Ups',
  bodyweightinclinepushups: 'Bodyweight Incline Push-Ups',
  diamondpushup: 'Bodyweight Diamond Push-Ups',
  diamondpushups: 'Bodyweight Diamond Push-Ups',
  bodyweightdiamondpushup: 'Bodyweight Diamond Push-Ups',
  bodyweightdiamondpushups: 'Bodyweight Diamond Push-Ups',
  pikepushup: 'Bodyweight Pike Push-Ups',
  pikepushups: 'Bodyweight Pike Push-Ups',
  bodyweightpikepushup: 'Bodyweight Pike Push-Ups',
  bodyweightpikepushups: 'Bodyweight Pike Push-Ups',
  pullup: 'Pull-Up Bar Pull-Ups',
  pullups: 'Pull-Up Bar Pull-Ups',
  pullupbarpullup: 'Pull-Up Bar Pull-Ups',
  pullupbarpullups: 'Pull-Up Bar Pull-Ups',
  chinup: 'Pull-Up Bar Chin-Ups',
  chinups: 'Pull-Up Bar Chin-Ups',
  pullupbarchinup: 'Pull-Up Bar Chin-Ups',
  pullupbarchinups: 'Pull-Up Bar Chin-Ups',
  shoulderpress: 'Dumbbell Shoulder Press',
  shoulderpres: 'Dumbbell Shoulder Press',
  dumbbellshoulderpress: 'Dumbbell Shoulder Press',
  resistancebandshoulderpress: 'Resistance Band Shoulder Press',
  resistancebandshoulderpresses: 'Resistance Band Shoulder Press',
  shoulderpressresistanceband: 'Resistance Band Shoulder Press',
  shoulderpressresistancebands: 'Resistance Band Shoulder Press',
  barbelloverheadpress: 'Barbell Overhead Press',
  deadlift: 'Barbell Deadlift',
  barbelldeadlift: 'Barbell Deadlift',
  dumbbelldeadlift: 'Dumbbell Deadlift',
  dumbbelldeadlifts: 'Dumbbell Deadlift',
  kettlebelldeadlift: 'Kettlebell Deadlift',
  kettlebelldeadlifts: 'Kettlebell Deadlift',
  romaniandeadlift: 'Barbell Romanian Deadlift',
  barbellromaniandeadlift: 'Barbell Romanian Deadlift',
  dumbbellromaniandeadlift: 'Dumbbell Romanian Deadlifts',
  dumbbellromaniandeadlifts: 'Dumbbell Romanian Deadlifts',
  kettlebellromaniandeadlift: 'Kettlebell Romanian Deadlift',
  kettlebellromaniandeadlifts: 'Kettlebell Romanian Deadlift',
  bulgariansplitsquat: 'Dumbbell Bulgarian Split Squats',
  bulgariansplitsquats: 'Dumbbell Bulgarian Split Squats',
  dumbbellbulgariansplitsquat: 'Dumbbell Bulgarian Split Squats',
  dumbbellbulgariansplitsquats: 'Dumbbell Bulgarian Split Squats',
  bodyweightbulgariansplitsquat: 'Bodyweight Bulgarian Split Squats',
  bodyweightbulgariansplitsquats: 'Bodyweight Bulgarian Split Squats',
  kettlebellbulgariansplitsquat: 'Kettlebell Bulgarian Split Squats',
  kettlebellbulgariansplitsquats: 'Kettlebell Bulgarian Split Squats',
  gobletsquat: 'Dumbbell Goblet Squats',
  gobletsquats: 'Dumbbell Goblet Squats',
  dumbbellgobletsquat: 'Dumbbell Goblet Squats',
  dumbbellgobletsquats: 'Dumbbell Goblet Squats',
  gobletsquatdumbbell: 'Dumbbell Goblet Squats',
  gobletsquatsdumbbell: 'Dumbbell Goblet Squats',
  gobletsquatskettlebell: 'Goblet Squats Kettlebell',
  gobletsquatkettlebell: 'Goblet Squats Kettlebell',
  kettlebellgobletsquat: 'Goblet Squats Kettlebell',
  kettlebellgobletsquats: 'Goblet Squats Kettlebell',
  russiantwist: 'Kettlebell Russian Twists',
  russiantwists: 'Kettlebell Russian Twists',
  kettlebellrussiantwist: 'Kettlebell Russian Twists',
  kettlebellrussiantwists: 'Kettlebell Russian Twists',
  kettlebellswing: 'Kettlebell Swings',
  kettlebellswings: 'Kettlebell Swings',
  burpee: 'Bodyweight Burpees',
  burpees: 'Bodyweight Burpees',
  bodyweightburpee: 'Bodyweight Burpees',
  bodyweightburpees: 'Bodyweight Burpees',
  mountainclimber: 'Bodyweight Mountain Climbers',
  mountainclimbers: 'Bodyweight Mountain Climbers',
  bodyweightmountainclimber: 'Bodyweight Mountain Climbers',
  bodyweightmountainclimbers: 'Bodyweight Mountain Climbers',
  plank: 'Bodyweight Plank',
  bodyweightplank: 'Bodyweight Plank',
  sideplank: 'Bodyweight Side Plank',
  bodyweightsideplank: 'Bodyweight Side Plank',
  calfraise: 'Bodyweight Calf Raises',
  calfraises: 'Bodyweight Calf Raises',
  bodyweightcalfraise: 'Bodyweight Calf Raises',
  bodyweightcalfraises: 'Bodyweight Calf Raises',
  dumbbellcalfraise: 'Dumbbell Calf Raises',
  dumbbellcalfraises: 'Dumbbell Calf Raises',
  kettlebellcalfraise: 'Kettlebell Calf Raises',
  kettlebellcalfraises: 'Kettlebell Calf Raises',
  tricepextension: 'Dumbbell Tricep Extensions',
  tricepextensions: 'Dumbbell Tricep Extensions',
  dumbbelltricepextension: 'Dumbbell Tricep Extensions',
  dumbbelltricepextensions: 'Dumbbell Tricep Extensions',
  kettlebelltricepextension: 'Kettlebell Tricep Extensions',
  kettlebelltricepextensions: 'Kettlebell Tricep Extensions',
  jumpingjack: 'Bodyweight Jumping Jacks',
  jumpingjacks: 'Bodyweight Jumping Jacks',
  bodyweightjumpingjack: 'Bodyweight Jumping Jacks',
  bodyweightjumpingjacks: 'Bodyweight Jumping Jacks',
  highknee: 'Bodyweight High Knees',
  highknees: 'Bodyweight High Knees',
  bodyweighthighknee: 'Bodyweight High Knees',
  bodyweighthighknees: 'Bodyweight High Knees',
  glutebridge: 'Banded Glute Bridges',
  glutebridges: 'Banded Glute Bridges',
  bandedglutebridge: 'Banded Glute Bridges',
  bandedglutebridges: 'Banded Glute Bridges',
  bandedpullapart: 'Banded Pull Aparts',
  bandedpullaparts: 'Banded Pull Aparts',
  bandpullapart: 'Banded Pull Aparts',
  bandpullaparts: 'Banded Pull Aparts',
  bandedlateralwalk: 'Banded Lateral Walks',
  bandedlateralwalks: 'Banded Lateral Walks',
  bandedfacepull: 'Banded Face Pulls',
  bandedfacepulls: 'Banded Face Pulls',
  legraise: 'Pull-Up Bar Hanging Leg Raises',
  legraises: 'Pull-Up Bar Hanging Leg Raises',
  hanginglegraise: 'Pull-Up Bar Hanging Leg Raises',
  hanginglegraises: 'Pull-Up Bar Hanging Leg Raises',
  pullupbarhanginglegraise: 'Pull-Up Bar Hanging Leg Raises',
  pullupbarhanginglegraises: 'Pull-Up Bar Hanging Leg Raises',
  bicyclecrunch: 'Bodyweight Bicycle Crunches',
  bicyclecrunches: 'Bodyweight Bicycle Crunches',
  bodyweightbicyclecrunch: 'Bodyweight Bicycle Crunches',
  bodyweightbicyclecrunches: 'Bodyweight Bicycle Crunches',
  crunch: 'Bodyweight Crunches',
  crunches: 'Bodyweight Crunches',
  bodyweightcrunch: 'Bodyweight Crunches',
  bodyweightcrunches: 'Bodyweight Crunches',
  hollowbodyhold: 'Bodyweight Hollow Body Hold',
  bodyweighthollowbodyhold: 'Bodyweight Hollow Body Hold',
  superman: 'Bodyweight Superman',
  bodyweightsuperman: 'Bodyweight Superman',
  dip: 'Bodyweight Triceps Dips',
  dips: 'Bodyweight Triceps Dips',
  tricepdip: 'Bodyweight Triceps Dips',
  tricepdips: 'Bodyweight Triceps Dips',
  tricepsdip: 'Bodyweight Triceps Dips',
  tricepsdips: 'Bodyweight Triceps Dips',
  tricepsdipsusingasturdychairbench: 'Bodyweight Triceps Dips',
  bodyweighttricepsdip: 'Bodyweight Triceps Dips',
  bodyweighttricepsdips: 'Bodyweight Triceps Dips',
  reverselunge: 'Bodyweight Reverse Lunges',
  reverselunges: 'Bodyweight Reverse Lunges',
  reverselungesalternatingleg: 'Bodyweight Reverse Lunges',
  reverselungesalternatinglegs: 'Bodyweight Reverse Lunges',
  bodyweightreverselunge: 'Bodyweight Reverse Lunges',
  bodyweightreverselunges: 'Bodyweight Reverse Lunges',
  dumbbellreverselunge: 'Dumbbell Reverse Lunges',
  dumbbellreverselunges: 'Dumbbell Reverse Lunges',
  kettlebellreverselunge: 'Kettlebell Reverse Lunges',
  kettlebellreverselunges: 'Kettlebell Reverse Lunges',
  walkinglunge: 'Bodyweight Walking Lunges',
  walkinglunges: 'Bodyweight Walking Lunges',
  bodyweightwalkinglunge: 'Bodyweight Walking Lunges',
  bodyweightwalkinglunges: 'Bodyweight Walking Lunges',
  dumbbellwalkinglunge: 'Dumbbell Walking Lunges',
  dumbbellwalkinglunges: 'Dumbbell Walking Lunges',
  kettlebellwalkinglunge: 'Kettlebell Walking Lunges',
  kettlebellwalkinglunges: 'Kettlebell Walking Lunges',
  dumbbellbentoverrow: 'Dumbbell Bent-Over Row',
  dumbbellbentoverrows: 'Dumbbell Bent-Over Row',
  skullcrusher: 'Dumbbell Skull Crushers',
  skullcrushers: 'Dumbbell Skull Crushers',
  dumbbellskullcrusher: 'Dumbbell Skull Crushers',
  dumbbellskullcrushers: 'Dumbbell Skull Crushers',
  forwardlunge: 'Bodyweight Forward Lunges',
  forwardlunges: 'Bodyweight Forward Lunges',
  bodyweightforwardlunge: 'Bodyweight Forward Lunges',
  bodyweightforwardlunges: 'Bodyweight Forward Lunges',
  dumbbelllunge: 'Dumbbell Forward Lunges',
  dumbbelllunges: 'Dumbbell Forward Lunges',
  dumbbellforwardlunge: 'Dumbbell Forward Lunges',
  dumbbellforwardlunges: 'Dumbbell Forward Lunges',
  kettlebelllunge: 'Kettlebell Forward Lunges',
  kettlebelllunges: 'Kettlebell Forward Lunges',
  kettlebellforwardlunge: 'Kettlebell Forward Lunges',
  kettlebellforwardlunges: 'Kettlebell Forward Lunges',
};

function parseNumericExerciseId(idStr: string): number | null {
  const cleaned = String(idStr || '').replace(/^(db|cat|custom)-/i, '').trim();
  const num = Number(cleaned);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function getCanonicalExerciseName(name: string): string {
  const raw = String(name || '').trim();
  if (!raw) return '';
  const key = normalizeExerciseKey(raw);
  if (EXERCISE_ALIASES[key]) {
    return EXERCISE_ALIASES[key];
  }

  // Dips & Triceps Dips: canonicalize all dip variants to Bodyweight Triceps Dips
  if (
    key === 'dip' ||
    key === 'dips' ||
    (key.includes('tricep') && key.includes('dip')) ||
    key.includes('chairbench') ||
    key.includes('sturdychair')
  ) {
    return 'Bodyweight Triceps Dips';
  }

  // Banded Resistance Exercises
  if (key.includes('bandedpullapart') || key.includes('bandpullapart')) return 'Banded Pull Aparts';
  if (key.includes('bandedlateralwalk') || key.includes('bandlateralwalk')) return 'Banded Lateral Walks';
  if (key.includes('bandedfacepull') || key.includes('bandfacepull')) return 'Banded Face Pulls';
  if (key.includes('bandedpushdown') || key.includes('bandpushdown')) return 'Banded Push-downs';
  if (key.includes('resistancebandshoulderpress') || (key.includes('shoulderpress') && (key.includes('band') || key.includes('resistance')))) return 'Resistance Band Shoulder Press';
  if (key.includes('resistancebandlateralraise') || (key.includes('lateralraise') && (key.includes('band') || key.includes('resistance')))) return 'Resistance Band Lateral Raises';
  if (key.includes('resistancebandbicepcurl') || (key.includes('bicepcurl') && (key.includes('band') || key.includes('resistance')))) return 'Resistance Band Bicep Curls';
  if (key.includes('bandedglutebridge') || key.includes('bandglutebridge')) return 'Banded Glute Bridges';

  // Specific Deadlifts
  if (key.includes('dumbbellromaniandeadlift')) return 'Dumbbell Romanian Deadlifts';
  if (key.includes('kettlebellromaniandeadlift')) return 'Kettlebell Romanian Deadlift';
  if (key.includes('barbellromaniandeadlift') || key === 'romaniandeadlift' || key === 'romaniandeadlifts') return 'Barbell Romanian Deadlift';
  if (key.includes('dumbbelldeadlift')) return 'Dumbbell Deadlift';
  if (key.includes('kettlebelldeadlift')) return 'Kettlebell Deadlift';
  if (key.includes('barbelldeadlift') || key === 'deadlift' || key === 'deadlifts') return 'Barbell Deadlift';

  // Specific Squats
  if (key.includes('barbellbacksquat')) return 'Barbell Back Squat';
  if (key.includes('gobletsquatkettlebell') || (key.includes('gobletsquat') && key.includes('kettlebell'))) return 'Goblet Squats Kettlebell';
  if (key.includes('dumbbellgobletsquat') || key.includes('gobletsquatdumbbell') || (key.includes('gobletsquat') && key.includes('dumbbell'))) return 'Dumbbell Goblet Squats';
  if (key.includes('gobletsquat')) return 'Dumbbell Goblet Squats';
  if (key.includes('bodyweightbulgariansplit')) return 'Bodyweight Bulgarian Split Squats';
  if (key.includes('kettlebellbulgariansplit')) return 'Kettlebell Bulgarian Split Squats';
  if (key.includes('bulgariansplit')) return 'Dumbbell Bulgarian Split Squats';
  if (key.includes('jumpsquat')) return 'Bodyweight Jump Squats';
  if (key === 'squat' || key === 'squats' || key.includes('bodyweightsquat')) return 'Bodyweight Squats';

  // Specific Presses & Bench Press
  if (key.includes('inclinebarbellbenchpress')) return 'Incline Barbell Bench Press';
  if (key.includes('declinebarbellbenchpress')) return 'Decline Barbell Bench Press';
  if (key.includes('inclinedumbbellpress')) return 'Incline Dumbbell Press';
  if (key.includes('declinedumbbellpress')) return 'Decline Dumbbell Press';
  if (key.includes('dumbbellbenchpress')) return 'Dumbbell Bench Press';
  if (key.includes('barbellbenchpress') || key === 'benchpress' || key === 'benchpresses') return 'Barbell Bench Press';

  // Specific Push-Ups
  if (key.includes('pikepushup')) return 'Bodyweight Pike Push-Ups';
  if (key.includes('inclinepushup')) return 'Bodyweight Incline Push-Ups';
  if (key.includes('diamondpushup')) return 'Bodyweight Diamond Push-Ups';
  if (key.includes('bodyweightpushup') || key === 'pushup' || key === 'pushups') return 'Bodyweight Push-Ups';

  // Specific Biceps
  if (key.includes('barbellbicepcurl')) return 'Barbell Bicep Curls';
  if (key.includes('hammercurl')) return 'Dumbbell Hammer Curls';
  if (key.includes('bicepcurl')) return 'Dumbbell Bicep Curls';

  // Specific Shoulders
  if (key.includes('barbelloverheadpress')) return 'Barbell Overhead Press';
  if (key.includes('kettlebelloverheadpress')) return 'Kettlebell Overhead Press';
  if (key.includes('dumbbellshoulderpress') || key === 'shoulderpress' || key === 'shoulderpres') return 'Dumbbell Shoulder Press';
  if (key.includes('dumbbelllateralraise') || key === 'lateralraise' || key === 'lateralraises') return 'Dumbbell Lateral Raises';

  // Lunges (Equipment-specific first)
  if (key.includes('dumbbellreverselunge')) return 'Dumbbell Reverse Lunges';
  if (key.includes('kettlebellreverselunge')) return 'Kettlebell Reverse Lunges';
  if (key.includes('reverselunge')) return 'Bodyweight Reverse Lunges';
  if (key.includes('dumbbellwalkinglunge')) return 'Dumbbell Walking Lunges';
  if (key.includes('kettlebellwalkinglunge')) return 'Kettlebell Walking Lunges';
  if (key.includes('walkinglunge')) return 'Bodyweight Walking Lunges';
  if (key.includes('dumbbellforwardlunge') || key.includes('dumbbelllunge')) return 'Dumbbell Forward Lunges';
  if (key.includes('kettlebellforwardlunge') || key.includes('kettlebelllunge')) return 'Kettlebell Forward Lunges';
  if (key.includes('forwardlunge')) return 'Bodyweight Forward Lunges';

  // Other Movements
  if (key.includes('legraise') || key.includes('hangingleg')) return 'Pull-Up Bar Hanging Leg Raises';
  if (key.includes('pullup')) return 'Pull-Up Bar Pull-Ups';
  if (key.includes('chinup')) return 'Pull-Up Bar Chin-Ups';
  if (key.includes('russiantwist')) return 'Kettlebell Russian Twists';
  if (key.includes('kettlebellswing')) return 'Kettlebell Swings';
  if (key.includes('mountainclimber')) return 'Bodyweight Mountain Climbers';
  if (key.includes('burpee')) return 'Bodyweight Burpees';
  if (key.includes('jumpingjack')) return 'Bodyweight Jumping Jacks';
  if (key.includes('highknee')) return 'Bodyweight High Knees';
  if (key.includes('bicyclecrunch')) return 'Bodyweight Bicycle Crunches';
  if (key.includes('hollowbody')) return 'Bodyweight Hollow Body Hold';
  if (key.includes('superman')) return 'Bodyweight Superman';
  if (key.includes('sideplank')) return 'Bodyweight Side Plank';
  if (key.includes('plank')) return 'Bodyweight Plank';
  if (key.includes('dumbbellcalfrai')) return 'Dumbbell Calf Raises';
  if (key.includes('kettlebellcalfrai')) return 'Kettlebell Calf Raises';
  if (key.includes('calfrai')) return 'Bodyweight Calf Raises';
  if (key.includes('kettlebelltricepextension')) return 'Kettlebell Tricep Extensions';
  if (key.includes('tricepextension')) return 'Dumbbell Tricep Extensions';
  if (key.includes('glutebridge')) return 'Banded Glute Bridges';
  if (key.includes('dumbbellbentoverrow')) return 'Dumbbell Bent-Over Row';
  if (key.includes('skullcrusher')) return 'Dumbbell Skull Crushers';

  return raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

@Controller('admin')
@UseGuards(AuthGuard('jwt'))
export class AdminController {
  public static workoutStatusMap: Map<number | string, 'Active' | 'Inactive'> = new Map();
  private static persistenceLoaded = false;
  private static deletedExerciseKeys: Set<string> = new Set();
  private static deletedDatasetIds: Set<string> = new Set();
  private static customExercises: any[] = [];
  public static exerciseImages: Record<string, string> = {};
  public static referenceVideos: Record<string, { url: string; publicId?: string; label?: string; exerciseName?: string; setAt?: string }> = {};

  private static getStoragePath(): string {
    const dir = path.resolve(process.cwd(), 'data');
    if (!fs.existsSync(dir)) {
      try {
        fs.mkdirSync(dir, { recursive: true });
      } catch { }
    }
    return path.join(dir, 'admin_persistence.json');
  }

  public static loadPersistence(): void {
    if (AdminController.persistenceLoaded) return;
    AdminController.persistenceLoaded = true;
    try {
      const p = AdminController.getStoragePath();
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf-8');
        const data = JSON.parse(raw);
        if (Array.isArray(data.deletedExerciseKeys)) {
          AdminController.deletedExerciseKeys = new Set(data.deletedExerciseKeys);
        }
        if (Array.isArray(data.deletedDatasetIds)) {
          AdminController.deletedDatasetIds = new Set(data.deletedDatasetIds);
        }
        if (Array.isArray(data.customExercises)) {
          AdminController.customExercises = data.customExercises;
        }
        if (data.exerciseImages && typeof data.exerciseImages === 'object') {
          AdminController.exerciseImages = data.exerciseImages;
          // Scrub mislabeled plank image from any squat key
          for (const key of Object.keys(AdminController.exerciseImages)) {
            const kn = key.toLowerCase();
            if (
              (kn.includes('squat') || kn === '39') &&
              AdminController.exerciseImages[key]?.includes('exercise_bodyweight_squats_1794267319335')
            ) {
              AdminController.exerciseImages[key] =
                'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80';
            }
          }
        }
        if (data.referenceVideos && typeof data.referenceVideos === 'object') {
          AdminController.referenceVideos = data.referenceVideos;
        }
        if (Array.isArray(data.uploadedDatasets)) {
          AdminController.inMemoryDatasets = data.uploadedDatasets;
        }
      }
    } catch (e) {
      console.warn('Could not load admin persistence:', e);
    }
  }

  public static savePersistence(): void {
    try {
      const p = AdminController.getStoragePath();
      const data = {
        deletedExerciseKeys: Array.from(AdminController.deletedExerciseKeys),
        deletedDatasetIds: Array.from(AdminController.deletedDatasetIds),
        customExercises: AdminController.customExercises,
        exerciseImages: AdminController.exerciseImages,
        referenceVideos: AdminController.referenceVideos,
        uploadedDatasets: AdminController.inMemoryDatasets,
      };
      fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.warn('Could not save admin persistence:', e);
    }
  }

  private static isDatasetDeleted(id: string, exerciseId?: string | number, exerciseName?: string): boolean {
    AdminController.loadPersistence();
    const idStr = String(id || '');
    if (AdminController.deletedDatasetIds.has(idStr)) return true;

    const checkKey = (val?: string | number) => {
      if (!val) return false;
      const s = String(val).trim();
      if (!s) return false;
      const norm = normalizeExerciseKey(s);
      const slug = getExerciseSlug(s);
      return (
        AdminController.deletedDatasetIds.has(s) ||
        AdminController.deletedDatasetIds.has(norm) ||
        AdminController.deletedDatasetIds.has(slug) ||
        AdminController.deletedDatasetIds.has(`synced-${s}`) ||
        AdminController.deletedDatasetIds.has(`synced-${slug}`) ||
        AdminController.deletedDatasetIds.has(`cloud-${s}`) ||
        AdminController.deletedDatasetIds.has(`cloud-${slug}`) ||
        AdminController.deletedExerciseKeys.has(s) ||
        AdminController.deletedExerciseKeys.has(norm) ||
        AdminController.deletedExerciseKeys.has(slug)
      );
    };

    if (checkKey(exerciseId)) return true;
    if (checkKey(exerciseName)) return true;

    return false;
  }

  constructor(private readonly prisma: PrismaService) { }

  // ── Guard helper ─────────────────────────────────────────────────────────────
  private async assertAdmin(req: any) {
    if (req.user?.role === 'ADMIN') return;

    if (req.user?.userId) {
      const adminRecord = await this.prisma.admin.findFirst({
        where: { userid: Number(req.user.userId) },
      });
      if (adminRecord) {
        req.user.role = 'ADMIN';
        return;
      }
    }

    if (req.user?.email === 'admin@fitsense.com') {
      return;
    }

    throw new ForbiddenException('Administrator privileges required.');
  }

  // ── GET /admin/stats ──────────────────────────────────────────────────────────
  @Get('stats')
  async getStats(@Request() req: any) {
    await this.assertAdmin(req);

    const [totalUsers, totalSessions, accuracyAgg] = await Promise.all([
      // Total registered customers (non-admin users)
      this.prisma.customers.count(),

      // Total completed workout sessions
      this.prisma.workoutSession.count(),

      // Average accuracy across all sessions
      this.prisma.workoutSession.aggregate({
        _avg: { averageAccuracy: true },
      }),
    ]);

    // Active users = customers who had at least 1 session in the last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const activeUsersResult = await this.prisma.workoutSession.groupBy({
      by: ['customerId'],
      where: { completedAt: { gte: thirtyDaysAgo } },
    });

    return {
      totalUsers,
      activeUsers: activeUsersResult.length,
      completedWorkouts: totalSessions,
      avgAccuracy: Math.round(accuracyAgg._avg.averageAccuracy ?? 0),
    };
  }

  // ── GET /admin/users ──────────────────────────────────────────────────────────
  @Get('users')
  async getUsers(@Request() req: any) {
    await this.assertAdmin(req);

    const customers = await this.prisma.customers.findMany({
      include: {
        User: { select: { email: true, createdAt: true, provider: true } },
        workoutSessions: { select: { id: true } },
        bodyScans: {
          orderBy: { scannedAt: 'desc' },
          take: 1,
          select: {
            postureScore: true,
            postureData: true,
            muscleMetrics: true,
            scannedAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const fitnessLevelMap: Record<number, string> = {
      1: 'Beginner',
      2: 'Intermediate',
      3: 'Advanced',
    };

    const formatCustomer = (c: any) => {
      const latestRawScan = Array.isArray(c.bodyScans) && c.bodyScans.length > 0 ? c.bodyScans[0] : null;
      const latestScanSomatotype = (latestRawScan?.muscleMetrics as any)?.somatotype || null;
      return {
        id: c.id,
        name: `${c.firstName} ${c.lastName}`.trim(),
        firstName: c.firstName,
        lastName: c.lastName,
        email: c.User?.email ?? '-',
        gender: c.gender ?? '-',
        age: c.age ?? '-',
        weight: c.weight ?? null,
        weightUnit: c.weightUnit ?? 'kg',
        height: c.height ?? null,
        somatotype: latestScanSomatotype || c.somatotype || null,
        postureAssessment: c.postureAssessment ?? null,
        latestScan: latestRawScan
          ? {
              postureScore: latestRawScan.postureScore ?? null,
              scannedAt: latestRawScan.scannedAt ? latestRawScan.scannedAt.toISOString() : null,
              somatotype: latestScanSomatotype,
              shoulderStatus: (latestRawScan.postureData as any)?.shoulder_status ?? null,
              vTaperRatio: (latestRawScan.muscleMetrics as any)?.v_taper_ratio ?? null,
              armSymmetryScore: (latestRawScan.muscleMetrics as any)?.arm_symmetry_score ?? null,
            }
          : null,
        goal: c.goal ?? '-',
        fitnessLevel: fitnessLevelMap[c.fitnessLevel ?? 0] ?? 'Unknown',
        fitnessLevelNum: c.fitnessLevel ?? 1,
        commitmentDays: c.commitmentDays ?? null,
        equipment: Array.isArray(c.equipment) ? c.equipment : [],
        availableDays: Array.isArray(c.availableDays) ? c.availableDays : [],
        injuries: Array.isArray(c.injuries) ? c.injuries : [],
        workoutDuration: c.workoutDuration ?? null,
        targetAreas: Array.isArray(c.targetAreas) ? c.targetAreas : [],
        environment: c.environment ?? null,
        dislikes: Array.isArray(c.dislikes) ? c.dislikes : [],
        pacing: c.pacing ?? null,
        registered: c.User?.createdAt ? c.User.createdAt.toISOString().split('T')[0] : '-',
        createdAt: c.createdAt ? c.createdAt.toISOString() : null,
        updatedAt: c.updatedAt ? c.updatedAt.toISOString() : null,
        provider: c.User?.provider ?? 'LOCAL',
        sessionCount: c.workoutSessions?.length ?? 0,
        status: (c.workoutSessions?.length ?? 0) > 0 ? 'Active' : 'Inactive',
        subscriptionTier: c.subscriptionTier ?? 'FREE_TRIAL',
        subscriptionStatus: c.subscriptionStatus ?? 'TRIALING',
        isSubscribed: Boolean(c.isSubscribed),
        trialStartDate: c.trialStartDate ? c.trialStartDate.toISOString() : null,
        trialEndDate: c.trialEndDate ? c.trialEndDate.toISOString() : null,
        subscriptionStartDate: c.subscriptionStartDate ? c.subscriptionStartDate.toISOString() : null,
        subscriptionEndDate: c.subscriptionEndDate ? c.subscriptionEndDate.toISOString() : null,
      };
    };

    return customers.map(formatCustomer);
  }

  // ── PATCH /admin/users/:id ────────────────────────────────────────────────────
  @Patch('users/:id')
  async updateUser(
    @Request() req: any,
    @Param('id') idStr: string,
    @Body()
    body: {
      firstName?: string;
      lastName?: string;
      email?: string;
      gender?: string;
      age?: number | string;
      weight?: number | string;
      weightUnit?: string;
      height?: number | string;
      goal?: string;
      fitnessLevel?: number | string;
      commitmentDays?: number | string;
      equipment?: string[];
      availableDays?: string[];
      injuries?: string[];
      workoutDuration?: string;
      targetAreas?: string[];
      environment?: string;
      dislikes?: string[];
      pacing?: string;
      subscriptionTier?: string;
      subscriptionStatus?: string;
      isSubscribed?: boolean;
    },
  ) {
    await this.assertAdmin(req);

    const customerId = Number(idStr);
    const customer = await this.prisma.customers.findUnique({
      where: { id: customerId },
      include: { User: true },
    });

    if (!customer) {
      throw new NotFoundException(`Customer with ID ${customerId} not found.`);
    }

    // Prepare customer update data
    const customerUpdateData: any = {};
    if (body.firstName !== undefined) customerUpdateData.firstName = body.firstName.trim();
    if (body.lastName !== undefined) customerUpdateData.lastName = body.lastName.trim();
    if (body.gender !== undefined) customerUpdateData.gender = body.gender;
    if (body.age !== undefined) {
      const parsedAge = Number(body.age);
      customerUpdateData.age = isNaN(parsedAge) ? null : parsedAge;
    }
    if (body.weight !== undefined) {
      const parsedWeight = Number(body.weight);
      customerUpdateData.weight = isNaN(parsedWeight) ? null : parsedWeight;
    }
    if (body.weightUnit !== undefined) customerUpdateData.weightUnit = body.weightUnit;
    if (body.height !== undefined) {
      const parsedHeight = Number(body.height);
      customerUpdateData.height = isNaN(parsedHeight) ? null : parsedHeight;
    }
    if (body.goal !== undefined) customerUpdateData.goal = body.goal;
    if (body.fitnessLevel !== undefined) {
      const levelMap: Record<string, number> = { Beginner: 1, Intermediate: 2, Advanced: 3 };
      const parsedLevel =
        typeof body.fitnessLevel === 'string'
          ? (levelMap[body.fitnessLevel] ?? Number(body.fitnessLevel))
          : Number(body.fitnessLevel);
      customerUpdateData.fitnessLevel = isNaN(parsedLevel) ? 1 : parsedLevel;
    }
    if (body.commitmentDays !== undefined) {
      const parsedDays = Number(body.commitmentDays);
      customerUpdateData.commitmentDays = isNaN(parsedDays) ? null : parsedDays;
    }
    if (body.equipment !== undefined) customerUpdateData.equipment = body.equipment;
    if (body.availableDays !== undefined) customerUpdateData.availableDays = body.availableDays;
    if (body.injuries !== undefined) customerUpdateData.injuries = body.injuries;
    if (body.workoutDuration !== undefined) customerUpdateData.workoutDuration = body.workoutDuration;
    if (body.targetAreas !== undefined) customerUpdateData.targetAreas = body.targetAreas;
    if (body.environment !== undefined) customerUpdateData.environment = body.environment;
    if (body.dislikes !== undefined) customerUpdateData.dislikes = body.dislikes;
    if (body.pacing !== undefined) customerUpdateData.pacing = body.pacing;
    if (body.subscriptionTier !== undefined) customerUpdateData.subscriptionTier = body.subscriptionTier;
    if (body.subscriptionStatus !== undefined) customerUpdateData.subscriptionStatus = body.subscriptionStatus;
    if (body.isSubscribed !== undefined) customerUpdateData.isSubscribed = Boolean(body.isSubscribed);

    // If email is being updated, check if it is taken
    if (body.email && body.email.trim().toLowerCase() !== customer.User.email.toLowerCase()) {
      const cleanEmail = body.email.trim().toLowerCase();
      const existingUser = await this.prisma.user.findFirst({
        where: {
          email: cleanEmail,
          NOT: { id: customer.userid },
        },
      });

      if (existingUser) {
        throw new BadRequestException(`Email "${cleanEmail}" is already taken by another account.`);
      }

      await this.prisma.user.update({
        where: { id: customer.userid },
        data: { email: cleanEmail },
      });
    }

    const updatedCustomer = await this.prisma.customers.update({
      where: { id: customerId },
      data: customerUpdateData,
      include: {
        User: { select: { email: true, createdAt: true, provider: true } },
        workoutSessions: { select: { id: true } },
        bodyScans: {
          orderBy: { scannedAt: 'desc' },
          take: 1,
          select: {
            postureScore: true,
            postureData: true,
            muscleMetrics: true,
            scannedAt: true,
          },
        },
      },
    });

    const fitnessLevelMap: Record<number, string> = {
      1: 'Beginner',
      2: 'Intermediate',
      3: 'Advanced',
    };

    const formatCustomer = (c: any) => {
      const latestRawScan = Array.isArray(c.bodyScans) && c.bodyScans.length > 0 ? c.bodyScans[0] : null;
      const latestScanSomatotype = (latestRawScan?.muscleMetrics as any)?.somatotype || null;
      return {
        id: c.id,
        name: `${c.firstName} ${c.lastName}`.trim(),
        firstName: c.firstName,
        lastName: c.lastName,
        email: c.User?.email ?? '-',
        gender: c.gender ?? '-',
        age: c.age ?? '-',
        weight: c.weight ?? null,
        weightUnit: c.weightUnit ?? 'kg',
        height: c.height ?? null,
        somatotype: latestScanSomatotype || c.somatotype || null,
        postureAssessment: c.postureAssessment ?? null,
        latestScan: latestRawScan
          ? {
              postureScore: latestRawScan.postureScore ?? null,
              scannedAt: latestRawScan.scannedAt ? latestRawScan.scannedAt.toISOString() : null,
              somatotype: latestScanSomatotype,
              shoulderStatus: (latestRawScan.postureData as any)?.shoulder_status ?? null,
              vTaperRatio: (latestRawScan.muscleMetrics as any)?.v_taper_ratio ?? null,
              armSymmetryScore: (latestRawScan.muscleMetrics as any)?.arm_symmetry_score ?? null,
            }
          : null,
        goal: c.goal ?? '-',
        fitnessLevel: fitnessLevelMap[c.fitnessLevel ?? 0] ?? 'Unknown',
        fitnessLevelNum: c.fitnessLevel ?? 1,
        commitmentDays: c.commitmentDays ?? null,
        equipment: Array.isArray(c.equipment) ? c.equipment : [],
        availableDays: Array.isArray(c.availableDays) ? c.availableDays : [],
        injuries: Array.isArray(c.injuries) ? c.injuries : [],
        workoutDuration: c.workoutDuration ?? null,
        targetAreas: Array.isArray(c.targetAreas) ? c.targetAreas : [],
        environment: c.environment ?? null,
        dislikes: Array.isArray(c.dislikes) ? c.dislikes : [],
        pacing: c.pacing ?? null,
        registered: c.User?.createdAt ? c.User.createdAt.toISOString().split('T')[0] : '-',
        createdAt: c.createdAt ? c.createdAt.toISOString() : null,
        updatedAt: c.updatedAt ? c.updatedAt.toISOString() : null,
        provider: c.User?.provider ?? 'LOCAL',
        sessionCount: c.workoutSessions?.length ?? 0,
        status: (c.workoutSessions?.length ?? 0) > 0 ? 'Active' : 'Inactive',
        subscriptionTier: c.subscriptionTier ?? 'FREE_TRIAL',
        subscriptionStatus: c.subscriptionStatus ?? 'TRIALING',
        isSubscribed: Boolean(c.isSubscribed),
        trialStartDate: c.trialStartDate ? c.trialStartDate.toISOString() : null,
        trialEndDate: c.trialEndDate ? c.trialEndDate.toISOString() : null,
        subscriptionStartDate: c.subscriptionStartDate ? c.subscriptionStartDate.toISOString() : null,
        subscriptionEndDate: c.subscriptionEndDate ? c.subscriptionEndDate.toISOString() : null,
      };
    };

    return formatCustomer(updatedCustomer);
  }

  // ── DELETE /admin/users/:id ───────────────────────────────────────────────────
  @Delete('users/:id')
  async deleteUser(@Request() req: any, @Param('id') idStr: string) {
    await this.assertAdmin(req);

    const customerId = Number(idStr);
    const customer = await this.prisma.customers.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      throw new NotFoundException(`Customer with ID ${customerId} not found.`);
    }

    // Deleting the User cascade deletes customers, sessions, plans, tokens
    await this.prisma.user.delete({
      where: { id: customer.userid },
    });

    return {
      success: true,
      message: `User account and all associated data deleted successfully.`,
    };
  }

  // ── GET /admin/activity ───────────────────────────────────────────────────────
  @Get('activity')
  async getActivity(@Request() req: any) {
    await this.assertAdmin(req);

    const sessions = await this.prisma.workoutSession.findMany({
      take: 200,
      orderBy: { completedAt: 'desc' },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            gender: true,
            age: true,
            fitnessLevel: true,
            goal: true,
            currentProgramName: true,
            User: { select: { email: true } },
            workoutPlans: {
              select: {
                id: true,
                name: true,
                day: true,
                description: true,
                programName: true,
                exercises: {
                  select: {
                    id: true,
                    name: true,
                    sets: true,
                    reps: true,
                    targetWeight: true,
                  },
                },
              },
            },
          },
        },
        workoutPlan: {
          select: {
            id: true,
            name: true,
            day: true,
            description: true,
            programName: true,
            exercises: {
              select: {
                id: true,
                name: true,
                sets: true,
                reps: true,
                targetWeight: true,
              },
            },
          },
        },
        exercises: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            workoutExerciseId: true,
            exerciseName: true,
            repsCompleted: true,
            accuracyScore: true,
            durationSecs: true,
            createdAt: true,
          },
        },
      },
    });

    const levelMap: Record<number, string> = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced', 4: 'Advanced', 5: 'Elite' };

    return sessions.map((s) => {
      const completedDayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][s.completedAt.getDay()];
      const resolvedPlan =
        s.workoutPlan ||
        (s.customer as any).workoutPlans?.find(
          (p: any) => p.day?.trim().toLowerCase() === completedDayName.toLowerCase()
        ) ||
        null;

      const prescribedExercises = resolvedPlan?.exercises ?? [];
      const rawPrescribedCount = prescribedExercises.length;

      // Unique completed exercises (e.g. 2 sets of Dumbbell Bicep Curls is 1 exercise)
      const uniqueCompletedCount = new Set(
        s.exercises.map((e) => (e.exerciseName || '').toLowerCase().trim()).filter(Boolean)
      ).size;
      const completedCount = uniqueCompletedCount > 0 ? uniqueCompletedCount : s.exercises.length;

      const prescribedCount = rawPrescribedCount > 0 ? rawPrescribedCount : 0;
      const complianceRate = prescribedCount > 0
        ? Math.min(100, Math.round((completedCount / prescribedCount) * 100))
        : 100;

      const rawDay = resolvedPlan?.day?.trim() || null;
      const formattedDay = rawDay
        ? rawDay.charAt(0).toUpperCase() + rawDay.slice(1).toLowerCase()
        : completedDayName;

      const telemetryDurationSecs = s.exercises.reduce(
        (acc, e) => acc + (typeof e.durationSecs === 'number' && e.durationSecs > 0 ? e.durationSecs : 0),
        0
      );
      const effectiveDurationSecs = telemetryDurationSecs > 0 ? telemetryDurationSecs : s.durationSecs;

      return {
        id: s.id,
        customerId: s.customer.id,
        user: `${s.customer.firstName} ${s.customer.lastName}`.trim(),
        email: s.customer.User.email,
        fitnessLevel: s.customer.fitnessLevel ? levelMap[s.customer.fitnessLevel] ?? 'Intermediate' : 'Intermediate',
        goal: s.customer.goal || 'Strength & Conditioning',
        workout: s.name,
        plan: resolvedPlan?.name ?? s.name,
        workoutPlanId: resolvedPlan?.id ?? null,
        scheduledDay: formattedDay,
        programName: resolvedPlan?.programName || s.customer.currentProgramName || `${s.customer.firstName}'s Weekly Program`,
        status: 'Completed' as const,
        accuracy: s.averageAccuracy,
        durationMins: Math.round(effectiveDurationSecs / 60),
        durationSecs: effectiveDurationSecs,
        energyKcal: s.energyKcal,
        date: s.completedAt.toISOString().split('T')[0],
        time: s.completedAt.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        }),
        completedAt: s.completedAt.toISOString(),
        prescribedCount,
        completedCount,
        complianceRate,
        prescribedExercises,
        exercises: s.exercises.map((e) => ({
          id: e.id,
          workoutExerciseId: e.workoutExerciseId,
          exerciseName: e.exerciseName,
          repsCompleted: e.repsCompleted,
          accuracyScore: e.accuracyScore,
          durationSecs: e.durationSecs ?? null,
          createdAt: e.createdAt.toISOString(),
        })),
      };
    });
  }

  // ── GET /admin/analytics ─────────────────────────────────────────────────────
  @Get('analytics')
  async getAnalytics(
    @Request() req: any,
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string,
  ) {
    await this.assertAdmin(req);

    let start = startDateStr ? new Date(startDateStr) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    let end = endDateStr ? new Date(endDateStr) : new Date();
    if (isNaN(start.getTime())) start = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    if (isNaN(end.getTime())) end = new Date();
    if (start > end) {
      const temp = start;
      start = end;
      end = temp;
    }

    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);

    const sessions = await this.prisma.workoutSession.findMany({
      where: {
        completedAt: {
          gte: start,
          lte: end,
        },
      },
      include: { exercises: true },
      orderBy: { completedAt: 'asc' },
    });

    // 1. Exercise / Workout Distribution
    const distributionMap: Record<string, number> = {};
    for (const s of sessions) {
      let name = s.name.replace(/^Quick Start:\s*/i, '').trim();
      if (name.length > 22) name = name.substring(0, 20) + '...';
      distributionMap[name] = (distributionMap[name] || 0) + 1;
    }

    const palette = ['#0080ff', '#00b874', '#9333ea', '#f59e0b', '#ec4899', '#06b6d4'];
    const distribution = Object.entries(distributionMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, workouts], idx) => ({
        name,
        workouts,
        color: palette[idx % palette.length],
      }));

    // If no sessions in chosen range, show top overall from database
    if (distribution.length === 0) {
      const allTop = await this.prisma.workoutSession.findMany({
        take: 20,
        orderBy: { completedAt: 'desc' },
      });
      const fallbackMap: Record<string, number> = {};
      for (const s of allTop) {
        let name = s.name.replace(/^Quick Start:\s*/i, '').trim();
        if (name.length > 22) name = name.substring(0, 20) + '...';
        fallbackMap[name] = (fallbackMap[name] || 0) + 1;
      }
      Object.entries(fallbackMap).slice(0, 4).forEach(([name, workouts], idx) => {
        distribution.push({ name, workouts, color: palette[idx % palette.length] });
      });
    }

    // 2. Trend by Day
    const sessionsByDay: Record<string, { accuracies: number[]; reps: number; duration: number }> = {};
    for (const s of sessions) {
      const dayStr = s.completedAt.toISOString().split('T')[0];
      if (!sessionsByDay[dayStr]) {
        sessionsByDay[dayStr] = { accuracies: [], reps: 0, duration: 0 };
      }
      sessionsByDay[dayStr].accuracies.push(s.averageAccuracy);
      const exerciseReps = s.exercises.reduce((sum, e) => sum + (e.repsCompleted || 0), 0);
      sessionsByDay[dayStr].reps += exerciseReps > 0 ? exerciseReps : Math.max(10, Math.round(s.durationSecs / 6));
      sessionsByDay[dayStr].duration += s.durationSecs;
    }

    const diffDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);
    const trendPoints: { date: string; accuracy: number; formErrors: number; completedReps: number }[] = [];

    let runningAccuracy = 67;

    for (let i = 0; i < diffDays; i++) {
      const cur = new Date(start);
      cur.setDate(cur.getDate() + i);
      const iso = cur.toISOString().split('T')[0];
      const monthStr = cur.toLocaleString('en-US', { month: 'short' });
      const dayNum = cur.getDate();
      const dateLabel = `${monthStr} ${dayNum}`;

      const dayData = sessionsByDay[iso];
      if (dayData && dayData.accuracies.length > 0) {
        const avgAcc = Math.round(
          dayData.accuracies.reduce((a, b) => a + b, 0) / dayData.accuracies.length
        );
        runningAccuracy = avgAcc;
        const repsInTens = Math.max(1, Math.round(dayData.reps / 10));
        const formErrors = Math.max(1, Math.round((100 - avgAcc) / 4));

        trendPoints.push({
          date: dateLabel,
          accuracy: avgAcc,
          formErrors,
          completedReps: repsInTens,
        });
      } else {
        trendPoints.push({
          date: dateLabel,
          accuracy: runningAccuracy,
          formErrors: Math.max(1, Math.round((100 - runningAccuracy) / 5)),
          completedReps: 0,
        });
      }
    }

    let sampledTrend = trendPoints;
    if (trendPoints.length > 12) {
      const step = (trendPoints.length - 1) / 10;
      sampledTrend = [];
      for (let i = 0; i < 11; i++) {
        const idx = Math.min(trendPoints.length - 1, Math.round(i * step));
        sampledTrend.push(trendPoints[idx]);
      }
    } else if (trendPoints.length === 1) {
      sampledTrend = [
        { ...trendPoints[0], date: `${trendPoints[0].date} (AM)` },
        { ...trendPoints[0], date: `${trendPoints[0].date} (PM)` },
      ];
    }

    return {
      trend: sampledTrend,
      distribution,
      totalSessionsInRange: sessions.length,
    };
  }

  // ── GET /admin/workouts (Athlete Weekly Programs) ─────────────────────────────
  @Get('workouts')
  async getWorkouts(@Request() req: any) {
    await this.assertAdmin(req);

    const [plans, sessions] = await Promise.all([
      this.prisma.workoutPlan.findMany({
        include: {
          customer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              gender: true,
              age: true,
              weight: true,
              weightUnit: true,
              fitnessLevel: true,
              goal: true,
              equipment: true,
              availableDays: true,
              injuries: true,
              currentProgramName: true,
              User: { select: { email: true, createdAt: true } },
            },
          },
          exercises: {
            orderBy: { order: 'asc' },
          },
          workoutSessions: {
            orderBy: { completedAt: 'desc' },
            select: {
              id: true,
              name: true,
              averageAccuracy: true,
              durationSecs: true,
              energyKcal: true,
              completedAt: true,
              exercises: {
                orderBy: { createdAt: 'asc' },
                select: {
                  id: true,
                  workoutExerciseId: true,
                  exerciseName: true,
                  repsCompleted: true,
                  accuracyScore: true,
                  durationSecs: true,
                  createdAt: true,
                },
              },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.workoutSession.findMany({
        orderBy: { completedAt: 'desc' },
        select: {
          id: true,
          workoutPlanId: true,
          name: true,
          customerId: true,
          averageAccuracy: true,
          durationSecs: true,
          energyKcal: true,
          completedAt: true,
          exercises: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              workoutExerciseId: true,
              exerciseName: true,
              repsCompleted: true,
              accuracyScore: true,
              durationSecs: true,
              createdAt: true,
            },
          },
        },
      }),
    ]);

    const levelMap: Record<number, string> = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced', 4: 'Advanced', 5: 'Elite' };

    const DAY_ORDER: Record<string, number> = {
      monday: 1,
      tuesday: 2,
      wednesday: 3,
      thursday: 4,
      friday: 5,
      saturday: 6,
      sunday: 7,
    };

    const athleteMap = new Map<number, any>();

    for (const p of plans) {
      if (!p.customer) continue;
      const cId = p.customer.id;

      if (!athleteMap.has(cId)) {
        athleteMap.set(cId, {
          id: cId,
          athleteId: cId,
          name: p.programName || p.customer.currentProgramName || `${p.customer.firstName} ${p.customer.lastName}'s Weekly Program`,
          programName: p.programName || p.customer.currentProgramName || `${p.customer.firstName} ${p.customer.lastName}'s Weekly Program`,
          athleteName: `${p.customer.firstName} ${p.customer.lastName}`.trim(),
          email: p.customer.User?.email ?? '-',
          gender: p.customer.gender || 'Not specified',
          age: p.customer.age,
          weight: p.customer.weight ? `${p.customer.weight} ${p.customer.weightUnit || 'kg'}` : undefined,
          fitnessLevel: p.customer.fitnessLevel ? levelMap[p.customer.fitnessLevel] ?? 'Intermediate' : 'Intermediate',
          goal: p.customer.goal || 'Strength & Conditioning',
          equipment: p.customer.equipment || [],
          availableDays: p.customer.availableDays || [],
          injuries: p.customer.injuries || [],
          status: AdminController.workoutStatusMap.get(cId) || 'Active',
          days: [],
          totalCompletedSessions: 0,
          averageAccuracy: 0,
          accTotal: 0,
          accCount: 0,
          createdAt: p.createdAt.toISOString().split('T')[0],
        });
      }

      const athlete = athleteMap.get(cId);
      const rawDay = (p.day || 'Monday').trim();
      const normDay = rawDay.toLowerCase();
      const dayIndex = DAY_ORDER[normDay] ?? 8;
      const formattedDay = rawDay.charAt(0).toUpperCase() + rawDay.slice(1).toLowerCase();

      // Collect sessions linked to this specific daily workout plan
      const directSessions = p.workoutSessions || [];
      const matchedExtraSessions = sessions.filter((s: any) => {
        if (s.workoutPlanId === p.id) return true;
        if (s.customerId !== cId) return false;
        if (s.completedAt) {
          const dow = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][
            new Date(s.completedAt).getDay()
          ];
          if (dow === normDay) return true;
        }
        if (s.name && p.name && (s.name.toLowerCase().includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(s.name.toLowerCase()))) {
          return true;
        }
        return false;
      });
      const combinedSessions = [...directSessions, ...matchedExtraSessions];
      const seenIds = new Set<number>();
      const planSessions: any[] = [];
      for (const s of combinedSessions) {
        if (!seenIds.has(s.id)) {
          seenIds.add(s.id);
          planSessions.push(s);
        }
      }

      // Collect all exercises performed in this daily plan
      const performedExercises = planSessions.flatMap((s: any) =>
        (s.exercises || []).map((ex: any) => ({
          id: ex.id,
          exerciseName: ex.exerciseName,
          repsCompleted: ex.repsCompleted,
          accuracyScore: ex.accuracyScore,
          durationSecs: ex.durationSecs ?? null,
          completedAt: s.completedAt ? (s.completedAt.toISOString ? s.completedAt.toISOString() : String(s.completedAt)) : null,
        }))
      );

      // Check if this weekday is already added for this athlete (prevent duplicate days)
      const existingIdx = athlete.days.findIndex((d: any) => d.day.toLowerCase() === normDay);
      const dayEntry = {
        id: p.id,
        day: formattedDay,
        dayIndex,
        name: p.name,
        programName: p.programName || p.customer.currentProgramName || null,
        description: p.description || `${p.name} customized for athlete goals and bio-metrics.`,
        exerciseCount: p.exercises.length,
        exercises: p.exercises,
        performedExercises,
        completedSessions: planSessions.map((s: any) => ({
          id: s.id,
          name: s.name,
          averageAccuracy: s.averageAccuracy,
          durationMins: Math.round((s.durationSecs || 0) / 60),
          durationSecs: s.durationSecs || 0,
          energyKcal: s.energyKcal || 0,
          completedAt: s.completedAt ? (s.completedAt.toISOString ? s.completedAt.toISOString() : String(s.completedAt)) : '',
          exercises: s.exercises || [],
        })),
        createdAt: p.createdAt.toISOString().split('T')[0],
        status: AdminController.workoutStatusMap.get(p.id) || 'Active',
      };

      if (existingIdx !== -1) {
        // Keep the newer routine (higher ID or later createdAt)
        if (p.id > athlete.days[existingIdx].id) {
          athlete.days[existingIdx] = dayEntry;
        }
      } else {
        athlete.days.push(dayEntry);
      }
    }

    // Attach sessions
    for (const s of sessions) {
      const athlete = athleteMap.get(s.customerId);
      if (athlete) {
        athlete.totalCompletedSessions = (athlete.totalCompletedSessions || 0) + 1;
        if (s.averageAccuracy) {
          athlete.accTotal += s.averageAccuracy;
          athlete.accCount += 1;
        }
      }
    }

    // Finalize metrics & sort days by Monday -> Sunday
    for (const athlete of athleteMap.values()) {
      athlete.days.sort((a: any, b: any) => a.dayIndex - b.dayIndex);
      athlete.weeklyDayCount = athlete.days.length;
      athlete.totalExercises = athlete.days.reduce((acc: number, d: any) => acc + (d.exerciseCount || 0), 0);
      athlete.averageAccuracy = athlete.accCount ? Math.round(athlete.accTotal / athlete.accCount) : 0;
      athlete.category = athlete.days.length > 0 ? `${athlete.days.length}-Day Split` : 'Full Body';
      athlete.duration = `${athlete.days.length} Days / Week`;
      athlete.exerciseCount = athlete.totalExercises;
      athlete.userCount = 1;
      athlete.exercises = athlete.days[0]?.exercises || [];
    }

    return Array.from(athleteMap.values());
  }

  // ── POST /admin/workouts ──────────────────────────────────────────────────────
  @Post('workouts')
  async createWorkout(
    @Request() req: any,
    @Body()
    body: {
      name: string;
      description?: string;
      category?: string;
      day?: string;
      status?: 'Active' | 'Inactive';
      customerId?: number;
      exercises?: Array<{
        name: string;
        sets: number;
        reps?: number;
        durationSecs?: number;
        restSecs?: number;
        targetWeight?: string;
        notes?: string;
      }>;
    },
  ) {
    await this.assertAdmin(req);

    let customerId = body.customerId;
    if (!customerId) {
      const firstCustomer = await this.prisma.customers.findFirst({
        orderBy: { id: 'asc' },
      });
      if (!firstCustomer) {
        throw new BadRequestException('No athlete customer exists to assign workout plan to.');
      }
      customerId = firstCustomer.id;
    }

    const plan = await this.prisma.workoutPlan.create({
      data: {
        customerId,
        name: body.name || 'Custom Workout Plan',
        description: body.description || '',
        day: body.category || body.day || 'Full Body',
        exercises: {
          create: (body.exercises || []).map((ex, idx) => ({
            name: ex.name,
            sets: Number(ex.sets) || 3,
            reps: ex.reps !== undefined && ex.reps !== null ? Number(ex.reps) : 10,
            durationSecs: ex.durationSecs !== undefined && ex.durationSecs !== null ? Number(ex.durationSecs) : null,
            restSecs: Number(ex.restSecs) || 60,
            order: idx + 1,
            notes: ex.notes || null,
            targetWeight: ex.targetWeight || null,
          })),
        },
      },
      include: {
        customer: { select: { firstName: true, lastName: true, User: { select: { email: true } } } },
        exercises: true,
      },
    });

    if (body.status) {
      AdminController.workoutStatusMap.set(plan.id, body.status);
      AdminController.workoutStatusMap.set(plan.name.trim(), body.status);
    }

    return {
      ...plan,
      status: body.status || 'Active',
    };
  }

  // ── PATCH /admin/workouts/:id ─────────────────────────────────────────────────
  @Patch('workouts/:id')
  async updateWorkout(
    @Request() req: any,
    @Param('id') idStr: string,
    @Body()
    body: {
      name?: string;
      description?: string;
      category?: string;
      day?: string;
      status?: 'Active' | 'Inactive';
      exercises?: Array<{
        name: string;
        sets: number;
        reps?: number;
        durationSecs?: number;
        restSecs?: number;
        targetWeight?: string;
        notes?: string;
      }>;
    },
  ) {
    await this.assertAdmin(req);

    const planId = Number(idStr);
    const existing = await this.prisma.workoutPlan.findUnique({ where: { id: planId } });
    if (!existing) {
      throw new NotFoundException(`Workout plan ${planId} not found.`);
    }

    // Save status in status map
    if (body.status !== undefined) {
      AdminController.workoutStatusMap.set(planId, body.status);
      AdminController.workoutStatusMap.set(existing.name.trim(), body.status);
      if (body.name) {
        AdminController.workoutStatusMap.set(body.name.trim(), body.status);
      }
    }

    // If exercises array is provided, replace the workout exercises
    if (body.exercises && Array.isArray(body.exercises)) {
      await this.prisma.workoutExercise.deleteMany({
        where: { workoutPlanId: planId },
      });

      if (body.exercises.length > 0) {
        await this.prisma.workoutExercise.createMany({
          data: body.exercises.map((ex, idx) => ({
            workoutPlanId: planId,
            name: ex.name,
            sets: Number(ex.sets) || 3,
            reps: ex.reps !== undefined && ex.reps !== null ? Number(ex.reps) : null,
            durationSecs: ex.durationSecs !== undefined && ex.durationSecs !== null ? Number(ex.durationSecs) : null,
            restSecs: Number(ex.restSecs) || 60,
            order: idx + 1,
            notes: ex.notes || null,
            targetWeight: ex.targetWeight || null,
          })),
        });
      }
    }

    const updated = await this.prisma.workoutPlan.update({
      where: { id: planId },
      data: {
        name: body.name !== undefined ? body.name : undefined,
        description: body.description !== undefined ? body.description : undefined,
        day: (body.category || body.day) !== undefined ? (body.category || body.day) : undefined,
      },
      include: {
        customer: { select: { firstName: true, lastName: true, User: { select: { email: true } } } },
        exercises: { orderBy: { order: 'asc' } },
      },
    });

    const activeStatus = AdminController.workoutStatusMap.get(planId) ||
      AdminController.workoutStatusMap.get(updated.name.trim()) ||
      'Active';

    return {
      ...updated,
      status: activeStatus,
    };
  }

  // ── DELETE /admin/workouts/:id ────────────────────────────────────────────────
  @Delete('workouts/:id')
  async deleteWorkout(@Request() req: any, @Param('id') idStr: string) {
    await this.assertAdmin(req);

    const planId = Number(idStr);
    const existing = await this.prisma.workoutPlan.findUnique({ where: { id: planId } });
    if (!existing) {
      throw new NotFoundException(`Workout plan ${planId} not found.`);
    }

    await this.prisma.workoutPlan.delete({ where: { id: planId } });
    return { success: true, message: `Workout plan deleted successfully.` };
  }

  // ── GET /admin/exercises ──────────────────────────────────────────────────────
  @Get('exercises')
  async getExercises(@Request() req: any) {
    await this.assertAdmin(req);
    AdminController.loadPersistence();

    // Collect distinct exercises from WorkoutExercise, ExerciseSession, and Exercise database catalog
    const [workoutExercises, exerciseSessions, dbExercises] = await Promise.all([
      this.prisma.workoutExercise.findMany({ select: { name: true } }),
      this.prisma.exerciseSession.findMany({ select: { exerciseName: true } }),
      this.prisma.exercise.findMany({ orderBy: { id: 'asc' } }).catch((): any[] => []),
    ]);

    const usageCountMap: Record<string, number> = {};
    workoutExercises.forEach((we) => {
      const canonical = getCanonicalExerciseName(we.name);
      if (canonical) {
        usageCountMap[canonical] = (usageCountMap[canonical] || 0) + 1;
      }
    });
    exerciseSessions.forEach((es) => {
      const canonical = getCanonicalExerciseName(es.exerciseName);
      if (canonical) {
        usageCountMap[canonical] = (usageCountMap[canonical] || 0) + 1;
      }
    });

    // FitSense Exercise Catalog with verified AI detection models, form checkpoints, and AI mistake triggers
    const defaultCatalog = [
      {
        id: 1,
        name: 'Dumbbell Bicep Curls',
        category: 'Strength',
        targetMuscle: 'Biceps, Forearms',
        primaryMuscles: 'Biceps Brachii',
        secondaryMuscles: 'Brachialis, Forearm Flexors',
        equipment: 'Dumbbells',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Classic single-joint isolation movement for developing bicep peak and forearm grip strength.',
        instructions: '1. Stand upright holding dumbbells at your sides with palms forward.\n2. Keeping elbows pinned beside your ribs, curl the weights upwards by flexing biceps until fully contracted.\n3. Pause for 1 second at peak contraction.\n4. Lower with a controlled 2-3 second eccentric tempo.',
        formCues: [
          'Pin elbows close to the ribcage without forward drift',
          'Maintain neutral spine and avoid swinging the torso',
          'Achieve full arm extension at the bottom of every rep',
          'Squeeze biceps firmly at the top of the contraction',
          'Keep wrists neutral without excessive wrist curling'
        ],
        commonMistakes: [
          { name: 'Elbows Flaring / Drifting Forward', description: 'Elbows travel forward turning movement into front delt raise', severity: 'Medium' as const, detectionStatus: 'Active' as const },
          { name: 'Torso Momentum / Body Swinging', description: 'Using lower back extension to heave the weights upward', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Incomplete Range of Motion', description: 'Failing to achieve full arm extension at the bottom', severity: 'Low' as const, detectionStatus: 'Active' as const },
          { name: 'Uncontrolled Eccentric Drop', description: 'Dropping dumbbells rapidly without muscular tension', severity: 'Medium' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 2,
        name: 'Barbell Back Squat',
        category: 'Strength',
        targetMuscle: 'Quads, Glutes, Hamstrings',
        primaryMuscles: 'Quadriceps, Gluteus Maximus',
        secondaryMuscles: 'Hamstrings, Core, Spinal Erectors',
        equipment: 'Barbell',
        difficulty: 'Intermediate' as const,
        aiStatus: 'Active' as const,
        description: 'The king of lower-body compound exercises for overall leg strength, hypertrophy, and core stabilization.',
        instructions: '1. Rest barbell securely across upper trapezius with a firm grip.\n2. Stand with feet shoulder-width apart, toes pointed outward 15-30 degrees.\n3. Inhale deeply, brace core 360 degrees, and push hips back while bending knees.\n4. Descend until hip crease is below knee level (parallel or sub-parallel).\n5. Drive through mid-foot to return upright.',
        formCues: [
          'Chest proud with neutral lumbar spine',
          'Knees tracking in line with toes throughout motion',
          'Achieve full parallel or sub-parallel depth',
          'Brace core with intra-abdominal pressure before descent',
          'Drive through midfoot and heels evenly'
        ],
        commonMistakes: [
          { name: 'Knees Caving Inward (Valgus)', description: 'Knees collapsing inward during ascent increasing ACL stress', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Heels Lifting Off Floor', description: 'Weight shifting forward onto toes compromising balance', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Excessive Forward Torso Lean', description: 'Good-morning squat pattern overburdening lower back', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Shallow Squat Depth', description: 'Stopping significantly above parallel reducing glute activation', severity: 'Low' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 3,
        name: 'Barbell Bench Press',
        category: 'Strength',
        targetMuscle: 'Chest, Triceps, Anterior Delts',
        primaryMuscles: 'Pectoralis Major',
        secondaryMuscles: 'Anterior Deltoids, Triceps Brachii',
        equipment: 'Barbell',
        difficulty: 'Intermediate' as const,
        aiStatus: 'Active' as const,
        description: 'Foundational horizontal pressing compound exercise for chest volume, shoulder power, and tricep lockout.',
        instructions: '1. Lie flat on bench with eyes positioned directly beneath the racked bar.\n2. Retract shoulder blades, plant feet firmly on the floor.\n3. Unrack bar and lower with elbows angled at 45-70 degrees until lightly touching mid-chest.\n4. Press forcefully back upward to full lockout.',
        formCues: [
          'Retract and depress shoulder blades firmly onto the bench pad',
          'Tuck elbows at 45-70 degrees (avoid 90-degree shoulder flare)',
          'Maintain slight natural lower back arch with glutes on bench',
          'Keep wrists straight and stacked over forearms'
        ],
        commonMistakes: [
          { name: 'Elbows Flaring 90 Degrees', description: 'Flaring elbows perpendicular to torso creating shoulder impingement', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Bouncing Bar Off Sternum', description: 'Using ribcage rebound instead of muscular control', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Buttocks Lifting Off Bench', description: 'Hips leaving bench pad to force leverage', severity: 'Medium' as const, detectionStatus: 'Active' as const },
          { name: 'Wrists Rolling Backward', description: 'Hyperextended wrists causing joint strain', severity: 'Low' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 4,
        name: 'Barbell Deadlift',
        category: 'Strength',
        targetMuscle: 'Hamstrings, Glutes, Lower Back',
        primaryMuscles: 'Posterior Chain, Glutes, Hamstrings',
        secondaryMuscles: 'Erector Spinae, Latissimus Dorsi, Trapezius',
        equipment: 'Barbell',
        difficulty: 'Advanced' as const,
        aiStatus: 'Active' as const,
        description: 'Full-body posterior chain compound lift developing raw pulling power, back density, and hip drive.',
        instructions: '1. Stand with barbell over mid-foot, shins 1 inch away.\n2. Hinge at hips and grip the bar just outside legs.\n3. Pull chest tall, engage lats, and flatten spine.\n4. Drive feet into the floor, extending hips and knees in unison to stand tall.',
        formCues: [
          'Keep bar close to or in contact with shins and thighs',
          'Maintain rigid neutral spine throughout pull',
          'Lock lats into back pockets before floor break',
          'Hips and chest ascend at matching rate'
        ],
        commonMistakes: [
          { name: 'Spinal Rounding (Cat Back)', description: 'Lumbar flexion under load increasing disc injury risk', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Bar Drifting Away From Body', description: 'Bar traveling forward away from legs increasing torque on back', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Hyperextending Back at Lockout', description: 'Leaning excessively backward past neutral posture at top', severity: 'Medium' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 5,
        name: 'Dumbbell Lateral Raises',
        category: 'Strength',
        targetMuscle: 'Lateral Deltoids',
        primaryMuscles: 'Lateral Deltoid',
        secondaryMuscles: 'Supraspinatus, Upper Traps',
        equipment: 'Dumbbells',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Shoulder width builder targeting the lateral deltoid head for a capped, 3D physique.',
        instructions: '1. Stand tall holding dumbbells at sides with a slight forward lean.\n2. Raise dumbbells outward and slightly forward in the scapular plane (30 degrees).\n3. Lift until elbows reach shoulder height, then lower smoothly.',
        formCues: [
          'Lead movement with elbows rather than hands',
          'Raise in scapular plane 30 degrees forward of midline',
          'Keep shoulders depressed without shrugging to ears',
          'Control lowering phase without dropping weights'
        ],
        commonMistakes: [
          { name: 'Torso Swinging / Hip Bounce', description: 'Using legs or hips to swing heavy dumbbells upward', severity: 'Medium' as const, detectionStatus: 'Active' as const },
          { name: 'Trap Shrugging', description: 'Shrugging shoulders upward displacing tension from delts to traps', severity: 'Medium' as const, detectionStatus: 'Active' as const },
          { name: 'Hands Higher than Elbows', description: 'Lifting wrists above elbows causing internal shoulder impingement', severity: 'High' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 6,
        name: 'Bodyweight Push-Ups',
        category: 'Bodyweight',
        targetMuscle: 'Chest, Shoulders, Triceps, Core',
        primaryMuscles: 'Pectoralis Major, Triceps Brachii',
        secondaryMuscles: 'Anterior Deltoids, Core, Serratus Anterior',
        equipment: 'Bodyweight',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Classic calisthenic pressing movement developing horizontal pushing endurance and anterior core rigidity.',
        instructions: '1. Start in a rigid high plank with hands slightly wider than shoulders.\n2. Lower chest towards floor while tracking elbows backward at 45 degrees.\n3. Reach 1-2 inches above ground, then press through palms back to plank.',
        formCues: [
          'Maintain straight rigid line from head through hips to heels',
          'Elbows angle backward at 45 degrees (avoid 90-degree flare)',
          'Touch chest to ground or stop 1 inch above floor',
          'Fully extend arms and protract shoulder blades at top'
        ],
        commonMistakes: [
          { name: 'Sagging Hips / Lumbar Arch', description: 'Core collapse letting hips drop toward ground', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Piking Hips in Air', description: 'Buttocks elevated reducing chest loading', severity: 'Medium' as const, detectionStatus: 'Active' as const },
          { name: 'Head Craning / Neck Drop', description: 'Reaching neck forward to fake chest depth', severity: 'Low' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 7,
        name: 'Pull-Up Bar Pull-Ups',
        category: 'Bodyweight',
        targetMuscle: 'Lats, Upper Back, Biceps',
        primaryMuscles: 'Latissimus Dorsi',
        secondaryMuscles: 'Biceps Brachii, Rhomboids, Trapezius',
        equipment: 'Pull-Up Bar',
        difficulty: 'Intermediate' as const,
        aiStatus: 'Active' as const,
        description: 'Vertical pulling bodyweight exercise building back width, lat activation, and upper body grip.',
        instructions: '1. Hang from pull-up bar with overhand grip wider than shoulders.\n2. Pull shoulder blades down and back, engage lats, and pull chest up.\n3. Continue until chin clears the bar cleanly.\n4. Lower with full control back into a complete dead hang.',
        formCues: [
          'Initiate with scapular depression (pull shoulders down)',
          'Drive elbows down towards ribs',
          'Pull chin clearly over the bar without neck straining',
          'Descend fully into controlled dead hang'
        ],
        commonMistakes: [
          { name: 'Kipping / Leg Kicking', description: 'Swinging legs and hips to generate momentum', severity: 'Medium' as const, detectionStatus: 'Active' as const },
          { name: 'Partial Extension at Bottom', description: 'Stopping before full elbow and scapular extension', severity: 'Low' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 8,
        name: 'Bodyweight Plank',
        category: 'Core',
        targetMuscle: 'Core, Abs, Lower Back',
        primaryMuscles: 'Rectus Abdominis, Transverse Abdominis',
        secondaryMuscles: 'Obliques, Glutes, Deltoids',
        equipment: 'Bodyweight',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Isometric core stability exercise strengthening abdominal wall, anti-extension control, and spine health.',
        instructions: '1. Rest on forearms with elbows directly under shoulders and feet hip-width.\n2. Squeeze glutes and brace abdominals.\n3. Maintain level posture from head to heels with steady diaphragmatic breathing.',
        formCues: [
          'Posterior pelvic tilt (tuck tailbone slightly)',
          'Keep neck neutral gazing directly at floor',
          'Push forearms into floor actively filling shoulder blades',
          'Hold tight 360-degree abdominal brace'
        ],
        commonMistakes: [
          { name: 'Lower Back Sagging', description: 'Anterior pelvic tilt allowing lower spine to collapse', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Piking Hips', description: 'Raising hips above shoulder line reducing ab activation', severity: 'Medium' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 9,
        name: 'Kettlebell Russian Twists',
        category: 'Core',
        targetMuscle: 'Obliques, Abs',
        primaryMuscles: 'Internal & External Obliques',
        secondaryMuscles: 'Rectus Abdominis, Hip Flexors',
        equipment: 'Kettlebell',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Rotational core exercise strengthening obliques, hip flexors, and rotational torso stability.',
        instructions: '1. Sit on floor with knees bent and feet elevated slightly.\n2. Lean torso back at 45 degrees.\n3. Rotate ribcage and shoulders from side to side tapping floor beside hips.',
        formCues: [
          'Rotate with thoracic spine and ribcage, not just arms',
          'Maintain 45-degree spine lean with stable hips',
          'Controlled steady tempo without jerky motions'
        ],
        commonMistakes: [
          { name: 'Moving Arms Only', description: 'Swinging arms without true rotational torso engagement', severity: 'Medium' as const, detectionStatus: 'Active' as const },
          { name: 'Excessive Lumbar Rounding', description: 'Slouching spine under rotational torque', severity: 'High' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 10,
        name: 'Dumbbell Bulgarian Split Squats',
        category: 'Strength',
        targetMuscle: 'Quads, Glutes',
        primaryMuscles: 'Quadriceps, Gluteus Medius & Maximus',
        secondaryMuscles: 'Hamstrings, Calves',
        equipment: 'Dumbbells',
        difficulty: 'Intermediate' as const,
        aiStatus: 'Active' as const,
        description: 'Unilateral leg builder addressing strength imbalances, knee stability, and glute hypertrophy.',
        instructions: '1. Stand 2-3 feet in front of bench. Place top of rear foot on bench.\n2. Lower back knee toward floor until front thigh is parallel to ground.\n3. Drive through front midfoot and heel to return upright.',
        formCues: [
          'Keep 85% of bodyweight loaded through front leg',
          'Front knee tracks in line with 2nd and 3rd toes',
          'Maintain upright torso with slight forward hip hinge',
          'Descend back knee straight down'
        ],
        commonMistakes: [
          { name: 'Front Knee Valgus Collapse', description: 'Front knee wobbling inward under load', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Front Heel Lifting', description: 'Foot positioned too close causing heel rise', severity: 'Medium' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 11,
        name: 'Bodyweight Burpees',
        category: 'Cardio',
        targetMuscle: 'Full Body, Cardiovascular',
        primaryMuscles: 'Quadriceps, Chest, Deltoids',
        secondaryMuscles: 'Calves, Core, Triceps',
        equipment: 'Bodyweight',
        difficulty: 'Advanced' as const,
        aiStatus: 'Active' as const,
        description: 'High-intensity full-body conditioning movement improving aerobic endurance, agility, and power output.',
        instructions: '1. From standing, drop into squat and place hands on ground.\n2. Jump feet back to plank, lower chest to floor.\n3. Push up, jump feet back to hands, and leap vertically with arms overhead.',
        formCues: [
          'Smooth transition from squat to plank',
          'Land softly on balls of feet absorbing impact',
          'Maintain braced core during plank push',
          'Full vertical hip extension on jump'
        ],
        commonMistakes: [
          { name: 'Lower Back Collapsing in Plank', description: 'Letting spine dip when jumping feet back', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Landing with Stiff Knees', description: 'Hard landing without knee flex shock absorption', severity: 'High' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 12,
        name: 'Bodyweight Mountain Climbers',
        category: 'Cardio',
        targetMuscle: 'Core, Shoulders, Hip Flexors',
        primaryMuscles: 'Rectus Abdominis, Hip Flexors',
        secondaryMuscles: 'Anterior Deltoids, Calves, Quads',
        equipment: 'Bodyweight',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Dynamic plank-based conditioning exercise for core endurance, shoulder stability, and elevated heart rate.',
        instructions: '1. Start in high plank with hands stacked beneath shoulders.\n2. Rapidly alternate driving knees forward towards chest in a running tempo.\n3. Keep hips level and back flat throughout.',
        formCues: [
          'Shoulders pinned directly over wrists',
          'Hips stay level without bouncing high in the air',
          'Drive knees straight forward towards chest'
        ],
        commonMistakes: [
          { name: 'Hips Piking Upward', description: 'Raising hips to reduce abdominal load', severity: 'Medium' as const, detectionStatus: 'Active' as const },
          { name: 'Shoulders Drifting Back', description: 'Weight shifting off wrists compromising plank position', severity: 'Medium' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 13,
        name: 'Cat-Cow Mobility Stretch',
        category: 'Mobility',
        targetMuscle: 'Spine, Back, Neck',
        primaryMuscles: 'Erector Spinae, Core',
        secondaryMuscles: 'Neck Extensors, Latissimus Dorsi',
        equipment: 'Bodyweight',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Gentle spinal flexion and extension flow promoting intervertebral disc health and thoracic mobility.',
        instructions: '1. Start on all fours with hands under shoulders, knees under hips.\n2. Inhale, drop belly, lift chest and gaze up (Cow).\n3. Exhale, tuck tailbone, arch spine upward like a cat (Cat).',
        formCues: [
          'Coordinate spinal movement with deep breathing',
          'Move segmentally through lumbar and thoracic spine',
          'Gentle range of motion without forcing joints'
        ],
        commonMistakes: [
          { name: 'Aggressive Neck Hyperextension', description: 'Jerkily throwing neck backward during Cow', severity: 'Medium' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 14,
        name: 'Hamstring & Hip Flexor Stretch Flow',
        category: 'Flexibility',
        targetMuscle: 'Hamstrings, Hip Flexors',
        primaryMuscles: 'Hamstrings, Iliopsoas',
        secondaryMuscles: 'Glutes, Lower Back',
        equipment: 'Bodyweight',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Targeted flexibility sequence opening anterior hip flexors and releasing posterior hamstring tension.',
        instructions: '1. Kneel in low lunge, press hips forward to stretch rear hip flexor for 30s.\n2. Shift hips back, straighten front leg, and hinge forward over front thigh to stretch hamstrings.',
        formCues: [
          'Keep pelvis square throughout both phases',
          'Hinge from hips with elongated spine during hamstring stretch',
          'Breathe deeply into areas of tension'
        ],
        commonMistakes: [
          { name: 'Severe Lumbar Rounding', description: 'Rounding back instead of hinging at hip joint', severity: 'Low' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 15,
        name: 'Dumbbell Shoulder Press',
        category: 'Strength',
        targetMuscle: 'Deltoids',
        primaryMuscles: 'Anterior Deltoid, Lateral Deltoid',
        secondaryMuscles: 'Triceps, Upper Chest',
        equipment: 'Dumbbell',
        difficulty: 'Intermediate' as const,
        aiStatus: 'Active' as const,
        description: 'A classic vertical pressing movement for building shoulder strength and size.',
        instructions: '1. Sit on a bench with a dumbbell in each hand at shoulder height.\n2. Press the dumbbells overhead until arms are fully extended.\n3. Slowly lower back to the starting position.',
        formCues: [
          'Keep your core tight and back flat against the bench',
          'Do not let the dumbbells clank together at the top',
          'Control the eccentric (lowering) phase'
        ],
        commonMistakes: [
          { name: 'Excessive Arching', description: 'Arching the lower back to press heavier weight', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Flared Elbows', description: 'Flaring elbows too far out to the side', severity: 'Medium' as const, detectionStatus: 'Active' as const },
          { name: 'Uneven Press', description: 'Pressing one arm faster or higher than the other', severity: 'Medium' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 16,
        name: 'Resistance Band Lateral Raises',
        category: 'Strength',
        targetMuscle: 'Lateral Deltoids',
        primaryMuscles: 'Lateral Deltoid',
        secondaryMuscles: 'Upper Trapezius, Core',
        equipment: 'Resistance Bands',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Joint-friendly shoulder exercise providing smooth accommodating resistance directly where delts are strongest.',
        instructions: '1. Stand with one or both feet anchored on the middle of the resistance band.\n2. Hold handles or ends down at your sides with palms facing inwards and elbows softly unlocked.\n3. Raise arms outward and slightly forward in the scapular plane until elbows reach parallel with shoulders.\n4. Hold the peak contraction against the stretched band for 1 full second.\n5. Lower smoothly back to starting position without letting the elastic band snap arms down.',
        formCues: [
          'Lead movement with elbows rather than wrists or hands',
          'Keep shoulders depressed away from ears throughout motion',
          'Maintain continuous band tension even at the bottom position',
          'Slight forward torso hinge to align with the scapular plane',
          'Control the eccentric lowering phase against band recoil'
        ],
        commonMistakes: [
          { name: 'Shrugging Trapezius Upward', description: 'Elevating shoulder girdle to compensate for lateral delt fatigue', severity: 'Medium' as const, detectionStatus: 'Active' as const },
          { name: 'Using Torso Momentum / Body Swing', description: 'Rocking torso backward to heave the band upward', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Hands Higher Than Elbows', description: 'Raising hands higher than elbows causing internal shoulder impingement', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Band Recoil Snap-Down', description: 'Allowing the band tension to abruptly snap arms downward without control', severity: 'Medium' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 17,
        name: 'Resistance Band Shoulder Press',
        category: 'Strength',
        targetMuscle: 'Deltoids, Triceps',
        primaryMuscles: 'Anterior Deltoid, Lateral Deltoid',
        secondaryMuscles: 'Triceps Brachii, Upper Trapezius',
        equipment: 'Resistance Bands',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Accommodating overhead press strengthening deltoids and triceps with joint-friendly elastic curve.',
        instructions: '1. Stand on the center of the resistance band with feet shoulder-width apart.\n2. Bring handles to shoulder level with palms facing forward and forearms vertical.\n3. Press hands overhead in a smooth arc until arms are extended.\n4. Lower with a controlled cadence back to clavicle level.',
        formCues: [
          'Maintain braced core and neutral pelvis without hyperextending lumbar spine',
          'Keep forearms vertical directly under hands',
          'Press in scapular plane slightly in front of ears',
          'Control eccentric descent without letting band drop hands'
        ],
        commonMistakes: [
          { name: 'Excessive Lumbar Arch', description: 'Leaning backward to press band using chest leverage', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Flared Outward Elbows', description: 'Flaring elbows 90 degrees wide pinching shoulder joints', severity: 'Medium' as const, detectionStatus: 'Active' as const },
          { name: 'Uneven Arm Lockout', description: 'Pressing one side faster or higher than the other', severity: 'Medium' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 18,
        name: 'Resistance Band Bicep Curls',
        category: 'Strength',
        targetMuscle: 'Biceps, Forearms',
        primaryMuscles: 'Biceps Brachii',
        secondaryMuscles: 'Brachialis, Forearms',
        equipment: 'Resistance Bands',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Ascending tension arm flexion movement delivering peak overload at full elbow flexion.',
        instructions: '1. Stand on center of band with feet hip-width apart.\n2. Grip ends with palms supinated (facing forward).\n3. Keep elbows stationary beside torso and curl upwards to full bicep contraction.\n4. Squeeze for 1 second, then lower under steady control.',
        formCues: [
          'Pin elbows beside torso without letting them drift forward',
          'Maintain continuous band tension across the entire range of motion',
          'Avoid torso swaying or leaning backward'
        ],
        commonMistakes: [
          { name: 'Elbow Drift Forward', description: 'Swinging elbows forward turning curl into front shoulder raise', severity: 'Medium' as const, detectionStatus: 'Active' as const },
          { name: 'Torso Momentum', description: 'Hyperextending spine to bounce band tension', severity: 'High' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 19,
        name: 'Barbell Bicep Curls',
        category: 'Strength',
        targetMuscle: 'Biceps, Forearms',
        primaryMuscles: 'Biceps Brachii',
        secondaryMuscles: 'Brachialis, Forearm Flexors',
        equipment: 'Barbell',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Heavy bilateral bicep builder allowing maximum overload across both bicep heads.',
        instructions: '1. Stand upright holding barbell with an underhand shoulder-width grip.\n2. Pin elbows to ribs, inhale, and curl bar toward upper chest.\n3. Contract biceps hard at the peak, then lower under 2-3 second control.',
        formCues: [
          'Keep elbows locked into ribs throughout repetition',
          'Stand tall with braced abdominal wall',
          'Achieve full arm extension before initiating next repetition'
        ],
        commonMistakes: [
          { name: 'Hip Thrust / Body Swing', description: 'Using hip and back momentum to swing the barbell up', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Elbows Traveling Forward', description: 'Drifting elbows forward taking tension off biceps', severity: 'Medium' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 20,
        name: 'Dumbbell Goblet Squats',
        category: 'Strength',
        targetMuscle: 'Quads, Glutes, Hamstrings',
        primaryMuscles: 'Quadriceps, Gluteus Maximus',
        secondaryMuscles: 'Core, Upper Back, Calves',
        equipment: 'Dumbbells',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Front-loaded squat variation holding a vertical dumbbell against chest to teach upright torso posture and deep knee flexion.',
        instructions: '1. Stand with feet shoulder-width apart, holding a dumbbell vertically against chest with palms cupping top weight.\n2. Inhale and brace core.\n3. Hinge hips back and bend knees, tracking knees in line with toes.\n4. Descend until hip crease is parallel with knees.\n5. Drive through midfoot to stand upright.',
        formCues: [
          'Keep dumbbell firmly anchored against sternum',
          'Maintain tall chest with elbows tracking inside knees',
          'Drive through midfoot and keep heels flat on the floor',
          'Achieve full parallel depth with braced core'
        ],
        commonMistakes: [
          { name: 'Dumbbell Drifting Forward', description: 'Allowing the weight to pull away from chest increasing spinal shear', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Knees Caving Inward', description: 'Knees collapsing inward during ascent', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Heels Rising Off Floor', description: 'Weight shifting forward onto toes', severity: 'Medium' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 13,
        name: 'Barbell Romanian Deadlift',
        category: 'Strength',
        targetMuscle: 'Hamstrings, Glutes, Lower Back',
        primaryMuscles: 'Hamstrings, Gluteus Maximus',
        secondaryMuscles: 'Erector Spinae, Core, Forearms',
        equipment: 'Barbell',
        difficulty: 'Intermediate' as const,
        aiStatus: 'Active' as const,
        description: 'Hip-hinge posterior chain compound exercise prioritizing hamstring stretch, glute hypertrophy, and lower back stability.',
        instructions: '1. Hold barbell with an overhand grip at hip height, standing tall with feet hip-width apart.\n2. Unlock knees slightly (15-20 degrees) and keep them fixed at that angle.\n3. Hinge backward at hips, pushing hips back towards the wall behind you.\n4. Lower barbell along thighs and shins until feeling a deep hamstring stretch (just below knees).\n5. Squeeze glutes and drive hips forward to return to standing.',
        formCues: [
          'Push hips straight back in a pure hip hinge motion',
          'Maintain rigid neutral spine without rounding upper or lower back',
          'Keep barbell skimming close to thighs and shins throughout path',
          'Keep shins nearly vertical with soft knee bend',
          'Drive hips forward and lock out with glute squeeze at top'
        ],
        commonMistakes: [
          { name: 'Lower Back Rounding (Lumbar Flexion)', description: 'Rounding lower spine under stretch increasing disc pressure', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Turning Movement Into a Squat', description: 'Bending knees excessively forward instead of pushing hips back', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Bar Drifting Away From Legs', description: 'Allowing the bar to pull forward away from shins straining lumbar spine', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Hyperextending at Lockout', description: 'Leaning backward past neutral spine at the top of the rep', severity: 'Medium' as const, detectionStatus: 'Active' as const }
        ],
      },
      {
        id: 27,
        name: 'Dumbbell Romanian Deadlifts',
        category: 'Strength',
        targetMuscle: 'Hamstrings, Glutes, Lower Back',
        primaryMuscles: 'Hamstrings, Gluteus Maximus',
        secondaryMuscles: 'Erector Spinae, Core, Forearms',
        equipment: 'Dumbbells',
        difficulty: 'Beginner' as const,
        aiStatus: 'Active' as const,
        description: 'Dumbbell hip-hinge exercise for deep hamstring stretch and glute hypertrophy with free wrist rotation and neutral grip comfort.',
        instructions: '1. Hold dumbbells at sides or front of thighs with feet hip-width apart.\n2. Keep knees softly bent (15-20 degrees) and maintain this angle.\n3. Push hips straight back, lowering dumbbells closely along thighs and shins.\n4. Descend until feeling a strong hamstring stretch just below knee level.\n5. Drive through heels and extend hips forward to return upright.',
        formCues: [
          'Push hips back as if trying to touch the wall behind you',
          'Keep neutral spine with proud chest and braced core',
          'Slide dumbbells closely along the front of thighs and shins',
          'Keep shins perpendicular to the floor with fixed soft knees',
          'Squeeze glutes hard at the top lockout'
        ],
        commonMistakes: [
          { name: 'Lower Back Rounding', description: 'Spinal flexion when reaching down rather than hinging from hips', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Excessive Knee Bending (Squatting)', description: 'Dropping hips downward instead of backward reducing hamstring load', severity: 'High' as const, detectionStatus: 'Active' as const },
          { name: 'Weights Drifting Forward', description: 'Reaching dumbbells forward away from shins', severity: 'Medium' as const, detectionStatus: 'Active' as const }
        ],
      },
    ];

    // Compute dataset counts across synced disk datasets and in-memory uploaded datasets
    const scanned = AdminController.scanSyncedDatasets();
    const uploaded = AdminController.inMemoryDatasets;
    const allDatasets = [...scanned, ...uploaded];
    const datasetCountMap: Record<string, number> = {};
    allDatasets.forEach((d) => {
      if (AdminController.isDatasetDeleted(d.id, d.exerciseId, d.exerciseName)) return;
      const canonical = getCanonicalExerciseName(d.exerciseName || d.exerciseId);
      if (canonical) {
        datasetCountMap[canonical] = (datasetCountMap[canonical] || 0) + (d.samples?.length || 1);
      }
    });

    const catalogKeyMap = new Map<string, any>();
    const defaultMetaMap = new Map<string, any>();
    defaultCatalog.forEach((item) => {
      defaultMetaMap.set(normalizeExerciseKey(item.name), item);
    });

    const result: any[] = [];

    // Dynamic Primary Source: PostgreSQL Database Catalog (prisma.exercise)
    if (dbExercises.length > 0) {
      dbExercises.forEach((dbEx: any) => {
        const canonicalName = dbEx.name?.trim() || '';
        const key = normalizeExerciseKey(canonicalName);
        if (!key || catalogKeyMap.has(key)) return;

        // Reconcile stale persistence flag if exercise currently exists in DB
        if (AdminController.deletedExerciseKeys.has(key)) {
          AdminController.deletedExerciseKeys.delete(key);
        }

        catalogKeyMap.set(key, dbEx);
        const meta = defaultMetaMap.get(key);
        const resolvedId = dbEx.id;

        let imageUrl =
          AdminController.exerciseImages[key] ||
          AdminController.exerciseImages[String(resolvedId)] ||
          dbEx.imageUrl ||
          meta?.imageUrl;
        if (
          (key.includes('squat') || String(resolvedId) === '39' || canonicalName.toLowerCase().includes('squat')) &&
          imageUrl?.includes('exercise_bodyweight_squats_1794267319335')
        ) {
          imageUrl = 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80';
        }
        const refVideo =
          AdminController.referenceVideos[key] ||
          AdminController.referenceVideos[String(resolvedId)] ||
          (dbEx.referenceVideoUrl
            ? { url: dbEx.referenceVideoUrl, label: 'Good Form', exerciseName: canonicalName }
            : undefined);

        const primaryMuscles = dbEx.primaryMuscles || meta?.primaryMuscles || 'Primary Muscles';
        const secondaryMuscles = dbEx.secondaryMuscles || meta?.secondaryMuscles || 'Secondary Stabilizers';
        const targetMuscle =
          meta?.targetMuscle ||
          `${dbEx.primaryMuscles || ''}, ${dbEx.secondaryMuscles || ''}`.replace(/^, |, $/g, '') ||
          'Full Body';

        result.push({
          id: resolvedId,
          name: canonicalName,
          category: dbEx.category || meta?.category || 'Strength',
          targetMuscle,
          primaryMuscles,
          secondaryMuscles,
          equipment: dbEx.equipment || meta?.equipment || 'General',
          difficulty: (dbEx.difficulty as any) || meta?.difficulty || 'Beginner',
          movementType: dbEx.movementType || 'Compound',
          aiStatus: (dbEx.aiStatus as any) || 'Active',
          hasAiTracking: Boolean(dbEx.hasAiTracking),
          description: dbEx.description || meta?.description || '',
          instructions:
            dbEx.instructions ||
            meta?.instructions ||
            'Perform exercise with controlled cadence, neutral spinal alignment, and steady rhythmic breathing.',
          imageUrl,
          videoUrl: refVideo?.url || dbEx.referenceVideoUrl,
          referenceVideo: refVideo,
          formCues: dbEx.formCues?.length
            ? dbEx.formCues
            : meta?.formCues?.length
            ? meta.formCues
            : ['Maintain neutral spinal alignment', 'Control movement through full range'],
          commonMistakes: meta?.commonMistakes || [
            { name: 'Excessive Momentum', description: 'Using body swing rather than isolated muscle contraction', severity: 'Medium' as const, detectionStatus: 'Active' as const },
            { name: 'Compromised Joint Alignment', description: 'Joint deviation under heavy loads', severity: 'High' as const, detectionStatus: 'Active' as const }
          ],
          usageCount: usageCountMap[canonicalName] || 0,
          datasetCount: datasetCountMap[canonicalName] || 0,
        });
      });
    } else {
      // Offline fallback if PostgreSQL catalog is completely uninitialized/empty
      defaultCatalog.forEach((item) => {
        const key = normalizeExerciseKey(item.name);
        if (
          !AdminController.deletedExerciseKeys.has(key) &&
          !AdminController.deletedExerciseKeys.has(String(item.id))
        ) {
          catalogKeyMap.set(key, item);
          const imageUrl = AdminController.exerciseImages[key] || AdminController.exerciseImages[String(item.id)] || (item as any).imageUrl;
          const refVideo = AdminController.referenceVideos[key] || AdminController.referenceVideos[String(item.id)];
          result.push({
            ...item,
            hasAiTracking: item.aiStatus === 'Active',
            imageUrl,
            videoUrl: refVideo?.url || (item as any).videoUrl,
            referenceVideo: refVideo,
            usageCount: usageCountMap[item.name] || 0,
            datasetCount: datasetCountMap[item.name] || 0,
          });
        }
      });

      AdminController.customExercises.forEach((custom) => {
        const key = normalizeExerciseKey(custom.name);
        if (
          !catalogKeyMap.has(key) &&
          !AdminController.deletedExerciseKeys.has(key) &&
          !AdminController.deletedExerciseKeys.has(String(custom.id))
        ) {
          catalogKeyMap.set(key, custom);
          const imageUrl = AdminController.exerciseImages[key] || AdminController.exerciseImages[String(custom.id)] || custom.imageUrl;
          const refVideo = AdminController.referenceVideos[key] || AdminController.referenceVideos[String(custom.id)];
          result.push({
            ...custom,
            hasAiTracking: custom.aiStatus === 'Active',
            imageUrl,
            videoUrl: refVideo?.url || custom.videoUrl,
            referenceVideo: refVideo,
            usageCount: usageCountMap[custom.name] || custom.usageCount || 0,
            datasetCount: datasetCountMap[custom.name] || 0,
          });
        }
      });
    }

    return result;
  }

  // ── POST /admin/exercises ─────────────────────────────────────────────────────
  @Post('exercises')
  async createExercise(
    @Request() req: any,
    @Body()
    body: {
      name: string;
      category?: string;
      primaryMuscles?: string;
      secondaryMuscles?: string;
      equipment?: string;
      difficulty?: 'Beginner' | 'Intermediate' | 'Advanced';
      movementType?: string;
      aiStatus?: 'Active' | 'Training' | 'No Model' | 'Failed';
      hasAiTracking?: boolean;
      description?: string;
      instructions?: string;
      imageUrl?: string;
      formCues?: string[];
      commonMistakes?: Array<{
        name: string;
        description: string;
        severity: 'Low' | 'Medium' | 'High';
        detectionStatus: 'Active' | 'Testing' | 'Disabled';
      }>;
    },
  ) {
    await this.assertAdmin(req);
    AdminController.loadPersistence();

    if (!body.name || !body.name.trim()) {
      throw new BadRequestException('Exercise name is required.');
    }

    const canonicalName = getCanonicalExerciseName(body.name);
    const key = normalizeExerciseKey(canonicalName);
    const aiStatus = body.aiStatus || 'Active';
    const hasAiTracking =
      body.hasAiTracking !== undefined ? body.hasAiTracking : aiStatus === 'Active';

    if (body.imageUrl) {
      AdminController.exerciseImages[key] = body.imageUrl;
    }

    // Un-delete if previously deleted
    AdminController.deletedExerciseKeys.delete(key);
    AdminController.deletedExerciseKeys.delete(normalizeExerciseKey(body.name));

    const existingIdx = AdminController.customExercises.findIndex(
      (c) => normalizeExerciseKey(c.name) === key
    );

    const newExercise = {
      id: Date.now(),
      name: canonicalName,
      category: body.category || 'Strength',
      targetMuscle: `${body.primaryMuscles || ''}, ${body.secondaryMuscles || ''}`.replace(/^, |, $/g, '') || 'Full Body',
      primaryMuscles: body.primaryMuscles || 'Primary Muscles',
      secondaryMuscles: body.secondaryMuscles || 'Secondary Stabilizers',
      equipment: body.equipment || 'Bodyweight',
      difficulty: body.difficulty || 'Beginner',
      movementType: body.movementType || 'Compound',
      aiStatus,
      hasAiTracking,
      description: body.description || '',
      instructions: body.instructions || '',
      imageUrl: body.imageUrl,
      formCues: body.formCues || ['Maintain neutral spine', 'Control movement through full range'],
      commonMistakes: body.commonMistakes || [
        { name: 'Improper Tempo', description: 'Moving too fast without muscular control', severity: 'Medium', detectionStatus: 'Active' }
      ],
      usageCount: 0,
    };

    // Sync to PostgreSQL Exercise catalog first so Admin receives the real database ID
    try {
      const dbRecord = await this.prisma.exercise.upsert({
        where: { name: canonicalName },
        update: {
          category: newExercise.category,
          primaryMuscles: newExercise.primaryMuscles,
          secondaryMuscles: newExercise.secondaryMuscles,
          equipment: newExercise.equipment,
          difficulty: newExercise.difficulty,
          movementType: newExercise.movementType,
          aiStatus: newExercise.aiStatus,
          description: newExercise.description,
          instructions: newExercise.instructions,
          imageUrl: newExercise.imageUrl,
          formCues: newExercise.formCues,
          hasAiTracking,
        },
        create: {
          name: canonicalName,
          category: newExercise.category,
          primaryMuscles: newExercise.primaryMuscles,
          secondaryMuscles: newExercise.secondaryMuscles,
          equipment: newExercise.equipment,
          difficulty: newExercise.difficulty,
          movementType: newExercise.movementType,
          aiStatus: newExercise.aiStatus,
          description: newExercise.description,
          instructions: newExercise.instructions,
          imageUrl: newExercise.imageUrl,
          formCues: newExercise.formCues,
          hasAiTracking,
        },
      });
      newExercise.id = dbRecord.id;
    } catch (e) {
      console.warn('Could not upsert exercise to database:', e);
    }

    if (existingIdx >= 0) {
      AdminController.customExercises[existingIdx] = {
        ...AdminController.customExercises[existingIdx],
        ...newExercise,
      };
    } else {
      AdminController.customExercises.push(newExercise);
    }
    AdminController.savePersistence();

    return newExercise;
  }

  // ── PATCH /admin/exercises/:id ────────────────────────────────────────────────
  @Patch('exercises/:id')
  async updateExercise(
    @Request() req: any,
    @Param('id') idStr: string,
    @Body()
    body: {
      name?: string;
      category?: string;
      primaryMuscles?: string;
      secondaryMuscles?: string;
      equipment?: string;
      difficulty?: 'Beginner' | 'Intermediate' | 'Advanced';
      movementType?: string;
      aiStatus?: 'Active' | 'Training' | 'No Model' | 'Failed';
      hasAiTracking?: boolean;
      description?: string;
      instructions?: string;
      imageUrl?: string;
      formCues?: string[];
      commonMistakes?: Array<{
        name: string;
        description: string;
        severity: 'Low' | 'Medium' | 'High';
        detectionStatus: 'Active' | 'Testing' | 'Disabled';
      }>;
    },
  ) {
    await this.assertAdmin(req);
    AdminController.loadPersistence();
    const parsedId = parseNumericExerciseId(idStr);

    let existingDb: any = null;
    if (parsedId !== null) {
      existingDb = await this.prisma.exercise.findUnique({ where: { id: parsedId } }).catch(() => null);
    }
    if (!existingDb && body.name) {
      const candidate = getCanonicalExerciseName(body.name);
      existingDb = await this.prisma.exercise
        .findFirst({
          where: {
            OR: [
              { name: { equals: candidate, mode: 'insensitive' } },
              { name: { equals: body.name, mode: 'insensitive' } },
            ],
          },
        })
        .catch(() => null);
    }

    const existingIdx = AdminController.customExercises.findIndex(
      (c) => (parsedId !== null && Number(c.id) === parsedId) || normalizeExerciseKey(c.name) === normalizeExerciseKey(idStr)
    );

    const resolvedName = body.name
      ? getCanonicalExerciseName(body.name)
      : existingDb?.name || (existingIdx >= 0 ? AdminController.customExercises[existingIdx].name : undefined);
    const key = normalizeExerciseKey(resolvedName || idStr);

    if (body.imageUrl !== undefined) {
      AdminController.exerciseImages[key] = body.imageUrl;
      AdminController.exerciseImages[String(idStr)] = body.imageUrl;
    }

    const hasAiTracking =
      body.hasAiTracking !== undefined
        ? body.hasAiTracking
        : body.aiStatus !== undefined
        ? body.aiStatus === 'Active'
        : undefined;

    const updated: Record<string, any> = {
      id: existingDb?.id ?? parsedId ?? Date.now(),
      ...(resolvedName ? { name: resolvedName } : {}),
      ...(body.category !== undefined ? { category: body.category } : {}),
      ...(body.primaryMuscles !== undefined ? { primaryMuscles: body.primaryMuscles } : {}),
      ...(body.secondaryMuscles !== undefined ? { secondaryMuscles: body.secondaryMuscles } : {}),
      ...(body.equipment !== undefined ? { equipment: body.equipment } : {}),
      ...(body.difficulty !== undefined ? { difficulty: body.difficulty } : {}),
      ...(body.movementType !== undefined ? { movementType: body.movementType } : {}),
      ...(body.aiStatus !== undefined ? { aiStatus: body.aiStatus } : {}),
      ...(hasAiTracking !== undefined ? { hasAiTracking } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.instructions !== undefined ? { instructions: body.instructions } : {}),
      ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl } : {}),
      ...(body.formCues !== undefined ? { formCues: body.formCues } : {}),
      ...(body.commonMistakes !== undefined ? { commonMistakes: body.commonMistakes } : {}),
    };

    if (key) {
      AdminController.deletedExerciseKeys.delete(key);
    }
    if (body.imageUrl !== undefined) {
      if (body.imageUrl) {
        if (key) AdminController.exerciseImages[key] = body.imageUrl;
        AdminController.exerciseImages[String(idStr)] = body.imageUrl;
      } else {
        if (key) delete AdminController.exerciseImages[key];
        delete AdminController.exerciseImages[String(idStr)];
      }
    }
    if (existingIdx >= 0) {
      AdminController.customExercises[existingIdx] = {
        ...AdminController.customExercises[existingIdx],
        ...updated,
      };
    }
    AdminController.savePersistence();

    // Sync updated fields to PostgreSQL Exercise catalog
    try {
      const dbUpdateData: Record<string, any> = {};
      if (resolvedName && existingDb && resolvedName !== existingDb.name) dbUpdateData.name = resolvedName;
      if (body.category !== undefined) dbUpdateData.category = body.category;
      if (body.primaryMuscles !== undefined) dbUpdateData.primaryMuscles = body.primaryMuscles;
      if (body.secondaryMuscles !== undefined) dbUpdateData.secondaryMuscles = body.secondaryMuscles;
      if (body.equipment !== undefined) dbUpdateData.equipment = body.equipment;
      if (body.difficulty !== undefined) dbUpdateData.difficulty = body.difficulty;
      if (body.movementType !== undefined) dbUpdateData.movementType = body.movementType;
      if (body.aiStatus !== undefined) dbUpdateData.aiStatus = body.aiStatus;
      if (hasAiTracking !== undefined) dbUpdateData.hasAiTracking = hasAiTracking;
      if (body.description !== undefined) dbUpdateData.description = body.description;
      if (body.instructions !== undefined) dbUpdateData.instructions = body.instructions;
      if (body.imageUrl !== undefined) dbUpdateData.imageUrl = body.imageUrl;
      if (body.formCues !== undefined) dbUpdateData.formCues = body.formCues;

      if (existingDb) {
        const saved = await this.prisma.exercise.update({
          where: { id: existingDb.id },
          data: dbUpdateData,
        });
        updated.id = saved.id;
        updated.hasAiTracking = saved.hasAiTracking;
      } else if (resolvedName) {
        const saved = await this.prisma.exercise.upsert({
          where: { name: resolvedName },
          update: dbUpdateData,
          create: {
            name: resolvedName,
            category: body.category || 'Strength',
            primaryMuscles: body.primaryMuscles,
            secondaryMuscles: body.secondaryMuscles,
            equipment: body.equipment || 'Bodyweight',
            difficulty: body.difficulty || 'Beginner',
            movementType: body.movementType || 'Compound',
            aiStatus: body.aiStatus || 'Active',
            description: body.description,
            instructions: body.instructions,
            imageUrl: body.imageUrl,
            formCues: body.formCues || [],
            hasAiTracking: hasAiTracking !== undefined ? hasAiTracking : (body.aiStatus || 'Active') === 'Active',
          },
        });
        updated.id = saved.id;
        updated.hasAiTracking = saved.hasAiTracking;
      }
    } catch (e) {
      console.warn('Could not sync updated exercise to database:', e);
    }

    return updated;
  }

  // ── POST /admin/exercises/:id/image ──────────────────────────────────────────
  @Post('exercises/:id/image')
  async uploadExerciseImage(
    @Request() req: any,
    @Param('id') idStr: string,
    @Body() body: { imageUrl: string; name?: string },
  ) {
    await this.assertAdmin(req);
    AdminController.loadPersistence();

    if (body.imageUrl === undefined) {
      throw new BadRequestException('imageUrl is required.');
    }

    const key = normalizeExerciseKey(body.name || idStr);
    const cleanedUrl = body.imageUrl?.trim() || '';

    if (cleanedUrl) {
      AdminController.exerciseImages[key] = cleanedUrl;
      AdminController.exerciseImages[String(idStr)] = cleanedUrl;
    } else {
      delete AdminController.exerciseImages[key];
      delete AdminController.exerciseImages[String(idStr)];
    }

    const existing = AdminController.customExercises.find(
      (c) => c.id === Number(idStr) || normalizeExerciseKey(c.name) === key
    );
    if (existing) {
      existing.imageUrl = cleanedUrl || undefined;
    }
    AdminController.savePersistence();

    // Persist to PostgreSQL database Exercise catalog (prisma.exercise)
    try {
      const parsedId = parseNumericExerciseId(idStr);
      let existingDb: any = null;
      if (parsedId !== null) {
        existingDb = await this.prisma.exercise.findUnique({ where: { id: parsedId } }).catch(() => null);
      }
      if (!existingDb && (body.name || idStr)) {
        const candidate = getCanonicalExerciseName(body.name || idStr);
        existingDb = await this.prisma.exercise
          .findFirst({
            where: {
              OR: [
                { name: { equals: (body.name || idStr).trim(), mode: 'insensitive' } },
                ...(candidate ? [{ name: { equals: candidate, mode: 'insensitive' as const } }] : []),
              ],
            },
          })
          .catch(() => null);
      }

      if (existingDb) {
        await this.prisma.exercise.update({
          where: { id: existingDb.id },
          data: { imageUrl: cleanedUrl || null },
        });
      } else if (body.name || idStr) {
        const canonical = getCanonicalExerciseName(body.name || idStr) || (body.name || idStr).trim();
        await this.prisma.exercise.upsert({
          where: { name: canonical },
          update: { imageUrl: cleanedUrl || null },
          create: {
            name: canonical,
            category: 'Strength',
            equipment: 'Bodyweight',
            difficulty: 'Beginner',
            movementType: 'Compound',
            aiStatus: 'Active',
            hasAiTracking: true,
            imageUrl: cleanedUrl || null,
          },
        });
      }
    } catch (dbErr) {
      console.warn('Failed to persist exercise image to PostgreSQL:', dbErr);
    }

    return { success: true, imageUrl: cleanedUrl };
  }

  // Reference Video REST Endpoints
  @Get('exercises/reference-videos')
  async getReferenceVideos() {
    AdminController.loadPersistence();
    const refVideos: Record<string, any> = { ...AdminController.referenceVideos };
    try {
      const dbExercises = await this.prisma.exercise.findMany({
        where: { referenceVideoUrl: { not: null } },
        select: { id: true, name: true, equipment: true, referenceVideoUrl: true },
      });
      for (const ex of dbExercises) {
        if (ex.referenceVideoUrl) {
          const videoData = {
            url: ex.referenceVideoUrl,
            video_url: ex.referenceVideoUrl,
            label: 'Good Form',
            exerciseName: ex.name,
            equipment: ex.equipment,
            updatedAt: new Date().toISOString(),
          };
          refVideos[String(ex.id)] = videoData;
          refVideos[ex.name] = videoData;
          refVideos[normalizeExerciseKey(ex.name)] = videoData;
        }
      }
    } catch (e) {
      console.warn('Could not load exercise reference videos from PostgreSQL:', e);
    }
    return { success: true, referenceVideos: refVideos };
  }

  @Post('exercises/:id/reference-video')
  async setReferenceVideo(
    @Request() req: any,
    @Param('id') idStr: string,
    @Body() body: { videoUrl: string; publicId?: string; label?: string; name?: string },
  ) {
    await this.assertAdmin(req);
    AdminController.loadPersistence();

    if (!body.videoUrl) {
      throw new BadRequestException('videoUrl is required.');
    }

    const key = normalizeExerciseKey(body.name || idStr);
    const videoData = {
      url: body.videoUrl,
      publicId: body.publicId,
      label: body.label || 'Good Form',
      exerciseName: body.name,
      setAt: new Date().toISOString(),
    };

    AdminController.referenceVideos[key] = videoData;
    AdminController.referenceVideos[String(idStr)] = videoData;
    AdminController.savePersistence();

    // Sync referenceVideoUrl to PostgreSQL Exercise table
    try {
      const canonicalName = getCanonicalExerciseName(body.name || idStr);
      await this.prisma.exercise.updateMany({
        where: {
          OR: [
            { name: { equals: canonicalName, mode: 'insensitive' } },
            { name: { equals: body.name || idStr, mode: 'insensitive' } },
          ],
        },
        data: { referenceVideoUrl: body.videoUrl },
      });
    } catch (e) {
      console.warn('Could not update referenceVideoUrl in database:', e);
    }

    return { success: true, referenceVideo: videoData };
  }

  @Delete('exercises/:id/reference-video')
  async deleteReferenceVideo(
    @Request() req: any,
    @Param('id') idStr: string,
    @Query('name') name?: string,
  ) {
    await this.assertAdmin(req);
    AdminController.loadPersistence();

    const key = normalizeExerciseKey(name || idStr);
    delete AdminController.referenceVideos[key];
    delete AdminController.referenceVideos[String(idStr)];
    AdminController.savePersistence();

    // Clear referenceVideoUrl in PostgreSQL Exercise table
    try {
      const canonicalName = getCanonicalExerciseName(name || idStr);
      await this.prisma.exercise.updateMany({
        where: {
          OR: [
            { name: { equals: canonicalName, mode: 'insensitive' } },
            { name: { equals: name || idStr, mode: 'insensitive' } },
          ],
        },
        data: { referenceVideoUrl: null },
      });
    } catch (e) {
      console.warn('Could not clear referenceVideoUrl in database:', e);
    }

    return { success: true, message: 'Reference video removed' };
  }

  // ── DELETE /admin/exercises/:id ───────────────────────────────────────────────
  @Delete('exercises/:id')
  async deleteExercise(
    @Request() req: any,
    @Param('id') idStr: string,
    @Query('name') nameParam?: string,
  ) {
    await this.assertAdmin(req);
    AdminController.loadPersistence();

    const parsedId = parseNumericExerciseId(idStr);
    const existingDb =
      parsedId !== null
        ? await this.prisma.exercise.findUnique({ where: { id: parsedId } }).catch(() => null)
        : null;

    const customMatch = AdminController.customExercises.find(
      (c) => (parsedId !== null && Number(c.id) === parsedId) || normalizeExerciseKey(c.name) === normalizeExerciseKey(nameParam || idStr)
    );

    const targetName = existingDb?.name || nameParam?.trim() || customMatch?.name || idStr;
    const canonicalName = getCanonicalExerciseName(targetName);
    const key = normalizeExerciseKey(canonicalName);
    const rawKey = normalizeExerciseKey(idStr);
    const targetSlug = getExerciseSlug(targetName);
    const canonicalSlug = getExerciseSlug(canonicalName);

    const exKeys = new Set<string>([
      key,
      rawKey,
      String(idStr),
      normalizeExerciseKey(targetName),
      targetSlug,
      canonicalSlug,
    ]);
    if (parsedId !== null) exKeys.add(String(parsedId));

    exKeys.forEach((k) => {
      AdminController.deletedExerciseKeys.add(k);
      AdminController.deletedDatasetIds.add(k);
      AdminController.deletedDatasetIds.add(`synced-${k}`);
      AdminController.deletedDatasetIds.add(`cloud-${k}`);
    });

    AdminController.customExercises = AdminController.customExercises.filter(
      (c) =>
        normalizeExerciseKey(c.name) !== key &&
        String(c.id) !== String(idStr) &&
        (parsedId === null || Number(c.id) !== parsedId) &&
        !exKeys.has(normalizeExerciseKey(c.name))
    );

    // Cascade delete in-memory datasets and track deleted dataset IDs for removed exercise
    const remainingDatasets: typeof AdminController.inMemoryDatasets = [];
    AdminController.inMemoryDatasets.forEach((d) => {
      const dId = String(d.id || '');
      const dExId = String(d.exerciseId || '');
      const dExName = String(d.exerciseName || '');
      const dExNorm = normalizeExerciseKey(dExName);
      const dExSlug = getExerciseSlug(dExName);

      const isMatch =
        exKeys.has(dExId) ||
        exKeys.has(normalizeExerciseKey(dExId)) ||
        exKeys.has(getExerciseSlug(dExId)) ||
        exKeys.has(dExNorm) ||
        exKeys.has(dExSlug);

      if (isMatch) {
        AdminController.deletedDatasetIds.add(dId);
        d.samples?.forEach((s) => {
          if (s.id) AdminController.deletedDatasetIds.add(String(s.id));
          if (s.url) {
            const fname = s.url.split('?')[0].split('#')[0].split('/').pop();
            if (fname) {
              AdminController.deletedDatasetIds.add(fname);
              AdminController.deletedDatasetIds.add(fname.replace(/\.[^/.]+$/, ''));
            }
          }
        });
      } else {
        remainingDatasets.push(d);
      }
    });
    AdminController.inMemoryDatasets = remainingDatasets;

    exKeys.forEach((k) => {
      delete AdminController.referenceVideos[k];
      delete AdminController.exerciseImages[k];
    });

    AdminController.savePersistence();

    const nameOrFilters = [canonicalName, targetName]
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((n) => ({ name: { equals: n, mode: 'insensitive' as const } }));

    const whereConditions: any[] = [...nameOrFilters];
    if (parsedId !== null) {
      whereConditions.unshift({ id: parsedId });
    }

    let dbDeletedCount = 0;
    try {
      const del = await this.prisma.exercise.deleteMany({
        where: { OR: whereConditions },
      });
      dbDeletedCount = del.count;
    } catch (e) {
      console.warn('DB exercise delete warning:', e);
    }

    return {
      success: true,
      deletedCount: dbDeletedCount,
      message: `Exercise "${canonicalName || targetName}" permanently deleted from database, Admin library, and datasets.`,
    };
  }

  // ── DELETE /admin/exercises/:id/datasets ─────────────────────────────────────
  @Delete('exercises/:id/datasets')
  async deleteExerciseDatasets(
    @Request() req: any,
    @Param('id') idStr: string,
    @Query('name') nameParam?: string,
  ) {
    await this.assertAdmin(req);
    AdminController.loadPersistence();
    const parsedId = parseNumericExerciseId(idStr);
    const targetName = nameParam?.trim() || idStr;
    const canonicalName = getCanonicalExerciseName(targetName);
    const key = normalizeExerciseKey(canonicalName);
    const rawKey = normalizeExerciseKey(idStr);
    const targetSlug = getExerciseSlug(targetName);
    const canonicalSlug = getExerciseSlug(canonicalName);

    const exKeys = new Set<string>([
      key,
      rawKey,
      String(idStr),
      normalizeExerciseKey(targetName),
      targetSlug,
      canonicalSlug,
    ]);
    if (parsedId !== null) exKeys.add(String(parsedId));

    exKeys.forEach((k) => {
      AdminController.deletedDatasetIds.add(k);
      AdminController.deletedDatasetIds.add(`synced-${k}`);
      AdminController.deletedDatasetIds.add(`cloud-${k}`);
    });

    let removedCount = 0;
    AdminController.inMemoryDatasets = AdminController.inMemoryDatasets.filter((d) => {
      const dId = String(d.id || '');
      const dExId = String(d.exerciseId || '');
      const dExName = String(d.exerciseName || '');
      const isMatch =
        exKeys.has(dExId) ||
        exKeys.has(normalizeExerciseKey(dExId)) ||
        exKeys.has(getExerciseSlug(dExId)) ||
        exKeys.has(normalizeExerciseKey(dExName)) ||
        exKeys.has(getExerciseSlug(dExName));

      if (isMatch) {
        removedCount++;
        AdminController.deletedDatasetIds.add(dId);
        d.samples?.forEach((s) => {
          if (s.id) AdminController.deletedDatasetIds.add(String(s.id));
        });
        return false;
      }
      return true;
    });

    AdminController.savePersistence();
    return { success: true, removedCount, message: `Datasets for exercise removed.` };
  }

  // ── GET /admin/datasets ───────────────────────────────────────────────────────
  @Get('datasets')
  async getDatasets(@Request() req: any) {
    await this.assertAdmin(req);
    AdminController.loadPersistence();
    const scanned = AdminController.scanSyncedDatasets();
    const uploaded = AdminController.inMemoryDatasets;

    // Get current active exercises in DB and custom exercises
    const dbExercises: Array<{ id: number | string; name: string }> = await this.prisma.exercise
      .findMany({ select: { id: true, name: true } })
      .catch(() => [] as any);
    const activeExerciseKeys = new Set<string>();
    dbExercises.forEach((e) => {
      const eName = String(e.name || '');
      activeExerciseKeys.add(String(e.id));
      activeExerciseKeys.add(normalizeExerciseKey(eName));
      activeExerciseKeys.add(getExerciseSlug(eName));
    });
    AdminController.customExercises.forEach((c) => {
      const cName = String(c.name || '');
      if (
        !AdminController.deletedExerciseKeys.has(normalizeExerciseKey(cName)) &&
        !AdminController.deletedExerciseKeys.has(String(c.id))
      ) {
        activeExerciseKeys.add(String(c.id));
        activeExerciseKeys.add(normalizeExerciseKey(cName));
        activeExerciseKeys.add(getExerciseSlug(cName));
      }
    });

    const isDatasetActive = (d: any) => {
      if (AdminController.isDatasetDeleted(d.id, d.exerciseId, d.exerciseName)) {
        return false;
      }
      const exIdStr = String(d.exerciseId || '');
      const exNameStr = String(d.exerciseName || '');
      const matchesActive =
        activeExerciseKeys.has(exIdStr) ||
        activeExerciseKeys.has(normalizeExerciseKey(exIdStr)) ||
        activeExerciseKeys.has(getExerciseSlug(exIdStr)) ||
        activeExerciseKeys.has(normalizeExerciseKey(exNameStr)) ||
        activeExerciseKeys.has(getExerciseSlug(exNameStr));

      return matchesActive;
    };

    // Merge: uploaded ones take precedence over scanned ones with same ID
    const map = new Map<string, any>();
    uploaded.forEach((d) => {
      if (isDatasetActive(d)) {
        map.set(d.id, d);
      }
    });
    scanned.forEach((d) => {
      if (isDatasetActive(d) && !map.has(d.id)) {
        map.set(d.id, d);
      }
    });

    return Array.from(map.values());
  }

  // ── POST /admin/datasets ──────────────────────────────────────────────────────
  @Post('datasets')
  async createDataset(
    @Request() req: any,
    @Body()
    body: {
      exerciseId: string | number;
      exerciseName: string;
      name: string;
      category?: string;
      label?: string;
      videoUrl?: string;
      description?: string;
      videoCount?: number;
      status?: string;
      aiModelStatus?: string;
      samples?: Array<{
        id: string;
        url: string;
        label: string;
        duration?: string;
        createdAt?: string;
      }>;
    },
  ) {
    await this.assertAdmin(req);
    if (!body.exerciseId || !body.name) {
      throw new BadRequestException('Exercise ID and dataset name are required.');
    }

    const newDataset = {
      id: `ds-${Date.now()}`,
      exerciseId: body.exerciseId,
      exerciseName: body.exerciseName || 'Custom Exercise',
      name: body.name,
      category: body.category || 'Strength',
      videoCount: body.videoCount || (body.samples?.length ?? 1),
      uploadDate: new Date().toISOString().split('T')[0],
      status: (body.status as any) || 'Ready',
      aiModelStatus: (body.aiModelStatus as any) || 'Active',
      description: body.description || '',
      samples: body.samples || (body.videoUrl ? [
        {
          id: `s-${Date.now()}`,
          url: body.videoUrl,
          label: body.label === 'form_violation' ? 'Form Violation' : 'Good Form',
          duration: '0:30',
          createdAt: new Date().toISOString().split('T')[0],
        }
      ] : []),
    };

    AdminController.inMemoryDatasets.unshift(newDataset);
    AdminController.savePersistence();
    return newDataset;
  }

  // ── DELETE /admin/datasets/:id ────────────────────────────────────────────────
  @Delete('datasets/:id')
  async deleteDataset(
    @Request() req: any,
    @Param('id') idStr: string,
    @Query('sampleId') sampleId?: string,
    @Query('url') sampleUrl?: string,
  ) {
    await this.assertAdmin(req);
    AdminController.loadPersistence();

    AdminController.deletedDatasetIds.add(String(idStr));
    if (sampleId) AdminController.deletedDatasetIds.add(String(sampleId));
    if (sampleUrl) {
      const clean = sampleUrl.split('?')[0].split('#')[0];
      const fname = clean.split('/').pop() || '';
      if (fname) {
        AdminController.deletedDatasetIds.add(fname);
        AdminController.deletedDatasetIds.add(fname.replace(/\.[^/.]+$/, ''));
        AdminController.deletedDatasetIds.add(`s-${fname.replace(/\.[^/.]+$/, '')}`);
      }
    }

    // Only mark whole exercise deleted if deleting the full exercise slug dataset (not a sample or suffixed index)
    if (!idStr.startsWith('s-') && !/-\d+$/.test(idStr)) {
      const cleanSlug = idStr.replace(/^synced-/, '').replace(/^cloud-/, '');
      AdminController.deletedDatasetIds.add(cleanSlug);
      AdminController.deletedDatasetIds.add(normalizeExerciseKey(cleanSlug));
    }

    AdminController.inMemoryDatasets = AdminController.inMemoryDatasets.filter(
      (d) => d.id !== idStr
    );
    AdminController.savePersistence();
    return { success: true, message: `Dataset ${idStr} removed.` };
  }

  private static inMemoryDatasets: Array<{
    id: string;
    exerciseId: string | number;
    exerciseName: string;
    name: string;
    category: string;
    videoCount: number;
    uploadDate: string;
    status: 'Ready' | 'Processing' | 'Raw' | 'Archived';
    aiModelStatus: 'Active' | 'Training' | 'Untrained' | 'Failed';
    description?: string;
    samples?: Array<{
      id: string;
      url: string;
      label: string;
      duration?: string;
      createdAt?: string;
    }>;
  }> = [];

  private static scanSyncedDatasets(): any[] {
    // Pure Cloud Architecture: Render disk does not store or stream video files.
    // All datasets are hosted exclusively on Cloudinary and user uploads.
    return [];
  }
}



