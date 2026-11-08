import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma.service';
import { AuthRepositoryInterface } from '../../domain/repositories/auth.repository.interface';
import { AuthUserEntity } from '../../domain/entities/auth-user.entity';
import { AuthMapper } from '../mappers/auth.mapper';

@Injectable()
export class AuthRepository implements AuthRepositoryInterface {
  constructor(private readonly prisma: PrismaService) { }

  async findByEmail(email: string): Promise<AuthUserEntity | null> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { customers: true }
    });
    if (!user) return null;
    return AuthMapper.toDomain(user);
  }

  async findById(id: number): Promise<AuthUserEntity | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { customers: true }
    });
    if (!user) return null;
    return AuthMapper.toDomain(user);
  }

  async create(user: Partial<AuthUserEntity>, profileData?: { firstName: string; lastName: string; role: 'admin' | 'customer' }): Promise<AuthUserEntity> {
    if (!profileData) {
      const createdUser = await this.prisma.user.create({
        data: {
          email: user.email!,
          provider: user.provider || 'LOCAL',
          providerId: user.providerId,
        },
      });
      return AuthMapper.toDomain(createdUser as any);
    }

    // Use a transaction to create both User and Profile perfectly linked!
    const createdUser = await this.prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          email: user.email!,
          provider: user.provider || 'LOCAL',
          providerId: user.providerId,
        },
      });

      if (profileData.role === 'customer') {
        await tx.customers.create({
          data: {
            firstName: profileData.firstName,
            lastName: profileData.lastName,
            userid: newUser.id,
          },
        });
      } else if (profileData.role === 'admin') {
        await tx.admin.create({
          data: {
            firstName: profileData.firstName,
            lastName: profileData.lastName,
            userid: newUser.id,
          },
        });
      }

      return newUser;
    });

    return AuthMapper.toDomain(createdUser as any);
  }

  async updateCustomerProfile(userId: number, data: any): Promise<void> {
    await this.prisma.customers.updateMany({
      where: { userid: userId },
      data: {
        gender: data.gender,
        age: data.age,
        weight: data.weight,
        weightUnit: data.weightUnit,
        height: data.height,
        goal: data.goal,
        fitnessLevel: data.fitnessLevel,
        commitmentDays: data.commitmentDays,
        equipment: data.equipment,
        availableDays: data.availableDays,
        injuries: data.injuries,
        workoutDuration: data.workoutDuration,
        targetAreas: data.targetAreas,
        environment: data.environment,
        dislikes: data.dislikes,
        pacing: data.pacing,
        somatotype: data.somatotype,
        postureAssessment: data.postureAssessment,
      },
    });
  }

  async getCustomerProfile(userId: number): Promise<any> {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });
    return customer;
  }

  async createSession(userId: number, refreshToken: string, expiresAt: Date, deviceInfo?: string): Promise<void> {
    await this.prisma.authSession.create({
      data: {
        userId,
        refreshToken,
        expiresAt,
        deviceInfo,
      }
    });
  }

  async findSessionByToken(refreshToken: string): Promise<{ userId: number, expiresAt: Date } | null> {
    const session = await this.prisma.authSession.findUnique({
      where: { refreshToken }
    });
    return session ? { userId: session.userId, expiresAt: session.expiresAt } : null;
  }

  async deleteSession(refreshToken: string): Promise<void> {
    await this.prisma.authSession.deleteMany({
      where: { refreshToken }
    });
  }
}
