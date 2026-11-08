import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import axios from 'axios';
import { PrismaService } from '../../database/prisma.service';
import { SubscriptionPlanType, SubscribeDto, UpdateSubscriptionStatusDto, CreateCheckoutSessionDto } from './dto/subscribe.dto';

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
  'Real-time AI camera pose tracking and exercise form feedback',
  'Personalized weekly workout routines built for your fitness goals',
  'Automatic rep counting and posture accuracy guidance',
  'Detailed progress stats, workout logs, and calorie tracking',
  'Seamless sync across your mobile devices',
  'Regular updates with new guided exercises and fitness programs',
];

const SUBSCRIPTION_PLANS: PlanDefinition[] = [
  {
    id: 'free_trial',
    name: '14-Day Free Trial',
    billingCycle: 'trial',
    price: 0,
    currency: 'PHP',
    trialDays: 14,
    description: 'Try FitSense free for 14 days. Zero commitment, no credit card required.',
    features: ALL_BENEFITS,
  },
  {
    id: 'monthly',
    name: 'Pro Monthly',
    billingCycle: 'monthly',
    price: 299,
    currency: 'PHP',
    trialDays: 0,
    description: 'Flexible month-to-month access to all features. Cancel anytime.',
    features: ALL_BENEFITS,
  },
  {
    id: 'yearly',
    name: 'Pro Yearly',
    billingCycle: 'yearly',
    price: 2399,
    currency: 'PHP',
    trialDays: 0,
    highlight: true,
    savingsBadge: 'Save 33% (2 Months Free)',
    description: 'Best value for dedicated fitness progress. Full year access for only ₱199.90/month.',
    features: ALL_BENEFITS,
  },
];

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(private readonly prisma: PrismaService) {}

  getAvailablePlans(): { plans: PlanDefinition[]; allBenefits: string[] } {
    return {
      plans: SUBSCRIPTION_PLANS,
      allBenefits: ALL_BENEFITS,
    };
  }

  async getCustomerSubscription(userId: number) {
    let customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    let tier = (customer as any).subscriptionTier || 'FREE_TRIAL';
    let status = (customer as any).subscriptionStatus || 'TRIALING';

    // If on Free Trial or Expired, dynamically check for any recent successful PayMongo payment
    if (tier === 'FREE_TRIAL' || status === 'EXPIRED') {
      try {
        const synced = await this.syncRecentPaymongoPaymentForCustomer(userId);
        if (synced) {
          const updatedCustomer = await this.prisma.customers.findFirst({ where: { userid: userId } });
          if (updatedCustomer) {
            customer = updatedCustomer;
            tier = (customer as any).subscriptionTier || tier;
            status = (customer as any).subscriptionStatus || status;
          }
        }
      } catch {}
    }

    const now = new Date();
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
    const uid = Number(userId);
    const customer = await this.prisma.customers.findFirst({
      where: { userid: uid },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    const now = new Date();
    const trialEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    try {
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
    } catch (err: any) {
      console.warn('Prisma update fallback to raw SQL for startFreeTrial:', err.message);
      await this.prisma.$executeRawUnsafe(
        `UPDATE "customers" SET "subscriptionTier" = 'FREE_TRIAL', "subscriptionStatus" = 'TRIALING', "isSubscribed" = false, "trialStartDate" = NOW(), "trialEndDate" = NOW() + INTERVAL '14 days' WHERE "id" = $1;`,
        customer.id
      );
    }

    return this.getCustomerSubscription(uid);
  }

  async subscribe(userId: number, dto: SubscribeDto) {
    const uid = Number(userId);
    const customer = await this.prisma.customers.findFirst({
      where: { userid: uid },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    const plan = String(dto?.plan || '').toUpperCase() as SubscriptionPlanType;
    if (![SubscriptionPlanType.MONTHLY, SubscriptionPlanType.YEARLY].includes(plan)) {
      throw new BadRequestException('Invalid subscription plan. Choose MONTHLY or YEARLY.');
    }

    const currentSub = await this.getCustomerSubscription(userId);

    // Downgrade protection: if user currently has active Pro Yearly, prevent accidental downgrade to Monthly
    if (
      currentSub.subscriptionTier === SubscriptionPlanType.YEARLY &&
      currentSub.subscriptionStatus === 'ACTIVE' &&
      plan === SubscriptionPlanType.MONTHLY
    ) {
      throw new BadRequestException(
        `You currently have an active FitSense Pro Yearly subscription (${currentSub.daysRemaining || 0} days remaining). You already have full access and do not need to purchase Monthly until your annual plan expires.`
      );
    }

    const now = new Date();
    const durationDays = plan === SubscriptionPlanType.YEARLY ? 365 : 30;

    // Extend from existing active subscription end date if still valid, or start from now.
    // If the user already has an active subscription (including upgrading from MONTHLY to YEARLY,
    // or renewing their current tier), preserve all remaining days by stacking on top of subscriptionEndDate.
    let baseDate = now;
    const hasActiveSubscription =
      currentSub.subscriptionEndDate &&
      new Date(currentSub.subscriptionEndDate) > now &&
      (currentSub.subscriptionStatus === 'ACTIVE' || (customer as any).subscriptionStatus === 'ACTIVE');

    if (hasActiveSubscription && currentSub.subscriptionEndDate) {
      baseDate = new Date(currentSub.subscriptionEndDate);
    }
    const subEnd = new Date(baseDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

    // Keep original subscriptionStartDate if they were already active, otherwise set to now
    const subStart = hasActiveSubscription && (customer as any).subscriptionStartDate
      ? (customer as any).subscriptionStartDate
      : now;

    try {
      await this.prisma.customers.update({
        where: { id: customer.id },
        data: {
          subscriptionTier: plan,
          subscriptionStatus: 'ACTIVE',
          subscriptionStartDate: subStart,
          subscriptionEndDate: subEnd,
          isSubscribed: true,
        } as any,
      });
    } catch (err: any) {
      console.warn('Prisma update fallback to raw SQL for subscribe:', err.message);
      const diffMs = subEnd.getTime() - now.getTime();
      const totalIntervalDays = Math.max(durationDays, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      await this.prisma.$executeRawUnsafe(
        `UPDATE "customers" SET "subscriptionTier" = $1, "subscriptionStatus" = 'ACTIVE', "isSubscribed" = true, "subscriptionStartDate" = $2, "subscriptionEndDate" = NOW() + INTERVAL '${totalIntervalDays} days' WHERE "id" = $3;`,
        plan,
        subStart,
        customer.id
      );
    }

    return {
      message: `Successfully subscribed to the ${plan === SubscriptionPlanType.YEARLY ? 'Pro Yearly' : 'Pro Monthly'} plan!`,
      subscription: await this.getCustomerSubscription(uid),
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

  // ── PayMongo Payment Gateway Integration ────────────────────────────────────

  private getPaymongoSecretKey(): string {
    let raw = (
      process.env.PAYMONGO_SECRET_KEY ||
      process.env.PAYMONGO_API_KEY ||
      'sk_test_bpM25J2nrV9J27o55mXgS3kW'
    );
    if (!raw) return 'sk_test_bpM25J2nrV9J27o55mXgS3kW';
    raw = raw.trim();
    if (raw.startsWith('PAYMONGO_SECRET_KEY=')) {
      raw = raw.substring('PAYMONGO_SECRET_KEY='.length).trim();
    }
    // Remove enclosing double or single quotes and whitespace
    raw = raw.replace(/^["']+|["']+$/g, '').trim();
    return raw || 'sk_test_bpM25J2nrV9J27o55mXgS3kW';
  }

  async createPaymongoCheckoutSession(userId: number | null, dto: CreateCheckoutSessionDto) {
    let customer: any = null;
    if (userId) {
      try {
        customer = await this.prisma.customers.findFirst({
          where: { userid: userId },
          include: { User: { select: { email: true } } },
        });

        if (customer) {
          const currentSub = await this.getCustomerSubscription(userId);

          // Active Plan Protection: Prevent duplicate active subscription checkouts
          if (
            currentSub.subscriptionStatus === 'ACTIVE' &&
            currentSub.daysRemaining > 0
          ) {
            if (
              currentSub.subscriptionTier === SubscriptionPlanType.YEARLY &&
              dto.plan === SubscriptionPlanType.MONTHLY
            ) {
              throw new BadRequestException(
                `You already have an active FitSense Pro Yearly subscription (${currentSub.daysRemaining || 0} days remaining). You do not need to purchase Monthly until your annual plan expires.`
              );
            }
            if (currentSub.subscriptionTier === dto.plan) {
              throw new BadRequestException(
                `You already have an active FitSense Pro ${currentSub.subscriptionTier === SubscriptionPlanType.YEARLY ? 'Yearly' : 'Monthly'} subscription (${currentSub.daysRemaining || 0} days remaining). Redirecting to your dashboard.`
              );
            }
          }

          this.logger.log(
            `Customer ${userId} creating PayMongo checkout session for ${dto.plan} (Current: ${currentSub.subscriptionTier}, Status: ${currentSub.subscriptionStatus})`
          );
        }
      } catch (err: any) {
        this.logger.warn(`Could not lookup customer ${userId} for checkout: ${err.message}`);
      }
    }

    const isYearly = dto.plan === SubscriptionPlanType.YEARLY;
    const pricePhp = isYearly ? 2399 : 299;
    const amountInCentavos = pricePhp * 100;
    const planName = isYearly ? 'FitSense Pro Yearly' : 'FitSense Pro Monthly';
    const planDescription = isYearly
      ? '1 Year Full Access to FitSense AI Pose Tracking & Adaptive Workouts (Save 33%)'
      : '1 Month Full Access to FitSense AI Pose Tracking & Adaptive Workouts';

    const secretKey = this.getPaymongoSecretKey();
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const successUrl = dto.successUrl || `${frontendUrl}/?payment=success&route=customer&plan=${dto.plan}`;
    const cancelUrl = dto.cancelUrl || `${frontendUrl}/?payment=cancelled&route=customer`;

    try {
      const authHeader = `Basic ${Buffer.from(secretKey + ':').toString('base64')}`;
      const payload = {
        data: {
          attributes: {
            billing: {
              name: customer ? ((customer as any).name || `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || 'FitSense Athlete') : 'FitSense Athlete',
              email: customer?.User?.email || 'athlete@fitsense.com',
            },
            send_email_receipt: true,
            show_description: true,
            show_line_items: true,
            line_items: [
              {
                currency: 'PHP',
                amount: amountInCentavos,
                name: planName,
                quantity: 1,
                description: planDescription,
              },
            ],
            payment_method_types: ['card', 'gcash', 'paymaya', 'grab_pay', 'dob'],
            description: `FitSense ${planName} Subscription`,
            success_url: successUrl,
            cancel_url: cancelUrl,
            metadata: {
              userId: userId ? String(userId) : '',
              customerId: customer?.id ? String(customer.id) : '',
              plan: dto.plan,
            },
          },
        },
      };

      const response = await axios.post(
        'https://api.paymongo.com/v1/checkout_sessions',
        payload,
        {
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/json',
          },
          timeout: 25000,
        }
      );

      const checkoutData = response.data?.data;
      const checkoutUrl = checkoutData?.attributes?.checkout_url;

      if (!checkoutUrl) {
        throw new BadRequestException('PayMongo did not return a valid checkout URL.');
      }

      return {
        checkoutUrl,
        sessionId: checkoutData?.id,
        plan: dto.plan,
        amount: pricePhp,
        currency: 'PHP',
        paymentMethods: checkoutData?.attributes?.payment_method_types || ['gcash', 'paymaya', 'card', 'grab_pay'],
      };
    } catch (err: any) {
      const errMsg = err.response?.data?.errors?.[0]?.detail || err.message || 'Failed to create PayMongo checkout session';
      throw new BadRequestException(`PayMongo Checkout Error: ${errMsg}`);
    }
  }

  async verifyPaymongoSession(sessionId: string) {
    if (sessionId.startsWith('demo_session_')) {
      return {
        status: 'paid',
        isDemo: true,
        message: 'Demo checkout session verified.',
      };
    }

    const secretKey = this.getPaymongoSecretKey();
    if (!secretKey) {
      throw new BadRequestException('PAYMONGO_SECRET_KEY is not configured on the server.');
    }

    try {
      const authHeader = `Basic ${Buffer.from(secretKey + ':').toString('base64')}`;
      const response = await axios.get(
        `https://api.paymongo.com/v1/checkout_sessions/${sessionId}`,
        {
          headers: { Authorization: authHeader },
          timeout: 20000,
        }
      );

      const session = response.data?.data;
      const attributes = session?.attributes;
      const metadata = attributes?.metadata || {};
      const payments = attributes?.payments || [];
      const isPaid = payments.some((p: any) => p.attributes?.status === 'paid') || attributes?.status === 'paid';

      if (isPaid && metadata.userId) {
        const userId = Number(metadata.userId);
        const plan = metadata.plan as SubscriptionPlanType;
        await this.subscribe(userId, { plan });
      }

      return {
        sessionId,
        status: isPaid ? 'paid' : attributes?.status || 'unpaid',
        paymentsCount: payments.length,
        metadata,
      };
    } catch (err: any) {
      const errMsg = err.response?.data?.errors?.[0]?.detail || err.message || 'Failed to verify PayMongo checkout';
      throw new BadRequestException(`PayMongo Verification Error: ${errMsg}`);
    }
  }

  async syncRecentPaymongoPaymentForCustomer(userId: number): Promise<boolean> {
    try {
      const customer = await this.prisma.customers.findFirst({
        where: { userid: userId },
        include: { User: true },
      });
      if (!customer) return false;

      const secretKey = this.getPaymongoSecretKey();
      if (!secretKey) return false;

      const authHeader = `Basic ${Buffer.from(secretKey + ':').toString('base64')}`;
      const res = await axios.get('https://api.paymongo.com/v1/payments?limit=25', {
        headers: { Authorization: authHeader },
        timeout: 10000,
      });

      const payments = res.data?.data || [];
      const userEmail = (customer.User?.email || '').toLowerCase().trim();
      const customerName = `${customer.firstName || ''} ${customer.lastName || ''}`.toLowerCase().trim();

      const matchingPayment = payments.find((p: any) => {
        if (p.attributes?.status !== 'paid') return false;

        const billingEmail = (p.attributes?.billing?.email || '').toLowerCase().trim();
        const billingName = (p.attributes?.billing?.name || '').toLowerCase().trim();
        const metaUserId = String(p.attributes?.metadata?.userId || '');
        const metaCustomerId = String(p.attributes?.metadata?.customerId || '');

        if (metaUserId && metaUserId === String(userId)) return true;
        if (metaCustomerId && metaCustomerId === String(customer.id)) return true;
        if (userEmail && billingEmail && userEmail === billingEmail) return true;
        if (customerName && billingName && (customerName === billingName || billingName.includes(customerName) || customerName.includes(billingName))) return true;

        return false;
      });

      if (matchingPayment) {
        const amount = matchingPayment.attributes?.amount || 0;
        const paidAtSeconds = matchingPayment.attributes?.paid_at;
        const paidDate = paidAtSeconds ? new Date(paidAtSeconds * 1000) : new Date();

        const isYearly = amount >= 200000 || (matchingPayment.attributes?.description || '').toLowerCase().includes('yearly');
        const plan = isYearly ? SubscriptionPlanType.YEARLY : SubscriptionPlanType.MONTHLY;
        const durationDays = isYearly ? 365 : 30;

        const currentEnd = (customer as any).subscriptionEndDate ? new Date((customer as any).subscriptionEndDate) : null;
        const isActive = (customer as any).subscriptionStatus === 'ACTIVE';

        // Do not let a monthly payment downgrade an active yearly subscription that hasn't expired yet
        if (
          (customer as any).subscriptionTier === SubscriptionPlanType.YEARLY &&
          isActive &&
          currentEnd &&
          currentEnd > paidDate &&
          plan === SubscriptionPlanType.MONTHLY
        ) {
          this.logger.log(`[Dynamic PayMongo Sync] Preserved active Yearly plan for customer ${customer.id}; rejected monthly downgrade`);
          return false;
        }

        // Preserve and stack remaining days if user has an active, unexpired subscription
        let baseDate = paidDate;
        if (currentEnd && currentEnd > paidDate && isActive) {
          baseDate = currentEnd;
        }
        const expectedEnd = new Date(baseDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

        if (!currentEnd || currentEnd < paidDate || !isActive || (customer as any).subscriptionTier !== plan) {
          const startDate = (customer as any).subscriptionStartDate && isActive ? (customer as any).subscriptionStartDate : paidDate;
          await this.prisma.customers.update({
            where: { id: customer.id },
            data: {
              subscriptionTier: plan,
              subscriptionStatus: 'ACTIVE',
              isSubscribed: true,
              subscriptionStartDate: startDate,
              subscriptionEndDate: expectedEnd,
            } as any,
          });
          this.logger.log(`[Dynamic PayMongo Sync] Automatically activated ${plan} (expires: ${expectedEnd.toISOString()}) for customer ${customer.id} based on payment ${matchingPayment.id}`);
          return true;
        }
      }
      return false;
    } catch (err: any) {
      this.logger.warn(`[Dynamic PayMongo Sync] Error syncing for user ${userId}: ${err.message}`);
      return false;
    }
  }

  async handlePaymongoWebhook(payload: any) {
    const eventType = payload?.data?.attributes?.type;
    const eventData = payload?.data?.attributes?.data;

    if (eventType === 'checkout_session.payment.paid') {
      const metadata = eventData?.attributes?.metadata || {};
      const userId = Number(metadata.userId);
      const plan = metadata.plan as SubscriptionPlanType;

      if (userId && (plan === SubscriptionPlanType.MONTHLY || plan === SubscriptionPlanType.YEARLY)) {
        await this.subscribe(userId, { plan });
      }
    }

    return { received: true, event: eventType };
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

    const mrr = monthlySubscribers * 299 + (yearlySubscribers * 2399) / 12;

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

