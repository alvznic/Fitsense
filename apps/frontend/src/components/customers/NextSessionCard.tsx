import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { NextSession } from '../../types/dashboard';

interface Props {
  session?: NextSession;
  isLoading?: boolean;
}

const LOCAL_FALLBACK_IMAGE = require('../../../assets/images/workout-hero.jpg');

const CLOUDINARY_WORKOUT_BANNERS = {
  hero: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1793368057/fitsense_assets/workout_hero.jpg',
  upper: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1793368143/fitsense_assets/workout_upper_push.jpg',
  lower: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1793368144/fitsense_assets/workout_lower_legs.jpg',
  pull: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1793368171/fitsense_assets/workout_pull_back.jpg',
  hiit: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1793368171/fitsense_assets/workout_hiit_cardio.jpg',
  recovery: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1793368172/fitsense_assets/workout_recovery.jpg',
};

const resolveWorkoutBanner = (title = '', focus = '', isRestDay = false): string => {
  if (isRestDay) return CLOUDINARY_WORKOUT_BANNERS.recovery;
  const t = (title + ' ' + focus).toLowerCase();
  if (t.includes('upper') || t.includes('push') || t.includes('chest') || t.includes('shoulder')) {
    return CLOUDINARY_WORKOUT_BANNERS.upper;
  }
  if (t.includes('lower') || t.includes('squat') || t.includes('leg') || t.includes('glute')) {
    return CLOUDINARY_WORKOUT_BANNERS.lower;
  }
  if (t.includes('pull') || t.includes('back') || t.includes('row') || t.includes('deadlift')) {
    return CLOUDINARY_WORKOUT_BANNERS.pull;
  }
  if (t.includes('hiit') || t.includes('burn') || t.includes('cardio')) {
    return CLOUDINARY_WORKOUT_BANNERS.hiit;
  }
  return CLOUDINARY_WORKOUT_BANNERS.hero;
};

const resolveCategory = (title = '', focus = '', isRestDay = false): string => {
  if (isRestDay) return 'Active Recovery';
  const t = (title + ' ' + focus).toLowerCase();
  if (t.includes('dumbbell')) return 'Strength & Conditioning';
  if (t.includes('upper')) return 'Upper Body Strength';
  if (t.includes('lower') || t.includes('leg')) return 'Lower Body Power';
  if (t.includes('push')) return 'Push Hypertrophy';
  if (t.includes('pull')) return 'Pull Hypertrophy';
  if (t.includes('core') || t.includes('abs')) return 'Core & Stability';
  if (t.includes('hiit') || t.includes('cardio')) return 'HIIT & Endurance';
  return 'Strength & Conditioning';
};

