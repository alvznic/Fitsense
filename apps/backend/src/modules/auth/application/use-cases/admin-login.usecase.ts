import { Injectable, UnauthorizedException, Inject } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma.service';
import { LocalLoginDto } from '../dto/local-auth.dto';
import * as bcrypt from 'bcrypt';
import { TOKEN_SERVICE } from '../../domain/services/token.service.interface';
import type { TokenServiceInterface } from '../../domain/services/token.service.interface';

@Injectable()
export class AdminLoginUseCase {
  constructor(
    private prisma: PrismaService,
    @Inject(TOKEN_SERVICE) private jwtTokenService: TokenServiceInterface,
  ) {}

  async execute(dto: LocalLoginDto) {
    let user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      include: { admin: true, customers: true },
    });

    // Auto-seed default admin if logging in with admin@fitsense.com
    if (!user && dto.email.trim().toLowerCase() === 'admin@fitsense.com') {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      user = await this.prisma.user.create({
        data: {
          email: 'admin@fitsense.com',
          password: hashedPassword,
          provider: 'LOCAL',
          admin: {
            create: {
              firstName: 'FitSense',
              lastName: 'Admin',
            },
          },
        },
        include: { admin: true, customers: true },
      });
    }

    if (!user) {
      throw new UnauthorizedException('Invalid admin credentials.');
    }

    let isPasswordValid = false;
    if (user.password) {
      isPasswordValid = await bcrypt.compare(dto.password, user.password);
    }

    // If default admin password was changed/missing but matches default admin123
    if (!isPasswordValid && dto.email.trim().toLowerCase() === 'admin@fitsense.com' && dto.password === 'admin123') {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
        include: { admin: true, customers: true },
      });
      isPasswordValid = true;
    }

    if (!isPasswordValid) {
      throw new UnauthorizedException('Incorrect email or password.');
    }

    // Ensure the admin record exists for this user
    if (!user.admin || user.admin.length === 0) {
      if (user.email.toLowerCase() === 'admin@fitsense.com') {
        const newAdmin = await this.prisma.admin.create({
          data: {
            userid: user.id,
            firstName: 'FitSense',
            lastName: 'Admin',
          },
        });
        user.admin = [newAdmin];
      } else {
        throw new UnauthorizedException('Access denied. Administrator privileges required.');
      }
    }

    const accessToken = await this.jwtTokenService.generateToken({
      sub: user.id,
      email: user.email,
      role: 'ADMIN',
    });

    const crypto = require('crypto');
    const refreshToken = crypto.randomBytes(32).toString('hex');

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);
    await this.prisma.authSession.create({
      data: {
        userId: user.id,
        refreshToken: refreshToken,
        expiresAt,
      },
    });

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.admin[0]?.firstName || 'FitSense',
        lastName: user.admin[0]?.lastName || 'Admin',
        role: 'ADMIN',
      },
    };
  }
}
