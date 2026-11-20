/**
 * FitSense Centralized Injury & Joint Protection Utilities
 *
 * Provides canonical normalization, robust typo-handling (e.g. 'kness' -> 'Knees'),
 * deduplication, and formatted text representations across the mobile app.
 */

export interface InjuryOption {
  id: string; // Canonical identifier e.g. 'Lower Back', 'Knees', 'Shoulders'
  label: string; // Display label
  desc: string; // Biomechanical explanation of what movements are substituted
  contraTag: string; // Tag matching getExerciseContraindications (e.g. 'knees', 'elbows')
}

export const INJURY_LIST: InjuryOption[] = [
  { id: 'None', label: 'None / Full Health', desc: 'No active pain or movement restrictions', contraTag: 'none' },
  { id: 'Lower Back', label: 'Lower Back', desc: 'Protects lumbar spine and avoids heavy axial loading', contraTag: 'lower back' },
  { id: 'Knees', label: 'Knees', desc: 'Avoids deep knee flexion strain and high impact', contraTag: 'knees' },
  { id: 'Shoulders', label: 'Shoulders', desc: 'Substitutes painful overhead presses & rotator cuff strain', contraTag: 'shoulders' },
  { id: 'Wrists', label: 'Wrists', desc: 'Favors neutral wrist positions over heavy hyperextension', contraTag: 'wrists' },
  { id: 'Ankles', label: 'Ankles', desc: 'Emphasizes stable, grounded athletic bases', contraTag: 'ankles' },
  { id: 'Neck', label: 'Neck / Cervical', desc: 'Avoids cervical spinal stress and trap overload', contraTag: 'neck' },
  { id: 'Chest', label: 'Chest', desc: 'Reduces heavy pectoral pressing and deep flye stretching', contraTag: 'chest' },
  { id: 'Elbows', label: 'Elbows', desc: 'Gentle tendon volume for tennis/golfer elbow', contraTag: 'elbows' },
  { id: 'Obliques', label: 'Obliques', desc: 'Avoids aggressive rotational torque and lateral spine bending', contraTag: 'obliques' },
  { id: 'Abs', label: 'Abs / Core', desc: 'Avoids heavy abdominal flexing and excessive spinal flexion', contraTag: 'abs' },
  { id: 'Hips', label: 'Hips', desc: 'Protects hip flexors, groin, and pelvic stabilizers', contraTag: 'hips' },
];

export const COMMON_INJURIES: string[] = INJURY_LIST.map((item) => item.id);

/**
 * Normalizes any raw injury string into its canonical ID.
 * Handles singulars, plurals, lowercase/uppercase, and common typos (e.g. 'kness' -> 'Knees').
 */
