import { Injectable, ConflictException, InternalServerErrorException, Inject } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma.service';
import { LocalRegisterDto } from '../dto/local-auth.dto';
import * as bcrypt from 'bcrypt';
import { TOKEN_SERVICE } from '../../domain/services/token.service.interface';
import type { TokenServiceInterface } from '../../domain/services/token.service.interface';

@Injectable()
export class LocalRegisterUseCase {
  constructor(
    private prisma: PrismaService,
    @Inject(TOKEN_SERVICE) private jwtTokenService: TokenServiceInterface
  ) {}

  async execute(dto: LocalRegisterDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email }
    });

    if (existingUser) {
      throw new ConflictException('Email is already registered. Please log in.');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        password: hashedPassword,
        provider: 'LOCAL',
        customers: {
          create: {
            firstName: dto.firstName,
            lastName: dto.lastName,
          }
        }
      },
      include: { customers: true }
    });

    const accessToken = await this.jwtTokenService.generateToken({
      sub: user.id,
      email: user.email,
    });

    const crypto = require('crypto');
    const refreshToken = crypto.randomBytes(32).toString('hex');

    // Save refresh token
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 days
    await this.prisma.authSession.create({
      data: {
        userId: user.id,
        refreshToken: refreshToken,
        expiresAt
      }
    });

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.customers[0]?.firstName,
        lastName: user.customers[0]?.lastName,
        hasCompletedOnboarding: false, // Brand new users need onboarding
        subscriptionTier: 'FREE_TRIAL',
        subscriptionStatus: 'TRIALING',
        isSubscribed: false,
      }
    };
  }
}
