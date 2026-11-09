import { IsString, IsOptional, IsEnum } from 'class-validator';

export class GoogleAuthDto {
  @IsOptional()
  @IsString()
  idToken?: string;

  @IsOptional()
  @IsString()
  accessToken?: string;

  @IsOptional()
  @IsEnum(['login', 'signup'])
  intent?: 'login' | 'signup';
}
