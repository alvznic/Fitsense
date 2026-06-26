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
}
