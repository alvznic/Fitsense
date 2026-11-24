import { Controller, Post, Get, Put, Body, HttpCode, HttpStatus, UseGuards, Req } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { OnboardingDto } from '../../application/dto/onboarding.dto';
import { CompleteOnboardingUseCase } from '../../application/use-cases/complete-onboarding.usecase';
import { GoogleAuthUseCase } from '../../application/use-cases/google-auth.usecase';
import { TikTokAuthUseCase } from '../../application/use-cases/tiktok-auth.usecase';
import { RefreshTokenUseCase } from '../../application/use-cases/refresh-token.usecase';
import { GetProfileUseCase } from '../../application/use-cases/get-profile.usecase';
import { GoogleAuthDto } from '../../application/dto/google-auth.dto';
import { TikTokAuthDto } from '../../application/dto/tiktok-auth.dto';
import { RefreshTokenDto } from '../../application/dto/refresh-token.dto';
import { LocalRegisterDto, LocalLoginDto } from '../../application/dto/local-auth.dto';
import { LocalRegisterUseCase } from '../../application/use-cases/local-register.usecase';
import { LocalLoginUseCase } from '../../application/use-cases/local-login.usecase';
import { AdminLoginUseCase } from '../../application/use-cases/admin-login.usecase';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly completeOnboardingUseCase: CompleteOnboardingUseCase,
    private readonly googleAuthUseCase: GoogleAuthUseCase,
    private readonly tiktokAuthUseCase: TikTokAuthUseCase,
    private readonly getProfileUseCase: GetProfileUseCase,
    private readonly refreshTokenUseCase: RefreshTokenUseCase,
    private readonly localRegisterUseCase: LocalRegisterUseCase,
    private readonly localLoginUseCase: LocalLoginUseCase,
    private readonly adminLoginUseCase: AdminLoginUseCase,
  ) {}

  @UseGuards(AuthGuard('jwt'))
  @Post('onboarding')
  completeOnboarding(@Req() req: any, @Body() onboardingDto: OnboardingDto) {
    return this.completeOnboardingUseCase.execute(req.user.userId, onboardingDto);
  }

  @Post('register')
  register(@Body() registerDto: LocalRegisterDto) {
    return this.localRegisterUseCase.execute(registerDto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(@Body() loginDto: LocalLoginDto) {
    return this.localLoginUseCase.execute(loginDto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('admin/login')
  adminLogin(@Body() loginDto: LocalLoginDto) {
    return this.adminLoginUseCase.execute(loginDto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('google')
  googleLogin(@Body() googleAuthDto: GoogleAuthDto) {
    return this.googleAuthUseCase.execute(googleAuthDto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('tiktok')
  tiktokLogin(@Body() tiktokAuthDto: TikTokAuthDto) {
    return this.tiktokAuthUseCase.execute(tiktokAuthDto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  refresh(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.refreshTokenUseCase.execute(refreshTokenDto.refresh_token);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('profile')
  getProfile(@Req() req: any) {
    return this.getProfileUseCase.execute(req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Put('profile')
  async updateProfile(@Req() req: any, @Body() body: any) {
    await this.completeOnboardingUseCase.execute(req.user.userId, body);
    return this.getProfileUseCase.execute(req.user.userId);
  }
}
