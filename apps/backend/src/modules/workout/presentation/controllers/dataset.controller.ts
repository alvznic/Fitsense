import { Controller, Get, Post, Delete, Body, Query, Param, Req, Res, NotFoundException, BadRequestException } from '@nestjs/common';
import type { Request, Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../../../database/prisma.service';
import { AdminController, normalizeExerciseKey } from './admin.controller';

@Controller('datasets')
export class DatasetController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('reference-videos')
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

  @Get('exercise-images')
  async getExerciseImages() {
    AdminController.loadPersistence();
    const images: Record<string, string> = { ...AdminController.exerciseImages };
    try {
      const dbExercises = await this.prisma.exercise.findMany({
        where: { imageUrl: { not: null } },
        select: { id: true, name: true, imageUrl: true },
      });
      for (const ex of dbExercises) {
        if (ex.imageUrl) {
          images[String(ex.id)] = ex.imageUrl;
          images[ex.name] = ex.imageUrl;
          images[normalizeExerciseKey(ex.name)] = ex.imageUrl;
        }
      }
    } catch (e) {
      console.warn('Could not load exercise images from PostgreSQL:', e);
    }
    return { success: true, images };
  }

  @Post('reference-video')
  async setReferenceVideo(
    @Body() body: { exercise_id?: string; exercise_name?: string; video_url?: string; videoUrl?: string; publicId?: string; public_id?: string; label?: string; name?: string; id?: string },
  ) {
    AdminController.loadPersistence();
    const url = body.videoUrl || body.video_url;
    const name = body.name || body.exercise_name || '';
    const id = body.id || body.exercise_id || '';
    if (!url) {
      throw new BadRequestException('Video URL is required');
    }
    const key = normalizeExerciseKey(name || id);
    const videoData = {
      url,
      video_url: url,
      publicId: body.publicId || body.public_id,
      label: body.label || 'Good Form',
      exerciseName: name,
      setAt: new Date().toISOString(),
    };
    if (key) AdminController.referenceVideos[key] = videoData;
    if (id) AdminController.referenceVideos[String(id)] = videoData;
    if (name) AdminController.referenceVideos[name] = videoData;
    AdminController.savePersistence();

    // Sync referenceVideoUrl to PostgreSQL Exercise table
    try {
      const numId = Number(id);
      await this.prisma.exercise.updateMany({
        where: {
          OR: [
            ...(Number.isInteger(numId) && numId > 0 ? [{ id: numId }] : []),
            ...(name ? [{ name: { equals: name, mode: 'insensitive' as const } }] : []),
          ],
        },
        data: { referenceVideoUrl: url },
      });
    } catch (e) {
      console.warn('Could not sync referenceVideoUrl to PostgreSQL:', e);
    }

    return { success: true, referenceVideo: videoData };
  }

  @Delete('reference-video')
  async deleteReferenceVideo(
    @Query('exercise_id') exerciseId?: string,
    @Query('name') name?: string,
  ) {
    AdminController.loadPersistence();
    const key = normalizeExerciseKey(name || exerciseId);
    if (key && AdminController.referenceVideos[key]) {
      delete AdminController.referenceVideos[key];
    }
    if (exerciseId && AdminController.referenceVideos[String(exerciseId)]) {
      delete AdminController.referenceVideos[String(exerciseId)];
    }
    if (name && AdminController.referenceVideos[name]) {
      delete AdminController.referenceVideos[name];
    }
    AdminController.savePersistence();

    // Clear referenceVideoUrl from PostgreSQL Exercise table
    try {
      const numId = Number(exerciseId);
      await this.prisma.exercise.updateMany({
        where: {
          OR: [
            ...(Number.isInteger(numId) && numId > 0 ? [{ id: numId }] : []),
            ...(name ? [{ name: { equals: name, mode: 'insensitive' as const } }] : []),
          ],
        },
        data: { referenceVideoUrl: null },
      });
    } catch (e) {
      console.warn('Could not clear referenceVideoUrl in PostgreSQL:', e);
    }

    return { success: true };
  }

  @Get('stream/:exerciseId/:label/:filename')
  streamVideo(
    @Param('exerciseId') exerciseId: string,
    @Param('label') label: string,
    @Param('filename') filename: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    // Sanitize parameters to avoid directory traversal
    const safeExercise = path.basename(exerciseId);
    const safeLabel = path.basename(label);
    const safeFilename = path.basename(filename);

    const candidates = [
      path.resolve(process.cwd(), '../ai-engine/data/training_videos'),
      path.resolve(process.cwd(), 'apps/ai-engine/data/training_videos'),
      'd:/FitSense/FIT-SENSE-MOBILE-APP/apps/ai-engine/data/training_videos',
    ];

    const exerciseAliases = [safeExercise];
    if (safeExercise === 'dumbbell_bicep_curls' || safeExercise === 'bicep_curl' || safeExercise === 'bicep_curls') {
      exerciseAliases.push('dumbbell_bicep_curls', 'bicep_curl', 'bicep_curls');
    }
    if (safeExercise === 'resistance_band_bicep_curls' || safeExercise === 'resistance_band_bicep_curl') {
      exerciseAliases.push('resistance_band_bicep_curls', 'resistance_band_bicep_curl');
    }
    if (safeExercise === 'barbell_bicep_curls' || safeExercise === 'barbell_bicep_curl') {
      exerciseAliases.push('barbell_bicep_curls', 'barbell_bicep_curl');
    }
    if (
      safeExercise === 'dumbbell_lateral_raises' ||
      safeExercise === 'lateral_raises' ||
      safeExercise === 'lateral_raise'
    ) {
      exerciseAliases.push('dumbbell_lateral_raises', 'lateral_raises', 'lateral_raise');
    }
    if (safeExercise === 'resistance_band_lateral_raises' || safeExercise === 'resistance_band_lateral_raise') {
      exerciseAliases.push('resistance_band_lateral_raises', 'resistance_band_lateral_raise');
    }
    if (safeExercise === 'dumbbell_shoulder_press' || safeExercise === 'shoulder_press') {
      exerciseAliases.push('dumbbell_shoulder_press', 'shoulder_press');
    }
    if (safeExercise === 'resistance_band_shoulder_press') {
      exerciseAliases.push('resistance_band_shoulder_press');
    }
    if (safeExercise === 'banded_pull_aparts' || safeExercise === 'banded_pull_apart') {
      exerciseAliases.push('banded_pull_aparts', 'banded_pull_apart');
    }
    if (safeExercise === 'banded_lateral_walks' || safeExercise === 'banded_lateral_walk') {
      exerciseAliases.push('banded_lateral_walks', 'banded_lateral_walk');
    }
    if (safeExercise === 'banded_face_pulls' || safeExercise === 'banded_face_pull') {
      exerciseAliases.push('banded_face_pulls', 'banded_face_pull');
    }
    if (safeExercise === 'banded_glute_bridges' || safeExercise === 'banded_glute_bridge') {
      exerciseAliases.push('banded_glute_bridges', 'banded_glute_bridge');
    }
    if (safeExercise === 'banded_push_downs' || safeExercise === 'banded_push_down') {
      exerciseAliases.push('banded_push_downs', 'banded_push_down');
    }
    if (
      safeExercise === 'bodyweight_squats' ||
      safeExercise === 'bodyweight_squat' ||
      safeExercise === 'squat' ||
      safeExercise === 'squats'
    ) {
      exerciseAliases.push('bodyweight_squats', 'bodyweight_squat', 'squat', 'squats');
    }
    if (safeExercise === 'barbell_deadlift' || safeExercise === 'deadlift') {
      exerciseAliases.push('barbell_deadlift', 'deadlift');
    }
    if (safeExercise === 'dumbbell_deadlift' || safeExercise === 'dumbbelldeadlift') {
      exerciseAliases.push('dumbbell_deadlift', 'dumbbelldeadlift');
    }
    if (safeExercise === 'kettlebell_deadlift' || safeExercise === 'kettlebelldeadlift') {
      exerciseAliases.push('kettlebell_deadlift', 'kettlebelldeadlift');
    }
    if (safeExercise === 'barbell_romanian_deadlift' || safeExercise === 'romanian_deadlift') {
      exerciseAliases.push('barbell_romanian_deadlift', 'romanian_deadlift');
    }
    if (safeExercise === 'kettlebell_romanian_deadlift') {
      exerciseAliases.push('kettlebell_romanian_deadlift');
    }
    if (safeExercise === 'dumbbell_bench_press') {
      exerciseAliases.push('dumbbell_bench_press');
    }
    if (safeExercise === 'pike_push_ups' || safeExercise === 'pike_push_up') {
      exerciseAliases.push('pike_push_ups', 'pike_push_up');
    }
    if (
      safeExercise === 'dumbbell_goblet_squats' ||
      safeExercise === 'dumbbell_goblet_squat' ||
      safeExercise === 'goblet_squats_dumbbell' ||
      safeExercise === 'goblet_squat_dumbbell' ||
      safeExercise === 'goblet_squats' ||
      safeExercise === 'goblet_squat'
    ) {
      exerciseAliases.push(
        'dumbbell_goblet_squats',
        'dumbbell_goblet_squat',
        'goblet_squats_dumbbell',
        'goblet_squat_dumbbell',
        'goblet_squats',
        'goblet_squat'
      );
    }
    if (safeExercise === 'goblet_squats_kettlebell' || safeExercise === 'kettlebell_goblet_squats') {
      exerciseAliases.push('goblet_squats_kettlebell', 'kettlebell_goblet_squats');
    }
    if (
      safeExercise === 'bodyweight_push_ups' ||
      safeExercise === 'push_ups' ||
      safeExercise === 'pushup' ||
      safeExercise === 'pushups'
    ) {
      exerciseAliases.push('bodyweight_push_ups', 'push_ups', 'pushup', 'pushups');
    }
    if (safeExercise === 'bodyweight_calf_raises' || safeExercise === 'calf_raises' || safeExercise === 'calfraise') {
      exerciseAliases.push('bodyweight_calf_raises', 'calf_raises', 'calfraise');
    }
    const LEGACY_ALIAS_GROUPS: string[][] = [
      ['pull_up_bar_hanging_leg_raises', 'hanging_leg_raises', 'leg_raises', 'legraise'],
      ['bodyweight_forward_lunges', 'forward_lunges', 'forward_lunge', 'lunges', 'bodyweight_lunges'],
      ['dumbbell_forward_lunges', 'dumbbell_lunges', 'dumbbell_lunge'],
      ['kettlebell_forward_lunges', 'kettlebell_lunges', 'kettlebell_lunge'],
      ['dumbbell_bulgarian_split_squats', 'bulgarian_split_squats', 'bulgarian_split_squats_dumbbell'],
      ['dumbbell_hammer_curls', 'hammer_curls', 'hammer_curl'],
      ['dumbbell_skull_crushers', 'skull_crushers', 'skull_crusher'],
      ['dumbbell_tricep_extensions', 'tricep_extensions', 'triceps_extensions', 'tricep_extension'],
      ['bodyweight_pike_push_ups', 'pike_push_ups', 'pike_push_up', 'pike_pushups'],
      ['bodyweight_burpees', 'burpees', 'burpee'],
      ['bodyweight_jumping_jacks', 'jumping_jacks', 'jumping_jack'],
      ['bodyweight_high_knees', 'high_knees', 'high_knee'],
      ['bodyweight_mountain_climbers', 'mountain_climbers', 'mountain_climber'],
      ['bodyweight_bicycle_crunches', 'bicycle_crunches', 'bicycle_crunch'],
      ['bodyweight_plank', 'plank'],
      ['pull_up_bar_pull_ups', 'pull_ups', 'pull_up', 'pullup', 'pullups'],
      ['bodyweight_triceps_dips', 'triceps_dips', 'tricep_dips', 'triceps_dips_using_a_sturdy_chair_bench', 'dips'],
      ['bodyweight_walking_lunges', 'walking_lunges', 'walking_lunge'],
      ['bodyweight_reverse_lunges', 'reverse_lunges', 'reverse_lunge', 'reverse_lunges_alternating_legs'],
      ['bodyweight_crunches', 'crunches', 'crunch'],
      ['bodyweight_hollow_body_hold', 'hollow_body_hold'],
      ['bodyweight_superman', 'superman'],
      ['kettlebell_russian_twists', 'russian_twists', 'russian_twist'],
    ];
    for (const group of LEGACY_ALIAS_GROUPS) {
      if (group.includes(safeExercise)) {
        exerciseAliases.push(...group);
      }
    }

    let filePath = '';
    for (const c of candidates) {
      for (const ex of Array.from(new Set(exerciseAliases))) {
        const target = path.join(c, ex, safeLabel, safeFilename);
        if (fs.existsSync(target)) {
          filePath = target;
          break;
        }
      }
      if (filePath) break;
    }

    if (!filePath || !fs.existsSync(filePath)) {
      throw new NotFoundException('Video file not found');
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = (req.headers as any)?.range;

    const contentType = safeFilename.endsWith('.webm')
      ? 'video/webm'
      : safeFilename.endsWith('.mp4')
      ? 'video/mp4'
      : 'video/webm';

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = end - start + 1;
      const file = fs.createReadStream(filePath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': contentType,
      };
      res.writeHead(206, head);
      file.pipe(res);
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
      };
      res.writeHead(200, head);
      fs.createReadStream(filePath).pipe(res);
    }
  }
}
