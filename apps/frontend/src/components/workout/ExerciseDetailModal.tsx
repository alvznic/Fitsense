import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { InlineVideoPlayer } from './InlineVideoPlayer';
import { MuscleHighlightMap } from './MuscleHighlightMap';
import { getExerciseGuideExtras } from '../../utils/exerciseGuideExtras';
import { ExerciseDetail } from '../../services/exerciseCatalog';

interface ExerciseDetailModalProps {
  visible: boolean;
  exercise: ExerciseDetail | null;
  onClose: () => void;
  onLaunchTracker?: (exercise: ExerciseDetail) => void;
  canTrack?: boolean;
  trackingLockedLabel?: string;
  dismissLabel?: string;
  launchLabel?: string;
  launchIconName?: keyof typeof Ionicons.glyphMap;
  hideSecondaryAction?: boolean;
  statusBannerText?: string | null;
}

export const ExerciseDetailModal: React.FC<ExerciseDetailModalProps> = ({
  visible,
  exercise,
  onClose,
  onLaunchTracker,
  canTrack = true,
  trackingLockedLabel,
  dismissLabel = 'Dismiss',
  launchLabel,
  launchIconName,
  hideSecondaryAction = false,
  statusBannerText = null,
}) => {
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);

  useEffect(() => {
    setIsPlayingVideo(false);
  }, [exercise?.id, exercise?.videoUrl, visible]);

  if (!visible || !exercise) return null;

  const guideExtras = getExerciseGuideExtras(exercise);

  const hasVideo = Boolean(exercise.videoUrl && exercise.videoUrl.trim().length > 0);

  const difficultyStyle = {
    Beginner: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
    Intermediate: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
    Advanced: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
  }[exercise.difficulty] || { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' };

  const handleLaunch = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}
    if (onLaunchTracker) {
      onLaunchTracker(exercise);
    }
  };

  const handleClose = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    setIsPlayingVideo(false);
    onClose();
  };

  const handleOpenFullscreen = async () => {
    if (!exercise?.videoUrl) return;
    try {
      await WebBrowser.openBrowserAsync(exercise.videoUrl, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
        toolbarColor: '#0F172A',
        controlsColor: '#FFFFFF',
        showTitle: true,
        enableBarCollapsing: false,
        showInRecents: false,
      });
    } catch {}
  };

  const handlePlayVideo = () => {
    if (!exercise?.videoUrl) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}
    setIsPlayingVideo(true);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <View className="flex-1 bg-slate-950/70 justify-end">
        {/* Backdrop tap to dismiss */}
        <TouchableOpacity
          activeOpacity={1}
          onPress={handleClose}
          className="flex-1"
        />

        {/* Modal Bottom Sheet Container with Fixed Bounded Height */}
        <View 
          style={{ height: '88%' }}
          className="w-full bg-white rounded-t-[32px] shadow-2xl overflow-hidden flex-col"
        >
          {/* Top Grab Handle */}
          <View className="items-center pt-3 pb-2 bg-white">
            <View className="w-12 h-1.5 rounded-full bg-slate-200" />
          </View>

          {/* Hero Visual Container with Dataset Video Playback */}
          <View className="relative w-full h-56 bg-slate-950 overflow-hidden">
            {isPlayingVideo && hasVideo && exercise.videoUrl ? (
              <InlineVideoPlayer videoUrl={exercise.videoUrl} />
            ) : (
              <Image
                source={{ uri: exercise.imageUrl }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
                transition={200}
              />
            )}

            {/* Gradient Scrim for Readability (hidden when video plays so native touch controls are responsive) */}
            {!isPlayingVideo && (
              <View className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-black/25 to-black/35 pointer-events-none" />
            )}

            {/* Centered Play Button for Dataset Video */}
            {hasVideo && !isPlayingVideo && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handlePlayVideo}
                className="absolute inset-0 items-center justify-center z-10"
              >
                <View className="w-14 h-14 rounded-full bg-[#E61E4D] items-center justify-center shadow-lg border-2 border-white/40">
                  <Ionicons name="play" size={24} color="#FFFFFF" style={{ marginLeft: 3 }} />
                </View>
                <View className="mt-2.5 bg-black/75 px-3 py-1 rounded-full border border-white/20 flex-row items-center gap-1.5 shadow-sm">
                  <Ionicons name="videocam" size={12} color="#00F0FF" />
                  <Text className="text-white text-[11px] font-black uppercase tracking-wider">
                    Watch Technique Video
                  </Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Floating Top Controls */}
            <View className="absolute top-3 left-4 right-4 flex-row items-center justify-between z-20 pointer-events-box-none">
              <View className="flex-row items-center gap-2">
                <View className="bg-[#E61E4D] px-3 py-1 rounded-full shadow-sm">
                  <Text className="text-white font-black text-[10px] tracking-wider uppercase">
                    {exercise.category}
                  </Text>
                </View>

                <View className={`px-2.5 py-1 rounded-full border bg-white/95 ${difficultyStyle.border}`}>
                  <Text className={`font-black text-[10px] uppercase tracking-wider ${difficultyStyle.text}`}>
                    {exercise.difficulty}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-2">
                {isPlayingVideo && (
                  <>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={handleOpenFullscreen}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      className="bg-black/75 px-2.5 py-1.5 rounded-full border border-white/20 flex-row items-center gap-1 shadow-sm"
                    >
                      <Ionicons name="expand-outline" size={12} color="#00F0FF" />
                      <Text className="text-[#00F0FF] text-[10px] font-bold uppercase tracking-wider">
                        Expand
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setIsPlayingVideo(false)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      className="bg-black/75 px-2.5 py-1.5 rounded-full border border-white/20 flex-row items-center gap-1 shadow-sm"
                    >
                      <Ionicons name="image-outline" size={12} color="#FFFFFF" />
                      <Text className="text-white text-[10px] font-bold uppercase tracking-wider">
                        Photo
                      </Text>
                    </TouchableOpacity>
                  </>
                )}

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handleClose}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  className="w-9 h-9 rounded-full bg-black/60 items-center justify-center border border-white/20"
                  accessibilityLabel="Close guide"
                >
                  <Ionicons name="close" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Title & Equipment Overlay (hidden during video playback so native player controls are fully visible) */}
            {!isPlayingVideo && (
              <View className="absolute bottom-3 left-5 right-5 pointer-events-none z-20">
                <Text className="text-white text-2xl font-black tracking-tight" numberOfLines={1}>
                  {exercise.name}
                </Text>
                <Text className="text-slate-200 text-xs font-semibold mt-0.5">
                  {exercise.equipment} · Targets {exercise.targetMuscle}
                </Text>
              </View>
            )}
          </View>

          {/* Optional Tracking Status Notice */}
          {statusBannerText ? (
            <View className="mx-6 mt-3 px-3.5 py-2.5 rounded-xl bg-amber-100 border border-amber-300 flex-row items-center">
              <Ionicons name="information-circle" size={16} color="#0F172A" style={{ marginRight: 8 }} />
              <Text className="text-slate-900 font-bold text-xs flex-1 leading-4">
                {statusBannerText}
              </Text>
            </View>
          ) : null}

          {/* Full Guide Scrollable Content */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 120 }}
            className="flex-1 px-6 pt-5"
          >
            {/* 1. Quick Specs Grid */}
            <View className="flex-row gap-2.5 mb-6">
              <View className="flex-1 bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80">
                <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">
                  PRIMARY TARGET
                </Text>
                <Text className="text-slate-900 font-extrabold text-xs" numberOfLines={2}>
                  {exercise.primaryMuscles.split(',')[0]}
                </Text>
              </View>

              <View className="flex-1 bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80">
                <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">
                  EQUIPMENT
                </Text>
                <Text className="text-slate-900 font-extrabold text-xs" numberOfLines={1}>
                  {exercise.equipment}
                </Text>
              </View>

              <View className="flex-1 bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80">
                <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">
                  LEVEL
                </Text>
                <Text className="text-slate-900 font-extrabold text-xs" numberOfLines={1}>
                  {exercise.difficulty}
                </Text>
              </View>
            </View>

            {/* 2. Movement Description */}
            <View className="mb-6">
              <Text className="text-slate-900 font-black text-xs uppercase tracking-wider mb-2">
                Movement Overview
              </Text>
              <Text className="text-slate-600 text-sm leading-6 font-medium">
                {exercise.description}
              </Text>
            </View>

            {/* 3. Muscular Anatomy Targets with Body Silhouette Highlight Map */}
            <MuscleHighlightMap
              primaryMuscles={exercise.primaryMuscles}
              secondaryMuscles={exercise.secondaryMuscles}
            />

            {/* A. Mind-Muscle Connection Focus */}
            <View className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 mb-6">
              <View className="flex-row items-center mb-3">
                <View className="w-7 h-7 rounded-lg bg-emerald-100 items-center justify-center mr-2.5">
                  <Ionicons name="flash-outline" size={15} color="#059669" />
                </View>
                <View>
                  <Text className="text-slate-900 font-black text-xs uppercase tracking-wider">
                    Mind-Muscle Sensation
                  </Text>
                  <Text className="text-slate-500 text-[10px] font-semibold">
                    How this exercise should feel during execution
                  </Text>
                </View>
              </View>

              {/* Where to feel it */}
              <View className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 mb-2 flex-row items-start">
                <Ionicons name="checkmark-circle" size={15} color="#059669" style={{ marginRight: 8, marginTop: 1 }} />
                <View className="flex-1">
                  <Text className="text-emerald-900 text-[10px] font-black uppercase tracking-wider mb-0.5">
                    Feel it in
                  </Text>
                  <Text className="text-emerald-950 text-xs font-bold leading-5">
                    {guideExtras.mindMuscle.feelItIn}
                  </Text>
                </View>
              </View>

              {/* Where NOT to feel it */}
              <View className="bg-rose-50/70 border border-rose-200 rounded-xl p-3 flex-row items-start">
                <Ionicons name="close-circle" size={15} color="#E11D48" style={{ marginRight: 8, marginTop: 1 }} />
                <View className="flex-1">
                  <Text className="text-rose-900 text-[10px] font-black uppercase tracking-wider mb-0.5">
                    You should NOT feel
                  </Text>
                  <Text className="text-rose-950 text-xs font-bold leading-5">
                    {guideExtras.mindMuscle.avoidFeelingIn}
                  </Text>
                </View>
              </View>
            </View>

            {/* B. Breathing & Movement Tempo */}
            <View className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 mb-6">
              <View className="flex-row items-center mb-3">
                <View className="w-7 h-7 rounded-lg bg-cyan-100 items-center justify-center mr-2.5">
                  <Ionicons name="timer-outline" size={15} color="#0891B2" />
                </View>
                <View>
                  <Text className="text-slate-900 font-black text-xs uppercase tracking-wider">
                    Breathing & Movement Tempo
                  </Text>
                  <Text className="text-slate-500 text-[10px] font-semibold">
                    Optimal cadence for muscle activation & safety
                  </Text>
                </View>
              </View>

              <View className="flex-row gap-2.5">
                <View className="flex-1 bg-white border border-slate-200 rounded-xl p-3 shadow-2xs">
                  <View className="flex-row items-center gap-1 mb-1">
                    <Ionicons name="leaf-outline" size={12} color="#0891B2" />
                    <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider">
                      BREATHING
                    </Text>
                  </View>
                  <Text className="text-slate-800 text-xs font-bold leading-5">
                    {guideExtras.cadence.breathing}
                  </Text>
                </View>

                <View className="flex-1 bg-white border border-slate-200 rounded-xl p-3 shadow-2xs">
                  <View className="flex-row items-center gap-1 mb-1">
                    <Ionicons name="speedometer-outline" size={12} color="#0891B2" />
                    <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider">
                      TEMPO
                    </Text>
                  </View>
                  <Text className="text-slate-800 text-xs font-bold leading-5">
                    {guideExtras.cadence.tempo}
                  </Text>
                </View>
              </View>
            </View>

            {/* 4. Step-by-Step Execution Guide */}
            <View className="mb-6">
              <Text className="text-slate-900 font-black text-xs uppercase tracking-wider mb-3">
                Step-by-Step Instructions
              </Text>

              <View>
                {exercise.instructions.map((step, idx) => (
                  <View key={idx} className="flex-row items-start mb-3.5">
                    {/* Step Number Circle */}
                    <View className="w-7 h-7 rounded-full bg-slate-900 items-center justify-center mr-3 mt-0.5 shadow-2xs">
                      <Text className="text-white font-black text-xs">
                        {idx + 1}
                      </Text>
                    </View>

                    {/* Step Content Container */}
                    <View className="flex-1 bg-white border border-slate-200/80 rounded-2xl p-3.5 shadow-2xs">
                      <Text className="text-slate-800 text-xs leading-5 font-semibold">
                        {step}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* 5. Coach Form Cues */}
            <View className="mb-6">
              <View className="flex-row items-center mb-3">
                <View className="w-6 h-6 rounded-full bg-emerald-100 items-center justify-center mr-2">
                  <Ionicons name="checkmark" size={14} color="#059669" />
                </View>
                <Text className="text-slate-900 font-black text-xs uppercase tracking-wider">
                  Key Form Cues
                </Text>
              </View>

              <View className="bg-emerald-50/60 border border-emerald-200/70 rounded-2xl p-4">
                {exercise.formCues.map((cue, idx) => (
                  <View key={idx} className="flex-row items-start mb-3 last:mb-0">
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color="#059669"
                      style={{ marginRight: 8, marginTop: 1 }}
                    />
                    <Text className="text-emerald-950 text-xs leading-5 font-bold flex-1">
                      {cue}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* 6. Common Biomechanical Faults */}
            <View className="mb-6">
              <View className="flex-row items-center mb-3">
                <View className="w-6 h-6 rounded-full bg-rose-100 items-center justify-center mr-2">
                  <Ionicons name="alert" size={13} color="#E11D48" />
                </View>
                <Text className="text-slate-900 font-black text-xs uppercase tracking-wider">
                  Common Mistakes to Avoid
                </Text>
              </View>

              <View>
                {exercise.commonMistakes.map((mistake, idx) => {
                  const severityBadge = {
                    High: { text: 'text-rose-700', bg: 'bg-rose-100', border: 'border-rose-200' },
                    Medium: { text: 'text-amber-700', bg: 'bg-amber-100', border: 'border-amber-200' },
                    Low: { text: 'text-slate-700', bg: 'bg-slate-100', border: 'border-slate-200' },
                  }[mistake.severity] || { text: 'text-slate-700', bg: 'bg-slate-100', border: 'border-slate-200' };

                  return (
                    <View
                      key={idx}
                      className="bg-white border border-slate-200/80 rounded-2xl p-3.5 mb-2.5 shadow-2xs"
                    >
                      <View className="flex-row items-center justify-between mb-1.5">
                        <Text className="text-slate-900 font-extrabold text-xs">
                          {mistake.name}
                        </Text>
                        <View className={`px-2 py-0.5 rounded-full border ${severityBadge.bg} ${severityBadge.border}`}>
                          <Text className={`text-[9px] font-black uppercase tracking-wider ${severityBadge.text}`}>
                            {mistake.severity} Risk
                          </Text>
                        </View>
                      </View>
                      <Text className="text-slate-600 text-xs leading-5 font-medium">
                        {mistake.description}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* C. Camera Setup & Applicable Angle Guide */}
            <View className="bg-slate-900 rounded-2xl p-4 mb-4 border border-slate-800 shadow-sm">
              <View className="flex-row items-center justify-between mb-3">
                <View className="flex-row items-center">
                  <View className="w-8 h-8 rounded-xl bg-[#E61E4D]/20 items-center justify-center mr-2.5">
                    <Ionicons name="videocam" size={17} color="#E61E4D" />
                  </View>
                  <View>
                    <Text className="text-white font-black text-xs uppercase tracking-wider">
                      AI Camera Setup
                    </Text>
                    <Text className="text-slate-400 text-[10px] font-medium">
                      Best angle & position for real-time tracking
                    </Text>
                  </View>
                </View>

                {/* Highlighted Angle Badge */}
                <View className="bg-[#E61E4D]/20 border border-[#E61E4D]/40 px-2.5 py-1 rounded-full flex-row items-center">
                  <Ionicons name="compass-outline" size={12} color="#00F0FF" style={{ marginRight: 4 }} />
                  <Text className="text-[#00F0FF] text-[10px] font-black uppercase tracking-wider">
                    {guideExtras.cameraSetup.angle}
                  </Text>
                </View>
              </View>

              {/* Angle Tip Banner */}
              <View className="bg-white/5 border border-white/10 rounded-xl p-3 mb-3">
                <Text className="text-slate-200 text-xs font-semibold leading-5">
                  {guideExtras.cameraSetup.angleTip}
                </Text>
              </View>

              {/* Placement Specs */}
              <View className="flex-row gap-2">
                <View className="flex-1 bg-white/5 rounded-xl p-2.5 border border-white/10">
                  <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider mb-0.5">
                    HEIGHT
                  </Text>
                  <Text className="text-white font-bold text-[11px]" numberOfLines={2}>
                    {guideExtras.cameraSetup.height}
                  </Text>
                </View>

                <View className="flex-1 bg-white/5 rounded-xl p-2.5 border border-white/10">
                  <Text className="text-slate-400 text-[9px] font-black uppercase tracking-wider mb-0.5">
                    DISTANCE
                  </Text>
                  <Text className="text-white font-bold text-[11px]" numberOfLines={2}>
                    {guideExtras.cameraSetup.distance}
                  </Text>
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Sticky Bottom Action Bar with Generous Padding */}
          <View className="px-6 py-4 bg-white border-t border-slate-100 flex-row gap-3">
            {!hideSecondaryAction && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleClose}
                className="bg-slate-100 px-5 py-3.5 rounded-2xl items-center justify-center border border-slate-200"
              >
                <Text className="text-slate-800 font-extrabold text-xs">{dismissLabel}</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              activeOpacity={canTrack ? 0.85 : 0.9}
              onPress={handleLaunch}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canTrack }}
              className={`flex-1 py-3.5 px-4 rounded-2xl flex-row items-center justify-center ${
                canTrack
                  ? 'bg-[#E61E4D] shadow-md shadow-[#E61E4D]/25'
                  : 'bg-slate-100 border border-slate-200'
              }`}
            >
              <Ionicons
                name={launchIconName || (canTrack ? 'videocam' : 'lock-closed')}
                size={17}
                color={canTrack ? '#FFFFFF' : '#475569'}
                style={{ marginRight: 6 }}
              />
              <Text
                key={canTrack ? `track-active-${launchLabel || 'default'}` : `track-locked-${trackingLockedLabel || 'locked'}`}
                style={{ flexShrink: 1 }}
                className={`font-extrabold text-xs text-center ${
                  canTrack ? 'text-white' : 'text-slate-700'
                }`}
              >
                {canTrack
                  ? (launchLabel || 'Start AI Camera Tracker')
                  : (trackingLockedLabel || 'Tracking Locked')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};
