import { IsNotEmpty, IsNumber, IsObject, IsOptional, IsString, IsArray } from 'class-validator';

export class CreateScanDto {
  @IsOptional()
  @IsString()
  scanId?: string;

  @IsNotEmpty()
  @IsNumber()
  postureScore: number;

  @IsNotEmpty()
  @IsObject()
  postureData: Record<string, any>;

  @IsNotEmpty()
  @IsObject()
  muscleMetrics: Record<string, any>;

  @IsOptional()
  @IsArray()
  prescriptions?: Record<string, any>[];

  @IsOptional()
  @IsString()
  scannedAt?: string;
}

