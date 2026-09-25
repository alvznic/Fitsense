import { Provider } from '@nestjs/common';
import { AUTH_REPOSITORY } from './domain/repositories/auth.repository.interface';
import { AuthRepository } from './infrastructure/repositories/auth.repository';
import { TOKEN_SERVICE } from './domain/services/token.service.interface';
import { JwtTokenService } from './infrastructure/services/jwt-token.service';
import { CompleteOnboardingUseCase } from './application/use-cases/complete-onboarding.usecase';
import { GoogleAuthUseCase } from './application/use-cases/google-auth.usecase';
import { TikTokAuthUseCase } from './application/use-cases/tiktok-auth.usecase';
import { GetProfileUseCase } from './application/use-cases/get-profile.usecase';
import { RefreshTokenUseCase } from './application/use-cases/refresh-token.usecase';
import { LocalRegisterUseCase } from './application/use-cases/local-register.usecase';
import { LocalLoginUseCase } from './application/use-cases/local-login.usecase';
import { AdminLoginUseCase } from './application/use-cases/admin-login.usecase';

export const authProviders: Provider[] = [
  {
    provide: AUTH_REPOSITORY,
    useClass: AuthRepository,
  },
  {
    provide: TOKEN_SERVICE,
    useClass: JwtTokenService,
  },
  CompleteOnboardingUseCase,
  GoogleAuthUseCase,
  TikTokAuthUseCase,
  GetProfileUseCase,
  RefreshTokenUseCase,
  LocalRegisterUseCase,
  LocalLoginUseCase,
  AdminLoginUseCase,
];
