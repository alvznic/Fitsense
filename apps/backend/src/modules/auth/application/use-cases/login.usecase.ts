import { Injectable, Inject, UnauthorizedException } from '@nestjs/common';
import { AUTH_REPOSITORY } from '../../domain/repositories/auth.repository.interface';
import type { AuthRepositoryInterface } from '../../domain/repositories/auth.repository.interface';
import { PASSWORD_SERVICE } from '../../domain/services/password.service.interface';
import type { PasswordServiceInterface } from '../../domain/services/password.service.interface';
import { TOKEN_SERVICE } from '../../domain/services/token.service.interface';
import type { TokenServiceInterface } from '../../domain/services/token.service.interface';
import { LoginDto } from '../dto/login.dto';
import { LoginResponseDto } from '../dto/login-response.dto';

@Injectable()
export class LoginUseCase {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly authRepository: AuthRepositoryInterface,
    @Inject(PASSWORD_SERVICE) private readonly passwordService: PasswordServiceInterface,
    @Inject(TOKEN_SERVICE) private readonly tokenService: TokenServiceInterface,
  ) {}

  async execute(dto: LoginDto): Promise<LoginResponseDto> {
    const user = await this.authRepository.findByEmail(dto.email);
    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isMatch = await this.passwordService.compare(dto.password, user.password);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const accessToken = await this.tokenService.generateToken({ sub: user.id, email: user.email });

    return {
      access_token: accessToken,
      user: {
        id: user.id,
        email: user.email,
        hasCompletedOnboarding: user.hasCompletedOnboarding,
        firstName: user.firstName,
      },
    };
  }
}
