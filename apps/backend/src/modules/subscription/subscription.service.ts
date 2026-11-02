import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { SubscriptionPlanType, SubscribeDto, UpdateSubscriptionStatusDto } from './dto/subscribe.dto';

export interface PlanBenefit {
  title: string;
  description: string;
  included: boolean;
}

export interface PlanDefinition {
  id: string;
  name: string;
  billingCycle: 'trial' | 'monthly' | 'yearly';
  price: number;
  currency: string;
  trialDays: number;
  highlight?: boolean;
  savingsBadge?: string;
  description: string;
  features: string[];
}

const ALL_BENEFITS: string[] = [
  'Full access to AI Pose Tracking and real-time form correction',
  'Unlimited smart workout plan generation tailored to biometrics',
  'Access to all exercise video datasets and 3D skeleton models',
  'In-depth performance analytics, calorie burn, and rep accuracy',
  'Cross-platform cloud sync between mobile and web dashboard',
  'Priority access to newly trained movement recognition models',
];

const SUBSCRIPTION_PLANS: PlanDefinition[] = [
  {
    id: 'free_trial',
    name: '14-Day Free Trial',
    billingCycle: 'trial',
    price: 0,
    currency: 'USD',
    trialDays: 14,
    description: 'Experience the full power of FitSense risk-free with zero commitment.',
    features: ALL_BENEFITS,
  },
  {
    id: 'monthly',
    name: 'Pro Monthly',
    billingCycle: 'monthly',
    price: 9.99,
    currency: 'USD',
    trialDays: 0,
    description: 'Flexible month-to-month access to every FitSense feature. Cancel anytime.',
    features: ALL_BENEFITS,
  },
  {
    id: 'yearly',
    name: 'Pro Yearly',
    billingCycle: 'yearly',
    price: 79.99,
    currency: 'USD',
    trialDays: 0,
    highlight: true,
    savingsBadge: 'Save 33% (2 Months Free)',
    description: 'The ultimate fitness investment. Full access for an entire year at the best rate.',
    features: ALL_BENEFITS,
  },
];

@Injectable()
export class SubscriptionService {
  constructor(private readonly prisma: PrismaService) {}

  getAvailablePlans(): { plans: PlanDefinition[]; allBenefits: string[] } {
    return {
      plans: SUBSCRIPTION_PLANS,
      allBenefits: ALL_BENEFITS,
    };
  }

  async getCustomerSubscription(userId: number) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    const now = new Date();
    let tier = (customer as any).subscriptionTier || 'FREE_TRIAL';
    let status = (customer as any).subscriptionStatus || 'TRIALING';
    let trialStart = (customer as any).trialStartDate ? new Date((customer as any).trialStartDate) : customer.createdAt;
    let trialEnd = (customer as any).trialEndDate
      ? new Date((customer as any).trialEndDate)
      : new Date(new Date(trialStart).getTime() + 14 * 24 * 60 * 60 * 1000);

    let subStart = (customer as any).subscriptionStartDate
      ? new Date((customer as any).subscriptionStartDate)
      : null;
    let subEnd = (customer as any).subscriptionEndDate
      ? new Date((customer as any).subscriptionEndDate)
      : null;

    let hasFullAccess = false;
    let daysRemaining = 0;

    if (tier === 'FREE_TRIAL') {
      if (now <= trialEnd) {
        status = 'TRIALING';
        hasFullAccess = true;
        daysRemaining = Math.max(0, Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
      } else {
        status = 'EXPIRED';
        hasFullAccess = false;
        daysRemaining = 0;
      }
    } else if (tier === 'MONTHLY' || tier === 'YEARLY') {
      if (subEnd && now <= subEnd) {
        status = status === 'CANCELLED' ? 'CANCELLED' : 'ACTIVE';
        hasFullAccess = true;
        daysRemaining = Math.max(0, Math.ceil((subEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
      } else if (subEnd && now > subEnd) {
        status = 'EXPIRED';
        hasFullAccess = false;
        daysRemaining = 0;
      } else {
        status = 'ACTIVE';
        hasFullAccess = true;
        daysRemaining = 30;
      }
    }

    return {
      customerId: customer.id,
      userId,
      subscriptionTier: tier,
      subscriptionStatus: status,
      isSubscribed: Boolean((customer as any).isSubscribed),
      hasFullAccess,
      daysRemaining,
      trialStartDate: trialStart,
      trialEndDate: trialEnd,
      subscriptionStartDate: subStart,
      subscriptionEndDate: subEnd,
      unlockedFeatures: ALL_BENEFITS,
      allBenefits: ALL_BENEFITS,
    };
  }

  async startFreeTrial(userId: number) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    const now = new Date();
    const trialEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    await this.prisma.customers.update({
      where: { id: customer.id },
      data: {
        subscriptionTier: 'FREE_TRIAL',
        subscriptionStatus: 'TRIALING',
        trialStartDate: now,
        trialEndDate: trialEnd,
        isSubscribed: false,
      } as any,
    });

    return this.getCustomerSubscription(userId);
  }

  async subscribe(userId: number, dto: SubscribeDto) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    if (![SubscriptionPlanType.MONTHLY, SubscriptionPlanType.YEARLY].includes(dto.plan)) {
      throw new BadRequestException('Invalid subscription plan. Choose MONTHLY or YEARLY.');
    }

    const now = new Date();
    const durationDays = dto.plan === SubscriptionPlanType.YEARLY ? 365 : 30;
    const subEnd = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

    await this.prisma.customers.update({
      where: { id: customer.id },
      data: {
        subscriptionTier: dto.plan,
        subscriptionStatus: 'ACTIVE',
        subscriptionStartDate: now,
        subscriptionEndDate: subEnd,
        isSubscribed: true,
      } as any,
    });

    return {
      message: `Successfully subscribed to the ${dto.plan === SubscriptionPlanType.YEARLY ? 'Pro Yearly' : 'Pro Monthly'} plan!`,
      subscription: await this.getCustomerSubscription(userId),
    };
  }

  async cancelSubscription(userId: number) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    await this.prisma.customers.update({
      where: { id: customer.id },
      data: {
        subscriptionStatus: 'CANCELLED',
      } as any,
    });

    return {
      message: 'Your subscription renewal has been cancelled. You retain access until the end of your billing cycle.',
      subscription: await this.getCustomerSubscription(userId),
    };
  }

