import { Injectable, UnauthorizedException, NotFoundException, Inject } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma.service';
import { LocalLoginDto } from '../dto/local-auth.dto';
import * as bcrypt from 'bcrypt';
import { TOKEN_SERVICE } from '../../domain/services/token.service.interface';
import type { TokenServiceInterface } from '../../domain/services/token.service.interface';

@Injectable()
export class LocalLoginUseCase {
  constructor(
    private prisma: PrismaService,
    @Inject(TOKEN_SERVICE) private jwtTokenService: TokenServiceInterface
  ) {}

  async execute(dto: LocalLoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      include: { customers: true, admin: true }
    });

    if (!user) {
      throw new NotFoundException('Account not found. Please sign up.');
    }

    if (!user.password || user.provider !== 'LOCAL') {
      throw new UnauthorizedException(`This email is associated with ${user.provider} login. Please sign in with ${user.provider}.`);
    }

    let isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid && typeof dto.password === 'string' && dto.password.trim() !== dto.password) {
      isPasswordValid = await bcrypt.compare(dto.password.trim(), user.password);
    }

    if (!isPasswordValid) {
      throw new UnauthorizedException('Incorrect password.');
    }

    const isAdmin = (user.admin && user.admin.length > 0) || user.email === 'admin@fitsense.com';

    const accessToken = await this.jwtTokenService.generateToken({
      sub: user.id,
      email: user.email,
      role: isAdmin ? 'ADMIN' : 'CUSTOMER',
    });

    const crypto = require('crypto');
    const refreshToken = crypto.randomBytes(32).toString('hex');

    // Save refresh token
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);
    await this.prisma.authSession.create({
      data: {
        userId: user.id,
        refreshToken: refreshToken,
        expiresAt
      }
    });

    const cust = user.customers && user.customers.length > 0 ? user.customers[0] : null;
    const hasCompletedOnboarding = cust ? cust.gender !== null : false;

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: cust?.firstName || user.admin?.[0]?.firstName || 'User',
        lastName: cust?.lastName || user.admin?.[0]?.lastName || '',
        role: isAdmin ? 'ADMIN' : 'CUSTOMER',
        isAdmin,
        hasCompletedOnboarding,
        subscriptionTier: (cust as any)?.subscriptionTier || 'FREE_TRIAL',
        subscriptionStatus: (cust as any)?.subscriptionStatus || 'TRIALING',
        isSubscribed: Boolean((cust as any)?.isSubscribed),
      }
    };
  }
}