export function normalizeInjury(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const clean = raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!clean) return null;

  // None / Full Health
  if (
    clean === 'none' ||
    clean === 'null' ||
    clean === 'undefined' ||
    clean === 'healthy' ||
    clean === 'noinjury' ||
    clean === 'noinjuries' ||
    clean.includes('fullhealth')
  ) {
    return 'None';
  }

  // Knees: knee, knees, kness (common typo), kne, knes, kneee, patella, patellar
  if (
    clean.includes('knee') ||
    clean === 'kness' ||
    clean === 'knes' ||
    clean === 'kne' ||
    clean.includes('patell')
  ) {
    return 'Knees';
  }

  // Elbows: elbow, elbows, elbo, elbos, elbw, elbws, tenniselbow, golferelbow
  if (
    clean.includes('elbow') ||
    clean === 'elbo' ||
    clean === 'elbos' ||
    clean === 'elbw' ||
    clean === 'elbws'
  ) {
    return 'Elbows';
  }

  // Lower Back: lower back, lowerback, lowback, back, lumbar, spine
  if (
    clean.includes('lowerback') ||
    clean.includes('lowback') ||
    clean.includes('lumbar') ||
    clean.includes('spine') ||
    (clean.includes('back') && !clean.includes('pull') && !clean.includes('lat'))
  ) {
    return 'Lower Back';
  }

  // Shoulders: shoulder, shoulders, sholder, sholders, shouldr, rotator, rotater
  if (
    clean.includes('shoulder') ||
    clean.includes('sholder') ||
    clean.includes('shouldr') ||
    clean.includes('rotator') ||
    clean.includes('rotater')
  ) {
    return 'Shoulders';
  }

  // Wrists: wrist, wrists, wirst, wirsts, rist, rists, carpal
  if (
    clean.includes('wrist') ||
    clean.includes('wirst') ||
    clean.includes('carpal') ||
    clean === 'rist' ||
    clean === 'rists'
  ) {
    return 'Wrists';
  }

  // Neck: neck, necks, cervical, nek
  if (
    clean.includes('neck') ||
    clean.includes('cervical') ||
    clean === 'nek' ||
    clean === 'neks'
  ) {
    return 'Neck';
  }

  // Hips: hip, hips, pelvis, pelvic, groin
  if (
    clean.includes('hip') ||
    clean.includes('pelvi') ||
    clean.includes('groin')
  ) {
    return 'Hips';
  }

  // Ankles: ankle, ankles, ankel, ankels, achilles
  if (
    clean.includes('ankle') ||
    clean.includes('ankel') ||
    clean.includes('achille')
  ) {
    return 'Ankles';
  }

  // Chest: chest, chests, pectoral, pecs
  if (clean.includes('chest') || clean.includes('pec')) {
    return 'Chest';
  }

  // Core / Abs
  if (clean === 'abs' || clean === 'ab' || clean.includes('abdominal') || clean === 'core') {
    return 'Abs';
  }

  // Obliques
  if (clean.includes('oblique')) {
    return 'Obliques';
  }

  // Check against known list IDs case-insensitively
  const match = INJURY_LIST.find((item) => item.id.toLowerCase() === raw.trim().toLowerCase());
  if (match) return match.id;

  // Capitalize first character
  const trimmed = raw.trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Parses raw injury data (string, comma-separated string, JSON array, or Postgres array)
 * and returns a deduplicated array of canonical injury IDs (e.g. ['Knees', 'Elbows']).
 * If no valid active injuries exist, returns ['None'].
 */
export function parseAndNormalizeInjuries(raw: any): string[] {
  if (raw === undefined || raw === null) return ['None'];

  let rawList: string[] = [];
  if (Array.isArray(raw)) {
    rawList = raw.map((item) => (typeof item === 'string' ? item : String(item)));
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return ['None'];

    // PostgreSQL text array e.g. {knees,elbows,kness}
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      rawList = trimmed
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^"|"$/g, ''));
    } else if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      // JSON array string e.g. ["knees","elbows","kness"]
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          rawList = parsed.map((item) => (typeof item === 'string' ? item : String(item)));
        } else {
          rawList = [trimmed];
        }
      } catch {
        rawList = [trimmed];
      }
    } else if (trimmed.includes(',')) {
      rawList = trimmed.split(',').map((s) => s.trim());
    } else {
      rawList = [trimmed];
    }
  } else {
    return ['None'];
  }

  const normalizedSet = new Set<string>();
  for (const item of rawList) {
    if (!item) continue;
    const norm = normalizeInjury(item);
    if (norm && norm !== 'None') {
      normalizedSet.add(norm);
    }
  }

  if (normalizedSet.size === 0) {
    return ['None'];
  }

  return Array.from(normalizedSet);
}

/**
 * Formats a list of canonical injuries into a human-friendly string.
 * Example:
 *  - ['Knees'] -> 'Knees'
 *  - ['Knees', 'Elbows'] -> 'Knees & Elbows'
 *  - ['Knees', 'Elbows', 'Shoulders'] -> 'Knees, Elbows & Shoulders'
 */
export function formatInjuriesText(injuries: string[]): string {
  const active = (injuries || []).filter(
    (i) => i && typeof i === 'string' && i.trim().toLowerCase() !== 'none'
  );
  if (active.length === 0) return 'No active injuries';
  if (active.length === 1) return active[0];
  if (active.length === 2) return `${active[0]} & ${active[1]}`;
  return `${active.slice(0, -1).join(', ')} & ${active[active.length - 1]}`;
}

/**
 * Returns badge metrics for Joint Protections: count, formatted label, and active status.
 */
export function getJointProtectionBadge(injuries: string[]): {
  count: number;
  label: string;
  active: boolean;
} {
  const active = (injuries || []).filter(
    (i) => i && typeof i === 'string' && i.trim().toLowerCase() !== 'none'
  );
  const count = active.length;
  return {
    count,
    label: `${count} Joint ${count === 1 ? 'Protection' : 'Protections'}`,
    active: count > 0,
  };
}
