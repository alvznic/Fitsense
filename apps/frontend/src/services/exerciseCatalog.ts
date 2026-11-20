/**
 * FitSense Exercise Catalog & Knowledge Base
 * Rich exercise metadata, muscular anatomy targets, pro coaching cues,
 * high-resolution fitness imagery, and computer vision tracking configurations.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface FormMistake {
  name: string;
  description: string;
  severity: 'High' | 'Medium' | 'Low';
}

export interface ExerciseDetail {
  id: string;
  name: string;
  category: 'Strength' | 'Bodyweight' | 'Core' | 'Cardio' | 'Mobility' | 'Flexibility';
  equipment: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  targetMuscle: string;
  primaryMuscles: string;
  secondaryMuscles: string;
  imageUrl: string;
  videoUrl?: string;
  referenceVideo?: {
    url: string;
    publicId?: string;
    label?: string;
    exerciseName?: string;
  };
  description: string;
  instructions: string[];
  formCues: string[];
  commonMistakes: FormMistake[];
  trackingPoints: string;
  modelId: string;
  themeColor: string;
}

export function normalizeExerciseKey(str: string | number = ''): string {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/([^s])s$/, '$1');
}

export const EXERCISE_CATALOG: Record<string, ExerciseDetail> = {
  dumbbell_bicep_curls: {
    id: 'dumbbell_bicep_curls',
    name: 'Dumbbell Bicep Curls',
    category: 'Strength',
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    targetMuscle: 'Biceps, Forearms',
    primaryMuscles: 'Biceps Brachii',
    secondaryMuscles: 'Brachialis, Forearm Flexors',
    imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=800&auto=format&fit=crop&q=80',
    description: 'Classic single-joint isolation movement for developing bicep peak, arm thickness, and forearm grip strength.',
    instructions: [
      'Stand tall with feet shoulder-width apart, holding dumbbells at your sides with palms forward.',
      'Pin your elbows firmly beside your ribcage without letting them swing forward.',
      'Curl the dumbbells upward by contracting your biceps until fully squeezed at chest level.',
      'Pause for 1 second at peak contraction, then lower slowly with a 2-3 second controlled tempo.',
    ],
    formCues: [
      'Pin elbows firmly to your ribcage with zero forward elbow drift',
      'Maintain an upright spine and avoid swinging the hips or torso',
      'Achieve full arm extension at the bottom of every repetition',
      'Squeeze biceps hard for 1 second at peak contraction',
    ],
    commonMistakes: [
      { name: 'Elbow Drift', description: 'Elbows moving forward turns the movement into a front delt raise.', severity: 'Medium' },
      { name: 'Torso Momentum', description: 'Using lower back extension to heave heavy dumbbells upward.', severity: 'High' },
      { name: 'Incomplete Range', description: 'Cutting the bottom extension short, reducing muscle fiber recruitment.', severity: 'Medium' },
      { name: 'Dropping Weights', description: 'Rushing the eccentric lowering phase without muscular tension.', severity: 'Low' },
    ],
    trackingPoints: 'Elbow flare, arm swing, full flexion angle, eccentric velocity',
    modelId: 'dumbbell_bicep_curls',
    themeColor: '#00F0FF',
  },

  barbell_bicep_curls: {
    id: 'barbell_bicep_curls',
    name: 'Barbell Bicep Curls',
    category: 'Strength',
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    targetMuscle: 'Biceps Brachii, Forearms',
    primaryMuscles: 'Biceps Brachii (Long & Short Heads)',
    secondaryMuscles: 'Brachialis, Brachioradialis',
    imageUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=800&auto=format&fit=crop&q=80',
    description: 'Heavy bilateral barbell movement allowing maximum mechanical overload on the biceps for mass and pulling power.',
    instructions: [
      'Grip the barbell with an underhand, shoulder-width grip while standing with an engaged core.',
      'Keep your upper arms stationary and elbows tucked at your sides.',
      'Curl the bar upward toward shoulder level until biceps are fully contracted.',
      'Lower the bar slowly under strict control until arms are fully extended.',
    ],
    formCues: [
      'Lock your elbows at your sides as fixed pivot points',
      'Keep wrists straight without excessive inward wrist curling',
      'Maintain solid abdominal bracing to protect the lumbar spine',
      'Avoid swinging or leaning back as the bar ascends',
    ],
    commonMistakes: [
      { name: 'Torso Heave', description: 'Leaning backward to gain momentum on heavy barbell lifts.', severity: 'High' },
      { name: 'Elbow Flare', description: 'Elbows drifting outward, shifting stress to anterior shoulders.', severity: 'Medium' },
      { name: 'Wrist Collapse', description: 'Letting wrists bend backward under heavy bar loading.', severity: 'Low' },
    ],
    trackingPoints: 'Barbell path, torso inclination, elbow angle, rep tempo',
    modelId: 'dumbbell_bicep_curls',
    themeColor: '#0284C7',
  },

  resistance_band_bicep_curls: {
    id: 'resistance_band_bicep_curls',
    name: 'Resistance Band Bicep Curls',
    category: 'Strength',
    equipment: 'Resistance Band',
    difficulty: 'Beginner',
    targetMuscle: 'Biceps, Forearms',
    primaryMuscles: 'Biceps Brachii',
    secondaryMuscles: 'Brachialis, Forearm Flexors',
    imageUrl: 'https://images.unsplash.com/photo-1598289431512-b97b0917affc?w=800&auto=format&fit=crop&q=80',
    description: 'Variable-resistance arm exercise delivering peak tension at maximum contraction with minimal joint strain.',
    instructions: [
      'Stand on the center of the resistance band with feet hip-width apart.',
      'Hold the handles with palms facing forward, arms extended at your sides.',
      'Curl upward against the elastic resistance until your hands reach chest height.',
      'Resist the elastic band pull as you lower your hands over 3 seconds.',
    ],
    formCues: [
      'Widen your foot stance to increase resistance band tension',
      'Maintain constant elastic tension throughout the entire repetition',
      'Never allow the band to snap your arms downward abruptly',
    ],
    commonMistakes: [
      { name: 'Band Snapback', description: 'Losing control during eccentric return phase.', severity: 'Medium' },
      { name: 'Slack at Bottom', description: 'Losing tension at bottom lockout due to loose band grip.', severity: 'Low' },
    ],
    trackingPoints: 'Contraction velocity, band stretch height, elbow position',
    modelId: 'dumbbell_bicep_curls',
    themeColor: '#0EA5E9',
  },

  dumbbell_lateral_raises: {
    id: 'dumbbell_lateral_raises',
    name: 'Dumbbell Lateral Raises',
    category: 'Strength',
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    targetMuscle: 'Lateral Deltoids',
    primaryMuscles: 'Lateral Deltoid',
    secondaryMuscles: 'Supraspinatus, Upper Trapezius',
    imageUrl: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=800&auto=format&fit=crop&q=80',
    description: 'Shoulder width isolation movement targeting the lateral deltoid head for a sculpted, capped physique.',
    instructions: [
      'Stand upright holding dumbbells at your thighs with palms facing each other and a slight forward hip hinge.',
      'With a slight bend in your elbows, raise the weights outward in the scapular plane (30 degrees forward of midline).',
      'Raise until your elbows are level with your shoulders, pouring water analogy with hands.',
      'Pause briefly at the peak, then lower smoothly over 2-3 seconds.',
    ],
    formCues: [
      'Lead with your elbows rather than wrists or hands',
      'Raise in the scapular plane, 30 degrees forward of your direct sides',
      'Keep shoulders depressed down without shrugging to your ears',
      'Control the lowering phase without dropping the dumbbells',
    ],
    commonMistakes: [
      { name: 'Trap Shrugging', description: 'Shoulders elevating toward ears, stealing tension from lateral delts.', severity: 'Medium' },
      { name: 'Hip Bounce', description: 'Bouncing knees and hips to launch weights upward.', severity: 'High' },
      { name: 'Hands Higher than Elbows', description: 'Internal rotation causing shoulder impingement risk.', severity: 'High' },
    ],
    trackingPoints: 'Arm elevation height, scapular plane angle, torso stability, bilateral symmetry',
    modelId: 'dumbbell_lateral_raises',
    themeColor: '#FF0055',
  },

  dumbbell_shrugs: {
    id: 'dumbbell_shrugs',
    name: 'Dumbbell Shrugs',
    category: 'Strength',
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    targetMuscle: 'Upper Trapezius',
    primaryMuscles: 'Upper Trapezius',
    secondaryMuscles: 'Levator Scapulae, Forearm Flexors',
    imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=800&auto=format&fit=crop&q=80',
    description: 'Trapezius isolation exercise elevating the shoulder girdle to build neck, upper back, and trap thickness.',
    instructions: [
      'Stand upright holding dumbbells at your sides with arms fully extended and palms facing your thighs.',
      'Elevate your shoulders straight up toward your ears in a pure vertical shrugging motion.',
      'Pause and squeeze your traps firmly at the peak contraction for 1 second.',
      'Lower the dumbbells under steady control back to the fully stretched starting position.',
    ],
    formCues: [
      'Shrug straight up and down without rolling your shoulders',
      'Keep your arms straight and do not bend your elbows to curl the weights',
      'Maintain an upright torso without swinging your body or leaning back',
      'Hold the peak contraction at the top of each rep',
    ],
    commonMistakes: [
      { name: 'Arm Bending', description: 'Bending elbows and curling weights with biceps instead of traps.', severity: 'High' },
      { name: 'Shoulder Rolling', description: 'Rolling shoulders in circles, creating rotator cuff impingement.', severity: 'High' },
      { name: 'Torso Momentum', description: 'Using hip thrust and lower back swing to bounce the dumbbells up.', severity: 'Medium' },
    ],
    trackingPoints: 'Trapezius vertical elevation, elbow lockout angle, torso sway stability',
    modelId: 'dumbbell_shrugs',
    themeColor: '#10B981',
  },

  resistance_band_lateral_raises: {
    id: 'resistance_band_lateral_raises',
    name: 'Resistance Band Lateral Raises',
    category: 'Strength',
    equipment: 'Resistance Band',
    difficulty: 'Beginner',
    targetMuscle: 'Lateral Deltoids',
    primaryMuscles: 'Lateral Deltoid',
    secondaryMuscles: 'Upper Trapezius, Core',
    imageUrl: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=800&auto=format&fit=crop&q=80',
    description: 'Joint-friendly shoulder exercise providing smooth accommodating resistance directly where delts are strongest.',
    instructions: [
      'Stand on the middle of the band, holding handles or ends down at your sides.',
      'With soft elbows, raise arms outward until elbows reach parallel with shoulders.',
      'Hold the peak contraction against the stretched band for 1 full second.',
      'Lower smoothly back to starting position without letting band jerk your arms down.',
    ],
    formCues: [
      'Keep shoulders pushed down away from your neck',
      'Maintain continuous band tension even at bottom position',
      'Control the return tempo without dropping arms',
    ],
    commonMistakes: [
      { name: 'Shrugging Upward', description: 'Over-activating upper traps to raise the band.', severity: 'Medium' },
      { name: 'Arm Jerking', description: 'Snapping arms upward instead of smooth delt contraction.', severity: 'Medium' },
    ],
    trackingPoints: 'Elbow elevation level, bilateral symmetry, head/neck alignment',
    modelId: 'dumbbell_lateral_raises',
    themeColor: '#E11D48',
  },

  resistance_band_shoulder_press: {
    id: 'resistance_band_shoulder_press',
    name: 'Resistance Band Shoulder Press',
    category: 'Strength',
    equipment: 'Resistance Band',
    difficulty: 'Beginner',
    targetMuscle: 'Shoulders, Triceps',
    primaryMuscles: 'Anterior Deltoid, Lateral Deltoid',
    secondaryMuscles: 'Triceps Brachii, Upper Trapezius',
    imageUrl: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=800&auto=format&fit=crop&q=80',
    description: 'Joint-friendly overhead press providing progressive accommodating tension to sculpt strong delts and triceps.',
    instructions: [
      'Stand on the center of the resistance band with feet shoulder-width apart.',
      'Bring handles to shoulder height with palms facing forward and elbows directly below hands.',
      'Press handles upward overhead smoothly until arms are fully extended without arching your spine.',
      'Lower handles back to shoulder level under continuous control against the elastic tension.',
    ],
    formCues: [
      'Brace core and squeeze glutes to keep your spine neutral and prevent back arching',
      'Press straight overhead vertically in line with your ears',
      'Control the eccentric descent against the band pull',
      'Keep wrists straight and stable throughout the press',
    ],
    commonMistakes: [
      { name: 'Arched Lower Back', description: 'Leaning back to push weights up using upper chest.', severity: 'High' },
      { name: 'Elbows Dropping', description: 'Letting elbows collapse too low between repetitions.', severity: 'Medium' },
      { name: 'Uneven Press', description: 'One arm pressing faster or higher than the other.', severity: 'Medium' },
    ],
    trackingPoints: 'Overhead lockout, bilateral symmetry, torso arch angle, elbow verticality',
    modelId: 'dumbbell_shoulder_press',
    themeColor: '#7000FF',
  },

  bodyweight_push_ups: {
    id: 'bodyweight_push_ups',
    name: 'Bodyweight Push-Ups',
    category: 'Bodyweight',
    equipment: 'Bodyweight',
    difficulty: 'Beginner',
    targetMuscle: 'Chest, Shoulders, Triceps, Core',
    primaryMuscles: 'Pectoralis Major',
    secondaryMuscles: 'Anterior Deltoids, Triceps Brachii, Rectus Abdominis',
    imageUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=800&auto=format&fit=crop&q=80',
    description: 'Foundational horizontal compound movement building upper-body pushing power, chest density, and total core rigidity.',
    instructions: [
      'Start in a high plank with hands slightly wider than shoulder-width, fingers spread forward.',
      'Engage glutes and brace your core so your body forms a straight line from head to heels.',
      'Lower your chest until 1-2 inches above the ground, tucking elbows at a 45-degree angle.',
      'Press the floor away explosively through palms back to full plank lockout.',
    ],
    formCues: [
      'Tuck elbows at 45 degrees, avoiding the dangerous T-shape flare',
      'Squeeze glutes and brace core to prevent lower back sagging',
      'Touch chest close to floor on every single repetition',
      'Keep head neutral without craning chin forward',
    ],
    commonMistakes: [
      { name: 'Hip Sagging', description: 'Pelvis dropping toward floor due to unbraced core.', severity: 'High' },
      { name: 'Flared Elbows', description: 'Elbows flared 90 degrees wide causing shoulder capsule strain.', severity: 'High' },
      { name: 'Half Reps', description: 'Stopping several inches above floor, missing chest stretch.', severity: 'Medium' },
      { name: 'Piked Hips', description: 'Sticking glutes up in the air to unload chest tension.', severity: 'Medium' },
    ],
    trackingPoints: 'Chest floor distance, elbow tuck angle, spine neutral alignment, lock out extension',
    modelId: 'bodyweight_push_ups',
    themeColor: '#FFB800',
  },

  pike_push_ups: {
    id: 'bodyweight_pike_push_ups',
    name: 'Bodyweight Pike Push-Ups',
    category: 'Bodyweight',
    equipment: 'Bodyweight',
    difficulty: 'Intermediate',
    targetMuscle: 'Shoulders, Upper Chest, Triceps',
    primaryMuscles: 'Anterior Deltoids, Upper Trapezius',
    secondaryMuscles: 'Triceps Brachii, Serratus Anterior',
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&auto=format&fit=crop&q=80',
    description: 'Bodyweight vertical pressing progression shifting body mass directly onto the shoulders and overhead stabilizers.',
    instructions: [
      'Begin in a downward-dog posture with hands shoulder-width and hips piked high.',
      'Look between your feet and shift weight onto balls of feet and palms.',
      'Lower the crown of your head forward in a tripod formation ahead of hands.',
      'Press firmly through hands back upward into high pike extension.',
    ],
    formCues: [
      'Keep hips piked high in an inverted V posture',
      'Head descends forward of your hands forming a tripod',
      'Lock out shoulders completely at the top of each repetition',
    ],
    commonMistakes: [
      { name: 'Hips Dropping', description: 'Collapsing into a regular push-up, losing shoulder load.', severity: 'High' },
      { name: 'Elbow Flaring', description: 'Flaring elbows outward instead of tracking backward.', severity: 'Medium' },
    ],
    trackingPoints: 'Hip height angle, head descent path, arm lockout extension',
    modelId: 'dumbbell_shoulder_press',
    themeColor: '#8B5CF6',
  },

  dumbbell_shoulder_press: {
    id: 'dumbbell_shoulder_press',
    name: 'Dumbbell Shoulder Press',
    category: 'Strength',
    equipment: 'Dumbbells',
    difficulty: 'Intermediate',
    targetMuscle: 'Shoulders, Triceps',
    primaryMuscles: 'Anterior & Lateral Deltoids',
    secondaryMuscles: 'Triceps Brachii, Upper Chest, Core',
    imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=80',
    description: 'Essential vertical press for building boulder shoulder caps, overhead strength, and upper body power.',
    instructions: [
      'Sit on a bench with back support or stand tall holding dumbbells at shoulder level.',
      'Rotate palms facing forward or slight semi-neutral grip, elbows directly under wrists.',
      'Press dumbbells smoothly upward until arms are extended overhead without clanking.',
      'Lower slowly over 2-3 seconds back to ear level under full control.',
    ],
    formCues: [
      'Brace core firmly to keep your lower back flat without excessive arching',
      'Keep pressing path in line with ears rather than pressing forward',
      'Do not clang dumbbells together violently at the top',
      'Lower weights to ear level for full muscle stretch',
    ],
    commonMistakes: [
      { name: 'Lumbar Hyperextension', description: 'Arching lower back backward to turn lift into an incline press.', severity: 'High' },
      { name: 'Flared Elbows', description: 'Elbows pressed too far backward stressing rotator cuffs.', severity: 'Medium' },
      { name: 'Partial Lockout', description: 'Failing to reach full overhead vertical arm alignment.', severity: 'Low' },
    ],
    trackingPoints: 'Overhead lockout, dumbbell symmetry, torso arch angle, elbow verticality',
    modelId: 'dumbbell_shoulder_press',
    themeColor: '#7000FF',
  },

  barbell_overhead_press: {
    id: 'barbell_overhead_press',
    name: 'Barbell Overhead Press',
    category: 'Strength',
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    targetMuscle: 'Deltoids, Upper Chest, Triceps',
    primaryMuscles: 'Anterior Deltoids, Medial Deltoids',
    secondaryMuscles: 'Triceps, Upper Trapezius, Abdominals',
    imageUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=800&auto=format&fit=crop&q=80',
    description: 'The definitive test of standing overhead pressing strength, thoracic mobility, and whole-body stability.',
    instructions: [
      'Rest barbell across front clavicles with hands just outside shoulders.',
      'Squeeze glutes, brace abs, and tilt chin back slightly to clear the bar path.',
      'Press bar vertically in a straight line, pulling head forward under the bar once cleared.',
      'Lock out overhead with bar centered over mid-foot, then lower under control.',
    ],
    formCues: [
      'Lock glutes and abs tight for an unyielding foundation',
      'Move your head around the bar path, not the bar around your head',
      'Finish with bar stacked over shoulders, hips, and midfoot',
    ],
    commonMistakes: [
      { name: 'Severe Back Arch', description: 'Leaning backward excessively under heavy bar loads.', severity: 'High' },
      { name: 'Looping Bar', description: 'Pushing bar forward in an arc instead of straight vertical line.', severity: 'High' },
    ],
    trackingPoints: 'Vertical bar path, head through window position, knee lock',
    modelId: 'dumbbell_shoulder_press',
    themeColor: '#6366F1',
  },

  barbell_back_squat: {
    id: 'barbell_back_squat',
    name: 'Barbell Back Squat',
    category: 'Strength',
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    targetMuscle: 'Quadriceps, Glutes, Hamstrings',
    primaryMuscles: 'Quadriceps, Gluteus Maximus',
    secondaryMuscles: 'Hamstrings, Spinal Erectors, Core',
    imageUrl: 'https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=800&auto=format&fit=crop&q=80',
    description: 'The king of lower-body compound lifts for maximum leg strength, athletic power, and total body muscle growth.',
    instructions: [
      'Rest barbell securely across upper traps, gripping bar with hands outside shoulders.',
      'Step out with feet shoulder-width apart, toes turned outward 15-30 degrees.',
      'Inhale deeply, brace abdominal wall 360 degrees, and push hips back while bending knees.',
      'Descend until your hip crease breaks below parallel with knee tops.',
      'Drive powerfully through mid-foot and heels to return upright.',
    ],
    formCues: [
      'Keep chest proud and upper back tight into the bar',
      'Knees track outward in line with your 2nd and 3rd toes',
      'Achieve parallel or sub-parallel depth on every repetition',
      'Distribute weight evenly across heels and midfoot',
    ],
    commonMistakes: [
      { name: 'Knee Valgus', description: 'Knees caving inward during ascent, placing severe strain on ACL.', severity: 'High' },
      { name: 'Heel Rise', description: 'Weight shifting forward onto toes, throwing balance forward.', severity: 'High' },
      { name: 'Butt Wink', description: 'Excessive lumbar flexion rounding at bottom of squat depth.', severity: 'Medium' },
    ],
    trackingPoints: 'Hip crease depth, knee valgus collapse, torso angle, heel grounding',
    modelId: 'bodyweight_squats',
    themeColor: '#10B981',
  },

  bodyweight_squats: {
    id: 'bodyweight_squats',
    name: 'Bodyweight Squats',
    category: 'Bodyweight',
    equipment: 'Bodyweight',
    difficulty: 'Beginner',
    targetMuscle: 'Quads, Glutes, Hamstrings',
    primaryMuscles: 'Quadriceps, Gluteus Maximus',
    secondaryMuscles: 'Hamstrings, Calves, Abdominals',
    imageUrl: 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=800&auto=format&fit=crop&q=80',
    description: 'Fundamental lower body movement establishing pristine hip mobility, leg endurance, and knee stability.',
    instructions: [
      'Stand with feet shoulder-width apart, arms held out in front for balance.',
      'Initiate by pushing hips back and bending knees simultaneously.',
      'Descend smoothly until thighs are parallel with the floor.',
      'Push through mid-foot and heels to return to standing lockout.',
    ],
    formCues: [
      'Keep chest elevated and eyes looking forward',
      'Track knees over toes without inward wobble',
      'Keep entire foot planted firmly on the floor',
    ],
    commonMistakes: [
      { name: 'Knees Caving', description: 'Knees collapsing inward during ascent phase.', severity: 'High' },
      { name: 'Shallow Depth', description: 'Stopping quarter-way down before thighs reach parallel.', severity: 'Medium' },
    ],
    trackingPoints: 'Squat depth ratio, knee alignment, torso tilt angle',
    modelId: 'bodyweight_squats',
    themeColor: '#059669',
  },

  barbell_deadlift: {
    id: 'barbell_deadlift',
    name: 'Barbell Deadlift',
    category: 'Strength',
    equipment: 'Barbell',
    difficulty: 'Advanced',
    targetMuscle: 'Posterior Chain, Glutes, Hamstrings, Back',
    primaryMuscles: 'Gluteus Maximus, Hamstrings, Spinal Erectors',
    secondaryMuscles: 'Latissimus Dorsi, Trapezius, Forearms, Core',
    imageUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=800&auto=format&fit=crop&q=80',
    description: 'Premier pulling lift building raw posterior chain horsepower, spinal resilience, and back density.',
    instructions: [
      'Stand with barbell centered over mid-foot, shins 1 inch away from the bar.',
      'Hinge at hips, bend knees slightly, and grip bar just outside your legs.',
      'Pull chest tall, depress lats into back pockets, and lock spine into neutral.',
      'Drive feet through floor, extending knees and hips simultaneously to stand tall.',
    ],
    formCues: [
      'Keep bar sliding directly against or close to shins and thighs',
      'Lock lats tight before the bar breaks off the floor',
      'Ascend hips and chest at the identical rate',
      'Stand tall at top without leaning back past neutral',
    ],
    commonMistakes: [
      { name: 'Cat Back Rounding', description: 'Lumbar flexion under load, putting disc structures at high risk.', severity: 'High' },
      { name: 'Bar Drift', description: 'Bar traveling forward away from legs increasing torque on spine.', severity: 'High' },
      { name: 'Hyperextension', description: 'Leaning excessively backward at lockout past straight posture.', severity: 'Medium' },
    ],
    trackingPoints: 'Lumbar curvature, bar distance from shins, hip hinge synchronization',
    modelId: 'barbell_deadlift',
    themeColor: '#10B981',
  },

  dumbbell_deadlift: {
    id: 'dumbbell_deadlift',
    name: 'Dumbbell Deadlift',
    category: 'Strength',
    equipment: 'Dumbbells',
    difficulty: 'Intermediate',
    targetMuscle: 'Posterior Chain, Glutes, Hamstrings, Back',
    primaryMuscles: 'Gluteus Maximus, Hamstrings, Spinal Erectors',
    secondaryMuscles: 'Quadriceps, Latissimus Dorsi, Forearms, Core',
    imageUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=800&auto=format&fit=crop&q=80',
    description: 'Full-depth conventional deadlift using dual dumbbells, targeting posterior chain horsepower with natural wrist freedom.',
    instructions: [
      'Stand tall with feet hip-to-shoulder width apart holding dumbbells alongside outer thighs.',
      'Hinge hips backward with soft knees and a flat back, lowering dumbbells toward mid-shin.',
      'Keep chest elevated and lats engaged throughout the descent.',
      'Drive powerfully through your heels and squeeze glutes to return to full standing lockout.',
    ],
    formCues: [
      'Keep dumbbells tracking close along the outer thighs and shins',
      'Maintain a neutral flat spine without curving the lower back',
      'Hinge at hips first before allowing knees to bend naturally',
      'Lock hips fully at the peak without arching lower back',
    ],
    commonMistakes: [
      { name: 'Lower Back Rounding', description: 'Allowing lumbar flexion under weight instead of hinging hips.', severity: 'High' },
      { name: 'Weights Drifting Outward', description: 'Allowing dumbbells to drift away from the legs, increasing lumbar torque.', severity: 'High' },
      { name: 'Hyperextending Spine', description: 'Over-leaning backward at the top of the repetition.', severity: 'Medium' },
    ],
    trackingPoints: 'Lumbar curvature, dumbbell distance from shins, hip hinge synchronization',
    modelId: 'barbell_deadlift',
    themeColor: '#10B981',
  },

  kettlebell_deadlift: {
    id: 'kettlebell_deadlift',
    name: 'Kettlebell Deadlift',
    category: 'Strength',
    equipment: 'Kettlebell',
    difficulty: 'Beginner',
    targetMuscle: 'Posterior Chain, Glutes, Hamstrings, Back',
    primaryMuscles: 'Gluteus Maximus, Hamstrings, Spinal Erectors',
    secondaryMuscles: 'Quadriceps, Latissimus Dorsi, Forearms, Core',
    imageUrl: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=800&auto=format&fit=crop&q=80',
    description: 'Essential foundational deadlift performed with a kettlebell directly between the feet, teaching strict hip-hinge mechanics.',
    instructions: [
      'Stand directly straddling the kettlebell with feet shoulder-width apart.',
      'Hinge deeply at hips with soft knees, reach down with straight arms, and grip the horn.',
      'Brace core, pack lats back and down, and lock spine into neutral alignment.',
      'Drive feet through the floor, extending knees and hips simultaneously to stand tall.',
    ],
    formCues: [
      'Keep kettlebell centered directly under your center of mass',
      'Pack lats into your back pockets before lifting the bell off the floor',
      'Drive through the heels and finish tall with glute contraction',
      'Lower under control by hinging hips back along the exact same path',
    ],
    commonMistakes: [
      { name: 'Squatting Instead of Hinging', description: 'Dropping hips too low into a knee-dominant squat rather than a hip hinge.', severity: 'Medium' },
      { name: 'Spinal Flexion', description: 'Curving the back when reaching for the handle from the floor.', severity: 'High' },
    ],
    trackingPoints: 'Hip hinge depth, spinal neutrality, knee-hip extension timing',
    modelId: 'barbell_deadlift',
    themeColor: '#10B981',
  },

  barbell_bench_press: {
    id: 'barbell_bench_press',
    name: 'Barbell Bench Press',
    category: 'Strength',
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    targetMuscle: 'Chest, Triceps, Anterior Deltoids',
    primaryMuscles: 'Pectoralis Major',
    secondaryMuscles: 'Anterior Deltoids, Triceps Brachii',
    imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=80',
    description: 'The definitive horizontal pressing benchmark for developing chest mass, shoulder girdle stability, and pressing power.',
    instructions: [
      'Lie flat on the bench with eyes directly under the racked bar, feet planted.',
      'Grip the bar slightly wider than shoulder-width, pulling shoulder blades together.',
      'Unrack, stabilize over mid-chest, and inhale as you lower the bar under control.',
      'Touch light chest contact, then press forcefully back up to arm lockout.',
    ],
    formCues: [
      'Squeeze shoulder blades back and down into the bench pad',
      'Keep elbows tucked at a 45 to 60 degree angle',
      'Maintain strong leg drive with heels glued to the floor',
    ],
    commonMistakes: [
      { name: 'Sternum Bouncing', description: 'Bouncing bar off ribcage instead of muscular control.', severity: 'High' },
      { name: 'Butt Lifting', description: 'Hips lifting off the bench pad to force leverage.', severity: 'Medium' },
      { name: 'Wrists Rolling', description: 'Wrists rolling back under bar weight causing joint strain.', severity: 'Low' },
    ],
    trackingPoints: 'Bar touch depth, elbow tuck angle, bar horizontal travel, wrist verticality',
    modelId: 'barbell_bench_press',
    themeColor: '#F59E0B',
  },

  dumbbell_bench_press: {
    id: 'dumbbell_bench_press',
    name: 'Dumbbell Bench Press',
    category: 'Strength',
    equipment: 'Dumbbells',
    difficulty: 'Intermediate',
    targetMuscle: 'Chest, Triceps, Shoulders',
    primaryMuscles: 'Pectoralis Major',
    secondaryMuscles: 'Anterior Deltoids, Triceps',
    imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=80',
    description: 'Dumbbell horizontal press allowing deeper pectoralis stretch, independent limb balance, and natural wrist rotation.',
    instructions: [
      'Lie back on bench holding dumbbells with arms extended over chest.',
      'Lower dumbbells slowly outward until dumbbells reach chest level.',
      'Press inward and upward along a natural arc until weights meet at the top.',
    ],
    formCues: [
      'Best View: 45° Diagonal or Side View',
      'Keep elbows tucked 45 to 75 degrees relative to torso',
      'Feel deep chest stretch at bottom without over-dropping shoulders',
      'Press through chest contraction rather than flinging weights',
    ],
    commonMistakes: [
      { name: 'Flared Elbows', description: 'Elbows flared 90 degrees stressing shoulders.', severity: 'High' },
      { name: 'Shortening ROM', description: 'Stopping way above chest.', severity: 'Medium' },
    ],
    trackingPoints: 'Elbow flexion depth, top lockout, elbow flare angle',
    modelId: 'barbell_bench_press',
    themeColor: '#F59E0B',
  },

  dumbbell_bulgarian_split_squats: {
    id: 'dumbbell_bulgarian_split_squats',
    name: 'Dumbbell Bulgarian Split Squats',
    category: 'Strength',
    equipment: 'Dumbbells',
    difficulty: 'Intermediate',
    targetMuscle: 'Quads, Glutes',
    primaryMuscles: 'Quadriceps, Gluteus Medius & Maximus',
    secondaryMuscles: 'Hamstrings, Calves, Core',
    imageUrl: 'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=800&auto=format&fit=crop&q=80',
    description: 'Unilateral powerhouse exercise resolving left-right strength imbalances and sculpting powerful glutes and quads.',
    instructions: [
      'Stand 2-3 feet in front of bench. Rest top of rear foot on the bench surface.',
      'Keep 85% of body weight rooted through your front foot.',
      'Descend straight down until rear knee hovers just above the floor.',
      'Drive through front heel and midfoot to return upright.',
    ],
    formCues: [
      'Keep front knee tracking directly over 2nd and 3rd toes',
      'Maintain an upright torso with a slight athletic forward hinge',
      'Control the descent smoothly without smashing rear knee',
    ],
    commonMistakes: [
      { name: 'Knee Collapse', description: 'Front knee wobbling inward toward body center.', severity: 'High' },
      { name: 'Front Heel Lift', description: 'Foot placed too close to bench causing heel to elevate.', severity: 'Medium' },
    ],
    trackingPoints: 'Front knee valgus, depth clearance, pelvic leveling',
    modelId: 'bulgarian_split_squats',
    themeColor: '#059669',
  },

  dumbbell_lunges: {
    id: 'dumbbell_forward_lunges',
    name: 'Dumbbell Forward Lunges',
    category: 'Strength',
    equipment: 'Dumbbells',
    difficulty: 'Beginner',
    targetMuscle: 'Quadriceps, Glutes, Hamstrings',
    primaryMuscles: 'Quadriceps, Gluteus Maximus',
    secondaryMuscles: 'Adductors, Calves, Core',
    imageUrl: 'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=800&auto=format&fit=crop&q=80',
    description: 'Dynamic single-leg movement cultivating functional balance, stride power, and unilateral quad strength.',
    instructions: [
      'Stand tall holding dumbbells at your sides.',
      'Take a large step forward and lower hips until both knees form 90-degree angles.',
      'Push off front foot firmly to return to the starting position.',
    ],
    formCues: [
      'Best View: 45° Diagonal Profile View',
      'Keep front knee directly above front ankle at bottom',
      'Torso stays tall and upright throughout the step',
      'Do not allow front heel to lift off the ground',
    ],
    commonMistakes: [
      { name: 'Forward Knee Drift', description: 'Knee shearing far forward past toes with heel elevated.', severity: 'Medium' },
      { name: 'Lateral Wobble', description: 'Losing balance and letting knees cave inward.', severity: 'High' },
    ],
    trackingPoints: 'Lunge depth angle, torso verticality, knee tracking',
    modelId: 'forward_lunges',
    themeColor: '#10B981',
  },

  kettlebell_russian_twists: {
    id: 'kettlebell_russian_twists',
    name: 'Kettlebell Russian Twists',
    category: 'Core',
    equipment: 'Kettlebell / Bodyweight',
    difficulty: 'Beginner',
    targetMuscle: 'Obliques, Abdominals',
    primaryMuscles: 'Internal & External Obliques',
    secondaryMuscles: 'Rectus Abdominis, Hip Flexors',
    imageUrl: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=800&auto=format&fit=crop&q=80',
    description: 'Rotational core powerhouse training rotational kinetic chain strength and athletic abdominal control.',
    instructions: [
      'Sit on floor with knees bent and feet elevated 2 inches off ground.',
      'Lean torso backward 45 degrees to engage deep abdominals.',
      'Rotate kettlebell across your torso from hip to hip in a controlled arc.',
    ],
    formCues: [
      'Rotate through your thoracic ribcage, not just swinging arms',
      'Keep chest elevated without hunching back into a ball',
      'Breathe steadily with each rotation',
    ],
    commonMistakes: [
      { name: 'Lumbar Collapse', description: 'Rounding lower back severely and losing abdominal brace.', severity: 'High' },
      { name: 'Arm Swinging', description: 'Swinging arms across body without actually rotating the torso.', severity: 'Medium' },
    ],
    trackingPoints: 'Torso lean angle, rotational excursion, chest openness',
    modelId: 'russian_twists',
    themeColor: '#EC4899',
  },

  burpees: {
    id: 'bodyweight_burpees',
    name: 'Bodyweight Burpees',
    category: 'Cardio',
    equipment: 'Bodyweight',
    difficulty: 'Advanced',
    targetMuscle: 'Full Body, Cardiovascular',
    primaryMuscles: 'Quadriceps, Chest, Deltoids',
    secondaryMuscles: 'Calves, Core, Triceps',
    imageUrl: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=800&auto=format&fit=crop&q=80',
    description: 'High-intensity conditioning builder elevating VO2 max, explosive hip extension, and anaerobic stamina.',
    instructions: [
      'Drop from standing into a squat, placing palms firmly on floor.',
      'Kick feet back into a plank, lowering chest smoothly to ground.',
      'Press up, jump feet forward back under hips, and leap vertically with arms overhead.',
    ],
    formCues: [
      'Land softly on balls of feet with bent knees',
      'Maintain braced plank during the ground touch',
      'Achieve full vertical hip extension on the jump',
    ],
    commonMistakes: [
      { name: 'Lower Back Dip', description: 'Letting spine collapse downward when kicking feet back.', severity: 'High' },
      { name: 'Stiff Landing', description: 'Landing with locked knees absorbing shock into joints.', severity: 'High' },
    ],
    trackingPoints: 'Ground transition speed, jump verticality, plank alignment',
    modelId: 'bodyweight_push_ups',
    themeColor: '#EF4444',
  },

  mountain_climbers: {
    id: 'bodyweight_mountain_climbers',
    name: 'Bodyweight Mountain Climbers',
    category: 'Cardio',
    equipment: 'Bodyweight',
    difficulty: 'Beginner',
    targetMuscle: 'Core, Hip Flexors, Shoulders',
    primaryMuscles: 'Rectus Abdominis, Hip Flexors',
    secondaryMuscles: 'Anterior Deltoids, Calves',
    imageUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=800&auto=format&fit=crop&q=80',
    description: 'Plank-based metabolic conditioner strengthening core endurance and shoulder girdle stability under speed.',
    instructions: [
      'Start in high plank with palms directly under shoulders.',
      'Drive one knee forward toward chest without letting hips pike.',
      'Quickly alternate legs in a smooth running cadence.',
    ],
    formCues: [
      'Keep shoulders pinned directly over wrists',
      'Hips stay level and low in a straight plank line',
      'Drive knees directly forward rather than outward',
    ],
    commonMistakes: [
      { name: 'Hips Piking', description: 'Raising glutes into air to reduce abdominal load.', severity: 'Medium' },
      { name: 'Shoulders Shifting', description: 'Drifting body backward off wrists.', severity: 'Medium' },
    ],
    trackingPoints: 'Knee drive distance, hip level consistency, cadence',
    modelId: 'mountain_climbers',
    themeColor: '#F59E0B',
  },

  bodyweight_calf_raises: {
    id: 'bodyweight_calf_raises',
    name: 'Bodyweight Calf Raises',
    category: 'Strength',
    equipment: 'Bodyweight',
    difficulty: 'Beginner',
    targetMuscle: 'Calves',
    primaryMuscles: 'Gastrocnemius, Soleus',
    secondaryMuscles: 'Tibialis Posterior',
    imageUrl: 'https://images.unsplash.com/photo-1508215885820-4523e431397b?w=800&auto=format&fit=crop&q=80',
    description: 'Lower leg isolation movement building ankle resilience, explosive calf power, and Achilles tendon health.',
    instructions: [
      'Stand tall with feet hip-width apart, holding a wall or rail for balance.',
      'Rise up onto the balls of your feet as high as possible.',
      'Hold the peak contraction for 1-2 seconds, then lower slowly.',
    ],
    formCues: [
      'Drive through the big toe and ball of foot',
      'Avoid rolling ankles outward at peak height',
      'Pause for 1 second at top contraction',
    ],
    commonMistakes: [
      { name: 'Ankle Supination', description: 'Rolling weight onto outer edge of feet.', severity: 'Medium' },
      { name: 'Bouncing Reps', description: 'Rushing reps without pausing at peak contraction.', severity: 'Low' },
    ],
    trackingPoints: 'Ankle extension height, pause duration, heel descent',
    modelId: 'bodyweight_calf_raises',
    themeColor: '#14B8A6',
  },

  banded_glute_bridges: {
    id: 'banded_glute_bridges',
    name: 'Banded Glute Bridges',
    category: 'Strength',
    equipment: 'Resistance Band',
    difficulty: 'Beginner',
    targetMuscle: 'Glutes, Hamstrings',
    primaryMuscles: 'Gluteus Maximus, Gluteus Medius',
    secondaryMuscles: 'Hamstrings, Core',
    imageUrl: 'https://images.unsplash.com/photo-1518310383802-640c2de311b2?w=800&auto=format&fit=crop&q=80',
    description: 'Premier glute activation exercise awakening posterior chain power and stabilizing the pelvic girdle.',
    instructions: [
      'Lie on back with loop band above knees, feet flat on floor hip-width apart.',
      'Push knees outward against band tension and drive through heels.',
      'Bridge hips up until thighs and torso align in a straight plane.',
      'Squeeze glutes hard for 2 seconds at top, then lower smoothly.',
    ],
    formCues: [
      'Maintain constant outward knee pressure against band',
      'Keep ribcage down and avoid hyperextending lumbar spine',
      'Drive through heels and squeeze glutes hard at the top',
    ],
    commonMistakes: [
      { name: 'Lower Back Arching', description: 'Arching spine instead of true hip extension.', severity: 'High' },
      { name: 'Knee Collapse', description: 'Letting band drag knees inward.', severity: 'Medium' },
    ],
    trackingPoints: 'Hip elevation plane, knee outward angle, hold duration',
    modelId: 'banded_glute_bridges',
    themeColor: '#D946EF',
  },

  pull_up: {
    id: 'pull_up_bar_pull_ups',
    name: 'Pull-Up Bar Pull-Ups',
    category: 'Strength',
    equipment: 'Pull-Up Bar',
    difficulty: 'Advanced',
    targetMuscle: 'Back, Lats, Biceps',
    primaryMuscles: 'Latissimus Dorsi',
    secondaryMuscles: 'Biceps Brachii, Rhomboids, Trapezius',
    imageUrl: 'https://images.unsplash.com/photo-1597452485669-2c7bb5fef90d?w=800&auto=format&fit=crop&q=80',
    description: 'The premier upper-body vertical pulling benchmark building back width, pulling strength, and grip resilience.',
    instructions: [
      'Grip the bar with an overhand grip slightly wider than shoulders.',
      'Hang with arms fully extended and engage shoulder blades downward.',
      'Pull chest up toward bar by driving elbows down into back pockets.',
      'Clear bar with chin, hold for 1 second, and lower under control.',
    ],
    formCues: [
      'Initiate every pull by depressing scapulae down',
      'Drive elbows down towards hips rather than pulling with forearms',
      'Avoid swinging legs or using kipping momentum',
    ],
    commonMistakes: [
      { name: 'Kipping', description: 'Swinging legs to bypass back muscular engagement.', severity: 'Medium' },
      { name: 'Half Hang', description: 'Failing to reach full dead hang extension at bottom.', severity: 'Medium' },
    ],
    trackingPoints: 'Chin elevation over bar, dead hang extension, torso sway',
    modelId: 'pull_ups',
    themeColor: '#3B82F6',
  },

  plank: {
    id: 'bodyweight_plank',
    name: 'Bodyweight Plank',
    category: 'Core',
    equipment: 'Bodyweight',
    difficulty: 'Beginner',
    targetMuscle: 'Deep Core, Abdominals',
    primaryMuscles: 'Transverse Abdominis, Rectus Abdominis',
    secondaryMuscles: 'Anterior Deltoids, Glutes, Quadriceps',
    imageUrl: 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=800&auto=format&fit=crop&q=80',
    description: 'Isometric anti-extension core staple building endurance, spinal protection, and abdominal tension.',
    instructions: [
      'Rest on forearms with elbows directly under shoulders.',
      'Extend legs straight back, resting on balls of feet.',
      'Tighten abs, squeeze glutes, and tuck tailbone slightly.',
      'Hold rigid bridge posture while breathing rhythmically.',
    ],
    formCues: [
      'Tuck tailbone slightly to engage lower abdominals',
      'Push floor away with forearms so shoulder blades stay flat',
      'Keep eyes looking at the floor between forearms',
    ],
    commonMistakes: [
      { name: 'Sagging Hips', description: 'Pelvis sinking down, straining lumbar vertebrae.', severity: 'High' },
      { name: 'Piked Glutes', description: 'Hiking hips into air to unload abdominal core.', severity: 'Medium' },
    ],
    trackingPoints: 'Spinal line deviation, hip sag detection, duration timer',
    modelId: 'bodyweight_plank',
    themeColor: '#0284C7',
  },

  goblet_squats_kettlebell: {
    id: 'goblet_squats_kettlebell',
    name: 'Goblet Squats Kettlebell',
    category: 'Strength',
    equipment: 'Kettlebell',
    difficulty: 'Intermediate',
    targetMuscle: 'Quadriceps, Glutes, Core',
    primaryMuscles: 'Quadriceps, Gluteus Maximus',
    secondaryMuscles: 'Core Stabilizers, Upper Back',
    imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=80',
    description: 'Front-loaded kettlebell squat reinforcing deep knee-over-toe tracking, upright thoracic posture, and glute drive.',
    instructions: [
      'Hold a kettlebell by the horns close against your upper chest with elbows tucked downward.',
      'Stand with feet slightly wider than shoulder-width and toes turned slightly outward.',
      'Inhale, brace your core, and sit hips back and down until thighs reach parallel or below.',
      'Drive evenly through midfoot and heels to stand tall without leaning forward.',
    ],
    formCues: [
      'Keep the kettlebell anchored tightly against your sternum',
      'Push knees out in line with your toes throughout the descent',
      'Maintain an upright chest without rounding your lower back',
    ],
    commonMistakes: [
      { name: 'Kettlebell Drifting Forward', description: 'Letting the weight pull away from the chest and straining the lower back.', severity: 'High' },
      { name: 'Knee Valgus Collapse', description: 'Allowing knees to cave inward at the bottom of the squat.', severity: 'High' },
    ],
    trackingPoints: 'Squat depth angle, knee valgus alignment, upright torso posture',
    modelId: 'goblet_squats_kettlebell',
    themeColor: '#F43F5E',
  },

  kettlebell_overhead_press: {
    id: 'kettlebell_overhead_press',
    name: 'Kettlebell Overhead Press',
    category: 'Strength',
    equipment: 'Kettlebell',
    difficulty: 'Intermediate',
    targetMuscle: 'Shoulders, Triceps, Core',
    primaryMuscles: 'Anterior & Lateral Deltoids',
    secondaryMuscles: 'Triceps Brachii, Core Stabilizers',
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&auto=format&fit=crop&q=80',
    description: 'Strict overhead kettlebell press building shoulder stability, triceps strength, and anti-extension trunk control.',
    instructions: [
      'Clean or rack the kettlebell at shoulder height with wrist straight and forearm vertical.',
      'Brace your abs and squeeze glutes before initiating the press.',
      'Press the kettlebell straight overhead until elbow locks out cleanly beside your ear.',
      'Lower back to the front rack position under controlled tension.',
    ],
    formCues: [
      'Keep ribcage stacked over pelvis without arching your lower back',
      'Maintain a neutral wrist aligned directly over your forearm',
      'Control the descent back into the rack position',
    ],
    commonMistakes: [
      { name: 'Lower Back Hyperextension', description: 'Arching the lumbar spine to compensate for shoulder mobility limits.', severity: 'High' },
      { name: 'Bent Wrist', description: 'Allowing the kettlebell to pull the wrist backward under load.', severity: 'Medium' },
    ],
    trackingPoints: 'Overhead lockout path, ribcage neutrality, elbow verticality',
    modelId: 'kettlebell_overhead_press',
    themeColor: '#F43F5E',
  },

  kettlebell_lunges: {
    id: 'kettlebell_forward_lunges',
    name: 'Kettlebell Forward Lunges',
    category: 'Strength',
    equipment: 'Kettlebell',
    difficulty: 'Intermediate',
    targetMuscle: 'Quadriceps, Glutes, Hamstrings',
    primaryMuscles: 'Quadriceps, Gluteus Maximus',
    secondaryMuscles: 'Adductors, Calves, Core',
    imageUrl: 'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=800&auto=format&fit=crop&q=80',
    description: 'Unilateral lower-body lunge loaded with a kettlebell to strengthen leg drive, hip stability, and balance.',
    instructions: [
      'Hold a kettlebell securely in the goblet position at chest level or at your side.',
      'Step forward with control and lower hips until both knees approach 90 degrees.',
      'Push firmly through your front heel and midfoot to return tall.',
    ],
    formCues: [
      'Keep front knee aligned directly over toes',
      'Stay tall through your torso without pitching forward',
      'Keep front heel planted firmly on the floor',
    ],
    commonMistakes: [
      { name: 'Balance Wobble', description: 'Stepping on a tightrope line instead of hip-width tracks.', severity: 'Medium' },
      { name: 'Knee Caving Inward', description: 'Letting the lead knee drift medially during the ascent.', severity: 'High' },
    ],
    trackingPoints: 'Lunge depth angle, torso verticality, front knee alignment',
    modelId: 'bodyweight_squats',
    themeColor: '#10B981',
  },

  kettlebell_romanian_deadlift: {
    id: 'kettlebell_romanian_deadlift',
    name: 'Kettlebell Romanian Deadlift',
    category: 'Strength',
    equipment: 'Kettlebell',
    difficulty: 'Intermediate',
    targetMuscle: 'Hamstrings, Glutes, Lower Back',
    primaryMuscles: 'Hamstrings, Gluteus Maximus',
    secondaryMuscles: 'Erector Spinae, Core',
    imageUrl: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=800&auto=format&fit=crop&q=80',
    description: 'Posterior-chain kettlebell hip hinge targeting hamstring length, glute power, and flat-back bracing.',
    instructions: [
      'Stand tall with feet hip-width apart, gripping the kettlebell handle with both hands in front of your thighs.',
      'Maintain a soft 15-degree knee bend and lock shoulders back.',
      'Push hips straight backward as the kettlebell slides vertically along your legs until mid-shin.',
      'Drive hips forward powerfully through your heels to stand upright.',
    ],
    formCues: [
      'Initiate by pushing hips straight behind you rather than bending knees',
      'Keep spine flat from head to tailbone throughout the hinge',
      'Lower only as far as hamstring flexibility allows with a flat back',
    ],
    commonMistakes: [
      { name: 'Lumbar Rounding', description: 'Allowing the lower back to curve instead of hinging at the hips.', severity: 'High' },
      { name: 'Kettlebell Drifting Forward', description: 'Letting the weight swing out away from the shins.', severity: 'Medium' },
    ],
    trackingPoints: 'Hip hinge depth, flat spinal alignment, knee soft-lock consistency',
    modelId: 'barbell_deadlift',
    themeColor: '#F43F5E',
  },

  kettlebell_rows: {
    id: 'kettlebell_rows',
    name: 'Kettlebell Rows',
    category: 'Strength',
    equipment: 'Kettlebell',
    difficulty: 'Intermediate',
    targetMuscle: 'Upper Back, Lats, Biceps',
    primaryMuscles: 'Latissimus Dorsi, Rhomboids',
    secondaryMuscles: 'Biceps Brachii, Rear Deltoids, Core',
    imageUrl: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=800&auto=format&fit=crop&q=80',
    description: 'Hinged kettlebell pulling movement strengthening lats, rhomboids, and postural mid-back endurance.',
    instructions: [
      'Hinge hips back around 45 degrees with a flat back, holding the kettlebell with arm extended.',
      'Pull the kettlebell smoothly toward your hip crease by driving your elbow upward.',
      'Squeeze your shoulder blade back at the top, then lower under control.',
    ],
    formCues: [
      'Keep spine neutral without twisting or jerking your torso',
      'Row elbow toward your hip rather than shrugging your shoulder',
      'Lower all the way down to a full lat stretch on each rep',
    ],
    commonMistakes: [
      { name: 'Torso Jerking', description: 'Using lower back momentum to heave the kettlebell up.', severity: 'Medium' },
      { name: 'Rounded Upper Back', description: 'Losing thoracic posture while fatigued.', severity: 'High' },
    ],
    trackingPoints: 'Spinal neutrality, elbow pull height, scapular retraction',
    modelId: 'barbell_bent_over_row',
    themeColor: '#0284C7',
  },

  kettlebell_swings: {
    id: 'kettlebell_swings',
    name: 'Kettlebell Swings',
    category: 'Strength',
    equipment: 'Kettlebell',
    difficulty: 'Intermediate',
    targetMuscle: 'Glutes, Hamstrings, Core',
    primaryMuscles: 'Gluteus Maximus, Hamstrings',
    secondaryMuscles: 'Core Stabilizers, Shoulders, Lats',
    imageUrl: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=800&auto=format&fit=crop&q=80',
    description: 'Explosive posterior-chain hip snap driving metabolic conditioning and glute-hamstring power.',
    instructions: [
      'Stand with feet slightly wider than shoulder-width and grip the kettlebell with both hands.',
      'Hinge hips backward to hike the bell high between your thighs.',
      'Snap hips forward forcefully to float the kettlebell to chest height with relaxed arms.',
      'Let the bell fall back into the hip hinge and repeat continuously.',
    ],
    formCues: [
      'Best View: 90° Side Profile View',
      'Power comes from snapping hips through, not lifting with shoulders',
      'Stand into a tall plank with braced abs at the top of each swing',
      'Keep your lower back flat throughout every hinge',
    ],
    commonMistakes: [
      { name: 'Squatting the Swing', description: 'Bending knees excessively instead of hinging the hips.', severity: 'Medium' },
      { name: 'Lumbar Hyperextension', description: 'Leaning backward past vertical at the top of the swing.', severity: 'High' },
    ],
    trackingPoints: 'Hip hinge timing, standing lockout alignment, float height',
    modelId: 'kettlebell_swings',
    themeColor: '#F43F5E',
  },

  bodyweight_lunges: {
    id: 'bodyweight_forward_lunges',
    name: 'Bodyweight Forward Lunges',
    category: 'Bodyweight',
    equipment: 'Bodyweight',
    difficulty: 'Beginner',
    targetMuscle: 'Quadriceps, Glutes, Hamstrings',
    primaryMuscles: 'Quadriceps, Gluteus Maximus',
    secondaryMuscles: 'Calves, Core Stabilizers',
    imageUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=800&auto=format&fit=crop&q=80',
    description: 'Bodyweight split-stance forward lunge improving single-leg strength, hip balance, and stride control.',
    instructions: [
      'Stand upright with feet hip-width apart and hands on your hips or clasped at chest level.',
      'Step one foot forward and lower slowly until both knees reach 90-degree bends.',
      'Push cleanly through your front foot to return to standing and alternate sides.',
    ],
    formCues: [
      'Best View: 45° Diagonal Profile View',
      'Keep your front knee tracking directly over your toes',
      'Keep chest upright and core braced through every stride',
      'Control the descent without slamming the back knee down',
    ],
    commonMistakes: [
      { name: 'Knee Valgus Collapse', description: 'Front knee drifting inward while rising out of the lunge.', severity: 'High' },
      { name: 'Heel Lifting', description: 'Shifting weight onto toes instead of pushing through full foot.', severity: 'Medium' },
    ],
    trackingPoints: 'Knee flexion depth, torso verticality, stride symmetry',
    modelId: 'forward_lunges',
    themeColor: '#059669',
  },

  barbell_bent_over_row: {
    id: 'barbell_bent_over_row',
    name: 'Barbell Bent-Over Row',
    category: 'Strength',
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    targetMuscle: 'Upper Back, Lats, Rhomboids',
    primaryMuscles: 'Latissimus Dorsi, Rhomboids, Middle Trapezius',
    secondaryMuscles: 'Biceps Brachii, Posterior Deltoids, Erector Spinae',
    imageUrl: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=800&auto=format&fit=crop&q=80',
    description: 'Premier compound horizontal pulling movement building dense back thickness, scapular stability, and postural pulling power.',
    instructions: [
      'Stand with feet hip-width apart, gripping the barbell with an overhand shoulder-width grip.',
      'Hinge at hips to a 45 to 60-degree angle with knees slightly soft and spine completely flat.',
      'Pull the bar upward toward your lower ribcage by driving your elbows up and back.',
      'Squeeze shoulder blades firmly for 1 second at peak contraction, then lower with control.',
    ],
    formCues: [
      'Best View: 90° Side Profile View (place phone at waist height 6-8 ft away)',
      'Hinge torso to 45-60 degrees and maintain a flat rigid spine',
      'Drive elbows up and back past your ribcage without jerking your torso',
      'Lower smoothly to full arm hang on every rep',
    ],
    commonMistakes: [
      { name: 'Rounded Back', description: 'Curving the lumbar spine under load, risking spinal injury.', severity: 'High' },
      { name: 'Standing Too Upright', description: 'Using momentum and standing too high turns it into a shrug.', severity: 'Medium' },
      { name: 'Elbow Flare', description: 'Flaring elbows 90 degrees wide instead of tucking back.', severity: 'Medium' },
    ],
    trackingPoints: 'Hip hinge angle, flat spinal alignment, elbow drive height, tempo',
    modelId: 'barbell_bent_over_row',
    themeColor: '#0284C7',
  },

  dumbbell_skull_crushers: {
    id: 'dumbbell_skull_crushers',
    name: 'Dumbbell Skull Crushers',
    category: 'Strength',
    equipment: 'Dumbbells',
    difficulty: 'Intermediate',
    targetMuscle: 'Triceps Brachii',
    primaryMuscles: 'Triceps Brachii (Medial, Lateral & Long Heads)',
    secondaryMuscles: 'Forearms, Anterior Deltoids',
    imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=800&auto=format&fit=crop&q=80',
    description: 'Direct triceps isolation exercise building horseshoe tricep mass, elbow lockout strength, and tendon integrity.',
    instructions: [
      'Lie flat on a bench or mat holding dumbbells with arms extended straight up over your chest.',
      'Fix your upper arms in place perpendicular to your torso or slightly angled back toward your head.',
      'Bend at your elbows to slowly lower the dumbbells toward your temples or forehead.',
      'Contract triceps forcefully to extend your arms back to full lockout at the top.',
    ],
    formCues: [
      'Best View: 90° Side Profile View (perpendicular to your bench or mat)',
      'Lock upper arms stationary in space with zero forward elbow drift',
      'Keep elbows tucked narrow and parallel without flaring outward',
      'Control the lowering phase to protect your elbows and forehead',
      'Achieve complete tricep lockout at the top',
    ],
    commonMistakes: [
      { name: 'Elbow Drift', description: 'Letting upper arms swing forward turns it into a chest press.', severity: 'Medium' },
      { name: 'Flared Elbows', description: 'Elbows flaring wide strains the medial elbow tendon.', severity: 'High' },
      { name: 'Incomplete Lockout', description: 'Cutting top extension short misses peak triceps contraction.', severity: 'Low' },
    ],
    trackingPoints: 'Elbow flexion angle, upper arm drift stability, full lockout extension',
    modelId: 'dumbbell_skull_crushers',
    themeColor: '#8B5CF6',
  },

  kettlebell_tricep_extensions: {
    id: 'kettlebell_tricep_extensions',
    name: 'Kettlebell Overhead Tricep Extensions',
    category: 'Strength',
    equipment: 'Kettlebell',
    difficulty: 'Intermediate',
    targetMuscle: 'Triceps Brachii (Long Head)',
    primaryMuscles: 'Triceps Brachii Long Head',
    secondaryMuscles: 'Shoulders, Core Stabilizers',
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&auto=format&fit=crop&q=80',
    description: 'Overhead tricep extension maximizing long-head stretch for complete arm thickness and overhead stability.',
    instructions: [
      'Stand tall with core braced, holding the kettlebell overhead by the horns with both hands.',
      'Keep upper arms close to your ears pointing straight up.',
      'Inhale and lower the weight behind your head until your elbows reach approximately 90 degrees.',
      'Exhale and extend your arms back overhead to a strong lockout without arching your spine.',
    ],
    formCues: [
      'Best View: Side or 45° Profile View (phone at chest height 6-8 ft away)',
      'Keep upper arms vertical and pinned close to your ears',
      'Tuck elbows narrow without flaring wide',
      'Brace core to prevent hyperextending your lower back',
      'Press all the way to complete overhead lockout',
    ],
    commonMistakes: [
      { name: 'Lower Back Arching', description: 'Flaring ribs and hyperextending lumbar spine.', severity: 'High' },
      { name: 'Flared Elbows', description: 'Elbows drifting outward away from head.', severity: 'Medium' },
      { name: 'Incomplete Extension', description: 'Stopping before arms are fully extended overhead.', severity: 'Low' },
    ],
    trackingPoints: 'Overhead arm angle, elbow flare distance, spine neutrality',
    modelId: 'kettlebell_tricep_extensions',
    themeColor: '#8B5CF6',
  },

  bulgarian_split_squats: {
    id: 'bulgarian_split_squats',
    name: 'Bulgarian Split Squats',
    category: 'Strength',
    equipment: 'Bodyweight / Dumbbells',
    difficulty: 'Intermediate',
    targetMuscle: 'Quadriceps, Glutes, Hamstrings',
    primaryMuscles: 'Quadriceps, Gluteus Maximus & Medius',
    secondaryMuscles: 'Hamstrings, Calves, Core Stabilizers',
    imageUrl: 'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=800&auto=format&fit=crop&q=80',
    description: 'Unilateral squat variation that corrects strength imbalances, builds massive quad depth, and unlocks hip mobility.',
    instructions: [
      'Stand 2 to 3 feet in front of a bench or chair and place the top of one foot on the bench behind you.',
      'Root 85% of your weight through your front foot and keep your torso tall with a proud chest.',
      'Lower your hips straight down until your front thigh is parallel to the ground (front knee at ~90°).',
      'Drive powerfully through your front heel and midfoot to return to full standing lockout.',
    ],
    formCues: [
      'Best View: 45° Diagonal Profile View (so front knee and rear foot are both visible)',
      'Descend until your front thigh is parallel to the ground',
      'Keep your front knee tracking straight over your second toe (no caving in)',
      'Maintain an upright torso with spine neutral throughout',
      'Drive through front heel to stand tall at the top',
    ],
    commonMistakes: [
      { name: 'Knee Valgus', description: 'Front knee collapsing inward upon driving upward.', severity: 'High' },
      { name: 'Shallow Depth', description: 'Stopping halfway before front thigh reaches parallel.', severity: 'Medium' },
      { name: 'Slouching Chest', description: 'Leaning excessively forward over front knee.', severity: 'Medium' },
    ],
    trackingPoints: 'Front knee depth angle, knee valgus alignment, torso posture',
    modelId: 'bulgarian_split_squats',
    themeColor: '#059669',
  },

  triceps_dips: {
    id: 'triceps_dips',
    name: 'Triceps Dips',
    category: 'Bodyweight',
    equipment: 'Chair / Bench / Parallel Bars',
    difficulty: 'Intermediate',
    targetMuscle: 'Triceps, Chest, Shoulders',
    primaryMuscles: 'Triceps Brachii',
    secondaryMuscles: 'Anterior Deltoids, Pectoralis Major',
    imageUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=800&auto=format&fit=crop&q=80',
    description: 'Classic vertical pushing bodyweight exercise building dense triceps, shoulder depression strength, and chest power.',
    instructions: [
      'Grip the edge of a bench or chair with hands shoulder-width apart beside your hips.',
      'Extend legs forward and slide hips just slightly forward off the bench.',
      'Lower hips by bending elbows straight backward until arms reach approximately 90 degrees.',
      'Press through your palms to return to full arm extension at the top.',
    ],
    formCues: [
      'Best View: 90° Side Profile View (phone at waist height 6-8 ft away)',
      'Keep back close to the bench as you descend (avoid drifting forward)',
      'Point elbows straight back, not flaring out to the sides',
      'Lower until elbows reach 90 degrees, then press to full lockout',
      'Depress shoulders away from ears throughout the rep',
    ],
    commonMistakes: [
      { name: 'Shoulder Shrugging', description: 'Allowing shoulders to bunch up into ears under load.', severity: 'High' },
      { name: 'Drifting From Bench', description: 'Hips sliding too far forward strains front shoulders.', severity: 'High' },
      { name: 'Incomplete Depth', description: 'Bending elbows only a few degrees.', severity: 'Medium' },
    ],
    trackingPoints: 'Elbow flexion depth, hip-to-bench proximity, shoulder depression',
    modelId: 'triceps_dips',
    themeColor: '#8B5CF6',
  },

  barbell_romanian_deadlift: {
    id: 'barbell_romanian_deadlift',
    name: 'Barbell Romanian Deadlift',
    category: 'Strength',
    equipment: 'Barbell',
    difficulty: 'Intermediate',
    targetMuscle: 'Hamstrings, Glutes, Lower Back',
    primaryMuscles: 'Hamstrings, Gluteus Maximus',
    secondaryMuscles: 'Erector Spinae, Latissimus Dorsi, Forearms',
    imageUrl: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=800&auto=format&fit=crop&q=80',
    description: 'Gold standard posterior chain hip hinge cultivating hamstring hypertrophy, glute power, and bulletproof spinal bracing.',
    instructions: [
      'Stand tall holding the barbell with an overhand grip in front of your thighs, feet hip-width apart.',
      'Set a soft 15-20 degree knee bend and lock your shoulder blades back and down.',
      'Hinge at hips by pushing glutes straight backward, sliding the bar along your thighs to mid-shin.',
      'Drive hips forward forcefully through your heels to return to tall standing lockout.',
    ],
    formCues: [
      'Best View: 90° Side Profile View (perpendicular to your hip hinge)',
      'Keep shins nearly vertical with only a soft knee bend (do not squat)',
      'Push hips back far with a flat, rigid spine and proud chest',
      'Keep bar skimming close to thighs and shins throughout the hinge',
      'Stand tall and squeeze glutes at the top without leaning backward',
    ],
    commonMistakes: [
      { name: 'Spinal Rounding', description: 'Curving the lower back during the descent.', severity: 'High' },
      { name: 'Turning Into a Squat', description: 'Bending knees excessively instead of hinging hips.', severity: 'Medium' },
      { name: 'Hyperextension', description: 'Leaning backwards past vertical at lockout.', severity: 'Medium' },
    ],
    trackingPoints: 'Hip hinge angle, flat spinal alignment, shin verticality, lockout path',
    modelId: 'barbell_romanian_deadlift',
    themeColor: '#F43F5E',
  },
};

function makeCatalogVariant(
  base: ExerciseDetail,
  overrides: Partial<ExerciseDetail> & Pick<ExerciseDetail, 'id' | 'name'>
): ExerciseDetail {
  return {
    ...base,
    ...overrides,
  };
}

const EXTENDED_VARIANTS: ExerciseDetail[] = [
  makeCatalogVariant(EXERCISE_CATALOG.pike_push_ups, { id: 'bodyweight_pike_push_ups', name: 'Bodyweight Pike Push-Ups' }),
  makeCatalogVariant(EXERCISE_CATALOG.bulgarian_split_squats, { id: 'dumbbell_bulgarian_split_squats', name: 'Dumbbell Bulgarian Split Squats', equipment: 'Dumbbells', modelId: 'bulgarian_split_squats' }),
  makeCatalogVariant(EXERCISE_CATALOG.bulgarian_split_squats, { id: 'bodyweight_bulgarian_split_squats', name: 'Bodyweight Bulgarian Split Squats', category: 'Bodyweight', equipment: 'Bodyweight', modelId: 'bulgarian_split_squats' }),
  makeCatalogVariant(EXERCISE_CATALOG.bulgarian_split_squats, { id: 'kettlebell_bulgarian_split_squats', name: 'Kettlebell Bulgarian Split Squats', equipment: 'Kettlebell', modelId: 'bulgarian_split_squats' }),
  makeCatalogVariant(EXERCISE_CATALOG.dumbbell_lunges, { id: 'dumbbell_forward_lunges', name: 'Dumbbell Forward Lunges', modelId: 'forward_lunges' }),
  makeCatalogVariant(EXERCISE_CATALOG.kettlebell_lunges, { id: 'kettlebell_forward_lunges', name: 'Kettlebell Forward Lunges', modelId: 'forward_lunges' }),
  makeCatalogVariant(EXERCISE_CATALOG.bodyweight_lunges, { id: 'bodyweight_forward_lunges', name: 'Bodyweight Forward Lunges', modelId: 'forward_lunges' }),
  makeCatalogVariant(EXERCISE_CATALOG.bodyweight_lunges, { id: 'bodyweight_reverse_lunges', name: 'Bodyweight Reverse Lunges', modelId: 'forward_lunges' }),
  makeCatalogVariant(EXERCISE_CATALOG.dumbbell_lunges, { id: 'dumbbell_reverse_lunges', name: 'Dumbbell Reverse Lunges', modelId: 'forward_lunges' }),
  makeCatalogVariant(EXERCISE_CATALOG.kettlebell_lunges, { id: 'kettlebell_reverse_lunges', name: 'Kettlebell Reverse Lunges', modelId: 'forward_lunges' }),
  makeCatalogVariant(EXERCISE_CATALOG.bodyweight_lunges, { id: 'bodyweight_walking_lunges', name: 'Bodyweight Walking Lunges', modelId: 'forward_lunges' }),
  makeCatalogVariant(EXERCISE_CATALOG.dumbbell_lunges, { id: 'dumbbell_walking_lunges', name: 'Dumbbell Walking Lunges', modelId: 'forward_lunges' }),
  makeCatalogVariant(EXERCISE_CATALOG.kettlebell_lunges, { id: 'kettlebell_walking_lunges', name: 'Kettlebell Walking Lunges', modelId: 'forward_lunges' }),
  makeCatalogVariant(EXERCISE_CATALOG.burpees, { id: 'bodyweight_burpees', name: 'Bodyweight Burpees' }),
  makeCatalogVariant(EXERCISE_CATALOG.mountain_climbers, { id: 'bodyweight_mountain_climbers', name: 'Bodyweight Mountain Climbers', modelId: 'mountain_climbers' }),
  makeCatalogVariant(EXERCISE_CATALOG.pull_up, { id: 'pull_up_bar_pull_ups', name: 'Pull-Up Bar Pull-Ups', equipment: 'Pull-Up Bar', modelId: 'pull_ups' }),
  makeCatalogVariant(EXERCISE_CATALOG.plank, { id: 'bodyweight_plank', name: 'Bodyweight Plank', modelId: 'bodyweight_plank' }),
  makeCatalogVariant(EXERCISE_CATALOG.bodyweight_calf_raises, { id: 'dumbbell_calf_raises', name: 'Dumbbell Calf Raises', category: 'Strength', equipment: 'Dumbbells', modelId: 'bodyweight_calf_raises' }),
  makeCatalogVariant(EXERCISE_CATALOG.bodyweight_calf_raises, { id: 'kettlebell_calf_raises', name: 'Kettlebell Calf Raises', category: 'Strength', equipment: 'Kettlebell', modelId: 'bodyweight_calf_raises' }),
  makeCatalogVariant(EXERCISE_CATALOG.dumbbell_bicep_curls, { id: 'dumbbell_hammer_curls', name: 'Dumbbell Hammer Curls', targetMuscle: 'Biceps, Brachialis, Forearms', primaryMuscles: 'Brachialis, Biceps Brachii', modelId: 'dumbbell_hammer_curls' }),
  makeCatalogVariant(EXERCISE_CATALOG.dumbbell_skull_crushers, { id: 'dumbbell_skull_crushers', name: 'Dumbbell Skull Crushers', modelId: 'dumbbell_skull_crushers' }),
  makeCatalogVariant(EXERCISE_CATALOG.kettlebell_tricep_extensions, { id: 'dumbbell_tricep_extensions', name: 'Dumbbell Tricep Extensions', modelId: 'kettlebell_tricep_extensions' }),
  makeCatalogVariant(EXERCISE_CATALOG.kettlebell_tricep_extensions, { id: 'kettlebell_tricep_extensions', name: 'Kettlebell Tricep Extensions', modelId: 'kettlebell_tricep_extensions' }),
  makeCatalogVariant(EXERCISE_CATALOG.triceps_dips, { id: 'bodyweight_triceps_dips', name: 'Bodyweight Triceps Dips', modelId: 'triceps_dips' }),
  makeCatalogVariant(EXERCISE_CATALOG.pull_up, { id: 'pull_up_bar_hanging_leg_raises', name: 'Pull-Up Bar Hanging Leg Raises', category: 'Core', equipment: 'Pull-Up Bar', targetMuscle: 'Core, Lower Abs', primaryMuscles: 'Rectus Abdominis, Hip Flexors', modelId: 'pull_ups' }),
  makeCatalogVariant(EXERCISE_CATALOG.plank, { id: 'bodyweight_crunches', name: 'Bodyweight Crunches', targetMuscle: 'Core, Abs', primaryMuscles: 'Rectus Abdominis', secondaryMuscles: 'Obliques', modelId: 'bodyweight_crunches' }),
  makeCatalogVariant(EXERCISE_CATALOG.plank, { id: 'bodyweight_bicycle_crunches', name: 'Bodyweight Bicycle Crunches', targetMuscle: 'Core, Obliques', primaryMuscles: 'Obliques, Rectus Abdominis', secondaryMuscles: 'Hip Flexors', modelId: 'bicycle_crunches' }),
  makeCatalogVariant(EXERCISE_CATALOG.plank, { id: 'bodyweight_hollow_body_hold', name: 'Bodyweight Hollow Body Hold', targetMuscle: 'Core Stabilizers', primaryMuscles: 'Transverse Abdominis, Rectus Abdominis', secondaryMuscles: 'Hip Flexors', modelId: 'bodyweight_plank' }),
  makeCatalogVariant(EXERCISE_CATALOG.plank, { id: 'bodyweight_superman', name: 'Bodyweight Superman', targetMuscle: 'Lower Back, Glutes', primaryMuscles: 'Erector Spinae, Gluteus Maximus', secondaryMuscles: 'Posterior Deltoids', modelId: 'bodyweight_plank' }),
  makeCatalogVariant(EXERCISE_CATALOG.goblet_squats_kettlebell, { id: 'dumbbell_goblet_squats', name: 'Dumbbell Goblet Squats', equipment: 'Dumbbells', modelId: 'dumbbell_goblet_squats' }),
  makeCatalogVariant(EXERCISE_CATALOG.barbell_romanian_deadlift, { id: 'dumbbell_romanian_deadlifts', name: 'Dumbbell Romanian Deadlifts', equipment: 'Dumbbells', modelId: 'barbell_romanian_deadlift' }),
  makeCatalogVariant(EXERCISE_CATALOG.barbell_bent_over_row, { id: 'dumbbell_bent_over_row', name: 'Dumbbell Bent-Over Row', equipment: 'Dumbbells', modelId: 'barbell_bent_over_row' }),
];

EXTENDED_VARIANTS.forEach((variant) => {
  EXERCISE_CATALOG[variant.id] = variant;
});
EXERCISE_CATALOG.dumbbell_romanian_deadlift = EXERCISE_CATALOG.dumbbell_romanian_deadlifts;
EXERCISE_CATALOG.dumbbell_bent_over_rows = EXERCISE_CATALOG.dumbbell_bent_over_row;
EXERCISE_CATALOG.bodyweight_jumping_jacks = makeCatalogVariant(EXERCISE_CATALOG.mountain_climbers, {
  id: 'bodyweight_jumping_jacks',
  name: 'Bodyweight Jumping Jacks',
  targetMuscle: 'Full Body Conditioning',
  primaryMuscles: 'Calves, Shoulders, Core',
  modelId: 'bodyweight_jumping_jacks',
});
EXERCISE_CATALOG.bodyweight_high_knees = makeCatalogVariant(EXERCISE_CATALOG.mountain_climbers, {
  id: 'bodyweight_high_knees',
  name: 'Bodyweight High Knees',
  targetMuscle: 'Cardio, Hip Flexors, Calves',
  primaryMuscles: 'Hip Flexors, Quadriceps, Calves',
});

export const getExerciseAliases = (nameOrId: string = ''): string[] => {
  const norm = normalizeExerciseKey(nameOrId);
  const aliases = new Set<string>();
  if (nameOrId) {
    aliases.add(String(nameOrId));
    aliases.add(String(nameOrId).toLowerCase());
  }
  if (norm) aliases.add(norm);

  if (norm.includes('hammercurl')) {
    ['28', 'dumbbell_hammer_curls', 'hammer_curls', 'hammercurl', 'dumbbellhammercurl', 'Dumbbell Hammer Curls', 'Hammer Curls'].forEach((a) => aliases.add(a));
  } else if (norm === '1' || norm.includes('bicepcurl')) {
    if (norm.includes('barbell')) {
      ['16', 'barbell_bicep_curls', 'barbellbicepcurl', 'barbellbicepcurls', 'Barbell Bicep Curls'].forEach((a) => aliases.add(a));
    } else if (norm.includes('band') || norm.includes('resistance')) {
      ['5', 'resistance_band_bicep_curls', 'resistancebandbicepcurl', 'resistancebandbicepcurls', 'Resistance Band Bicep Curls'].forEach((a) => aliases.add(a));
    } else {
      ['1', '17', 'dumbbell_bicep_curls', 'bicep_curl', 'bicep_curls', 'bicepcurl', 'bicepcurls', 'dumbbellbicepcurl', 'dumbbellbicepcurls', 'Dumbbell Bicep Curls', 'Bicep Curls'].forEach((a) => aliases.add(a));
    }
  }

  if (norm.includes('lateralraise') || norm.includes('lateral_raise') || norm === '5') {
    if (norm.includes('band') || norm.includes('resistance')) {
      ['6', 'resistance_band_lateral_raises', 'resistancebandlateralraise', 'resistancebandlateralraises', 'Resistance Band Lateral Raises', 'bandedlateralraise'].forEach((a) => aliases.add(a));
    } else {
      ['5', '18', 'dumbbell_lateral_raises', 'dumbbelllateralraise', 'dumbbelllateralraises', 'lateral_raise', 'lateral_raises', 'lateralraise', 'lateralraises', 'Dumbbell Lateral Raises', 'Lateral Raises'].forEach((a) => aliases.add(a));
    }
  }

  if (norm.includes('pikepushup')) {
    ['297', 'bodyweight_pike_push_ups', 'pike_push_ups', 'pike_push_up', 'pikepushup', 'pikepushups', 'bodyweightpikepushup', 'Bodyweight Pike Push-Ups', 'Pike Push-Ups'].forEach((a) => aliases.add(a));
  } else if (norm === '6' || norm.includes('pushup')) {
    ['37', '6', 'bodyweight_push_ups', 'push_ups', 'pushup', 'pushups', 'push_up', 'bodyweightpushup', 'bodyweightpushups', 'Bodyweight Push-Ups', 'Push-ups', 'Push-Ups'].forEach((a) => aliases.add(a));
  }

  if (norm === '15' || norm.includes('shoulderpress') || norm.includes('overheadpress')) {
    if (norm.includes('band') || norm.includes('resistance')) {
      ['128', 'resistance_band_shoulder_press', 'resistancebandshoulderpress', 'Resistance Band Shoulder Press'].forEach((a) => aliases.add(a));
    } else if (norm.includes('barbell')) {
      ['12', 'barbell_overhead_press', 'barbelloverheadpress', 'Barbell Overhead Press'].forEach((a) => aliases.add(a));
    } else if (norm.includes('kettlebell')) {
      ['33', 'kettlebell_overhead_press', 'kettlebelloverheadpress', 'Kettlebell Overhead Press'].forEach((a) => aliases.add(a));
    } else {
      ['15', '19', 'dumbbell_shoulder_press', 'shoulder_press', 'shoulderpress', 'dumbbellshoulderpress', 'Dumbbell Shoulder Press', 'Shoulder Press'].forEach((a) => aliases.add(a));
    }
  }

  if (norm.includes('deadlift')) {
    if (norm.includes('kettlebell')) {
      if (norm.includes('romanian')) {
        ['36', 'kettlebell_romanian_deadlift', 'kettlebellromaniandeadlift', 'Kettlebell Romanian Deadlift'].forEach((a) => aliases.add(a));
      } else {
        ['295', 'kettlebell_deadlift', 'kettlebelldeadlift', 'Kettlebell Deadlift'].forEach((a) => aliases.add(a));
      }
    } else if (norm.includes('dumbbell')) {
      if (norm.includes('romanian')) {
        ['27', 'dumbbell_romanian_deadlifts', 'dumbbellromaniandeadlift', 'Dumbbell Romanian Deadlifts'].forEach((a) => aliases.add(a));
      } else {
        ['286', 'dumbbell_deadlift', 'dumbbelldeadlift', 'Dumbbell Deadlift'].forEach((a) => aliases.add(a));
      }
    } else {
      if (norm.includes('romanian')) {
        ['13', 'barbell_romanian_deadlift', 'barbellromaniandeadlift', 'Barbell Romanian Deadlift', 'romaniandeadlift'].forEach((a) => aliases.add(a));
      } else {
        ['4', '11', 'barbell_deadlift', 'deadlift', 'deadlifts', 'barbelldeadlift', 'Barbell Deadlift', 'Deadlift'].forEach((a) => aliases.add(a));
      }
    }
  } else if (norm === '4') {
    ['4', '11', 'barbell_deadlift', 'deadlift', 'deadlifts', 'barbelldeadlift', 'Barbell Deadlift', 'Deadlift'].forEach((a) => aliases.add(a));
  }

  if (norm.includes('bulgarian')) {
    if (norm.includes('kettlebell')) {
      ['259', 'kettlebell_bulgarian_split_squats', 'kettlebellbulgariansplitsquat', 'Kettlebell Bulgarian Split Squats'].forEach((a) => aliases.add(a));
    } else if (norm.includes('bodyweight')) {
      ['258', 'bodyweight_bulgarian_split_squats', 'bodyweightbulgariansplitsquat', 'Bodyweight Bulgarian Split Squats'].forEach((a) => aliases.add(a));
    } else {
      ['26', 'dumbbell_bulgarian_split_squats', 'bulgarian_split_squats', 'dumbbellbulgariansplitsquat', 'bulgariansplitsquat', 'Dumbbell Bulgarian Split Squats', 'Bulgarian Split Squats'].forEach((a) => aliases.add(a));
    }
  } else if (norm.includes('goblet') && norm.includes('kettlebell')) {
    ['30', 'goblet_squats_kettlebell', 'kettlebell_goblet_squats', 'gobletsquatskettlebell', 'Goblet Squats Kettlebell'].forEach((a) => aliases.add(a));
  } else if (norm.includes('goblet')) {
    ['194', 'dumbbell_goblet_squats', 'goblet_squats_dumbbell', 'dumbbellgobletsquat', 'Dumbbell Goblet Squats'].forEach((a) => aliases.add(a));
  } else if (norm.includes('barbell') && norm.includes('squat')) {
    ['8', 'barbell_back_squat', 'barbellbacksquat', 'Barbell Back Squat'].forEach((a) => aliases.add(a));
  } else if (norm === '3' || norm.includes('squat')) {
    ['3', '39', 'bodyweight_squats', 'squat', 'squats', 'bodyweightsquat', 'bodyweightsquats', 'Bodyweight Squats', 'Squats'].forEach((a) => aliases.add(a));
  }

  if (norm.includes('benchpress') || (norm.includes('bench') && norm.includes('press'))) {
    if (norm.includes('barbell')) {
      ['9', 'barbell_bench_press', 'barbellbenchpress', 'Barbell Bench Press'].forEach((a) => aliases.add(a));
    } else {
      ['20', 'dumbbell_bench_press', 'dumbbellbenchpress', 'Dumbbell Bench Press', 'benchpress', 'bench_press'].forEach((a) => aliases.add(a));
    }
  }

  if (norm.includes('row')) {
    if (norm.includes('kettlebell')) {
      ['34', 'kettlebell_rows', 'kettlebellrows', 'Kettlebell Rows'].forEach((a) => aliases.add(a));
    } else if (norm.includes('barbell')) {
      ['10', 'barbell_bent_over_row', 'barbellbentoverrow', 'Barbell Bent-Over Row'].forEach((a) => aliases.add(a));
    } else {
      ['193', '23', 'dumbbell_bent_over_row', 'dumbbellbentoverrow', 'dumbbell_rows', 'dumbbellrows', 'Dumbbell Bent-Over Row', 'Dumbbell Rows'].forEach((a) => aliases.add(a));
    }
  }

  if (norm.includes('lunge')) {
    if (norm.includes('kettlebell')) {
      if (norm.includes('reverse')) {
        ['255', 'kettlebell_reverse_lunges', 'kettlebellreverselunge', 'Kettlebell Reverse Lunges'].forEach((a) => aliases.add(a));
      } else {
        ['35', 'kettlebell_forward_lunges', 'kettlebell_lunges', 'kettlebellforwardlunge', 'kettlebelllunge', 'Kettlebell Forward Lunges', 'Kettlebell Lunges'].forEach((a) => aliases.add(a));
      }
    } else if (norm.includes('dumbbell')) {
      if (norm.includes('reverse')) {
        ['254', 'dumbbell_reverse_lunges', 'dumbbellreverselunge', 'Dumbbell Reverse Lunges'].forEach((a) => aliases.add(a));
      } else {
        ['25', 'dumbbell_forward_lunges', 'dumbbell_lunges', 'dumbbellforwardlunge', 'dumbbelllunge', 'Dumbbell Forward Lunges', 'Dumbbell Lunges'].forEach((a) => aliases.add(a));
      }
    } else {
      if (norm.includes('reverse')) {
        ['56', 'bodyweight_reverse_lunges', 'bodyweightreverselunge', 'Bodyweight Reverse Lunges'].forEach((a) => aliases.add(a));
      } else {
        ['195', 'bodyweight_forward_lunges', 'bodyweight_lunges', 'forward_lunges', 'bodyweightforwardlunge', 'forwardlunge', 'Bodyweight Forward Lunges', 'Forward Lunges'].forEach((a) => aliases.add(a));
      }
    }
  }

  if (norm.includes('calfraise')) {
    if (norm.includes('dumbbell')) {
      ['261', 'dumbbell_calf_raises', 'dumbbellcalfraise', 'Dumbbell Calf Raises'].forEach((a) => aliases.add(a));
    } else if (norm.includes('kettlebell')) {
      ['262', 'kettlebell_calf_raises', 'kettlebellcalfraise', 'Kettlebell Calf Raises'].forEach((a) => aliases.add(a));
    } else {
      ['40', 'bodyweight_calf_raises', 'calf_raises', 'calf_raise', 'calfraise', 'calfraises', 'Bodyweight Calf Raises', 'Calf Raises'].forEach((a) => aliases.add(a));
    }
  }

  if (norm.includes('skullcrusher')) {
    ['196', 'dumbbell_skull_crushers', 'skull_crushers', 'skullcrusher', 'dumbbellskullcrusher', 'Dumbbell Skull Crushers', 'Skull Crushers'].forEach((a) => aliases.add(a));
  } else if (norm.includes('tricepextension')) {
    if (norm.includes('kettlebell')) {
      ['260', 'kettlebell_tricep_extensions', 'kettlebelltricepextension', 'Kettlebell Tricep Extensions'].forEach((a) => aliases.add(a));
    } else {
      ['197', 'dumbbell_tricep_extensions', 'dumbbelltricepextension', 'Dumbbell Tricep Extensions'].forEach((a) => aliases.add(a));
    }
  } else if (norm.includes('dip')) {
    ['51', 'bodyweight_triceps_dips', 'triceps_dips', 'tricep_dips', 'tricepdip', 'tricepsdip', 'bodyweighttricepsdip', 'Bodyweight Triceps Dips', 'Triceps Dips'].forEach((a) => aliases.add(a));
  }

  if (norm.includes('legraise')) {
    ['pull_up_bar_hanging_leg_raises', 'hanging_leg_raises', 'leg_raises', 'leg_raise', 'legraise', 'legraises', 'pullupbarhanginglegraise', 'hanginglegraise', 'Pull-Up Bar Hanging Leg Raises', 'Hanging Leg Raises', 'Leg Raises'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('shrug')) {
    ['29', 'dumbbell_shrugs', 'dumbbell_shrug', 'shrug', 'shrugs', 'dumbbellshrug', 'dumbbellshrugs', 'Dumbbell Shrugs', 'Shrugs'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('pullover')) {
    ['24', 'dumbbell_pullover', 'dumbbellpullover', 'pullover', 'Dumbbell Pullover'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('pullup')) {
    ['48', 'pull_up_bar_pull_ups', 'pull_up', 'pull_ups', 'pullup', 'pullups', 'pullupbarpullup', 'Pull-Up Bar Pull-Ups', 'Pull-Ups'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('burpee')) {
    ['bodyweight_burpees', 'burpees', 'burpee', 'bodyweightburpee', 'Bodyweight Burpees', 'Burpees'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('mountainclimber')) {
    ['44', 'bodyweight_mountain_climbers', 'mountain_climbers', 'mountain_climber', 'mountainclimber', 'bodyweightmountainclimber', 'Bodyweight Mountain Climbers', 'Mountain Climbers'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('jumpingjack')) {
    ['42', 'bodyweight_jumping_jacks', 'jumping_jacks', 'jumpingjack', 'bodyweightjumpingjack', 'Bodyweight Jumping Jacks', 'Jumping Jacks'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('highknee')) {
    ['bodyweight_high_knees', 'high_knees', 'highknee', 'bodyweighthighknee', 'Bodyweight High Knees', 'High Knees'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('swing')) {
    ['253', 'kettlebell_swings', 'kettlebellswing', 'kettlebellswings', 'Kettlebell Swings'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('russiantwist')) {
    ['32', 'kettlebell_russian_twists', 'russian_twists', 'russiantwist', 'kettlebellrussiantwist', 'Kettlebell Russian Twists', 'Russian Twists'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('bicyclecrunch')) {
    ['45', 'bodyweight_bicycle_crunches', 'bicycle_crunches', 'bicyclecrunch', 'Bodyweight Bicycle Crunches'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('crunch')) {
    ['58', 'bodyweight_crunches', 'crunches', 'crunch', 'Bodyweight Crunches'].forEach((a) => aliases.add(a));
  }
  if (norm === '8' || norm.includes('plank')) {
    ['8', '47', 'bodyweight_plank', 'plank', 'bodyweightplank', 'Bodyweight Plank', 'Plank'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('facepull')) {
    ['1', 'banded_face_pulls', 'bandedfacepull', 'bandedfacepulls', 'Banded Face Pulls'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('pullapart')) {
    ['4', 'banded_pull_aparts', 'bandedpullapart', 'bandedpullaparts', 'Banded Pull Aparts'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('pushdown')) {
    ['7', 'banded_push_downs', 'bandedpushdown', 'bandedpushdowns', 'Banded Push-downs'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('glutebridge')) {
    ['2', 'banded_glute_bridges', 'bandedglutebridge', 'bandedglutebridges', 'Banded Glute Bridges'].forEach((a) => aliases.add(a));
  }
  if (norm.includes('lateralwalk')) {
    ['banded_lateral_walks', 'bandedlateralwalk', 'bandedlateralwalks', 'Banded Lateral Walks'].forEach((a) => aliases.add(a));
  }
  return Array.from(aliases);
};

let RUNTIME_REFERENCE_VIDEOS: Record<string, any> = {};
const refVideoListeners = new Set<() => void>();

export const subscribeReferenceVideos = (callback: () => void) => {
  refVideoListeners.add(callback);
  return () => {
    refVideoListeners.delete(callback);
  };
};

export const notifyReferenceVideosUpdated = () => {
  refVideoListeners.forEach((cb) => {
    try { cb(); } catch { }
  });
};

export const setRuntimeReferenceVideos = (map: Record<string, any>) => {
  if (!map || typeof map !== 'object') return;
  const next = { ...RUNTIME_REFERENCE_VIDEOS };

  Object.entries(map).forEach(([key, item]: [string, any]) => {
    const url = item?.video_url || item?.url;
    if (!url) return;

    const normEntry = {
      url,
      video_url: url,
      publicId: item.public_id || item.publicId || '',
      public_id: item.public_id || item.publicId || '',
      label: item.label || 'Good Form',
      exerciseName: item.exercise_name || item.exerciseName || '',
      equipment: item.equipment || '',
      updatedAt: item.updated_at || item.setAt || new Date().toISOString(),
    };

    const aliases = [
      ...getExerciseAliases(key),
      ...getExerciseAliases(item.exercise_id),
      ...getExerciseAliases(item.raw_exercise_id),
      ...getExerciseAliases(item.exercise_name || item.exerciseName),
    ];

    aliases.forEach((alias) => {
      next[alias] = normEntry;
    });
  });

  RUNTIME_REFERENCE_VIDEOS = next;
  notifyReferenceVideosUpdated();
};

export const getRuntimeReferenceVideos = () => RUNTIME_REFERENCE_VIDEOS;

export const fetchReferenceVideos = async (): Promise<Record<string, any>> => {
  const timestamp = Date.now();
  const aiEngineUrl = process.env.EXPO_PUBLIC_AI_ENGINE_URL || 'https://ai.178.128.124.121.sslip.io';
  const backendUrl = process.env.EXPO_PUBLIC_API_URL || 'https://api.178.128.124.121.sslip.io';

  const mergedMap: Record<string, any> = {};

  const [aiRes, bRes] = await Promise.allSettled([
    fetch(`${aiEngineUrl}/dataset/reference_videos?_t=${timestamp}`, { cache: 'no-store' }),
    fetch(`${backendUrl}/datasets/reference-videos?_t=${timestamp}`, { cache: 'no-store' }),
  ]);

  if (aiRes.status === 'fulfilled' && aiRes.value.ok) {
    try {
      const data = await aiRes.value.json();
      if (data?.status === 'success' && data?.reference_videos) {
        Object.assign(mergedMap, data.reference_videos);
      }
    } catch { }
  }

  if (bRes.status === 'fulfilled' && bRes.value.ok) {
    try {
      const bData = await bRes.value.json();
      if (bData?.success && bData?.referenceVideos) {
        Object.assign(mergedMap, bData.referenceVideos);
      }
    } catch { }
  }

  if (Object.keys(mergedMap).length > 0) {
    setRuntimeReferenceVideos(mergedMap);
  }

  return RUNTIME_REFERENCE_VIDEOS;
};

// ── Dynamic Exercise Images Synchronization ─────────────────────────────────────
let RUNTIME_EXERCISE_IMAGES: Record<string, string> = {};
const exerciseImageListeners = new Set<() => void>();

export const subscribeExerciseImages = (callback: () => void) => {
  exerciseImageListeners.add(callback);
  return () => {
    exerciseImageListeners.delete(callback);
  };
};

export const notifyExerciseImagesUpdated = () => {
  exerciseImageListeners.forEach((cb) => {
    try { cb(); } catch { }
  });
};

export const setRuntimeExerciseImages = (map: Record<string, string>) => {
  if (!map || typeof map !== 'object') return;
  const next = { ...RUNTIME_EXERCISE_IMAGES };

  Object.entries(map).forEach(([key, url]: [string, any]) => {
    if (typeof url !== 'string' || !url.trim()) return;
    let cleanUrl = url.trim();
    const cleanKey = String(key).trim();
    const norm = normalizeExerciseKey(cleanKey);

    if (
      (norm.includes('squat') || cleanKey.toLowerCase().includes('squat') || cleanKey === '39') &&
      cleanUrl.includes('exercise_bodyweight_squats_1794267319335')
    ) {
      cleanUrl = 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80';
    }

    next[cleanKey] = cleanUrl;
    if (norm) next[norm] = cleanUrl;

    const aliases = getExerciseAliases(cleanKey);
    aliases.forEach((alias) => {
      next[alias] = cleanUrl;
    });
  });

  RUNTIME_EXERCISE_IMAGES = next;
  notifyExerciseImagesUpdated();
};

export const getRuntimeExerciseImages = () => RUNTIME_EXERCISE_IMAGES;

export const getDynamicExerciseImage = (nameOrId: string = ''): string | null => {
  const raw = String(nameOrId || '').trim();
  if (!raw) return null;
  const norm = normalizeExerciseKey(raw);
  const isSquat = norm.includes('squat') || raw.toLowerCase().includes('squat') || raw === '39';

  const candidateKeys = [
    ...getExerciseAliases(raw),
    raw,
    norm,
  ];

  for (const k of candidateKeys) {
    if (RUNTIME_EXERCISE_IMAGES[k]) {
      const url = RUNTIME_EXERCISE_IMAGES[k];
      if (isSquat && url.includes('exercise_bodyweight_squats_1794267319335')) {
        return 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80';
      }
      return url;
    }
  }

  // Resilient substring lookup
  if (norm) {
    for (const [key, url] of Object.entries(RUNTIME_EXERCISE_IMAGES)) {
      if (key && (key === norm || key.includes(norm) || norm.includes(key))) {
        if (isSquat && url.includes('exercise_bodyweight_squats_1794267319335')) {
          return 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80';
        }
        return url;
      }
    }
  }

  if (isSquat) {
    return 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80';
  }

  return null;
};

const EXERCISE_IMAGES_STORAGE_KEY = '@fitsense_runtime_exercise_images';

// Load cached exercise images from local storage on startup for immediate offline rendering
if (AsyncStorage && typeof (AsyncStorage as any).getItem === 'function') {
  (AsyncStorage as any).getItem(EXERCISE_IMAGES_STORAGE_KEY)
    .then((raw: string | null) => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            setRuntimeExerciseImages(parsed);
          }
        } catch {}
      }
    })
    .catch(() => {});
}

export const fetchExerciseImages = async (): Promise<Record<string, string>> => {
  const timestamp = Date.now();
  const backendUrl = process.env.EXPO_PUBLIC_API_URL || 'https://api.178.128.124.121.sslip.io';

  try {
    const res = await fetch(`${backendUrl}/datasets/exercise-images?_t=${timestamp}`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data?.success && data?.images) {
        setRuntimeExerciseImages(data.images);
        AsyncStorage.setItem(EXERCISE_IMAGES_STORAGE_KEY, JSON.stringify(data.images)).catch(() => {});
        return RUNTIME_EXERCISE_IMAGES;
      }
    }
  } catch {}

  // Resilient fallback: Query active exercises catalog directly from backend
  try {
    const res = await fetch(`${backendUrl}/admin/exercises`, {
      headers: { 'Bypass-Tunnel-Reminder': 'true' },
    });
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list) && list.length > 0) {
        const imgMap: Record<string, string> = {};
        list.forEach((ex: any) => {
          if (ex.name && ex.imageUrl) {
            imgMap[ex.name] = ex.imageUrl;
            if (ex.id) imgMap[String(ex.id)] = ex.imageUrl;
          }
        });
        setRuntimeExerciseImages(imgMap);
        AsyncStorage.setItem(EXERCISE_IMAGES_STORAGE_KEY, JSON.stringify(imgMap)).catch(() => {});
        return RUNTIME_EXERCISE_IMAGES;
      }
    }
  } catch {}

  return RUNTIME_EXERCISE_IMAGES;
};

export const fetchExerciseMedia = async (): Promise<{ videos: Record<string, any>; images: Record<string, string> }> => {
  const [videos, images] = await Promise.all([
    fetchReferenceVideos().catch(() => ({})),
    fetchExerciseImages().catch(() => ({})),
  ]);
  return { videos, images };
};

export function isEquipmentCompatible(
  detailEquipment: string = '',
  targetKeyOrUrl: string = '',
  targetEquipment: string = '',
): boolean {
  if (!detailEquipment) return true;
  const eq = detailEquipment.toLowerCase();
  const target = targetKeyOrUrl.toLowerCase();
  const tEq = targetEquipment.toLowerCase();

  if (tEq) {
    if (eq.includes('dumbbell') && !tEq.includes('dumbbell')) return false;
    if (eq.includes('band') && !tEq.includes('band')) return false;
    if (eq.includes('barbell') && !tEq.includes('barbell')) return false;
    if (eq.includes('kettlebell') && !tEq.includes('kettlebell')) return false;
    if (eq.includes('bodyweight') && !tEq.includes('bodyweight') && !tEq.includes('pull-up')) return false;
  }

  if (eq.includes('dumbbell')) {
    if (
      target.includes('resistance_band') ||
      target.includes('resistanceband') ||
      target.includes('banded') ||
      target.includes('barbell') ||
      target.includes('kettlebell') ||
      target.includes('bodyweight_')
    ) {
      return false;
    }
  } else if (eq.includes('band')) {
    if (
      target.includes('dumbbell') ||
      target.includes('barbell') ||
      target.includes('kettlebell')
    ) {
      return false;
    }
  } else if (eq.includes('barbell')) {
    if (
      target.includes('dumbbell') ||
      target.includes('resistance_band') ||
      target.includes('resistanceband') ||
      target.includes('banded') ||
      target.includes('kettlebell') ||
      target.includes('bodyweight_')
    ) {
      return false;
    }
  } else if (eq.includes('kettlebell')) {
    if (
      target.includes('dumbbell') ||
      target.includes('resistance_band') ||
      target.includes('resistanceband') ||
      target.includes('banded') ||
      target.includes('barbell') ||
      target.includes('bodyweight_')
    ) {
      return false;
    }
  } else if (eq.includes('bodyweight')) {
    if (
      target.includes('dumbbell') ||
      target.includes('resistance_band') ||
      target.includes('resistanceband') ||
      target.includes('banded') ||
      target.includes('barbell') ||
      target.includes('kettlebell')
    ) {
      return false;
    }
  }

  return true;
}

const DATASET_DEFAULT_VIDEOS: Record<string, { url: string; label: string }> = {
  // Lateral Raises (Dumbbell vs Band)
  dumbbell_lateral_raises: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378017/fitsense_datasets/dumbbell_lateral_raises/good_form/video_1792377986057.mp4',
    label: 'Good Form',
  },
  dumbbelllateralraise: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378017/fitsense_datasets/dumbbell_lateral_raises/good_form/video_1792377986057.mp4',
    label: 'Good Form',
  },
  dumbbelllateralraises: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378017/fitsense_datasets/dumbbell_lateral_raises/good_form/video_1792377986057.mp4',
    label: 'Good Form',
  },
  lateral_raise: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378017/fitsense_datasets/dumbbell_lateral_raises/good_form/video_1792377986057.mp4',
    label: 'Good Form',
  },
  lateral_raises: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378017/fitsense_datasets/dumbbell_lateral_raises/good_form/video_1792377986057.mp4',
    label: 'Good Form',
  },
  lateralraise: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378017/fitsense_datasets/dumbbell_lateral_raises/good_form/video_1792377986057.mp4',
    label: 'Good Form',
  },
  lateralraises: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378017/fitsense_datasets/dumbbell_lateral_raises/good_form/video_1792377986057.mp4',
    label: 'Good Form',
  },
  '18': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378017/fitsense_datasets/dumbbell_lateral_raises/good_form/video_1792377986057.mp4',
    label: 'Good Form',
  },
  resistance_band_lateral_raises: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794119039/fitsense_datasets/resistance_band_lateral_raises/good_form/video_1794119037550.mp4',
    label: 'Good Form',
  },
  resistancebandlateralraise: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794119039/fitsense_datasets/resistance_band_lateral_raises/good_form/video_1794119037550.mp4',
    label: 'Good Form',
  },
  resistancebandlateralraises: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794119039/fitsense_datasets/resistance_band_lateral_raises/good_form/video_1794119037550.mp4',
    label: 'Good Form',
  },
  bandedlateralraise: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794119039/fitsense_datasets/resistance_band_lateral_raises/good_form/video_1794119037550.mp4',
    label: 'Good Form',
  },
  bandedlateralraises: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794119039/fitsense_datasets/resistance_band_lateral_raises/good_form/video_1794119037550.mp4',
    label: 'Good Form',
  },
  '6': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794119039/fitsense_datasets/resistance_band_lateral_raises/good_form/video_1794119037550.mp4',
    label: 'Good Form',
  },
  banded_lateral_walks: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790234343/fitsense_datasets/banded_lateral_walks/good_form/video_1790234342136.mp4',
    label: 'Good Form',
  },
  bandedlateralwalk: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790234343/fitsense_datasets/banded_lateral_walks/good_form/video_1790234342136.mp4',
    label: 'Good Form',
  },
  bandedlateralwalks: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790234343/fitsense_datasets/banded_lateral_walks/good_form/video_1790234342136.mp4',
    label: 'Good Form',
  },

  // Bicep Curls (Dumbbell vs Barbell vs Band)
  dumbbell_bicep_curls: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791869348/fitsense_datasets/dumbbell_bicep_curls/good_form/video_1791869347218.mp4',
    label: 'Good Form',
  },
  dumbbellbicepcurl: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791869348/fitsense_datasets/dumbbell_bicep_curls/good_form/video_1791869347218.mp4',
    label: 'Good Form',
  },
  dumbbellbicepcurls: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791869348/fitsense_datasets/dumbbell_bicep_curls/good_form/video_1791869347218.mp4',
    label: 'Good Form',
  },
  bicep_curl: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791869348/fitsense_datasets/dumbbell_bicep_curls/good_form/video_1791869347218.mp4',
    label: 'Good Form',
  },
  bicep_curls: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791869348/fitsense_datasets/dumbbell_bicep_curls/good_form/video_1791869347218.mp4',
    label: 'Good Form',
  },
  bicepcurl: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791869348/fitsense_datasets/dumbbell_bicep_curls/good_form/video_1791869347218.mp4',
    label: 'Good Form',
  },
  bicepcurls: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791869348/fitsense_datasets/dumbbell_bicep_curls/good_form/video_1791869347218.mp4',
    label: 'Good Form',
  },
  '17': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791869348/fitsense_datasets/dumbbell_bicep_curls/good_form/video_1791869347218.mp4',
    label: 'Good Form',
  },
  barbell_bicep_curls: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792217954/fitsense_datasets/barbell_bicep_curls/good_form/video_1792217953967.mp4',
    label: 'Good Form',
  },
  barbellbicepcurl: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792217954/fitsense_datasets/barbell_bicep_curls/good_form/video_1792217953967.mp4',
    label: 'Good Form',
  },
  barbellbicepcurls: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792217954/fitsense_datasets/barbell_bicep_curls/good_form/video_1792217953967.mp4',
    label: 'Good Form',
  },
  '16': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792217954/fitsense_datasets/barbell_bicep_curls/good_form/video_1792217953967.mp4',
    label: 'Good Form',
  },
  resistance_band_bicep_curls: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794572204/fitsense_datasets/resistance_band_bicep_curls/good_form/video_1794572203680.mp4',
    label: 'Good Form',
  },
  resistancebandbicepcurl: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794572204/fitsense_datasets/resistance_band_bicep_curls/good_form/video_1794572203680.mp4',
    label: 'Good Form',
  },
  resistancebandbicepcurls: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794572204/fitsense_datasets/resistance_band_bicep_curls/good_form/video_1794572203680.mp4',
    label: 'Good Form',
  },
  '5': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794572204/fitsense_datasets/resistance_band_bicep_curls/good_form/video_1794572203680.mp4',
    label: 'Good Form',
  },
  dumbbell_hammer_curls: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794529363/fitsense_datasets/dumbbell_hammer_curls/good_form/video_1794529361213.mp4',
    label: 'Good Form',
  },
  dumbbellhammercurl: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794529363/fitsense_datasets/dumbbell_hammer_curls/good_form/video_1794529361213.mp4',
    label: 'Good Form',
  },
  hammercurl: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794529363/fitsense_datasets/dumbbell_hammer_curls/good_form/video_1794529361213.mp4',
    label: 'Good Form',
  },
  hammercurls: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794529363/fitsense_datasets/dumbbell_hammer_curls/good_form/video_1794529361213.mp4',
    label: 'Good Form',
  },
  '28': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794529363/fitsense_datasets/dumbbell_hammer_curls/good_form/video_1794529361213.mp4',
    label: 'Good Form',
  },

  // Shoulder & Overhead Press
  dumbbell_shoulder_press: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790051892/fitsense_datasets/shoulder_press/good_form/video_1790051892195.mp4',
    label: 'Good Form',
  },
  dumbbellshoulderpress: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790051892/fitsense_datasets/shoulder_press/good_form/video_1790051892195.mp4',
    label: 'Good Form',
  },
  shoulder_press: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790051892/fitsense_datasets/shoulder_press/good_form/video_1790051892195.mp4',
    label: 'Good Form',
  },
  shoulderpress: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790051892/fitsense_datasets/shoulder_press/good_form/video_1790051892195.mp4',
    label: 'Good Form',
  },
  shoulderpres: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790051892/fitsense_datasets/shoulder_press/good_form/video_1790051892195.mp4',
    label: 'Good Form',
  },
  '19': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790051892/fitsense_datasets/shoulder_press/good_form/video_1790051892195.mp4',
    label: 'Good Form',
  },
  '15': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790051892/fitsense_datasets/shoulder_press/good_form/video_1790051892195.mp4',
    label: 'Good Form',
  },
  resistance_band_shoulder_press: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794105404/fitsense_datasets/resistance_band_shoulder_press/good_form/video_1794105402821.mp4',
    label: 'Good Form',
  },
  resistancebandshoulderpress: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794105404/fitsense_datasets/resistance_band_shoulder_press/good_form/video_1794105402821.mp4',
    label: 'Good Form',
  },
  '128': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794105404/fitsense_datasets/resistance_band_shoulder_press/good_form/video_1794105402821.mp4',
    label: 'Good Form',
  },
  barbell_overhead_press: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794575663/fitsense_datasets/barbell_overhead_press/good_form/video_1794575660609.mp4',
    label: 'Good Form',
  },
  barbelloverheadpress: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794575663/fitsense_datasets/barbell_overhead_press/good_form/video_1794575660609.mp4',
    label: 'Good Form',
  },
  '12': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794575663/fitsense_datasets/barbell_overhead_press/good_form/video_1794575660609.mp4',
    label: 'Good Form',
  },
  kettlebell_overhead_press: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794576970/fitsense_datasets/kettlebell_overhead_press/good_form/video_1794576967907.mp4',
    label: 'Good Form',
  },
  kettlebelloverheadpress: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794576970/fitsense_datasets/kettlebell_overhead_press/good_form/video_1794576967907.mp4',
    label: 'Good Form',
  },
  '33': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794576970/fitsense_datasets/kettlebell_overhead_press/good_form/video_1794576967907.mp4',
    label: 'Good Form',
  },

  // Push-Ups
  bodyweight_push_ups: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790050714/fitsense_datasets/push_ups/good_form/video_1790050714113.mp4',
    label: 'Good Form',
  },
  bodyweightpushup: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790050714/fitsense_datasets/push_ups/good_form/video_1790050714113.mp4',
    label: 'Good Form',
  },
  pushup: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790050714/fitsense_datasets/push_ups/good_form/video_1790050714113.mp4',
    label: 'Good Form',
  },
  pushups: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790050714/fitsense_datasets/push_ups/good_form/video_1790050714113.mp4',
    label: 'Good Form',
  },
  bodyweightpushups: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790050714/fitsense_datasets/push_ups/good_form/video_1790050714113.mp4',
    label: 'Good Form',
  },
  '37': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790050714/fitsense_datasets/push_ups/good_form/video_1790050714113.mp4',
    label: 'Good Form',
  },
  bodyweight_pike_push_ups: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792476889/fitsense_datasets/pike_push_ups/good_form/video_1792476889126.mp4',
    label: 'Good Form',
  },
  bodyweightpikepushup: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792476889/fitsense_datasets/pike_push_ups/good_form/video_1792476889126.mp4',
    label: 'Good Form',
  },
  pikepushup: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792476889/fitsense_datasets/pike_push_ups/good_form/video_1792476889126.mp4',
    label: 'Good Form',
  },
  pikepushups: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792476889/fitsense_datasets/pike_push_ups/good_form/video_1792476889126.mp4',
    label: 'Good Form',
  },
  '297': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792476889/fitsense_datasets/pike_push_ups/good_form/video_1792476889126.mp4',
    label: 'Good Form',
  },

  // Squats
  bodyweight_squats: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378083/fitsense_datasets/bodyweight_squats/good_form/video_1792378082679.mp4',
    label: 'Good Form',
  },
  bodyweightsquat: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378083/fitsense_datasets/bodyweight_squats/good_form/video_1792378082679.mp4',
    label: 'Good Form',
  },
  bodyweightsquats: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378083/fitsense_datasets/bodyweight_squats/good_form/video_1792378082679.mp4',
    label: 'Good Form',
  },
  squat: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378083/fitsense_datasets/bodyweight_squats/good_form/video_1792378082679.mp4',
    label: 'Good Form',
  },
  squats: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378083/fitsense_datasets/bodyweight_squats/good_form/video_1792378082679.mp4',
    label: 'Good Form',
  },
  '39': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378083/fitsense_datasets/bodyweight_squats/good_form/video_1792378082679.mp4',
    label: 'Good Form',
  },
  '3': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792378083/fitsense_datasets/bodyweight_squats/good_form/video_1792378082679.mp4',
    label: 'Good Form',
  },
  barbell_back_squat: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794193626/fitsense_datasets/barbell_back_squat/good_form/video_1794193623983.mp4',
    label: 'Good Form',
  },
  barbellbacksquat: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794193626/fitsense_datasets/barbell_back_squat/good_form/video_1794193623983.mp4',
    label: 'Good Form',
  },
  '8': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794193626/fitsense_datasets/barbell_back_squat/good_form/video_1794193623983.mp4',
    label: 'Good Form',
  },
  dumbbell_goblet_squats: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791870982/fitsense_datasets/goblet_squats_dumbbell/good_form/video_1791870981893.mp4',
    label: 'Good Form',
  },
  goblet_squats_dumbbell: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791870982/fitsense_datasets/goblet_squats_dumbbell/good_form/video_1791870981893.mp4',
    label: 'Good Form',
  },
  dumbbellgobletsquat: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791870982/fitsense_datasets/goblet_squats_dumbbell/good_form/video_1791870981893.mp4',
    label: 'Good Form',
  },
  gobletsquat: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791870982/fitsense_datasets/goblet_squats_dumbbell/good_form/video_1791870981893.mp4',
    label: 'Good Form',
  },
  '194': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791870982/fitsense_datasets/goblet_squats_dumbbell/good_form/video_1791870981893.mp4',
    label: 'Good Form',
  },
  goblet_squats_kettlebell: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561742/fitsense_datasets/goblet_squats_kettlebell/good_form/video_1794561740475.mp4',
    label: 'Good Form',
  },
  kettlebell_goblet_squats: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561742/fitsense_datasets/goblet_squats_kettlebell/good_form/video_1794561740475.mp4',
    label: 'Good Form',
  },
  kettlebellgobletsquat: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561742/fitsense_datasets/goblet_squats_kettlebell/good_form/video_1794561740475.mp4',
    label: 'Good Form',
  },
  gobletsquatskettlebell: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561742/fitsense_datasets/goblet_squats_kettlebell/good_form/video_1794561740475.mp4',
    label: 'Good Form',
  },
  '30': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561742/fitsense_datasets/goblet_squats_kettlebell/good_form/video_1794561740475.mp4',
    label: 'Good Form',
  },

  // Deadlifts
  barbell_deadlift: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794191491/fitsense_datasets/barbell_deadlift/good_form/video_1794191490094.mp4',
    label: 'Good Form',
  },
  barbelldeadlift: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794191491/fitsense_datasets/barbell_deadlift/good_form/video_1794191490094.mp4',
    label: 'Good Form',
  },
  deadlift: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794191491/fitsense_datasets/barbell_deadlift/good_form/video_1794191490094.mp4',
    label: 'Good Form',
  },
  deadlifts: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794191491/fitsense_datasets/barbell_deadlift/good_form/video_1794191490094.mp4',
    label: 'Good Form',
  },
  '11': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794191491/fitsense_datasets/barbell_deadlift/good_form/video_1794191490094.mp4',
    label: 'Good Form',
  },
  dumbbell_deadlift: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791880332/fitsense_datasets/deadlift/good_form/video_1791880331397.mp4',
    label: 'Good Form',
  },
  dumbbelldeadlift: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791880332/fitsense_datasets/deadlift/good_form/video_1791880331397.mp4',
    label: 'Good Form',
  },
  '286': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791880332/fitsense_datasets/deadlift/good_form/video_1791880331397.mp4',
    label: 'Good Form',
  },
  kettlebell_deadlift: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794573977/fitsense_datasets/kettlebell_deadlift/good_form/video_1794573975611.mp4',
    label: 'Good Form',
  },
  kettlebelldeadlift: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794573977/fitsense_datasets/kettlebell_deadlift/good_form/video_1794573975611.mp4',
    label: 'Good Form',
  },
  '295': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794573977/fitsense_datasets/kettlebell_deadlift/good_form/video_1794573975611.mp4',
    label: 'Good Form',
  },
  barbell_romanian_deadlift: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794560665/fitsense_datasets/barbell_romanian_deadlift/good_form/video_1794560663628.mp4',
    label: 'Good Form',
  },
  barbellromaniandeadlift: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794560665/fitsense_datasets/barbell_romanian_deadlift/good_form/video_1794560663628.mp4',
    label: 'Good Form',
  },
  romaniandeadlift: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794560665/fitsense_datasets/barbell_romanian_deadlift/good_form/video_1794560663628.mp4',
    label: 'Good Form',
  },
  '13': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794560665/fitsense_datasets/barbell_romanian_deadlift/good_form/video_1794560663628.mp4',
    label: 'Good Form',
  },
  dumbbell_romanian_deadlifts: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794194009/fitsense_datasets/dumbbell_romanian_deadlifts/good_form/video_1794194007067.mp4',
    label: 'Good Form',
  },
  dumbbellromaniandeadlift: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794194009/fitsense_datasets/dumbbell_romanian_deadlifts/good_form/video_1794194007067.mp4',
    label: 'Good Form',
  },
  '27': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794194009/fitsense_datasets/dumbbell_romanian_deadlifts/good_form/video_1794194007067.mp4',
    label: 'Good Form',
  },
  kettlebell_romanian_deadlift: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794563010/fitsense_datasets/kettlebell_romanian_deadlift/good_form/video_1794563008706.mp4',
    label: 'Good Form',
  },
  kettlebellromaniandeadlift: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794563010/fitsense_datasets/kettlebell_romanian_deadlift/good_form/video_1794563008706.mp4',
    label: 'Good Form',
  },
  '36': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794563010/fitsense_datasets/kettlebell_romanian_deadlift/good_form/video_1794563008706.mp4',
    label: 'Good Form',
  },

  // Bulgarian Split Squats
  bulgarian_split_squats: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792472372/fitsense_datasets/bulgarian_split_squats/good_form/video_1792472371951.mp4',
    label: 'Good Form',
  },
  dumbbell_bulgarian_split_squats: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792472372/fitsense_datasets/bulgarian_split_squats/good_form/video_1792472371951.mp4',
    label: 'Good Form',
  },
  dumbbellbulgariansplitsquat: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792472372/fitsense_datasets/bulgarian_split_squats/good_form/video_1792472371951.mp4',
    label: 'Good Form',
  },
  bulgariansplitsquat: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792472372/fitsense_datasets/bulgarian_split_squats/good_form/video_1792472371951.mp4',
    label: 'Good Form',
  },
  '26': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792472372/fitsense_datasets/bulgarian_split_squats/good_form/video_1792472371951.mp4',
    label: 'Good Form',
  },
  bodyweight_bulgarian_split_squats: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794580691/fitsense_datasets/bodyweight_bulgarian_split_squats/good_form/video_1794580690863.mp4',
    label: 'Good Form',
  },
  bodyweightbulgariansplitsquat: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794580691/fitsense_datasets/bodyweight_bulgarian_split_squats/good_form/video_1794580690863.mp4',
    label: 'Good Form',
  },
  '258': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794580691/fitsense_datasets/bodyweight_bulgarian_split_squats/good_form/video_1794580690863.mp4',
    label: 'Good Form',
  },
  kettlebell_bulgarian_split_squats: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794579179/fitsense_datasets/kettlebell_bulgarian_split_squats/good_form/video_1794579177093.mp4',
    label: 'Good Form',
  },
  kettlebellbulgariansplitsquat: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794579179/fitsense_datasets/kettlebell_bulgarian_split_squats/good_form/video_1794579177093.mp4',
    label: 'Good Form',
  },
  '259': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794579179/fitsense_datasets/kettlebell_bulgarian_split_squats/good_form/video_1794579177093.mp4',
    label: 'Good Form',
  },

  // Lunges
  dumbbell_lunges: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791876929/fitsense_datasets/dumbbell_lunges/good_form/video_1791876928095.mp4',
    label: 'Good Form',
  },
  dumbbell_forward_lunges: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791876929/fitsense_datasets/dumbbell_lunges/good_form/video_1791876928095.mp4',
    label: 'Good Form',
  },
  dumbbellforwardlunge: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791876929/fitsense_datasets/dumbbell_lunges/good_form/video_1791876928095.mp4',
    label: 'Good Form',
  },
  dumbbelllunge: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791876929/fitsense_datasets/dumbbell_lunges/good_form/video_1791876928095.mp4',
    label: 'Good Form',
  },
  '25': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791876929/fitsense_datasets/dumbbell_lunges/good_form/video_1791876928095.mp4',
    label: 'Good Form',
  },
  dumbbell_reverse_lunges: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794559248/fitsense_datasets/dumbbell_reverse_lunges/good_form/video_1794559246131.mp4',
    label: 'Good Form',
  },
  dumbbellreverselunge: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794559248/fitsense_datasets/dumbbell_reverse_lunges/good_form/video_1794559246131.mp4',
    label: 'Good Form',
  },
  '254': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794559248/fitsense_datasets/dumbbell_reverse_lunges/good_form/video_1794559246131.mp4',
    label: 'Good Form',
  },
  bodyweight_forward_lunges: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794583097/fitsense_datasets/bodyweight_forward_lunges/good_form/video_1794583096843.mp4',
    label: 'Good Form',
  },
  bodyweight_lunges: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794583097/fitsense_datasets/bodyweight_forward_lunges/good_form/video_1794583096843.mp4',
    label: 'Good Form',
  },
  bodyweightforwardlunge: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794583097/fitsense_datasets/bodyweight_forward_lunges/good_form/video_1794583096843.mp4',
    label: 'Good Form',
  },
  forward_lunges: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794583097/fitsense_datasets/bodyweight_forward_lunges/good_form/video_1794583096843.mp4',
    label: 'Good Form',
  },
  forwardlunge: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794583097/fitsense_datasets/bodyweight_forward_lunges/good_form/video_1794583096843.mp4',
    label: 'Good Form',
  },
  '195': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794583097/fitsense_datasets/bodyweight_forward_lunges/good_form/video_1794583096843.mp4',
    label: 'Good Form',
  },
  bodyweight_reverse_lunges: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794584738/fitsense_datasets/bodyweight_reverse_lunges/good_form/video_1794584736637.mp4',
    label: 'Good Form',
  },
  bodyweightreverselunge: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794584738/fitsense_datasets/bodyweight_reverse_lunges/good_form/video_1794584736637.mp4',
    label: 'Good Form',
  },
  '56': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794584738/fitsense_datasets/bodyweight_reverse_lunges/good_form/video_1794584736637.mp4',
    label: 'Good Form',
  },
  kettlebell_forward_lunges: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794562695/fitsense_datasets/kettlebell_forward_lunges/good_form/video_1794562693397.mp4',
    label: 'Good Form',
  },
  kettlebell_lunges: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794562695/fitsense_datasets/kettlebell_forward_lunges/good_form/video_1794562693397.mp4',
    label: 'Good Form',
  },
  kettlebellforwardlunge: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794562695/fitsense_datasets/kettlebell_forward_lunges/good_form/video_1794562693397.mp4',
    label: 'Good Form',
  },
  '35': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794562695/fitsense_datasets/kettlebell_forward_lunges/good_form/video_1794562693397.mp4',
    label: 'Good Form',
  },
  kettlebell_reverse_lunges: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794579912/fitsense_datasets/kettlebell_reverse_lunges/good_form/video_1794579911764.mp4',
    label: 'Good Form',
  },
  kettlebellreverselunge: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794579912/fitsense_datasets/kettlebell_reverse_lunges/good_form/video_1794579911764.mp4',
    label: 'Good Form',
  },
  '255': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794579912/fitsense_datasets/kettlebell_reverse_lunges/good_form/video_1794579911764.mp4',
    label: 'Good Form',
  },

  // Bench Press
  barbell_bench_press: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794195115/fitsense_datasets/barbell_bench_press/good_form/video_1794195113339.mp4',
    label: 'Good Form',
  },
  barbellbenchpress: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794195115/fitsense_datasets/barbell_bench_press/good_form/video_1794195113339.mp4',
    label: 'Good Form',
  },
  '9': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794195115/fitsense_datasets/barbell_bench_press/good_form/video_1794195113339.mp4',
    label: 'Good Form',
  },
  dumbbell_bench_press: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794541494/fitsense_datasets/dumbbell_bench_press/good_form/video_1794541492002.mp4',
    label: 'Good Form',
  },
  dumbbellbenchpress: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794541494/fitsense_datasets/dumbbell_bench_press/good_form/video_1794541492002.mp4',
    label: 'Good Form',
  },
  bench_press: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794541494/fitsense_datasets/dumbbell_bench_press/good_form/video_1794541492002.mp4',
    label: 'Good Form',
  },
  benchpress: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794541494/fitsense_datasets/dumbbell_bench_press/good_form/video_1794541492002.mp4',
    label: 'Good Form',
  },
  '20': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794541494/fitsense_datasets/dumbbell_bench_press/good_form/video_1794541492002.mp4',
    label: 'Good Form',
  },

  // Rows
  barbell_bent_over_row: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794584168/fitsense_datasets/barbell_bent_over_row/good_form/video_1794584166291.mp4',
    label: 'Good Form',
  },
  barbellbentoverrow: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794584168/fitsense_datasets/barbell_bent_over_row/good_form/video_1794584166291.mp4',
    label: 'Good Form',
  },
  '10': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794584168/fitsense_datasets/barbell_bent_over_row/good_form/video_1794584166291.mp4',
    label: 'Good Form',
  },
  dumbbell_bent_over_row: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792479030/fitsense_datasets/dumbbell_bent_over_row/good_form/video_1792479030113.mp4',
    label: 'Good Form',
  },
  dumbbellbentoverrow: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792479030/fitsense_datasets/dumbbell_bent_over_row/good_form/video_1792479030113.mp4',
    label: 'Good Form',
  },
  dumbbell_rows: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792479030/fitsense_datasets/dumbbell_bent_over_row/good_form/video_1792479030113.mp4',
    label: 'Good Form',
  },
  dumbbellrows: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792479030/fitsense_datasets/dumbbell_bent_over_row/good_form/video_1792479030113.mp4',
    label: 'Good Form',
  },
  '193': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792479030/fitsense_datasets/dumbbell_bent_over_row/good_form/video_1792479030113.mp4',
    label: 'Good Form',
  },
  '23': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792479030/fitsense_datasets/dumbbell_bent_over_row/good_form/video_1792479030113.mp4',
    label: 'Good Form',
  },
  kettlebell_rows: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794574385/fitsense_datasets/kettlebell_rows/good_form/video_1794574383834.mp4',
    label: 'Good Form',
  },
  kettlebellrows: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794574385/fitsense_datasets/kettlebell_rows/good_form/video_1794574383834.mp4',
    label: 'Good Form',
  },
  '34': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794574385/fitsense_datasets/kettlebell_rows/good_form/video_1794574383834.mp4',
    label: 'Good Form',
  },

  // Calf Raises
  bodyweight_calf_raises: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561401/fitsense_datasets/bodyweight_calf_raises/good_form/video_1794561399560.mp4',
    label: 'Good Form',
  },
  bodyweightcalfraise: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561401/fitsense_datasets/bodyweight_calf_raises/good_form/video_1794561399560.mp4',
    label: 'Good Form',
  },
  calf_raises: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561401/fitsense_datasets/bodyweight_calf_raises/good_form/video_1794561399560.mp4',
    label: 'Good Form',
  },
  calf_raise: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561401/fitsense_datasets/bodyweight_calf_raises/good_form/video_1794561399560.mp4',
    label: 'Good Form',
  },
  calfraise: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561401/fitsense_datasets/bodyweight_calf_raises/good_form/video_1794561399560.mp4',
    label: 'Good Form',
  },
  '40': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561401/fitsense_datasets/bodyweight_calf_raises/good_form/video_1794561399560.mp4',
    label: 'Good Form',
  },
  dumbbell_calf_raises: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794582452/fitsense_datasets/dumbbell_calf_raises/good_form/video_1794582450846.mp4',
    label: 'Good Form',
  },
  dumbbellcalfraise: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794582452/fitsense_datasets/dumbbell_calf_raises/good_form/video_1794582450846.mp4',
    label: 'Good Form',
  },
  '261': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794582452/fitsense_datasets/dumbbell_calf_raises/good_form/video_1794582450846.mp4',
    label: 'Good Form',
  },
  kettlebell_calf_raises: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794583906/fitsense_datasets/kettlebell_calf_raises/good_form/video_1794583904066.mp4',
    label: 'Good Form',
  },
  kettlebellcalfraise: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794583906/fitsense_datasets/kettlebell_calf_raises/good_form/video_1794583904066.mp4',
    label: 'Good Form',
  },
  '262': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794583906/fitsense_datasets/kettlebell_calf_raises/good_form/video_1794583904066.mp4',
    label: 'Good Form',
  },

  // Triceps & Arms
  dumbbell_skull_crushers: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794578022/fitsense_datasets/dumbbell_skull_crushers/good_form/video_1794578021334.mp4',
    label: 'Good Form',
  },
  dumbbellskullcrusher: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794578022/fitsense_datasets/dumbbell_skull_crushers/good_form/video_1794578021334.mp4',
    label: 'Good Form',
  },
  skullcrusher: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794578022/fitsense_datasets/dumbbell_skull_crushers/good_form/video_1794578021334.mp4',
    label: 'Good Form',
  },
  skullcrushers: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794578022/fitsense_datasets/dumbbell_skull_crushers/good_form/video_1794578021334.mp4',
    label: 'Good Form',
  },
  '196': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794578022/fitsense_datasets/dumbbell_skull_crushers/good_form/video_1794578021334.mp4',
    label: 'Good Form',
  },
  dumbbell_tricep_extensions: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792468211/fitsense_datasets/tricep_extensions/good_form/video_1792468211319.mp4',
    label: 'Good Form',
  },
  dumbbelltricepextension: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792468211/fitsense_datasets/tricep_extensions/good_form/video_1792468211319.mp4',
    label: 'Good Form',
  },
  tricep_extensions: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792468211/fitsense_datasets/tricep_extensions/good_form/video_1792468211319.mp4',
    label: 'Good Form',
  },
  tricepextension: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792468211/fitsense_datasets/tricep_extensions/good_form/video_1792468211319.mp4',
    label: 'Good Form',
  },
  '197': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792468211/fitsense_datasets/tricep_extensions/good_form/video_1792468211319.mp4',
    label: 'Good Form',
  },
  kettlebell_tricep_extensions: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794581356/fitsense_datasets/kettlebell_tricep_extensions/good_form/video_1794581355624.mp4',
    label: 'Good Form',
  },
  kettlebelltricepextension: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794581356/fitsense_datasets/kettlebell_tricep_extensions/good_form/video_1794581355624.mp4',
    label: 'Good Form',
  },
  '260': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794581356/fitsense_datasets/kettlebell_tricep_extensions/good_form/video_1794581355624.mp4',
    label: 'Good Form',
  },
  bodyweight_triceps_dips: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794125740/fitsense_datasets/triceps_dips/good_form/video_1794125739075.mp4',
    label: 'Good Form',
  },
  triceps_dips: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794125740/fitsense_datasets/triceps_dips/good_form/video_1794125739075.mp4',
    label: 'Good Form',
  },
  tricep_dips: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794125740/fitsense_datasets/triceps_dips/good_form/video_1794125739075.mp4',
    label: 'Good Form',
  },
  tricepdip: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794125740/fitsense_datasets/triceps_dips/good_form/video_1794125739075.mp4',
    label: 'Good Form',
  },
  tricepsdip: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794125740/fitsense_datasets/triceps_dips/good_form/video_1794125739075.mp4',
    label: 'Good Form',
  },
  bodyweighttricepsdip: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794125740/fitsense_datasets/triceps_dips/good_form/video_1794125739075.mp4',
    label: 'Good Form',
  },
  dips: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794125740/fitsense_datasets/triceps_dips/good_form/video_1794125739075.mp4',
    label: 'Good Form',
  },
  dip: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794125740/fitsense_datasets/triceps_dips/good_form/video_1794125739075.mp4',
    label: 'Good Form',
  },
  '51': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794125740/fitsense_datasets/triceps_dips/good_form/video_1794125739075.mp4',
    label: 'Good Form',
  },

  // Banded Isolations
  banded_face_pulls: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794192261/fitsense_datasets/banded_face_pulls/good_form/video_1794192260532.mp4',
    label: 'Good Form',
  },
  bandedfacepull: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794192261/fitsense_datasets/banded_face_pulls/good_form/video_1794192260532.mp4',
    label: 'Good Form',
  },
  '1': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794192261/fitsense_datasets/banded_face_pulls/good_form/video_1794192260532.mp4',
    label: 'Good Form',
  },
  banded_pull_aparts: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794191716/fitsense_datasets/banded_pull_aparts/good_form/video_1794191715138.mp4',
    label: 'Good Form',
  },
  bandedpullapart: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794191716/fitsense_datasets/banded_pull_aparts/good_form/video_1794191715138.mp4',
    label: 'Good Form',
  },
  '4': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794191716/fitsense_datasets/banded_pull_aparts/good_form/video_1794191715138.mp4',
    label: 'Good Form',
  },
  banded_push_downs: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794191721/fitsense_datasets/banded_push_downs/good_form/video_1794191719758.mp4',
    label: 'Good Form',
  },
  bandedpushdown: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794191721/fitsense_datasets/banded_push_downs/good_form/video_1794191719758.mp4',
    label: 'Good Form',
  },
  '7': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794191721/fitsense_datasets/banded_push_downs/good_form/video_1794191719758.mp4',
    label: 'Good Form',
  },
  banded_glute_bridges: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794192441/fitsense_datasets/banded_glute_bridges/good_form/video_1794192439911.mp4',
    label: 'Good Form',
  },
  bandedglutebridge: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794192441/fitsense_datasets/banded_glute_bridges/good_form/video_1794192439911.mp4',
    label: 'Good Form',
  },
  glutebridge: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794192441/fitsense_datasets/banded_glute_bridges/good_form/video_1794192439911.mp4',
    label: 'Good Form',
  },
  glutebridges: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794192441/fitsense_datasets/banded_glute_bridges/good_form/video_1794192439911.mp4',
    label: 'Good Form',
  },
  '2': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794192441/fitsense_datasets/banded_glute_bridges/good_form/video_1794192439911.mp4',
    label: 'Good Form',
  },

  // Pullover
  dumbbell_pullover: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794543219/fitsense_datasets/dumbbell_pullover/good_form/video_1794543217503.mp4',
    label: 'Good Form',
  },
  dumbbellpullover: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794543219/fitsense_datasets/dumbbell_pullover/good_form/video_1794543217503.mp4',
    label: 'Good Form',
  },
  '24': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794543219/fitsense_datasets/dumbbell_pullover/good_form/video_1794543217503.mp4',
    label: 'Good Form',
  },

  // Pull-Ups & Calisthenics
  pull_up_bar_pull_ups: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791877021/fitsense_datasets/pull_ups/good_form/video_1791877021195.mp4',
    label: 'Good Form',
  },
  pullupbarpullup: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791877021/fitsense_datasets/pull_ups/good_form/video_1791877021195.mp4',
    label: 'Good Form',
  },
  pullup: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791877021/fitsense_datasets/pull_ups/good_form/video_1791877021195.mp4',
    label: 'Good Form',
  },
  pullups: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791877021/fitsense_datasets/pull_ups/good_form/video_1791877021195.mp4',
    label: 'Good Form',
  },
  '48': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791877021/fitsense_datasets/pull_ups/good_form/video_1791877021195.mp4',
    label: 'Good Form',
  },
  bodyweight_plank: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791607772/fitsense_datasets/plank/good_form/video_1791607772381.mp4',
    label: 'Good Form',
  },
  bodyweightplank: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791607772/fitsense_datasets/plank/good_form/video_1791607772381.mp4',
    label: 'Good Form',
  },
  plank: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791607772/fitsense_datasets/plank/good_form/video_1791607772381.mp4',
    label: 'Good Form',
  },
  '47': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1791607772/fitsense_datasets/plank/good_form/video_1791607772381.mp4',
    label: 'Good Form',
  },
  kettlebell_russian_twists: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790827108/fitsense_datasets/russian_twists/good_form/video_1790827107530.mp4',
    label: 'Good Form',
  },
  kettlebellrussiantwist: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790827108/fitsense_datasets/russian_twists/good_form/video_1790827107530.mp4',
    label: 'Good Form',
  },
  russiantwist: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790827108/fitsense_datasets/russian_twists/good_form/video_1790827107530.mp4',
    label: 'Good Form',
  },
  '32': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1790827108/fitsense_datasets/russian_twists/good_form/video_1790827107530.mp4',
    label: 'Good Form',
  },
  kettlebell_swings: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794583444/fitsense_datasets/kettlebell_swings/good_form/video_1794583442837.mp4',
    label: 'Good Form',
  },
  kettlebellswings: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794583444/fitsense_datasets/kettlebell_swings/good_form/video_1794583442837.mp4',
    label: 'Good Form',
  },
  '253': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794583444/fitsense_datasets/kettlebell_swings/good_form/video_1794583442837.mp4',
    label: 'Good Form',
  },
  pull_up_bar_hanging_leg_raises: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1789445995/fitsense_datasets/leg_raises/good_form/video_1789445997484.mp4',
    label: 'Good Form',
  },
  pullupbarhanginglegraise: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1789445995/fitsense_datasets/leg_raises/good_form/video_1789445997484.mp4',
    label: 'Good Form',
  },
  hanginglegraise: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1789445995/fitsense_datasets/leg_raises/good_form/video_1789445997484.mp4',
    label: 'Good Form',
  },
  legraise: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1789445995/fitsense_datasets/leg_raises/good_form/video_1789445997484.mp4',
    label: 'Good Form',
  },
  bodyweighthighknee: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1789296757/fitsense_datasets/high_knees/good_form/video_1789296756869.mp4',
    label: 'Good Form',
  },
  highknee: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1789296757/fitsense_datasets/high_knees/good_form/video_1789296756869.mp4',
    label: 'Good Form',
  },
  bodyweight_high_knees: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1789296757/fitsense_datasets/high_knees/good_form/video_1789296756869.mp4',
    label: 'Good Form',
  },
  bodyweight_jumping_jacks: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1789296587/fitsense_datasets/jumping_jacks/good_form/video_1789296584465.mp4',
    label: 'Good Form',
  },
  bodyweightjumpingjack: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1789296587/fitsense_datasets/jumping_jacks/good_form/video_1789296584465.mp4',
    label: 'Good Form',
  },
  jumpingjack: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1789296587/fitsense_datasets/jumping_jacks/good_form/video_1789296584465.mp4',
    label: 'Good Form',
  },
  '42': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1789296587/fitsense_datasets/jumping_jacks/good_form/video_1789296584465.mp4',
    label: 'Good Form',
  },
  bodyweight_mountain_climbers: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792472926/fitsense_datasets/mountain_climbers/good_form/video_1792472925973.mp4',
    label: 'Good Form',
  },
  bodyweightmountainclimber: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792472926/fitsense_datasets/mountain_climbers/good_form/video_1792472925973.mp4',
    label: 'Good Form',
  },
  mountainclimbers: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792472926/fitsense_datasets/mountain_climbers/good_form/video_1792472925973.mp4',
    label: 'Good Form',
  },
  '44': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792472926/fitsense_datasets/mountain_climbers/good_form/video_1792472925973.mp4',
    label: 'Good Form',
  },
  bodyweight_bicycle_crunches: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794331477/fitsense_datasets/bicycle_crunches/good_form/video_1794331476051.mp4',
    label: 'Good Form',
  },
  bodyweightbicyclecrunch: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794331477/fitsense_datasets/bicycle_crunches/good_form/video_1794331476051.mp4',
    label: 'Good Form',
  },
  bicyclecrunches: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794331477/fitsense_datasets/bicycle_crunches/good_form/video_1794331476051.mp4',
    label: 'Good Form',
  },
  '45': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794331477/fitsense_datasets/bicycle_crunches/good_form/video_1794331476051.mp4',
    label: 'Good Form',
  },
  bodyweight_crunches: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561872/fitsense_datasets/bodyweight_crunches/good_form/video_1794561871565.mp4',
    label: 'Good Form',
  },
  bodyweightcrunch: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561872/fitsense_datasets/bodyweight_crunches/good_form/video_1794561871565.mp4',
    label: 'Good Form',
  },
  crunches: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561872/fitsense_datasets/bodyweight_crunches/good_form/video_1794561871565.mp4',
    label: 'Good Form',
  },
  '58': {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1794561872/fitsense_datasets/bodyweight_crunches/good_form/video_1794561871565.mp4',
    label: 'Good Form',
  },
  bodyweight_burpees: {
    url: 'https://res.cloudinary.com/sgqbcdfw/video/upload/v1792472926/fitsense_datasets/mountain_climbers/good_form/video_1792472925973.mp4',
    label: 'Good Form',
  },
};

function enrichWithReferenceVideo(detail: ExerciseDetail): ExerciseDetail {
  if (!detail) {
    return {
      id: 'custom_exercise',
      name: 'Exercise Details',
      category: 'Strength',
      equipment: 'Bodyweight',
      difficulty: 'Intermediate',
      targetMuscle: 'Target Musculature',
      primaryMuscles: 'Agonist Muscle Group',
      secondaryMuscles: 'Stabilizers & Core',
      imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=80',
      description: 'Exercise details',
      instructions: [],
      formCues: [],
      commonMistakes: [],
      trackingPoints: '',
      modelId: 'bodyweight_push_ups',
      themeColor: '#00F0FF',
    };
  }
  const dynamicImage = getDynamicExerciseImage(detail.name || detail.id);
  const baseDetail = dynamicImage ? { ...detail, imageUrl: dynamicImage } : detail;

  const norm = normalizeExerciseKey(baseDetail.name || baseDetail.id);
  const modelNorm = normalizeExerciseKey(baseDetail.modelId || '');
  const idNorm = normalizeExerciseKey(baseDetail.id || '');

  // 1. Admin-assigned reference video has first priority (checked across all exercise aliases)
  const candidateKeys = [
    ...getExerciseAliases(baseDetail.id),
    ...getExerciseAliases(baseDetail.name),
    ...getExerciseAliases(baseDetail.modelId),
    norm,
    idNorm,
    modelNorm,
  ];

  let ref: any = null;
  for (const k of candidateKeys) {
    if (RUNTIME_REFERENCE_VIDEOS[k]) {
      const candidate = RUNTIME_REFERENCE_VIDEOS[k];
      const url = candidate?.video_url || candidate?.url;
      if (url && isEquipmentCompatible(baseDetail.equipment, `${k} ${url}`, candidate.equipment)) {
        ref = candidate;
        break;
      }
    }
  }

  if (ref) {
    const url = ref.video_url || ref.url;
    if (url) {
      return {
        ...baseDetail,
        videoUrl: url,
        referenceVideo: {
          url,
          publicId: ref.public_id || ref.publicId,
          label: ref.label || 'Good Form',
          exerciseName: ref.exercise_name || ref.exerciseName || baseDetail.name,
        },
      };
    }
  }

  // 2. Official Cloudinary dataset video for this exercise (direct key match)
  const directKeys = [baseDetail.id, idNorm, norm, modelNorm];
  for (const k of directKeys) {
    if (k && DATASET_DEFAULT_VIDEOS[k]) {
      const def = DATASET_DEFAULT_VIDEOS[k];
      if (def?.url && isEquipmentCompatible(baseDetail.equipment, `${k} ${def.url}`)) {
        return {
          ...baseDetail,
          videoUrl: def.url,
          referenceVideo: {
            url: def.url,
            label: def.label,
            exerciseName: baseDetail.name,
          },
        };
      }
    }
  }

  // 3. Resilient fallback matching across default dataset videos with strict equipment filter
  for (const [key, item] of Object.entries(DATASET_DEFAULT_VIDEOS)) {
    if (
      (norm && (norm.includes(key) || key.includes(norm))) ||
      (modelNorm && (modelNorm.includes(key) || key.includes(modelNorm))) ||
      (idNorm && (idNorm.includes(key) || key.includes(idNorm)))
    ) {
      if (isEquipmentCompatible(baseDetail.equipment, `${key} ${item.url}`)) {
        return {
          ...baseDetail,
          videoUrl: item.url,
          referenceVideo: {
            url: item.url,
            label: item.label,
            exerciseName: baseDetail.name,
          },
        };
      }
    }
  }

  return baseDetail;
}

/**
 * Intelligent resolver that matches any exercise name or slug to its detailed entry
 */
