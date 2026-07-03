import { IsString, IsNotEmpty, IsOptional, IsEnum } from 'class-validator';

export class GoogleAuthDto {
  @IsString()
  @IsNotEmpty()
  idToken: string;

  @IsOptional()
  @IsEnum(['login', 'signup'])
  intent?: 'login' | 'signup';
}
