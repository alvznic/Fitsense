import { Injectable, Inject, ConflictException } from '@nestjs/common';
import { AUTH_REPOSITORY } from '../../domain/repositories/auth.repository.interface';
import type { AuthRepositoryInterface } from '../../domain/repositories/auth.repository.interface';
import { PASSWORD_SERVICE } from '../../domain/services/password.service.interface';
import type { PasswordServiceInterface } from '../../domain/services/password.service.interface';
import { TOKEN_SERVICE } from '../../domain/services/token.service.interface';
import type { TokenServiceInterface } from '../../domain/services/token.service.interface';
import { RegisterDto } from '../dto/register.dto';
import { LoginResponseDto } from '../dto/login-response.dto';

@Injectable()
export class RegisterUseCase {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly authRepository: AuthRepositoryInterface,
    @Inject(PASSWORD_SERVICE) private readonly passwordService: PasswordServiceInterface,
    @Inject(TOKEN_SERVICE) private readonly tokenService: TokenServiceInterface,
  ) {}

  async execute(dto: RegisterDto): Promise<LoginResponseDto> {
    const existingUser = await this.authRepository.findByEmail(dto.email);
    if (existingUser) {
      throw new ConflictException('Email already exists');
    }

    const hashedPassword = await this.passwordService.hash(dto.password);

    const user = await this.authRepository.create({
      email: dto.email,
      password: hashedPassword,
    }, {
      firstName: dto.firstName,
      lastName: dto.lastName,
      role: 'customer' // Default to customer for public registration
    });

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
