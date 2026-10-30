import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SwapExerciseDto {
  @IsString()
  @IsNotEmpty()
  newExerciseName: string;

  @IsString()
  @IsOptional()
  targetWeight?: string;
}
