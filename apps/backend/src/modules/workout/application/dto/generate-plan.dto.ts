import { IsOptional, IsBoolean, IsArray, IsString, IsInt } from 'class-validator';

export class GeneratePlanDto {
  @IsOptional()
  @IsBoolean()
  forceRegenerate?: boolean;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  completedExerciseIds?: number[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  inProgressExerciseNames?: string[];
}

