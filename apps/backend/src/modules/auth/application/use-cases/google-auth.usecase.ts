import { Injectable, Inject, UnauthorizedException } from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';
import axios from 'axios';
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
    let email: string;
    let googleId: string;
    let given_name: string | undefined;
    let family_name: string | undefined;

    if (dto.accessToken) {
      try {
        const userInfoRes = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${dto.accessToken}` },
          timeout: 10000,
        });
        const info = userInfoRes.data;
        if (!info || !info.email) {
          throw new UnauthorizedException('Google account does not contain a verified email');
        }
        email = info.email;
        googleId = info.sub;
        given_name = info.given_name || info.name?.split(' ')[0];
        family_name = info.family_name || info.name?.split(' ').slice(1).join(' ');
      } catch (err: any) {
        throw new UnauthorizedException(err.response?.data?.error_description || 'Invalid Google access token');
      }
    } else if (dto.idToken) {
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

      email = payload.email;
      googleId = payload.sub;
      given_name = payload.given_name;
      family_name = payload.family_name;
    } else {
      throw new UnauthorizedException('Either idToken or accessToken must be provided');
    }

    let user = await this.authRepository.findByEmail(email);

    if (!user) {
      // Create new user automatically regardless of intent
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
