import { IsBoolean, IsEnum, IsIn, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export enum SubscriptionPlanType {
  MONTHLY = 'MONTHLY',
  YEARLY = 'YEARLY',
}

export const PAYMONGO_REFUND_REASONS = [
  'requested_by_customer',
  'duplicate',
  'fraudulent',
  'others',
] as const;

export type PaymongoRefundReason = (typeof PAYMONGO_REFUND_REASONS)[number];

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

export class CancelSubscriptionDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;

  @IsOptional()
  @IsBoolean()
  cancelImmediately?: boolean;
}

export class RequestRefundDto {
  @IsOptional()
  @IsIn(PAYMONGO_REFUND_REASONS, {
    message: 'Reason must be requested_by_customer, duplicate, fraudulent, or others',
  })
  reason?: PaymongoRefundReason;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  notes?: string;
}

export class WithdrawRefundDto {
  @IsOptional()
  @IsString()
  refundId?: string;
}

export class ProcessRefundDto {
  @IsOptional()
  @IsNumber()
  @Min(1)
  amountPhp?: number;

  @IsOptional()
  @IsIn(PAYMONGO_REFUND_REASONS, {
    message: 'Reason must be requested_by_customer, duplicate, fraudulent, or others',
  })
  reason?: PaymongoRefundReason;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  notes?: string;

  @IsOptional()
  @IsString()
  paymentId?: string;
}

export class ResolveRefundRequestDto {
  @IsIn(['APPROVE', 'DECLINE'], {
    message: 'Action must be APPROVE or DECLINE',
  })
  action!: 'APPROVE' | 'DECLINE';

  @IsOptional()
  @IsString()
  @MaxLength(255)
  adminNote?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  amountPhp?: number;
}

export class UpdateSubscriptionStatusDto {
  @IsOptional()
  @IsString()
  subscriptionTier?: 'FREE_TRIAL' | 'MONTHLY' | 'YEARLY' | 'NONE';

  @IsOptional()
  @IsString()
  subscriptionStatus?: 'TRIALING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'REFUNDED';

  @IsOptional()
  @IsNumber()
  trialDaysToAdd?: number;
}

