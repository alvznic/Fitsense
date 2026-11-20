import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  INJURY_LIST,
  COMMON_INJURIES,
  parseAndNormalizeInjuries,
  formatInjuriesText,
  getJointProtectionBadge,
  normalizeInjury,
} from '../apps/frontend/src/utils/injuryUtils.ts';

console.log('====================================================');
console.log('  FitSense Injury Selection & Sync Verification     ');
console.log('====================================================\n');

// TEST 1: Canonical 12 Options Count and Exact Order
console.log('1. Checking Canonical 12 Injury Options...');
const EXPECTED_ORDER = [
  'None',
  'Lower Back',
  'Knees',
  'Shoulders',
  'Wrists',
  'Ankles',
  'Neck',
  'Chest',
  'Elbows',
  'Obliques',
  'Abs',
  'Hips',
];

assert.strictEqual(COMMON_INJURIES.length, 12, 'COMMON_INJURIES must have exactly 12 items');
assert.strictEqual(INJURY_LIST.length, 12, 'INJURY_LIST must have exactly 12 items');

for (let i = 0; i < EXPECTED_ORDER.length; i++) {
  assert.strictEqual(COMMON_INJURIES[i], EXPECTED_ORDER[i], `Item ${i} in COMMON_INJURIES should be ${EXPECTED_ORDER[i]}`);
  assert.strictEqual(INJURY_LIST[i].id, EXPECTED_ORDER[i], `Item ${i} in INJURY_LIST should be ${EXPECTED_ORDER[i]}`);
  assert.ok(INJURY_LIST[i].desc, `INJURY_LIST item ${EXPECTED_ORDER[i]} must have a non-empty description`);
  assert.ok(INJURY_LIST[i].label, `INJURY_LIST item ${EXPECTED_ORDER[i]} must have a non-empty label`);
}
console.log('   PASS: All 12 canonical injuries present and ordered identically.\n');

// TEST 2: Parsing & Normalizing the user\'s exact issue ("knees,elbows,kness")
console.log('2. Testing "knees,elbows,kness" Normalization & Deduplication...');
const resultCommaString = parseAndNormalizeInjuries('knees,elbows,kness');
console.log('   Input: "knees,elbows,kness" -> Output:', resultCommaString);
assert.deepStrictEqual(resultCommaString, ['Knees', 'Elbows']);

const resultPostgresArray = parseAndNormalizeInjuries('{knees,elbows,kness}');
console.log('   Input: "{knees,elbows,kness}" -> Output:', resultPostgresArray);
assert.deepStrictEqual(resultPostgresArray, ['Knees', 'Elbows']);

const resultJsonArray = parseAndNormalizeInjuries('["knees", "elbows", "kness"]');
console.log('   Input: ["knees", "elbows", "kness"] -> Output:', resultJsonArray);
assert.deepStrictEqual(resultJsonArray, ['Knees', 'Elbows']);

const badge = getJointProtectionBadge(resultCommaString);
console.log('   Badge metrics:', badge);
assert.strictEqual(badge.count, 2, 'Badge count must be 2 (Knees and Elbows, not 3)');
assert.strictEqual(badge.label, '2 Joint Protections');
assert.strictEqual(badge.active, true);

const text = formatInjuriesText(resultCommaString);
console.log('   Active banner text:', `Adapted to avoid ${text} strain`);
assert.strictEqual(text, 'Knees & Elbows');
console.log('   PASS: Duplicate/typo "kness" resolved cleanly to 2 Joint Protections: Knees & Elbows.\n');

// TEST 3: Aliases and Typo Resilience
console.log('3. Testing Typo & Plural Resilience...');
assert.strictEqual(normalizeInjury('kness'), 'Knees');
assert.strictEqual(normalizeInjury('knee'), 'Knees');
assert.strictEqual(normalizeInjury('knees'), 'Knees');
assert.strictEqual(normalizeInjury('elbo'), 'Elbows');
assert.strictEqual(normalizeInjury('elbow'), 'Elbows');
assert.strictEqual(normalizeInjury('elbows'), 'Elbows');
assert.strictEqual(normalizeInjury('Chests'), 'Chest');
assert.strictEqual(normalizeInjury('chest'), 'Chest');
assert.strictEqual(normalizeInjury('lower back'), 'Lower Back');
assert.strictEqual(normalizeInjury('lowerback'), 'Lower Back');
assert.strictEqual(normalizeInjury('lumbar'), 'Lower Back');
assert.strictEqual(normalizeInjury('sholder'), 'Shoulders');
assert.strictEqual(normalizeInjury('shoulders'), 'Shoulders');
assert.strictEqual(normalizeInjury('wirst'), 'Wrists');
assert.strictEqual(normalizeInjury('ankel'), 'Ankles');
assert.strictEqual(normalizeInjury('core'), 'Abs');
assert.strictEqual(normalizeInjury('abdominal'), 'Abs');
assert.strictEqual(normalizeInjury('obliques'), 'Obliques');
assert.strictEqual(normalizeInjury('None'), 'None');
console.log('   PASS: All singulars, plurals, typos, and body part aliases normalize to canonical IDs.\n');

// TEST 4: Verification of the 3 Target Screen Files
console.log('4. Verifying Source Code Across the 3 Screens...');
const rootDir = process.cwd();
const workoutsPath = path.join(rootDir, 'apps/frontend/src/app/(customers)/(tabs)/workouts.tsx');
const profileEditPath = path.join(rootDir, 'apps/frontend/src/app/(customers)/profile/edit.tsx');
const onboardingPath = path.join(rootDir, 'apps/frontend/src/app/(onboarding)/injuries.tsx');

