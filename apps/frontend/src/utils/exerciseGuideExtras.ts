/**
 * FitSense Exercise Guide Extras
 * Provides Mind-Muscle Focus cues, Breathing/Tempo cadence,
 * and applicable camera positioning/angles for each exercise.
 */

export interface ExerciseGuideExtras {
  mindMuscle: {
    feelItIn: string;
    avoidFeelingIn: string;
  };
  cadence: {
    breathing: string;
    tempo: string;
  };
  cameraSetup: {
    angle: string;
    angleTip: string;
    height: string;
    distance: string;
  };
}

export function getExerciseGuideExtras(exercise: {
  id?: string;
  name: string;
  category?: string;
  targetMuscle?: string;
  primaryMuscles?: string;
  equipment?: string;
}): ExerciseGuideExtras {
  const norm = (exercise.name + ' ' + (exercise.id || '')).toLowerCase();

  // 1. SQUATS & LUNGES (Lower Body Push / Knee Dominant)
  if (norm.includes('split squat') || norm.includes('bulgarian')) {
    return {
      mindMuscle: {
        feelItIn: 'Front heel drive, deep glute stretch at bottom, and front quad burn.',
        avoidFeelingIn: 'Rear knee pressure on bench or lower back strain.',
      },
      cadence: {
        breathing: 'Inhale deep into core on descent • Exhale as you drive through front heel.',
        tempo: '2-1-1 • 2s lowering down, 1s brief pause at parallel, 1s strong drive up.',
      },
      cameraSetup: {
        angle: '45° Diagonal Angle',
        angleTip: 'Position camera at a 45° forward angle to monitor front knee depth and hip alignment simultaneously.',
        height: 'Waist Height (prop on bench or bottle)',
        distance: '6 to 8 feet away (head to feet visible)',
      },
    };
  }

  if (norm.includes('lunge')) {
    return {
      mindMuscle: {
        feelItIn: 'Front quad and working glute with strong heel contact.',
        avoidFeelingIn: 'Front knee jamming forward or back arching.',
      },
      cadence: {
        breathing: 'Inhale stepping and lowering • Exhale as you push back to tall standing.',
        tempo: '2-1-1 • 2s controlled lunge drop, 1s tap floor, 1s explosive pushback.',
      },
      cameraSetup: {
        angle: '45° Diagonal Angle',
        angleTip: '45° diagonal perspective captures knee tracking over toes plus front-to-back stride depth.',
        height: 'Waist Height (2.5–3.5 ft)',
        distance: '6 to 8 feet away',
      },
    };
  }

  if (norm.includes('squat')) {
    return {
      mindMuscle: {
        feelItIn: 'Front thighs (quads) and glutes driving up from parallel depth.',
        avoidFeelingIn: 'Knee joint shearing or lower back rounding/pinching.',
      },
      cadence: {
        breathing: 'Deep belly inhale holding brace down • Exhale forcefully out of the hole.',
        tempo: '3-1-1 • 3s smooth descent, 1s pause in parallel hole, 1s explosive drive up.',
      },
      cameraSetup: {
        angle: '45° Diagonal Angle',
        angleTip: '45° angle provides full visibility of hip crease depth while verifying knees do not cave inward.',
        height: 'Waist Height (prop against bottle/bench)',
        distance: '6 to 8 feet away (head to feet in frame)',
      },
    };
  }

  // 2. DEADLIFTS, RDLS & SWINGS (Hip Hinge / Posterior Chain)
  if (norm.includes('swing')) {
    return {
      mindMuscle: {
        feelItIn: 'Hamstrings loaded like a bowstring, glutes snapping shut at lockout.',
        avoidFeelingIn: 'Bending into a squat, lifting with your arms, or hyperextending lower back.',
      },
      cadence: {
        breathing: 'Sharp sniff inhale on back hike • Explosive hissing exhale on hip snap.',
        tempo: 'Explosive • Powerful 1s hip drive, floating apex, controlled 1s return hinge.',
      },
      cameraSetup: {
        angle: 'Side View (Profile 90°)',
        angleTip: 'Place phone directly to your side to verify explosive hip hinge and flat spine without squatting.',
        height: 'Waist Height (3 ft)',
        distance: '7 to 8 feet away',
      },
    };
  }

  if (norm.includes('romanian') || norm.includes('rdl') || norm.includes('deadlift')) {
    return {
      mindMuscle: {
        feelItIn: 'Intense hamstring stretch pushing hips back, glute lockout at top.',
        avoidFeelingIn: 'Lower back rounding or bar drifting away from your shins.',
      },
      cadence: {
        breathing: 'Inhale and brace core at the top • Exhale pushing floor away through hips.',
        tempo: '3-1-1 • 3s slow controlled hip slide back, 1s stretch pause, 1s hip drive.',
      },
      cameraSetup: {
        angle: 'Side View (Profile 90°)',
        angleTip: 'Place phone directly to your side to track neutral lumbar spine and bar shin proximity.',
        height: 'Waist Height (2.5–3.5 ft)',
        distance: '6 to 8 feet away',
      },
    };
  }

  // 3. ROWS & PULLS (Upper Back / Lats)
  if (norm.includes('row') || norm.includes('bent over')) {
    return {
      mindMuscle: {
        feelItIn: 'Lats squeezing down and back, driving elbows toward your hips.',
        avoidFeelingIn: 'Torso swinging with momentum or neck/trap shrugging.',
      },
      cadence: {
        breathing: 'Inhale extending arms down • Exhale pulling weight strictly toward ribs.',
        tempo: '2-1-2 • 1s pull, 1s peak lat contraction, 2s smooth eccentric stretch.',
      },
      cameraSetup: {
        angle: 'Side View (Profile 90°)',
        angleTip: 'Side profile verifies fixed 45° torso hinge and prevents momentum swinging.',
        height: 'Waist Height (3 ft)',
        distance: '6 to 8 feet away',
      },
    };
  }

  if (norm.includes('pull up') || norm.includes('chin up')) {
    return {
      mindMuscle: {
        feelItIn: 'Back wings (lats) pulling your chest up to the bar with hollow body.',
        avoidFeelingIn: 'Kipping legs, swinging torso, or excessive forearm strain.',
      },
      cadence: {
        breathing: 'Inhale in dead hang stretch • Exhale pulling chin over bar.',
        tempo: '1-1-2 • 1s strong pull, 1s chin-over-bar hold, 2s controlled descent.',
      },
      cameraSetup: {
        angle: 'Direct Front View (0°)',
        angleTip: 'Face camera directly to verify chin clearing bar and equal bilateral pull.',
        height: 'Chest to Waist Height (4 ft)',
        distance: '7 to 9 feet away',
      },
    };
  }

  // 4. PRESSES & PUSHES (Chest, Triceps, Shoulders)
  if (norm.includes('push up') || norm.includes('push-up') || norm.includes('pushup')) {
    return {
      mindMuscle: {
        feelItIn: 'Chest stretch at bottom, triceps and pecs locking out at top with braced abs.',
        avoidFeelingIn: 'Hips sagging toward floor or elbows flaring at 90° to ears.',
      },
      cadence: {
        breathing: 'Inhale lowering chest close to floor • Exhale pressing floor away.',
        tempo: '2-1-1 • 2s lowering down, 1s chest hover, 1s explosive push up.',
      },
      cameraSetup: {
        angle: 'Side View (Profile 90°)',
        angleTip: 'Position camera at side profile to verify straight plank line from head to heels.',
        height: 'Knee / Mat Height (1–2 ft)',
        distance: '5 to 7 feet away',
      },
    };
  }

  if (norm.includes('bench press')) {
    return {
      mindMuscle: {
        feelItIn: 'Pecs stretching deep at ribcage contact, pressing through palms.',
        avoidFeelingIn: 'Elbows flared perpendicular, shoulders rolling off the bench.',
      },
      cadence: {
        breathing: 'Inhale touching sternum with control • Exhale driving bar straight up.',
        tempo: '2-1-1 • 2s lowering, 1s chest touch, 1s press to lockout.',
      },
      cameraSetup: {
        angle: 'Side View (Profile 90°)',
        angleTip: 'Place phone on bench side to track bar vertical path and 45° elbow tuck.',
        height: 'Bench Height (1.5–2 ft)',
        distance: '5 to 7 feet away',
      },
    };
  }

  if (norm.includes('shoulder press') || norm.includes('overhead press')) {
    return {
      mindMuscle: {
        feelItIn: 'Front and side shoulders pressing overhead with braced core.',
        avoidFeelingIn: 'Leaning backward or overarching your lower spine.',
      },
      cadence: {
        breathing: 'Inhale lowering to chin level • Exhale locking arms overhead.',
        tempo: '2-1-1 • 2s lowering down, 1s bottom reset, 1s overhead punch.',
      },
      cameraSetup: {
        angle: 'Direct Front View (0°)',
        angleTip: 'Face camera directly to ensure balanced overhead extension and level shoulders.',
        height: 'Waist / Chest Height (3–4 ft)',
        distance: '6 to 8 feet away',
      },
    };
  }

  if (norm.includes('lateral raise')) {
    return {
      mindMuscle: {
        feelItIn: 'Side deltoids lifting weights outward like pouring a pitcher.',
        avoidFeelingIn: 'Shrugging neck traps or swinging torso with momentum.',
      },
      cadence: {
        breathing: 'Inhale lowering with resistance • Exhale sweeping arms to shoulder height.',
        tempo: '2-1-2 • 1s raise, 1s top parallel hold, 2s slow lowering.',
      },
      cameraSetup: {
        angle: 'Direct Front View (0°)',
        angleTip: 'Face camera directly to monitor parallel arm height and bilateral symmetry.',
        height: 'Waist Height (3 ft)',
        distance: '6 to 7 feet away',
      },
    };
  }

  if (norm.includes('curl')) {
    return {
      mindMuscle: {
        feelItIn: 'Bicep peak squeezing hard at the top with elbows pinned to ribs.',
        avoidFeelingIn: 'Elbows drifting forward or rocking your body back.',
      },
      cadence: {
        breathing: 'Inhale extending arms fully • Exhale curling weights toward shoulders.',
        tempo: '2-1-2 • 1s curl up, 1s peak squeeze, 2s resisting the way down.',
      },
      cameraSetup: {
        angle: 'Direct Front View (0°)',
        angleTip: 'Face camera directly to ensure elbows remain stationary pinned at your sides.',
        height: 'Waist Height (3 ft)',
        distance: '5 to 7 feet away',
      },
    };
  }

  // 5. CORE & PLANKS
  if (norm.includes('plank')) {
    return {
      mindMuscle: {
        feelItIn: 'Whole core braced like a shield, glutes clamped tight.',
        avoidFeelingIn: 'Lower back arching down or hips hiking into a tent pike.',
      },
      cadence: {
        breathing: 'Slow diaphragmatic breaths in through nose, out through pursed lips.',
        tempo: 'Isometric hold • Constant unwavering core tension throughout duration.',
      },
      cameraSetup: {
        angle: 'Side View (Profile 90°)',
        angleTip: 'Side profile is mandatory to monitor neutral spine line from shoulders to heels.',
        height: 'Floor / Mat Level (1 ft)',
        distance: '6 to 7 feet away',
      },
    };
  }

  if (norm.includes('crunch') || norm.includes('twist') || norm.includes('climber')) {
    return {
      mindMuscle: {
        feelItIn: 'Abdominals curling your ribcage down toward your pelvis.',
        avoidFeelingIn: 'Yanking your neck forward with your hands.',
      },
      cadence: {
        breathing: 'Inhale on extension • Forceful exhale on peak crunch contraction.',
        tempo: '2-1-1 • 1s crunch squeeze, 1s hold, 2s smooth return.',
      },
      cameraSetup: {
        angle: 'Side View (Profile 90°)',
        angleTip: 'Side profile tracks spinal flexion and prevents neck strain.',
        height: 'Floor / Mat Level (1 ft)',
        distance: '5 to 7 feet away',
      },
    };
  }

  // 6. DEFAULT FALLBACK
  return {
    mindMuscle: {
      feelItIn: `Target muscles (${exercise.primaryMuscles || 'primary agonists'}) contracting under control.`,
      avoidFeelingIn: 'Joint discomfort, excessive momentum, or lower back arching.',
    },
    cadence: {
      breathing: 'Inhale on the lowering phase • Exhale forcefully on the exertion drive.',
      tempo: '2-1-1 • 2s controlled eccentric, 1s pause, 1s explosive concentric.',
    },
    cameraSetup: {
      angle: '45° Diagonal or Front View',
      angleTip: 'Position phone propped against a bench or bottle with your full body clearly in frame.',
      height: 'Waist Height (3–4 ft)',
      distance: '6 to 8 feet away (head to feet visible)',
    },
  };
}

