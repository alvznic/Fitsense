import { IsOptional, IsNumber, IsString, IsArray, IsObject, IsIn, IsNotEmpty } from 'class-validator';

export class RecalibrateMesocycleDto {
  @IsOptional()
  @IsNumber()
  weight?: number;

  @IsOptional()
  @IsString()
  weightUnit?: string;

  @IsOptional()
  @IsString()
  @IsIn(['too_easy', 'just_right', 'exhausting'])
  rpeRating?: 'too_easy' | 'just_right' | 'exhausting';

  @IsOptional()
  @IsArray()
  injuries?: string[];

  @IsOptional()
  @IsArray()
  equipment?: string[];

  @IsNotEmpty()
  @IsString()
  @IsIn(['apply_overload', 'deload', 'swap_variations', 'repeat_phase'])
  progressionDecision: 'apply_overload' | 'deload' | 'swap_variations' | 'repeat_phase';

  @IsOptional()
  @IsObject()
  scanMetrics?: {
    leanMassDelta?: number;
    vTaperDelta?: number;
    postureScoreDelta?: number;
    armSymmetryDelta?: number;
    daysApart?: number;
  };
}
