import { IsOptional, IsString, IsNumber, IsArray } from 'class-validator';

export class OnboardingDto {
  @IsOptional()
  @IsString()
  gender?: string;

  @IsOptional()
  @IsNumber()
  age?: number;

  @IsOptional()
  @IsNumber()
  weight?: number;

  @IsOptional()
  @IsString()
  weightUnit?: string;

  @IsOptional()
  @IsNumber()
  height?: number;

  @IsOptional()
  @IsString()
  goal?: string;

  @IsOptional()
  @IsNumber()
  fitnessLevel?: number;

  @IsOptional()
  @IsNumber()
  commitmentDays?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  equipment?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  availableDays?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  injuries?: string[];

  @IsOptional()
  @IsString()
  workoutDuration?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetAreas?: string[];

  @IsOptional()
  @IsString()
  environment?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  dislikes?: string[];

  @IsOptional()
  @IsString()
  pacing?: string;

  @IsOptional()
  @IsString()
  somatotype?: string;

  @IsOptional()
  @IsString()
  postureAssessment?: string;

  @IsOptional()
  id?: any;

  @IsOptional()
  userid?: any;

  @IsOptional()
  createdAt?: any;

  @IsOptional()
  updatedAt?: any;

  @IsOptional()
  currentProgramName?: any;
}
