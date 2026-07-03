import { Injectable, Inject, UnauthorizedException } from '@nestjs/common';
import axios from 'axios';
import * as crypto from 'crypto';
import { AUTH_REPOSITORY } from '../../domain/repositories/auth.repository.interface';
import type { AuthRepositoryInterface } from '../../domain/repositories/auth.repository.interface';
import { TOKEN_SERVICE } from '../../domain/services/token.service.interface';
import type { TokenServiceInterface } from '../../domain/services/token.service.interface';
import { TikTokAuthDto } from '../dto/tiktok-auth.dto';
import { LoginResponseDto } from '../dto/login-response.dto';
import { AuthProvider } from '@prisma/client';

@Injectable()
export class TikTokAuthUseCase {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly authRepository: AuthRepositoryInterface,
    @Inject(TOKEN_SERVICE) private readonly tokenService: TokenServiceInterface,
  ) {}

  async execute(dto: TikTokAuthDto): Promise<LoginResponseDto> {
    const clientKey = process.env.TIKTOK_CLIENT_KEY;
    const clientSecret = process.env.TIKTOK_CLIENT_SECRET;

    if (!clientKey || !clientSecret) {
      throw new Error('TikTok credentials are not configured on the server.');
    }

    // Step 1: Exchange auth code for access token
    let tokenResponse;
    try {
      const tokenUrl = 'https://open.tiktokapis.com/v2/oauth/token/';
      const params = new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        code: dto.code,
        grant_type: 'authorization_code',
        redirect_uri: dto.redirectUri,
      });

      const res = await axios.post(tokenUrl, params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });
      tokenResponse = res.data;
    } catch (error: any) {
      console.error('TikTok Token Error:', error.response?.data || error.message);
      throw new UnauthorizedException('Failed to authenticate with TikTok');
    }

    if (!tokenResponse || !tokenResponse.access_token) {
      throw new UnauthorizedException('Invalid TikTok token response');
    }

    const { access_token, open_id } = tokenResponse;

    // Step 2: Get user info from TikTok
    let userInfoResponse;
    try {
      const userInfoUrl = 'https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name';
      const res = await axios.get(userInfoUrl, {
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
      });
      userInfoResponse = res.data?.data?.user;
    } catch (error: any) {
      console.error('TikTok User Info Error:', error.response?.data || error.message);
      throw new UnauthorizedException('Failed to fetch TikTok user info');
    }

    if (!userInfoResponse) {
      throw new UnauthorizedException('Could not retrieve TikTok profile');
    }

    const displayName = userInfoResponse.display_name || 'TikTok User';
    
    // TikTok does not currently provide email via OAuth easily, so we generate a synthetic email
    // based on their open_id to ensure uniqueness and compatibility with our DB.
    const email = `${open_id}@tiktok.fitsense.app`;

    // Step 3: Auto-login or register the user
    let user = await this.authRepository.findByEmail(email);

    if (!user) {
      const nameParts = displayName.split(' ');
      const firstName = nameParts[0] || 'TikTok';
      const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : 'User';

      user = await this.authRepository.create(
        {
          email,
          provider: AuthProvider.TIKTOK,
          providerId: open_id,
        },
        {
          firstName,
          lastName,
          role: 'customer',
        },
      );
    }

    // Step 4: Generate our standard JWT and Refresh Token
    const accessToken = await this.tokenService.generateToken({ sub: user.id, email: user.email });
    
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