function getBaseExerciseDetails(nameOrId: string = ''): ExerciseDetail {
  const raw = String(nameOrId || '').trim();
  const norm = normalizeExerciseKey(raw);

  // 1. Direct exact catalog key match
  if (EXERCISE_CATALOG[raw]) return EXERCISE_CATALOG[raw];
  if (EXERCISE_CATALOG[norm]) return EXERCISE_CATALOG[norm];

  // 2. Specific equipment evaluation (equipment-aware matching)
  if (norm.includes('hammercurl')) {
    return EXERCISE_CATALOG.dumbbell_hammer_curls;
  }
  if (norm.includes('barbellbicepcurl') || norm.includes('barbellcurl') || (norm.includes('bicepcurl') && norm.includes('barbell'))) {
    return EXERCISE_CATALOG.barbell_bicep_curls;
  }
  if (norm.includes('resistancebandbicepcurl') || norm.includes('bandbicepcurl') || (norm.includes('bicepcurl') && (norm.includes('resistanceband') || norm.includes('band')))) {
    return EXERCISE_CATALOG.resistance_band_bicep_curls;
  }
  if (norm.includes('dumbbellbicepcurl') || norm.includes('bicepcurl')) {
    return EXERCISE_CATALOG.dumbbell_bicep_curls;
  }
  if (norm.includes('skullcrusher')) {
    return EXERCISE_CATALOG.dumbbell_skull_crushers;
  }
  if (norm.includes('tricepextension') || norm.includes('tricepsextension')) {
    return norm.includes('kettlebell')
      ? EXERCISE_CATALOG.kettlebell_tricep_extensions
      : EXERCISE_CATALOG.dumbbell_tricep_extensions;
  }
  if (norm.includes('tricepsdip') || norm.includes('tricepdip')) {
    return EXERCISE_CATALOG.bodyweight_triceps_dips;
  }

  if (
    norm.includes('resistancebandlateralraise') ||
    norm.includes('bandlateralraise') ||
    (norm.includes('lateralraise') && (norm.includes('resistanceband') || norm.includes('band')))
  ) {
    return EXERCISE_CATALOG.resistance_band_lateral_raises;
  }
  if (norm.includes('lateralraise')) {
    return EXERCISE_CATALOG.dumbbell_lateral_raises;
  }

  if (norm.includes('pikepushup')) {
    return EXERCISE_CATALOG.bodyweight_pike_push_ups;
  }
  if (norm.includes('pushup')) {
    return EXERCISE_CATALOG.bodyweight_push_ups;
  }

  if (norm.includes('barbelloverheadpress')) {
    return EXERCISE_CATALOG.barbell_overhead_press;
  }
  if (
    norm.includes('resistancebandshoulderpress') ||
    norm.includes('bandshoulderpress') ||
    ((norm.includes('shoulderpress') || norm.includes('overheadpress')) && (norm.includes('resistanceband') || norm.includes('band')))
  ) {
    return EXERCISE_CATALOG.resistance_band_shoulder_press;
  }
  if (
    norm.includes('kettlebelloverheadpress') ||
    (norm.includes('kettlebell') && (norm.includes('shoulderpress') || norm.includes('overheadpress') || norm.includes('press')))
  ) {
    return EXERCISE_CATALOG.kettlebell_overhead_press;
  }
  if (norm.includes('shoulderpress') || norm.includes('overheadpress')) {
    return EXERCISE_CATALOG.dumbbell_shoulder_press;
  }

  if ((norm.includes('goblet') && norm.includes('kettlebell')) || norm === 'gobletsquatskettlebell') {
    return EXERCISE_CATALOG.goblet_squats_kettlebell;
  }
  if (norm.includes('goblet')) {
    return EXERCISE_CATALOG.dumbbell_goblet_squats;
  }
  if (norm.includes('barbellbacksquat') || norm.includes('barbellsquat')) {
    return EXERCISE_CATALOG.barbell_back_squat;
  }
  if (norm.includes('bulgariansplitsquat') || norm.includes('splitsquat')) {
    if (norm.includes('kettlebell')) return EXERCISE_CATALOG.kettlebell_bulgarian_split_squats;
    if (norm.includes('bodyweight')) return EXERCISE_CATALOG.bodyweight_bulgarian_split_squats;
    return EXERCISE_CATALOG.dumbbell_bulgarian_split_squats;
  }
  if (norm.includes('squat')) {
    return EXERCISE_CATALOG.bodyweight_squats;
  }

  if (norm.includes('kettlebell') && (norm.includes('deadlift') || norm.includes('romanian'))) {
    if (norm.includes('romanian')) {
      return EXERCISE_CATALOG.kettlebell_romanian_deadlift;
    }
    return EXERCISE_CATALOG.kettlebell_deadlift || EXERCISE_CATALOG.kettlebell_romanian_deadlift;
  }
  if (norm.includes('dumbbell') && (norm.includes('deadlift') || norm.includes('romanian'))) {
    if (norm.includes('romanian')) {
      return EXERCISE_CATALOG.dumbbell_romanian_deadlifts;
    }
    return EXERCISE_CATALOG.dumbbell_deadlift;
  }
  if (norm.includes('romanian') || norm.includes('rdl')) {
    return EXERCISE_CATALOG.barbell_romanian_deadlift;
  }
  if (norm.includes('deadlift')) {
    return EXERCISE_CATALOG.barbell_deadlift;
  }

  if (norm.includes('barbellbenchpress')) {
    return EXERCISE_CATALOG.barbell_bench_press;
  }
  if (norm.includes('dumbbellbenchpress') || norm.includes('benchpress')) {
    return norm.includes('barbell') ? EXERCISE_CATALOG.barbell_bench_press : EXERCISE_CATALOG.dumbbell_bench_press;
  }

  if (norm.includes('lunge')) {
    const isKettlebell = norm.includes('kettlebell');
    const isDumbbell = norm.includes('dumbbell');
    if (norm.includes('reverse')) {
      return isKettlebell
        ? EXERCISE_CATALOG.kettlebell_reverse_lunges
        : isDumbbell
          ? EXERCISE_CATALOG.dumbbell_reverse_lunges
          : EXERCISE_CATALOG.bodyweight_reverse_lunges;
    }
    if (norm.includes('walking')) {
      return isKettlebell
        ? EXERCISE_CATALOG.kettlebell_walking_lunges
        : isDumbbell
          ? EXERCISE_CATALOG.dumbbell_walking_lunges
          : EXERCISE_CATALOG.bodyweight_walking_lunges;
    }
    return isKettlebell
      ? EXERCISE_CATALOG.kettlebell_forward_lunges
      : isDumbbell
        ? EXERCISE_CATALOG.dumbbell_forward_lunges
        : EXERCISE_CATALOG.bodyweight_forward_lunges;
  }
  if (norm.includes('row')) {
    if (norm.includes('kettlebell')) return EXERCISE_CATALOG.kettlebell_rows;
    if (norm.includes('dumbbell')) return EXERCISE_CATALOG.dumbbell_bent_over_row;
    return EXERCISE_CATALOG.barbell_bent_over_row;
  }
  if (norm.includes('swing')) {
    return EXERCISE_CATALOG.kettlebell_swings;
  }
  if (norm.includes('russiantwist') || norm.includes('twist')) {
    return EXERCISE_CATALOG.kettlebell_russian_twists;
  }
  if (norm.includes('glutebridge')) {
    return EXERCISE_CATALOG.banded_glute_bridges;
  }
  if (norm.includes('calf')) {
    if (norm.includes('kettlebell')) return EXERCISE_CATALOG.kettlebell_calf_raises;
    if (norm.includes('dumbbell')) return EXERCISE_CATALOG.dumbbell_calf_raises;
    return EXERCISE_CATALOG.bodyweight_calf_raises;
  }
  if (norm.includes('mountainclimber')) {
    return EXERCISE_CATALOG.bodyweight_mountain_climbers;
  }
  if (norm.includes('burpee')) {
    return EXERCISE_CATALOG.bodyweight_burpees;
  }
  if (norm.includes('jumpingjack')) {
    return EXERCISE_CATALOG.bodyweight_jumping_jacks;
  }
  if (norm.includes('highknee')) {
    return EXERCISE_CATALOG.bodyweight_high_knees;
  }
  if (norm.includes('hanginglegraise') || norm.includes('legraise')) {
    return EXERCISE_CATALOG.pull_up_bar_hanging_leg_raises;
  }
  if (norm.includes('pullup')) {
    return EXERCISE_CATALOG.pull_up_bar_pull_ups;
  }
  if (norm.includes('bicyclecrunch')) {
    return EXERCISE_CATALOG.bodyweight_bicycle_crunches;
  }
  if (norm.includes('crunch')) {
    return EXERCISE_CATALOG.bodyweight_crunches;
  }
  if (norm.includes('hollowbody')) {
    return EXERCISE_CATALOG.bodyweight_hollow_body_hold;
  }
  if (norm.includes('superman')) {
    return EXERCISE_CATALOG.bodyweight_superman;
  }
  if (norm.includes('shrug')) {
    return EXERCISE_CATALOG.dumbbell_shrugs;
  }
  if (norm.includes('plank')) {
    return EXERCISE_CATALOG.bodyweight_plank;
  }

  // 3. Resilient synthesized fallback for any new or custom exercise
  return {
    id: norm || 'custom_exercise',
    name: raw || 'Exercise Details',
    category: 'Strength',
    equipment: raw.toLowerCase().includes('pull-up') || raw.toLowerCase().includes('pull up')
      ? 'Pull-Up Bar'
      : raw.toLowerCase().includes('barbell')
        ? 'Barbell'
        : raw.toLowerCase().includes('dumbbell')
          ? 'Dumbbells'
          : raw.toLowerCase().includes('band')
            ? 'Resistance Band'
            : raw.toLowerCase().includes('kettlebell')
              ? 'Kettlebell'
              : 'Bodyweight',
    difficulty: 'Intermediate',
    targetMuscle: 'Target Musculature',
    primaryMuscles: 'Agonist Muscle Group',
    secondaryMuscles: 'Stabilizers & Core',
    imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=80',
    description: `Targeted athletic exercise focusing on functional movement, muscular tension, and joint stability.`,
    instructions: [
      'Position yourself in a balanced, grounded stance with engaged core stabilizers.',
      'Initiate the concentric movement under controlled muscular contraction.',
      'Hold the peak contraction briefly to maximize tension.',
      'Lower smoothly with an elongated 2-3 second eccentric tempo.',
    ],
    formCues: [
      'Maintain rigid spinal neutral posture throughout',
      'Control the eccentric lowering phase with zero momentum',
      'Breathe out during exertion, breathe in during return',
    ],
    commonMistakes: [
      { name: 'Using Momentum', description: 'Swinging or jerking the weight rather than isolating target muscles.', severity: 'High' },
      { name: 'Incomplete Range of Motion', description: 'Cutting the repetition short, missing optimal muscle stretch.', severity: 'Medium' },
    ],
    trackingPoints: 'Range of motion, joint alignment, repetition tempo',
    modelId: 'bodyweight_push_ups',
    themeColor: '#00F0FF',
  };
};

