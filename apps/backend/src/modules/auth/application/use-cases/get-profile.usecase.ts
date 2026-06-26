import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { AUTH_REPOSITORY } from '../../domain/repositories/auth.repository.interface';
import type { AuthRepositoryInterface } from '../../domain/repositories/auth.repository.interface';

@Injectable()
export class GetProfileUseCase {
  constructor(
    @Inject(AUTH_REPOSITORY)
    private readonly authRepository: AuthRepositoryInterface,
  ) {}

  async execute(userId: number) {
    const profile = await this.authRepository.getCustomerProfile(userId);
    
    if (!profile) {
      throw new NotFoundException('Customer profile not found');
    }

    return profile;
  }
}