  async updateCustomerSubscriptionByAdmin(customerId: number, dto: UpdateSubscriptionStatusDto) {
    const customer = await this.prisma.customers.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      throw new NotFoundException(`Customer with ID ${customerId} not found`);
    }

    const now = new Date();
    const updateData: any = {};

    if (dto.subscriptionTier) {
      updateData.subscriptionTier = dto.subscriptionTier;
      if (dto.subscriptionTier === 'FREE_TRIAL') {
        updateData.trialStartDate = now;
        updateData.trialEndDate = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
        updateData.isSubscribed = false;
        updateData.subscriptionStatus = dto.subscriptionStatus || 'TRIALING';
      } else if (dto.subscriptionTier === 'MONTHLY') {
        updateData.subscriptionStartDate = now;
        updateData.subscriptionEndDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        updateData.isSubscribed = true;
        updateData.subscriptionStatus = dto.subscriptionStatus || 'ACTIVE';
      } else if (dto.subscriptionTier === 'YEARLY') {
        updateData.subscriptionStartDate = now;
        updateData.subscriptionEndDate = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
        updateData.isSubscribed = true;
        updateData.subscriptionStatus = dto.subscriptionStatus || 'ACTIVE';
      }
    }

    if (dto.subscriptionStatus) {
      updateData.subscriptionStatus = dto.subscriptionStatus;
    }

    if (dto.trialDaysToAdd && dto.trialDaysToAdd > 0) {
      const currentEnd = (customer as any).trialEndDate
        ? new Date((customer as any).trialEndDate)
        : now;
      const baseDate = currentEnd > now ? currentEnd : now;
      updateData.trialEndDate = new Date(baseDate.getTime() + dto.trialDaysToAdd * 24 * 60 * 60 * 1000);
      updateData.subscriptionStatus = 'TRIALING';
    }

    const updated = await this.prisma.customers.update({
      where: { id: customerId },
      data: updateData,
    });

    return updated;
  }

  async getAdminSubscriptionMetrics() {
    const customers = await this.prisma.customers.findMany({
      include: {
        User: { select: { email: true, createdAt: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const now = new Date();
    let totalSubscribers = 0;
    let activeTrials = 0;
    let monthlySubscribers = 0;
    let yearlySubscribers = 0;
    let expiredUsers = 0;

    const list = customers.map((c: any) => {
      const tier = c.subscriptionTier || 'FREE_TRIAL';
      let status = c.subscriptionStatus || 'TRIALING';
      const trialEnd = c.trialEndDate
        ? new Date(c.trialEndDate)
        : new Date(new Date(c.trialStartDate || c.createdAt).getTime() + 14 * 24 * 60 * 60 * 1000);
      const subEnd = c.subscriptionEndDate ? new Date(c.subscriptionEndDate) : null;

      let hasFullAccess = false;
      let daysRemaining = 0;

      if (tier === 'FREE_TRIAL') {
        if (now <= trialEnd) {
          status = 'TRIALING';
          hasFullAccess = true;
          activeTrials++;
          daysRemaining = Math.max(0, Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
        } else {
          status = 'EXPIRED';
          expiredUsers++;
        }
      } else if (tier === 'MONTHLY') {
        if (subEnd && now <= subEnd) {
          hasFullAccess = true;
          monthlySubscribers++;
          totalSubscribers++;
          daysRemaining = Math.max(0, Math.ceil((subEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
        } else if (!subEnd) {
          hasFullAccess = true;
          monthlySubscribers++;
          totalSubscribers++;
          daysRemaining = 30;
        } else {
          status = 'EXPIRED';
          expiredUsers++;
        }
      } else if (tier === 'YEARLY') {
        if (subEnd && now <= subEnd) {
          hasFullAccess = true;
          yearlySubscribers++;
          totalSubscribers++;
          daysRemaining = Math.max(0, Math.ceil((subEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
        } else if (!subEnd) {
          hasFullAccess = true;
          yearlySubscribers++;
          totalSubscribers++;
          daysRemaining = 365;
        } else {
          status = 'EXPIRED';
          expiredUsers++;
        }
      }

      return {
        id: c.id,
        name: `${c.firstName} ${c.lastName}`.trim(),
        email: c.User?.email ?? '-',
        subscriptionTier: tier,
        subscriptionStatus: status,
        hasFullAccess,
        daysRemaining,
        trialEndDate: trialEnd.toISOString(),
        subscriptionEndDate: subEnd ? subEnd.toISOString() : null,
        registered: c.User?.createdAt ? c.User.createdAt.toISOString().split('T')[0] : '-',
      };
    });

    const mrr = monthlySubscribers * 9.99 + (yearlySubscribers * 79.99) / 12;

    return {
      totalCustomers: customers.length,
      totalPaidSubscribers: totalSubscribers,
      activeTrials,
      monthlySubscribers,
      yearlySubscribers,
      expiredUsers,
      estimatedMrr: Math.round(mrr * 100) / 100,
      subscribers: list,
    };
  }
}

