import { Controller, Post, Get, Body, HttpCode, HttpStatus, UseGuards, Req } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RegisterDto } from '../../application/dto/register.dto';
import { LoginDto } from '../../application/dto/login.dto';
import { OnboardingDto } from '../../application/dto/onboarding.dto';
import { LoginUseCase } from '../../application/use-cases/login.usecase';
import { RegisterUseCase } from '../../application/use-cases/register.usecase';
import { CompleteOnboardingUseCase } from '../../application/use-cases/complete-onboarding.usecase';
import { GoogleAuthUseCase } from '../../application/use-cases/google-auth.usecase';
import { GetProfileUseCase } from '../../application/use-cases/get-profile.usecase';
import { GoogleAuthDto } from '../../application/dto/google-auth.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly loginUseCase: LoginUseCase,
    private readonly registerUseCase: RegisterUseCase,
    private readonly completeOnboardingUseCase: CompleteOnboardingUseCase,
    private readonly googleAuthUseCase: GoogleAuthUseCase,
    private readonly getProfileUseCase: GetProfileUseCase,
  ) {}

  @Post('register')
  register(@Body() signUpDto: RegisterDto) {
    return this.registerUseCase.execute(signUpDto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(@Body() signInDto: LoginDto) {
    return this.loginUseCase.execute(signInDto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('onboarding')
  completeOnboarding(@Req() req: any, @Body() onboardingDto: OnboardingDto) {
    return this.completeOnboardingUseCase.execute(req.user.userId, onboardingDto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('google')
  googleLogin(@Body() googleAuthDto: GoogleAuthDto) {
    return this.googleAuthUseCase.execute(googleAuthDto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('profile')
  getProfile(@Req() req: any) {
    return this.getProfileUseCase.execute(req.user.userId);
  }
}