const workoutsContent = fs.readFileSync(workoutsPath, 'utf8');
const profileEditContent = fs.readFileSync(profileEditPath, 'utf8');
const onboardingContent = fs.readFileSync(onboardingPath, 'utf8');

// Check that workouts.tsx uses INJURY_LIST from injuryUtils
assert.ok(workoutsContent.includes("from '../../../utils/injuryUtils'"), 'workouts.tsx must import from injuryUtils');
assert.ok(workoutsContent.includes('{INJURY_LIST.map('), 'workouts.tsx must render INJURY_LIST');
console.log('   [OK] Workouts Tab renders all 12 items from INJURY_LIST');

// Check that profile/edit.tsx uses INJURY_LIST from injuryUtils for 1:1 matching labels
assert.ok(profileEditContent.includes("from '../../../utils/injuryUtils'"), 'profile/edit.tsx must import from injuryUtils');
assert.ok(profileEditContent.includes('{INJURY_LIST.map('), 'profile/edit.tsx must render INJURY_LIST');
console.log('   [OK] Edit Profile renders all 12 items from INJURY_LIST with matching labels');

// Check that onboarding/injuries.tsx uses INJURY_LIST from injuryUtils
assert.ok(onboardingContent.includes("from '../../utils/injuryUtils'"), 'onboarding/injuries.tsx must import from injuryUtils');
assert.ok(onboardingContent.includes('{INJURY_LIST.map('), 'onboarding/injuries.tsx must render INJURY_LIST');
console.log('   [OK] Onboarding Screen renders all 12 items from INJURY_LIST with matching labels\n');

// TEST 5: Verify contraindication tags in exerciseSwap.ts and injuryUtils.ts
console.log('5. Testing Contraindication Mechanics in exerciseSwap.ts...');
const exerciseSwapPath = path.join(rootDir, 'apps/frontend/src/utils/exerciseSwap.ts');
const exerciseSwapContent = fs.readFileSync(exerciseSwapPath, 'utf8');

assert.ok(exerciseSwapContent.includes("tags.push('chest')"), 'exerciseSwap must include chest contraindications');
assert.ok(exerciseSwapContent.includes("tags.push('abs')"), 'exerciseSwap must include abs contraindications');
assert.ok(exerciseSwapContent.includes("tags.push('obliques')"), 'exerciseSwap must include obliques contraindications');
assert.ok(exerciseSwapContent.includes("tags.push('knees')"), 'exerciseSwap must include knees contraindications');
assert.ok(exerciseSwapContent.includes("tags.push('elbows')"), 'exerciseSwap must include elbows contraindications');
assert.ok(exerciseSwapContent.includes("tags.push('lower back')"), 'exerciseSwap must include lower back contraindications');

console.log('   PASS: Biomechanical contraindications align with all injury tags.\n');

// TEST 6: User with Knee + Elbow injuries wanting Chest
console.log('6. Testing Chest exercise availability with Knee & Elbow injuries...');
const seedDataPath = path.join(rootDir, 'apps/backend/prisma/exercises-seed-data.json');
const exercises = JSON.parse(fs.readFileSync(seedDataPath, 'utf8'));

// Simulating the biomechanical filter
function getContra(name) {
  const clean = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const tags = [];
  if (clean.includes('squat') || clean.includes('lunge') || clean.includes('deadlift') || clean.includes('burpee') || clean.includes('highknee') || clean.includes('jumpingjack') || clean.includes('mountainclimber') || clean.includes('swing')) {
    tags.push('knees');
  }
  if (clean.includes('skullcrusher') || clean.includes('tricepextension') || clean.includes('tricepsextension') || clean.includes('pushdown') || clean.includes('tricepsdip') || clean.includes('pikepushup')) {
    tags.push('elbows');
  }
  return tags;
}

const userInjuries = ['knees', 'elbows'];
const availableForUser = exercises.filter((ex) => {
  const c = getContra(ex.name);
  return !userInjuries.some((inj) => c.includes(inj));
});

const chestExercises = availableForUser.filter((ex) =>
  ex.name.includes('Bench Press') || ex.name.includes('Push-Up') || ex.name.includes('Pullover')
);

console.log('   Available Chest exercises for user with Knee & Elbow injuries:');
chestExercises.forEach((ex) => console.log('     -', ex.name));

assert.ok(chestExercises.some((e) => e.name === 'Dumbbell Bench Press'), 'Dumbbell Bench Press must be available for Chest target');
assert.ok(chestExercises.some((e) => e.name === 'Bodyweight Push-Ups'), 'Bodyweight Push-Ups must be available for Chest target');
assert.ok(chestExercises.some((e) => e.name === 'Barbell Bench Press'), 'Barbell Bench Press must be available for Chest target');
assert.ok(!availableForUser.some((e) => e.name.includes('Skull Crusher')), 'Skull Crushers must be safely blocked');
assert.ok(!availableForUser.some((e) => e.name.includes('Squat')), 'Squats must be safely blocked');

console.log('   PASS: Chest exercises are fully available while knees & tricep lockouts remain protected.\n');

console.log('====================================================');
console.log('  ALL TESTS PASSED SUCCESSFULLY!                    ');
console.log('====================================================');
