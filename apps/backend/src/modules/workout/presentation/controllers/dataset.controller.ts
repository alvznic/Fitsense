import { Controller, Get, Param, Req, Res, NotFoundException } from '@nestjs/common';
import type { Request, Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';

@Controller('datasets')
export class DatasetController {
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
    if (
      safeExercise === 'dumbbell_lateral_raises' ||
      safeExercise === 'lateral_raises' ||
      safeExercise === 'lateral_raise'
    ) {
      exerciseAliases.push('dumbbell_lateral_raises', 'lateral_raises', 'lateral_raise');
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
