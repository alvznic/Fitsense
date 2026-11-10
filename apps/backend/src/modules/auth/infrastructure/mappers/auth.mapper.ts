import { User as PrismaUser } from '@prisma/client';
import { AuthUserEntity } from '../../domain/entities/auth-user.entity';

export class AuthMapper {
  static toDomain(prismaUser: any): AuthUserEntity {
    let hasCompleted = false;
    let firstName = undefined;
    if (prismaUser.customers && prismaUser.customers.length > 0) {
      const customer = prismaUser.customers[0];
      firstName = customer.firstName;
      // If user has recorded somatotype, gender, or equipment, onboarding is complete
      hasCompleted = Boolean(
        customer.somatotype ||
        customer.gender ||
        (Array.isArray(customer.equipment) && customer.equipment.length > 0)
      );
    }
    return new AuthUserEntity(
      prismaUser.id,
      prismaUser.email,
      hasCompleted,
      prismaUser.password ?? undefined,
      prismaUser.provider ?? undefined,
      prismaUser.providerId ?? undefined,
      firstName,
    );
  }
}
