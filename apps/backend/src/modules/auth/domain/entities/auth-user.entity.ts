import { AuthProvider } from '@prisma/client';

export class AuthUserEntity {
  constructor(
    public readonly id: number,
    public readonly email: string,
    public readonly hasCompletedOnboarding: boolean,
    public readonly password?: string,
    public readonly provider?: AuthProvider,
    public readonly providerId?: string,
    public readonly firstName?: string,
  ) {}
}
