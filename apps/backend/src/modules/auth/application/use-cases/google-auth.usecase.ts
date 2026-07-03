import { Injectable, Inject, UnauthorizedException } from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';
import { AUTH_REPOSITORY } from '../../domain/repositories/auth.repository.interface';
import type { AuthRepositoryInterface } from '../../domain/repositories/auth.repository.interface';
import { TOKEN_SERVICE } from '../../domain/services/token.service.interface';
import type { TokenServiceInterface } from '../../domain/services/token.service.interface';
import { GoogleAuthDto } from '../dto/google-auth.dto';
import { LoginResponseDto } from '../dto/login-response.dto';
import { AuthProvider } from '@prisma/client';

@Injectable()
export class GoogleAuthUseCase {
  private googleClient: OAuth2Client;

  constructor(
    @Inject(AUTH_REPOSITORY) private readonly authRepository: AuthRepositoryInterface,
    @Inject(TOKEN_SERVICE) private readonly tokenService: TokenServiceInterface,
  ) {
    // Ideally the client ID should be injected via config, but we can initialize it here
    this.googleClient = new OAuth2Client(process.env.GOOGLE_WEB_CLIENT_ID);
  }

  async execute(dto: GoogleAuthDto): Promise<LoginResponseDto> {
    let payload;
    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: dto.idToken,
        audience: process.env.GOOGLE_WEB_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } catch (error) {
      throw new UnauthorizedException('Invalid Google ID token');
    }

    if (!payload || !payload.email) {
      throw new UnauthorizedException('Google ID token does not contain email');
    }

    const { email, sub: googleId, given_name, family_name } = payload;

    let user = await this.authRepository.findByEmail(email);

    if (!user) {
      if (dto.intent === 'login') {
        throw new UnauthorizedException('Account not found. Please sign up first.');
      }
      
      // Create new user automatically
      user = await this.authRepository.create(
        {
          email,
          provider: AuthProvider.GOOGLE,
          providerId: googleId,
        },
        {
          firstName: given_name || 'Fitness',
          lastName: family_name || 'Enthusiast',
          role: 'customer',
        },
      );
    } else {
      if (dto.intent === 'signup') {
        throw new UnauthorizedException('An account with this email already exists. Please log in.');
      }
      // If user exists but used a different provider, we could update or reject, but for simplicity we log them in
    }

    const accessToken = await this.tokenService.generateToken({ sub: user.id, email: user.email });
    
    // Generate a long-lived refresh token
    const crypto = require('crypto');
    const refreshToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 days expiry

    await this.authRepository.createSession(user.id, refreshToken, expiresAt);

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email,
        hasCompletedOnboarding: user.hasCompletedOnboarding,
        firstName: user.firstName || null,
      },
    };
  }
}
