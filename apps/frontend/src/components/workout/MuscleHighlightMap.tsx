import React from 'react';
import { View, Text } from 'react-native';
import Svg, { Path, Rect, Circle, G } from 'react-native-svg';

export type MuscleGroupKey =
  | 'chest'
  | 'biceps'
  | 'triceps'
  | 'shoulders'
  | 'traps'
  | 'lats'
  | 'abs'
  | 'lower_back'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves';

export interface FriendlyMuscleInfo {
  key: MuscleGroupKey;
  commonName: string;
  anatomicalName: string;
  isPrimary: boolean;
}

export function parseMuscleGroups(muscleStr: string = ''): MuscleGroupKey[] {
  const norm = muscleStr.toLowerCase();
  const groups: MuscleGroupKey[] = [];

  if (norm.includes('chest') || norm.includes('pectoral') || norm.includes('pec')) groups.push('chest');
  if (norm.includes('bicep') || norm.includes('brachii') || norm.includes('brachialis')) groups.push('biceps');
  if (norm.includes('tricep')) groups.push('triceps');
  if (norm.includes('shoulder') || norm.includes('deltoid') || norm.includes('delt')) groups.push('shoulders');
  if (norm.includes('trap') || norm.includes('trapezius')) groups.push('traps');
  if (norm.includes('lat') || norm.includes('latissimus') || norm.includes('rhomboid')) groups.push('lats');
  if (norm.includes('ab') || norm.includes('core') || norm.includes('oblique') || norm.includes('rectus')) groups.push('abs');
  if (norm.includes('lower back') || norm.includes('erector') || norm.includes('lumbar') || norm.includes('spinae')) groups.push('lower_back');
  if (norm.includes('glute') || norm.includes('butt') || norm.includes('hip')) groups.push('glutes');
  if (norm.includes('quad') || norm.includes('thigh') || norm.includes('quadricep')) groups.push('quads');
  if (norm.includes('hamstring') || norm.includes('posterior chain')) groups.push('hamstrings');
  if (norm.includes('calf') || norm.includes('calves') || norm.includes('gastrocnemius') || norm.includes('soleus')) groups.push('calves');

  return Array.from(new Set(groups));
}

export const MUSCLE_FRIENDLY_NAMES: Record<MuscleGroupKey, { commonName: string; anatomicalName: string }> = {
  chest: { commonName: 'Chest', anatomicalName: 'Pectoralis Major & Minor' },
  biceps: { commonName: 'Biceps (Front of Arms)', anatomicalName: 'Biceps Brachii' },
  triceps: { commonName: 'Triceps (Back of Arms)', anatomicalName: 'Triceps Brachii' },
  shoulders: { commonName: 'Shoulders', anatomicalName: 'Anterior / Lateral / Posterior Deltoids' },
  traps: { commonName: 'Upper Back & Neck', anatomicalName: 'Trapezius' },
  lats: { commonName: 'Mid & Outer Back (Wings)', anatomicalName: 'Latissimus Dorsi' },
  abs: { commonName: 'Abs & Core (Midsection)', anatomicalName: 'Rectus & Transverse Abdominis' },
  lower_back: { commonName: 'Lower Back', anatomicalName: 'Erector Spinae' },
  glutes: { commonName: 'Glutes (Butt & Hips)', anatomicalName: 'Gluteus Maximus & Medius' },
  quads: { commonName: 'Quads (Front of Thighs)', anatomicalName: 'Quadriceps Femoris' },
  hamstrings: { commonName: 'Hamstrings (Back of Thighs)', anatomicalName: 'Biceps Femoris & Semitendinosus' },
  calves: { commonName: 'Calves (Lower Legs)', anatomicalName: 'Gastrocnemius & Soleus' },
};

interface MuscleHighlightMapProps {
  primaryMuscles: string;
  secondaryMuscles?: string;
}