export function resolveTrackerModelId(nameOrId: string = ''): string {
  const combined = String(nameOrId || '').toLowerCase().trim();
  if (!combined) return 'push_ups';
  if (combined.includes('skull') || combined.includes('crusher')) return 'dumbbell_skull_crushers';
  if (combined.includes('tricep') && combined.includes('extension')) return 'kettlebell_tricep_extensions';
  if (combined.includes('swing')) return 'kettlebell_swings';
  if (combined.includes('split') && combined.includes('squat')) return 'bulgarian_split_squats';
  if (combined.includes('lunge')) return 'forward_lunges';
  if (combined.includes('row') || combined.includes('bent_over') || combined.includes('bent over')) return 'barbell_bent_over_row';
  if (combined.includes('bench') && combined.includes('press')) return 'barbell_bench_press';
  if (combined.includes('face') && combined.includes('pull')) return 'banded_face_pulls';
  if (combined.includes('pull') && combined.includes('apart')) return 'banded_pull_aparts';
  if (combined.includes('push') && (combined.includes('down') || combined.includes('pushdown'))) return 'banded_push_downs';
  if (combined.includes('bridge')) return 'banded_glute_bridges';
  if (combined.includes('pullover')) return 'dumbbell_pullover';
  if (combined.includes('plank')) return 'bodyweight_plank';
  if (combined.includes('bicycle')) return 'bicycle_crunches';
  if (combined.includes('crunch')) return 'bodyweight_crunches';
  if (combined.includes('climber')) return 'mountain_climbers';
  if (combined.includes('jumping') || combined.includes('jack')) return 'bodyweight_jumping_jacks';
  if (combined.includes('dip')) return 'triceps_dips';
  if (combined.includes('twist')) return 'russian_twists';
  if (combined.includes('pull') && combined.includes('up')) return 'pull_ups';
  if (combined.includes('romanian') || combined.includes('rdl')) return 'barbell_romanian_deadlift';
  if (combined.includes('calf')) return 'bodyweight_calf_raises';
  if (combined.includes('shrug')) return 'dumbbell_shrugs';
  if (combined.includes('lateral') && combined.includes('walk')) return 'bodyweight_squats';
  if ((combined.includes('resistance') || combined.includes('band')) && (combined.includes('lateral') || combined.includes('raise'))) {
    return 'resistance_band_lateral_raises';
  }
  if (combined.includes('lateral')) return 'dumbbell_lateral_raises';
  if ((combined.includes('resistance') || combined.includes('band')) && (combined.includes('shoulder') || combined.includes('overhead')) && combined.includes('press')) {
    return 'resistance_band_shoulder_press';
  }
  if (combined.includes('kettlebell') && (combined.includes('shoulder') || combined.includes('overhead')) && combined.includes('press')) {
    return 'kettlebell_overhead_press';
  }
  if ((combined.includes('shoulder') || combined.includes('overhead')) && combined.includes('press')) {
    return 'dumbbell_shoulder_press';
  }
  if (combined.includes('deadlift')) return 'barbell_deadlift';
  if (combined.includes('pike') && combined.includes('push')) return 'dumbbell_shoulder_press';
  if (combined.includes('push') && combined.includes('up')) return 'push_ups';
  if (combined.includes('goblet') && combined.includes('kettlebell')) return 'goblet_squats_kettlebell';
  if (combined.includes('goblet')) return 'dumbbell_goblet_squats';
  if (combined.includes('squat')) return 'bodyweight_squats';
  if (combined.includes('hammer')) return 'dumbbell_hammer_curls';
  if (combined.includes('barbell') && (combined.includes('bicep') || combined.includes('curl'))) return 'barbell_bicep_curls';
  if ((combined.includes('resistance') || combined.includes('band')) && (combined.includes('bicep') || combined.includes('curl'))) {
    return 'resistance_band_bicep_curls';
  }
  if (combined.includes('bicep') || combined.includes('curl')) return 'dumbbell_bicep_curls';
  return 'push_ups';
}

export function getExerciseDetails(nameOrId: string = ''): ExerciseDetail {
  const base = getBaseExerciseDetails(nameOrId);
  return enrichWithReferenceVideo(base);
}

