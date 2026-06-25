import { User as PrismaUser } from '@prisma/client';
import { AuthUserEntity } from '../../domain/entities/auth-user.entity';

export class AuthMapper {
  static toDomain(prismaUser: PrismaUser): AuthUserEntity {
    return new AuthUserEntity(prismaUser.id, prismaUser.email, prismaUser.password ?? undefined);
  }
}
