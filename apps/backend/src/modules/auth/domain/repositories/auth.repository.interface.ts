import { AuthUserEntity } from '../entities/auth-user.entity';

export const AUTH_REPOSITORY = 'AUTH_REPOSITORY';

export interface AuthRepositoryInterface {
  findByEmail(email: string): Promise<AuthUserEntity | null>;
  findById(id: number): Promise<AuthUserEntity | null>;
  create(user: Partial<AuthUserEntity>, profileData?: { firstName: string; lastName: string; role: 'admin' | 'customer' }): Promise<AuthUserEntity>;
  updateCustomerProfile(userId: number, data: any): Promise<void>;
  getCustomerProfile(userId: number): Promise<any>;
  createSession(userId: number, refreshToken: string, expiresAt: Date, deviceInfo?: string): Promise<void>;
  findSessionByToken(refreshToken: string): Promise<{ userId: number, expiresAt: Date } | null>;
  deleteSession(refreshToken: string): Promise<void>;
}
