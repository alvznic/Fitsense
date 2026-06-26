import { Provider } from '@nestjs/common';
import { AUTH_REPOSITORY } from './domain/repositories/auth.repository.interface';
import { AuthRepository } from './infrastructure/repositories/auth.repository';
import { PASSWORD_SERVICE } from './domain/services/password.service.interface';
import { BcryptService } from './infrastructure/services/bcrypt.service';
import { TOKEN_SERVICE } from './domain/services/token.service.interface';
import { JwtTokenService } from './infrastructure/services/jwt-token.service';
import { LoginUseCase } from './application/use-cases/login.usecase';
import { RegisterUseCase } from './application/use-cases/register.usecase';
import { CompleteOnboardingUseCase } from './application/use-cases/complete-onboarding.usecase';
import { GoogleAuthUseCase } from './application/use-cases/google-auth.usecase';
import { GetProfileUseCase } from './application/use-cases/get-profile.usecase';

export const authProviders: Provider[] = [
  {
    provide: AUTH_REPOSITORY,
    useClass: AuthRepository,
  },
  {
    provide: PASSWORD_SERVICE,
    useClass: BcryptService,
  },
  {
    provide: TOKEN_SERVICE,
    useClass: JwtTokenService,
  },
  LoginUseCase,
  RegisterUseCase,
  CompleteOnboardingUseCase,
  GoogleAuthUseCase,
  GetProfileUseCase,
];