export const NextSessionCard: React.FC<Props> = ({ session, isLoading }) => {
  const router = useRouter();
  const [imageError, setImageError] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);

  if (isLoading) {
    return (
      <View className="bg-white rounded-[28px] p-3.5 mb-6 border border-slate-100 shadow-sm">
        {/* Banner Skeleton */}
        <View className="w-full h-48 rounded-2xl bg-slate-200 mb-4" />
        {/* Title Skeleton */}
        <View className="w-3/4 h-6 rounded-lg bg-slate-200 mb-2" />
        {/* Description Skeleton */}
        <View className="w-full h-3.5 rounded-md bg-slate-100 mb-1.5" />
        <View className="w-4/5 h-3.5 rounded-md bg-slate-100 mb-4" />
        {/* Pills Skeleton */}
        <View className="flex-row gap-2 mb-4">
          <View className="w-20 h-7 rounded-full bg-slate-100" />
          <View className="w-24 h-7 rounded-full bg-slate-100" />
          <View className="w-20 h-7 rounded-full bg-slate-100" />
        </View>
        {/* Buttons Skeleton */}
        <View className="flex-row items-center gap-2.5">
          <View className="flex-1 h-12 rounded-2xl bg-slate-200" />
          <View className="w-12 h-12 rounded-2xl bg-slate-100" />
        </View>
      </View>
    );
  }

  if (!session) return null;

  const isRestDay = session.isRestDay || session.id === 'no-session';
  const duration = session.durationMins || 45;
  const intensity = session.intensity || (isRestDay ? 'Low' : 'Intermediate');
  const calories = isRestDay ? 0 : Math.round(duration * 7.1); // ~320 kcal for 45 mins
  const category = resolveCategory(session.title, session.focus, isRestDay);
  const remoteUrl = resolveWorkoutBanner(session.title, session.focus, isRestDay);

  const imageSource = imageError ? LOCAL_FALLBACK_IMAGE : { uri: remoteUrl };

  return (
    <View className="bg-white rounded-[28px] p-3.5 mb-6 border border-slate-100 shadow-sm">
      {/* Upper Hero Image Container with Overlays */}
      <View className="w-full h-48 rounded-2xl overflow-hidden relative bg-slate-900 mb-3.5">
        <Image
          source={imageSource}
          className="w-full h-full"
          resizeMode="cover"
          onError={() => setImageError(true)}
        />
        {/* Subtle Dark Gradient Overlay for Contrast */}
        <View className="absolute inset-0 bg-black/25" />

        {/* Top Badges Row */}
        <View className="absolute top-3 left-3 right-3 flex-row justify-between items-center z-10">
          {/* Today's Workout Tag */}
          <View className="bg-black/55 px-3 py-1.5 rounded-full flex-row items-center border border-white/20">
            <View
              className={`w-2 h-2 rounded-full mr-2 ${
                isRestDay ? 'bg-amber-400' : 'bg-[#E61E4D]'
              }`}
            />
            <Text className="text-white text-[11px] font-black tracking-wider uppercase">
              {isRestDay ? 'RECOVERY DAY' : "TODAY'S WORKOUT"}
            </Text>
          </View>

          {/* Bookmark Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setIsBookmarked((prev) => !prev)}
            className="w-9 h-9 rounded-xl bg-black/55 border border-white/20 items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Bookmark workout"
          >
            <Ionicons
              name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
              size={16}
              color={isBookmarked ? '#E61E4D' : '#FFFFFF'}
            />
          </TouchableOpacity>
        </View>

        {/* Bottom Left Category Pill */}
        <View className="absolute bottom-3 left-3 z-10">
          <View className="bg-black/55 px-3 py-1 rounded-full border border-white/20">
            <Text className="text-white text-[11px] font-bold">
              {category}
            </Text>
          </View>
        </View>
      </View>

      {/* Routine Title */}
      <Text className="text-slate-900 font-black text-xl tracking-tight mb-1">
        {session.title}
      </Text>

      {/* Description / Movement Focus */}
      <Text className="text-slate-500 text-xs leading-5 mb-3.5" numberOfLines={2}>
        {session.focus}
      </Text>

      {/* Telemetry Metrics Row: 3 Light Pills */}
      <View className="flex-row items-center gap-2 mb-4">
        {/* 1. Duration */}
        <View className="bg-slate-100/90 px-3 py-1.5 rounded-full flex-row items-center border border-slate-200/50">
          <Ionicons name="time-outline" size={14} color="#64748B" />
          <Text className="text-slate-700 text-xs font-bold ml-1.5">
            {duration > 0 ? `${duration} mins` : 'Rest Day'}
          </Text>
        </View>

        {/* 2. Intensity / Level */}
        <View className="bg-slate-100/90 px-3 py-1.5 rounded-full flex-row items-center border border-slate-200/50">
          <Ionicons name="flash-outline" size={14} color="#64748B" />
          <Text className="text-slate-700 text-xs font-bold ml-1.5">
            {intensity}
          </Text>
        </View>

        {/* 3. Estimated Energy */}
        <View className="bg-slate-100/90 px-3 py-1.5 rounded-full flex-row items-center border border-slate-200/50">
          <Ionicons name="flame-outline" size={14} color="#64748B" />
          <Text className="text-slate-700 text-xs font-bold ml-1.5">
            {calories > 0 ? `~${calories} kcal` : 'Recovery'}
          </Text>
        </View>
      </View>

      {/* Bottom Action Footer: Red CTA + Side Menu Button */}
      <View className="flex-row items-center gap-2.5">
        {/* Red CTA Button */}
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={() => router.push('/(customers)/(tabs)/workouts')}
          className="flex-1 bg-[#E61E4D] py-3.5 px-4 rounded-2xl flex-row items-center justify-center active:scale-[0.98]"
          accessibilityRole="button"
        >
          <Ionicons
            name={isRestDay ? 'calendar-outline' : 'play'}
            size={15}
            color="#FFFFFF"
            style={{ marginRight: 6 }}
          />
          <Text className="text-white font-extrabold text-sm tracking-wide">
            {isRestDay ? 'View Schedule' : 'Start Workout'}
          </Text>
        </TouchableOpacity>

        {/* Side Menu Button */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => router.push('/(customers)/(tabs)/workouts')}
          className="w-12 h-12 bg-slate-100 rounded-2xl items-center justify-center border border-slate-200/60 active:bg-slate-200"
          accessibilityRole="button"
          accessibilityLabel="View workout routines"
        >
          <Ionicons name="menu-outline" size={22} color="#334155" />
        </TouchableOpacity>
      </View>
    </View>
  );
};
