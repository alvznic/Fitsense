import { Injectable, Inject, UnauthorizedException } from '@nestjs/common';
import { AUTH_REPOSITORY } from '../../domain/repositories/auth.repository.interface';
import type { AuthRepositoryInterface } from '../../domain/repositories/auth.repository.interface';
import { TOKEN_SERVICE } from '../../domain/services/token.service.interface';
import type { TokenServiceInterface } from '../../domain/services/token.service.interface';
import { LoginResponseDto } from '../dto/login-response.dto';
import * as crypto from 'crypto';

@Injectable()
export class RefreshTokenUseCase {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly authRepository: AuthRepositoryInterface,
    @Inject(TOKEN_SERVICE) private readonly tokenService: TokenServiceInterface,
  ) {}

  async execute(refreshToken: string): Promise<LoginResponseDto> {
    const session = await this.authRepository.findSessionByToken(refreshToken);
    
    if (!session) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (session.expiresAt < new Date()) {
      await this.authRepository.deleteSession(refreshToken);
      throw new UnauthorizedException('Refresh token expired');
    }

    // Delete old session (Rolling tokens for security)
    await this.authRepository.deleteSession(refreshToken);

    // Create a new token pair
    const newRefreshToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // Extend another 30 days

    await this.authRepository.createSession(session.userId, newRefreshToken, expiresAt);

    // Fetch user for the DTO
    const user = await this.authRepository.findById(session.userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const accessToken = await this.tokenService.generateToken({ sub: user.id, email: user.email });

    return {
      access_token: accessToken,
      refresh_token: newRefreshToken,
      user: {
        id: user.id,
        email: user.email,
        hasCompletedOnboarding: user.hasCompletedOnboarding,
        firstName: user.firstName || null,
      },
    };
  }
}