export const MuscleHighlightMap: React.FC<MuscleHighlightMapProps> = ({
  primaryMuscles,
  secondaryMuscles = '',
}) => {
  const primaryKeys = React.useMemo(() => parseMuscleGroups(primaryMuscles), [primaryMuscles]);
  const secondaryKeys = React.useMemo(() => {
    const rawSec = parseMuscleGroups(secondaryMuscles);
    return rawSec.filter((k) => !primaryKeys.includes(k));
  }, [secondaryMuscles, primaryKeys]);

  const getColor = (group: MuscleGroupKey) => {
    if (primaryKeys.includes(group)) return '#E61E4D'; // Primary Active Red/Coral
    if (secondaryKeys.includes(group)) return '#F59E0B'; // Secondary Active Amber
    return '#E2E8F0'; // Inactive soft slate
  };

  const getBorderColor = (group: MuscleGroupKey) => {
    if (primaryKeys.includes(group)) return '#BE123C';
    if (secondaryKeys.includes(group)) return '#D97706';
    return '#CBD5E1';
  };

  // Compile active plain-English pill list
  const activeMusclesList: FriendlyMuscleInfo[] = React.useMemo(() => {
    const list: FriendlyMuscleInfo[] = [];
    primaryKeys.forEach((key) => {
      const info = MUSCLE_FRIENDLY_NAMES[key];
      if (info) list.push({ key, commonName: info.commonName, anatomicalName: info.anatomicalName, isPrimary: true });
    });
    secondaryKeys.forEach((key) => {
      const info = MUSCLE_FRIENDLY_NAMES[key];
      if (info) list.push({ key, commonName: info.commonName, anatomicalName: info.anatomicalName, isPrimary: false });
    });
    return list;
  }, [primaryKeys, secondaryKeys]);

  return (
    <View className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 mb-6">
      {/* Header */}
      <View className="flex-row items-center justify-between mb-3.5">
        <View className="flex-row items-center">
          <View className="w-7 h-7 rounded-lg bg-[#E61E4D]/10 items-center justify-center mr-2.5">
            <Text className="text-sm">🎯</Text>
          </View>
          <View>
            <Text className="text-slate-900 font-black text-xs uppercase tracking-wider">
              Muscle Activation Anatomy
            </Text>
            <Text className="text-slate-500 text-[10px] font-semibold">
              Where this exercise works on your body
            </Text>
          </View>
        </View>

        {/* Legend */}
        <View className="flex-row items-center gap-2.5">
          <View className="flex-row items-center">
            <View className="w-2.5 h-2.5 rounded-full bg-[#E61E4D] mr-1" />
            <Text className="text-slate-600 text-[9px] font-extrabold uppercase">Primary</Text>
          </View>
          <View className="flex-row items-center">
            <View className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] mr-1" />
            <Text className="text-slate-600 text-[9px] font-extrabold uppercase">Support</Text>
          </View>
        </View>
      </View>

      {/* Dual Human Silhouette Graphic (Front & Back) */}
      <View className="bg-white rounded-xl p-3 border border-slate-200/70 items-center justify-center mb-3.5 shadow-2xs">
        <View className="flex-row items-center justify-around w-full max-w-[320px]">
          {/* FRONT VIEW */}
          <View className="items-center">
            <Text className="text-slate-400 text-[9px] font-black uppercase tracking-widest mb-1.5">
              Front View
            </Text>
            <Svg width={110} height={190} viewBox="0 0 110 190">
              {/* Head */}
              <Circle cx="55" cy="14" r="10" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1.5" />
              {/* Neck */}
              <Rect x="51" y="24" width="8" height="6" fill="#E2E8F0" />

              {/* Shoulders (Deltoids) */}
              <Path
                d="M32 29 Q30 38 35 44 L39 41 Q36 34 38 30 Z"
                fill={getColor('shoulders')}
                stroke={getBorderColor('shoulders')}
                strokeWidth="1.2"
              />
              <Path
                d="M78 29 Q80 38 75 44 L71 41 Q74 34 72 30 Z"
                fill={getColor('shoulders')}
                stroke={getBorderColor('shoulders')}
                strokeWidth="1.2"
              />

              {/* Chest (Pectorals) */}
              <Path
                d="M38 30 L55 33 L55 48 L38 43 Z"
                fill={getColor('chest')}
                stroke={getBorderColor('chest')}
                strokeWidth="1.2"
              />
              <Path
                d="M72 30 L55 33 L55 48 L72 43 Z"
                fill={getColor('chest')}
                stroke={getBorderColor('chest')}
                strokeWidth="1.2"
              />

              {/* Biceps */}
              <Path
                d="M29 44 Q26 55 31 64 L36 61 Q33 52 35 44 Z"
                fill={getColor('biceps')}
                stroke={getBorderColor('biceps')}
                strokeWidth="1.2"
              />
              <Path
                d="M81 44 Q84 55 79 64 L74 61 Q77 52 75 44 Z"
                fill={getColor('biceps')}
                stroke={getBorderColor('biceps')}
                strokeWidth="1.2"
              />

              {/* Forearms */}
              <Path
                d="M28 65 Q23 78 28 88 L33 86 Q31 77 34 65 Z"
                fill="#E2E8F0"
                stroke="#CBD5E1"
                strokeWidth="1.2"
              />
              <Path
                d="M82 65 Q87 78 82 88 L77 86 Q79 77 76 65 Z"
                fill="#E2E8F0"
                stroke="#CBD5E1"
                strokeWidth="1.2"
              />

              {/* Abs & Core */}
              <Path
                d="M40 47 L70 47 L66 82 L44 82 Z"
                fill={getColor('abs')}
                stroke={getBorderColor('abs')}
                strokeWidth="1.2"
              />

              {/* Hips / Pelvis */}
              <Path
                d="M42 82 L68 82 L64 94 L46 94 Z"
                fill={getColor('glutes')}
                stroke={getBorderColor('glutes')}
                strokeWidth="1.2"
              />

              {/* Quads (Front Thighs) */}
              <Path
                d="M40 94 Q37 114 43 130 L52 130 Q54 112 52 94 Z"
                fill={getColor('quads')}
                stroke={getBorderColor('quads')}
                strokeWidth="1.2"
              />
              <Path
                d="M70 94 Q73 114 67 130 L58 130 Q56 112 58 94 Z"
                fill={getColor('quads')}
                stroke={getBorderColor('quads')}
                strokeWidth="1.2"
              />

              {/* Knees */}
              <Circle cx="47" cy="134" r="4" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1" />
              <Circle cx="63" cy="134" r="4" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1" />

              {/* Calves / Shins (Front) */}
              <Path
                d="M43 138 Q42 155 45 174 L50 174 Q52 155 50 138 Z"
                fill={getColor('calves')}
                stroke={getBorderColor('calves')}
                strokeWidth="1.2"
              />
              <Path
                d="M67 138 Q68 155 65 174 L60 174 Q58 155 60 138 Z"
                fill={getColor('calves')}
                stroke={getBorderColor('calves')}
                strokeWidth="1.2"
              />

              {/* Feet */}
              <Path d="M43 174 Q40 182 48 182 L50 174 Z" fill="#CBD5E1" />
              <Path d="M67 174 Q70 182 62 182 L60 174 Z" fill="#CBD5E1" />
            </Svg>
          </View>

          {/* DIVIDER */}
          <View className="h-40 w-px bg-slate-200" />

          {/* BACK VIEW */}
          <View className="items-center">
            <Text className="text-slate-400 text-[9px] font-black uppercase tracking-widest mb-1.5">
              Back View
            </Text>
            <Svg width={110} height={190} viewBox="0 0 110 190">
              {/* Head */}
              <Circle cx="55" cy="14" r="10" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1.5" />
              {/* Neck */}
              <Rect x="51" y="24" width="8" height="6" fill="#E2E8F0" />

              {/* Traps (Upper Back) */}
              <Path
                d="M44 28 L66 28 L60 44 L50 44 Z"
                fill={getColor('traps')}
                stroke={getBorderColor('traps')}
                strokeWidth="1.2"
              />

              {/* Rear Deltoids */}
              <Path
                d="M33 30 Q30 38 36 44 L39 41 Q36 34 38 30 Z"
                fill={getColor('shoulders')}
                stroke={getBorderColor('shoulders')}
                strokeWidth="1.2"
              />
              <Path
                d="M77 30 Q80 38 74 44 L71 41 Q74 34 72 30 Z"
                fill={getColor('shoulders')}
                stroke={getBorderColor('shoulders')}
                strokeWidth="1.2"
              />

              {/* Lats (Upper/Mid Back Wings) */}
              <Path
                d="M38 42 L72 42 L64 68 L46 68 Z"
                fill={getColor('lats')}
                stroke={getBorderColor('lats')}
                strokeWidth="1.2"
              />

              {/* Triceps (Back of Arms) */}
              <Path
                d="M29 44 Q26 55 31 64 L36 61 Q33 52 35 44 Z"
                fill={getColor('triceps')}
                stroke={getBorderColor('triceps')}
                strokeWidth="1.2"
              />
              <Path
                d="M81 44 Q84 55 79 64 L74 61 Q77 52 75 44 Z"
                fill={getColor('triceps')}
                stroke={getBorderColor('triceps')}
                strokeWidth="1.2"
              />

              {/* Forearms */}
              <Path
                d="M28 65 Q23 78 28 88 L33 86 Q31 77 34 65 Z"
                fill="#E2E8F0"
                stroke="#CBD5E1"
                strokeWidth="1.2"
              />
              <Path
                d="M82 65 Q87 78 82 88 L77 86 Q79 77 76 65 Z"
                fill="#E2E8F0"
                stroke="#CBD5E1"
                strokeWidth="1.2"
              />

              {/* Lower Back / Erector Spinae */}
              <Path
                d="M46 68 L64 68 L66 84 L44 84 Z"
                fill={getColor('lower_back')}
                stroke={getBorderColor('lower_back')}
                strokeWidth="1.2"
              />

              {/* Glutes (Buttocks) */}
              <Path
                d="M40 84 Q37 104 53 104 L55 84 Z"
                fill={getColor('glutes')}
                stroke={getBorderColor('glutes')}
                strokeWidth="1.2"
              />
              <Path
                d="M70 84 Q73 104 57 104 L55 84 Z"
                fill={getColor('glutes')}
                stroke={getBorderColor('glutes')}
                strokeWidth="1.2"
              />

              {/* Hamstrings (Back of Thighs) */}
              <Path
                d="M41 104 Q38 118 43 130 L52 130 Q54 118 52 104 Z"
                fill={getColor('hamstrings')}
                stroke={getBorderColor('hamstrings')}
                strokeWidth="1.2"
              />
              <Path
                d="M69 104 Q72 118 67 130 L58 130 Q56 118 58 104 Z"
                fill={getColor('hamstrings')}
                stroke={getBorderColor('hamstrings')}
                strokeWidth="1.2"
              />

              {/* Knees */}
              <Circle cx="47" cy="134" r="4" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1" />
              <Circle cx="63" cy="134" r="4" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1" />

              {/* Calves (Gastrocnemius & Soleus) */}
              <Path
                d="M42 138 Q39 154 45 174 L50 174 Q53 154 50 138 Z"
                fill={getColor('calves')}
                stroke={getBorderColor('calves')}
                strokeWidth="1.2"
              />
              <Path
                d="M68 138 Q71 154 65 174 L60 174 Q57 154 60 138 Z"
                fill={getColor('calves')}
                stroke={getBorderColor('calves')}
                strokeWidth="1.2"
              />

              {/* Feet / Heels */}
              <Path d="M44 174 Q42 182 49 182 L50 174 Z" fill="#CBD5E1" />
              <Path d="M66 174 Q68 182 61 182 L60 174 Z" fill="#CBD5E1" />
            </Svg>
          </View>
        </View>
      </View>

      {/* Plain-English Muscle Translation Breakdown */}
      <View className="space-y-2">
        {activeMusclesList.map((item, idx) => (
          <View
            key={idx}
            className={`p-2.5 rounded-xl border flex-row items-center justify-between mb-1.5 ${
              item.isPrimary ? 'bg-rose-50/70 border-rose-200' : 'bg-amber-50/60 border-amber-200/80'
            }`}
          >
            <View className="flex-1 mr-2">
              <Text className="text-slate-900 font-black text-xs">
                {item.commonName}
              </Text>
              <Text className="text-slate-500 text-[10px] font-semibold italic mt-0.5">
                {item.anatomicalName}
              </Text>
            </View>

            <View
              className={`px-2 py-0.5 rounded-full border ${
                item.isPrimary ? 'bg-rose-100 border-rose-300' : 'bg-amber-100 border-amber-300'
              }`}
            >
              <Text
                className={`text-[9px] font-black uppercase tracking-wider ${
                  item.isPrimary ? 'text-rose-700' : 'text-amber-800'
                }`}
              >
                {item.isPrimary ? 'Target' : 'Support'}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

