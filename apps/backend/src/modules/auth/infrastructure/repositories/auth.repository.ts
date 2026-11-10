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
    const uid = Number(userId);
    const existing = await this.prisma.customers.findFirst({
      where: { userid: uid },
    });

    const updatePayload: any = {};
    if (data.gender !== undefined && data.gender !== null) updatePayload.gender = data.gender;
    if (data.age !== undefined && data.age !== null) updatePayload.age = Number(data.age);
    if (data.weight !== undefined && data.weight !== null) updatePayload.weight = Number(data.weight);
    if (data.weightUnit !== undefined && data.weightUnit !== null) updatePayload.weightUnit = data.weightUnit;
    if (data.height !== undefined && data.height !== null) updatePayload.height = Number(data.height);
    if (data.goal !== undefined && data.goal !== null) updatePayload.goal = data.goal;
    if (data.fitnessLevel !== undefined && data.fitnessLevel !== null) updatePayload.fitnessLevel = Number(data.fitnessLevel);
    if (data.commitmentDays !== undefined && data.commitmentDays !== null) updatePayload.commitmentDays = Number(data.commitmentDays);
    if (data.equipment !== undefined && data.equipment !== null) {
      updatePayload.equipment = Array.isArray(data.equipment) ? data.equipment : [data.equipment];
    }
    if (data.availableDays !== undefined && data.availableDays !== null) {
      updatePayload.availableDays = Array.isArray(data.availableDays) ? data.availableDays : [data.availableDays];
    }
    if (data.injuries !== undefined && data.injuries !== null) {
      updatePayload.injuries = Array.isArray(data.injuries) ? data.injuries : [data.injuries];
    }
    if (data.workoutDuration !== undefined && data.workoutDuration !== null) updatePayload.workoutDuration = data.workoutDuration;
    if (data.targetAreas !== undefined && data.targetAreas !== null) {
      updatePayload.targetAreas = Array.isArray(data.targetAreas) ? data.targetAreas : [data.targetAreas];
    }
    if (data.environment !== undefined && data.environment !== null) updatePayload.environment = data.environment;
    if (data.dislikes !== undefined && data.dislikes !== null) {
      updatePayload.dislikes = Array.isArray(data.dislikes) ? data.dislikes : [data.dislikes];
    }
    if (data.pacing !== undefined && data.pacing !== null) updatePayload.pacing = data.pacing;
    if (data.somatotype !== undefined && data.somatotype !== null) updatePayload.somatotype = data.somatotype;
    if (data.postureAssessment !== undefined && data.postureAssessment !== null) updatePayload.postureAssessment = data.postureAssessment;

    if (existing) {
      await this.prisma.customers.update({
        where: { id: existing.id },
        data: updatePayload,
      });
    } else {
      const user = await this.prisma.user.findUnique({ where: { id: uid } });
      await this.prisma.customers.create({
        data: {
          userid: uid,
          firstName: user?.email ? user.email.split('@')[0] : 'Fitness',
          lastName: 'Athlete',
          ...updatePayload,
        },
      });
    }
  }

  async getCustomerProfile(userId: number): Promise<any> {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: Number(userId) },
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
