import { IsEnum, IsOptional, IsString } from 'class-validator';

export enum SubscriptionPlanType {
  MONTHLY = 'MONTHLY',
  YEARLY = 'YEARLY',
}

export class SubscribeDto {
  @IsEnum(SubscriptionPlanType, {
    message: 'Plan must be either MONTHLY or YEARLY',
  })
  plan!: SubscriptionPlanType;

  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @IsOptional()
  @IsString()
  promoCode?: string;
}

export class CreateCheckoutSessionDto {
  @IsEnum(SubscriptionPlanType, {
    message: 'Plan must be either MONTHLY or YEARLY',
  })
  plan!: SubscriptionPlanType;

  @IsOptional()
  @IsString()
  successUrl?: string;

  @IsOptional()
  @IsString()
  cancelUrl?: string;
}

export class UpdateSubscriptionStatusDto {
  @IsOptional()
  @IsString()
  subscriptionTier?: 'FREE_TRIAL' | 'MONTHLY' | 'YEARLY' | 'NONE';

  @IsOptional()
  @IsString()
  subscriptionStatus?: 'TRIALING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED';

  @IsOptional()
  trialDaysToAdd?: number;
}

