import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { AUTH_REPOSITORY } from '../../domain/repositories/auth.repository.interface';
import type { AuthRepositoryInterface } from '../../domain/repositories/auth.repository.interface';
import { OnboardingDto } from '../dto/onboarding.dto';

@Injectable()
export class CompleteOnboardingUseCase {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly authRepository: AuthRepositoryInterface,
  ) {}

  async execute(userId: number, dto: OnboardingDto): Promise<{ success: boolean }> {
    await this.authRepository.updateCustomerProfile(Number(userId), dto);
    return { success: true };
  }
}
