import React from 'react';
import { View, Text } from 'react-native';
import Svg, { Path, Rect, Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';

interface CameraAngleVisualizerProps {
  angle: string;
  angleTip: string;
  height: string;
  distance: string;
  trackingPoints?: string;
}

export const CameraAngleVisualizer: React.FC<CameraAngleVisualizerProps> = ({
  angle,
  angleTip,
  height,
  distance,
  trackingPoints,
}) => {
  const normAngle = (angle || '').toLowerCase();

  const angleType: 'side' | 'diagonal' | 'front' =
    normAngle.includes('side') || normAngle.includes('profile') || normAngle.includes('90')
      ? 'side'
      : normAngle.includes('45') || normAngle.includes('diagonal')
        ? 'diagonal'
        : 'front';

  const badgeConfig = {
    diagonal: {
      tag: '45° Diagonal',
      badgeBg: 'bg-rose-50',
      badgeBorder: 'border-rose-200',
      badgeText: 'text-rose-700',
      accentColor: '#E61E4D',
      fovFill: '#E61E4D',
      fovFillOpacity: 0.12,
      fovStroke: '#E61E4D',
    },
    side: {
      tag: '90° Side Profile',
      badgeBg: 'bg-amber-50',
      badgeBorder: 'border-amber-200',
      badgeText: 'text-amber-800',
      accentColor: '#F59E0B',
      fovFill: '#F59E0B',
      fovFillOpacity: 0.14,
      fovStroke: '#F59E0B',
    },
    front: {
      tag: '0° Direct Front',
      badgeBg: 'bg-emerald-50',
      badgeBorder: 'border-emerald-200',
      badgeText: 'text-emerald-800',
      accentColor: '#10B981',
      fovFill: '#10B981',
      fovFillOpacity: 0.12,
      fovStroke: '#10B981',
    },
  }[angleType];

  // Parse computer vision checkpoints into chips if available
  const checkpoints = trackingPoints
    ? trackingPoints
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return (
    <View className="bg-white border border-slate-200/90 rounded-2xl p-4 mb-4 shadow-2xs">
      {/* Header */}
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-row items-center flex-1 min-w-0 mr-2">
          <View className="w-8 h-8 rounded-xl bg-slate-900 items-center justify-center mr-2.5 shrink-0 shadow-2xs">
            <Ionicons name="videocam" size={16} color="#FFFFFF" />
          </View>
          <View className="flex-1 min-w-0">
            <Text className="text-slate-900 font-black text-xs uppercase tracking-wider leading-4">
              AI Camera Setup & Sightline
            </Text>
            <Text className="text-slate-500 text-[10px] font-semibold leading-3.5 mt-0.5">
              Optimal camera floorplan for 33-point tracking
            </Text>
          </View>
        </View>

        {/* Dynamic Angle Badge */}
        <View className={`shrink-0 px-2.5 py-1 rounded-full border ${badgeConfig.badgeBg} ${badgeConfig.badgeBorder} flex-row items-center`}>
          <Ionicons name="compass-outline" size={12} color={badgeConfig.accentColor} style={{ marginRight: 4 }} />
          <Text className={`text-[10px] font-black uppercase tracking-wider ${badgeConfig.badgeText}`}>
            {badgeConfig.tag}
          </Text>
        </View>
      </View>

      {/* Top-Down Floorplan Sightline Radar Display */}
      <View className="w-full bg-slate-950 rounded-xl overflow-hidden mb-3.5 border border-slate-800/80 items-center justify-center py-2.5">
        <Svg width="100%" height={140} viewBox="0 0 320 140">
          {/* Concentric Distance Rings centered at Athlete (210, 75) */}
          <Circle cx="210" cy="75" r="50" fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="3,3" />
          <Circle cx="210" cy="75" r="95" fill="none" stroke="#475569" strokeWidth="1.2" strokeDasharray="4,4" />
          <Circle cx="210" cy="75" r="140" fill="none" stroke="#1E293B" strokeWidth="1" strokeDasharray="3,3" />

          {/* SIGHTLINE FOV CONE & CAMERA UNIT */}
          {angleType === 'front' && (
            <G>
              {/* FOV Light Cone directly from top */}
              <Path
                d="M 210 24 L 160 85 L 260 85 Z"
                fill={badgeConfig.fovFill}
                fillOpacity={badgeConfig.fovFillOpacity}
                stroke={badgeConfig.fovStroke}
                strokeWidth="1.2"
                strokeDasharray="3,2"
              />
              {/* Sightline Center Beam */}
              <Line x1="210" y1="24" x2="210" y2="67" stroke="#10B981" strokeWidth="1.5" strokeDasharray="3,2" />
              {/* Camera Phone Unit */}
              <Rect x="198" y="12" width="24" height="12" rx="3" fill="#020617" stroke="#10B981" strokeWidth="1.5" />
              <Circle cx="210" cy="18" r="2.5" fill="#34D399" />
              {/* Label */}
              <SvgText x="210" y="44" fontSize="8" fontWeight="900" fill="#34D399" textAnchor="middle">
                FRONT SIGHTLINE (0°)
              </SvgText>
            </G>
          )}

          {angleType === 'diagonal' && (
            <G>
              {/* FOV Light Cone from 45 degree angle */}
              <Path
                d="M 95 25 L 180 40 L 225 110 Z"
                fill={badgeConfig.fovFill}
                fillOpacity={badgeConfig.fovFillOpacity}
                stroke={badgeConfig.fovStroke}
                strokeWidth="1.2"
                strokeDasharray="3,2"
              />
              {/* Sightline Center Beam */}
              <Line x1="95" y1="25" x2="198" y2="70" stroke="#E61E4D" strokeWidth="1.5" strokeDasharray="3,2" />
              {/* Camera Phone Unit (Tilted 35 deg) */}
              <G transform="translate(95, 25) rotate(35)">
                <Rect x="-12" y="-6" width="24" height="12" rx="3" fill="#020617" stroke="#E61E4D" strokeWidth="1.5" />
                <Circle cx="0" cy="0" r="2.5" fill="#FB7185" />
              </G>
              {/* 45 Deg Arc */}
              <Path d="M 175 52 Q 185 62 185 75" fill="none" stroke="#E61E4D" strokeWidth="1.5" />
              <SvgText x="145" y="46" fontSize="8.5" fontWeight="900" fill="#E61E4D">
                45° DIAGONAL
              </SvgText>
            </G>
          )}

          {angleType === 'side' && (
            <G>
              {/* FOV Light Cone from 90 degree lateral profile */}
              <Path
                d="M 55 75 L 210 35 L 210 115 Z"
                fill={badgeConfig.fovFill}
                fillOpacity={badgeConfig.fovFillOpacity}
                stroke={badgeConfig.fovStroke}
                strokeWidth="1.2"
                strokeDasharray="3,2"
              />
              {/* Sightline Center Beam */}
              <Line x1="55" y1="75" x2="191" y2="75" stroke="#F59E0B" strokeWidth="1.5" strokeDasharray="3,2" />
              {/* Camera Phone Unit (Vertical lateral profile) */}
              <Rect x="49" y="63" width="12" height="24" rx="3" fill="#020617" stroke="#F59E0B" strokeWidth="1.5" />
              <Circle cx="55" cy="75" r="2.5" fill="#FBBF24" />
              {/* Label */}
              <SvgText x="120" y="66" fontSize="8.5" fontWeight="900" fill="#FBBF24" textAnchor="middle">
                LATERAL SIGHTLINE (90°)
              </SvgText>
            </G>
          )}

          {/* ATHLETE SILHOUETTE (TOP-DOWN) AT (210, 75) */}
          <G id="athlete-top-down">
            {/* Feet */}
            <Rect x="194" y="80" width="8" height="13" rx="3" fill="#0F172A" stroke="#334155" strokeWidth="1" />
            <Rect x="218" y="80" width="8" height="13" rx="3" fill="#0F172A" stroke="#334155" strokeWidth="1" />
            {/* Shoulders */}
            <Rect x="191" y="68" width="38" height="14" rx="7" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
            {/* Head */}
            <Circle cx="210" cy="75" r="10" fill="#334155" stroke="#64748B" strokeWidth="1.5" />
            {/* Direction Face Pointer (Facing UP towards 12 o'clock) */}
            <Line x1="210" y1="65" x2="210" y2="56" stroke="#E61E4D" strokeWidth="1.5" />
            <Path d="M 210 50 L 206 56 L 214 56 Z" fill="#E61E4D" />
            {/* Chest target */}
            <Circle cx="210" cy="75" r="3" fill="#00F0FF" />
            {/* Label */}
            <SvgText x="210" y="103" fontSize="8" fontWeight="800" fill="#94A3B8" textAnchor="middle">
              ATHLETE (FACING UP)
            </SvgText>
          </G>

          {/* Range Tag in Bottom Left */}
          <G transform="translate(14, 112)">
            <Rect x="0" y="0" width="86" height="18" rx="4" fill="#1E293B" stroke="#334155" strokeWidth="1" />
            <SvgText x="43" y="12" fontSize="8" fontWeight="900" fill="#94A3B8" textAnchor="middle">
              RANGE: 6-8 FT
            </SvgText>
          </G>

          {/* Radar Watermark in Top Right */}
          <Circle cx="295" cy="18" r="3" fill="#00F0FF" />
          <SvgText x="287" y="21" fontSize="7.5" fontWeight="800" fill="#64748B" textAnchor="end">
            POSE RADAR
          </SvgText>
        </Svg>
      </View>

      {/* 3 Physical Placement Specs Cards */}
      <View className="flex-row gap-2 mb-3.5">
        {/* Height */}
        <View className="flex-1 bg-slate-50 rounded-xl p-2.5 border border-slate-200/80">
          <View className="flex-row items-center mb-1">
            <Ionicons name="phone-portrait-outline" size={12} color="#475569" style={{ marginRight: 4 }} />
            <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider">
              HEIGHT
            </Text>
          </View>
          <Text className="text-slate-900 font-extrabold text-[11px] leading-4" numberOfLines={2}>
            {height}
          </Text>
        </View>

        {/* Distance */}
        <View className="flex-1 bg-slate-50 rounded-xl p-2.5 border border-slate-200/80">
          <View className="flex-row items-center mb-1">
            <Ionicons name="resize-outline" size={12} color="#475569" style={{ marginRight: 4 }} />
            <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider">
              DISTANCE
            </Text>
          </View>
          <Text className="text-slate-900 font-extrabold text-[11px] leading-4" numberOfLines={2}>
            {distance}
          </Text>
        </View>

        {/* Framing */}
        <View className="flex-1 bg-slate-50 rounded-xl p-2.5 border border-slate-200/80">
          <View className="flex-row items-center mb-1">
            <Ionicons name="body-outline" size={12} color="#475569" style={{ marginRight: 4 }} />
            <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider">
              FRAMING
            </Text>
          </View>
          <Text className="text-slate-900 font-extrabold text-[11px] leading-4" numberOfLines={2}>
            Head to feet visible
          </Text>
        </View>
      </View>

      {/* AI Computer Vision Checkpoints */}
      {checkpoints.length > 0 && (
        <View className="mb-3.5 bg-slate-50/80 border border-slate-200/80 rounded-xl p-3">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-slate-500 text-[9px] font-black uppercase tracking-wider">
              AI VISION CHECKPOINTS
            </Text>
            <View className="flex-row items-center">
              <View className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5" />
              <Text className="text-slate-500 text-[10px] font-bold">
                33-Point Skeleton
              </Text>
            </View>
          </View>
          <View className="flex-row flex-wrap gap-1.5">
            {checkpoints.map((cp, idx) => (
              <View
                key={idx}
                className="bg-white border border-slate-200/90 px-2.5 py-1 rounded-lg flex-row items-center shadow-2xs"
              >
                <View className="w-1.5 h-1.5 rounded-full bg-[#E61E4D] mr-1.5" />
                <Text className="text-slate-700 text-[11px] font-semibold">
                  {cp}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Coach Angle Tip Callout */}
      <View className="bg-slate-50 border border-slate-200/70 rounded-xl p-3 flex-row items-start">
        <View className="w-5 h-5 rounded-full bg-slate-900 items-center justify-center mr-2 mt-0.5">
          <Ionicons name="bulb" size={11} color="#FBBF24" />
        </View>
        <Text className="text-slate-700 text-xs font-semibold leading-5 flex-1">
          {angleTip}
        </Text>
      </View>
    </View>
  );
};
