import { IsOptional, IsBoolean, IsArray } from 'class-validator';

export class GeneratePlanDto {
  @IsOptional()
  @IsBoolean()
  forceRegenerate?: boolean;

  @IsOptional()
  @IsArray()
  completedExerciseIds?: Array<number | string>;

  @IsOptional()
  @IsArray()
  inProgressExerciseNames?: string[];
}

