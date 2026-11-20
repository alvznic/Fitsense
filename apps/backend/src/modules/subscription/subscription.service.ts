import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Logger } from '@nestjs/common';
import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../database/prisma.service';
import {
  SubscriptionPlanType,
  SubscribeDto,
  UpdateSubscriptionStatusDto,
  CreateCheckoutSessionDto,
  CancelSubscriptionDto,
  RequestRefundDto,
  ProcessRefundDto,
  ResolveRefundRequestDto,
  PaymongoRefundReason,
} from './dto/subscribe.dto';

export const REFUND_PERCENTAGE = 85;
export const REFUND_RETENTION_PERCENTAGE = 15;
export const REFUND_WINDOW_MINUTES = 120; // 2 hours
export const REFUND_WINDOW_HOURS = REFUND_WINDOW_MINUTES / 60;
const REFUND_WINDOW_MS = REFUND_WINDOW_MINUTES * 60 * 1000;
const REFUND_WINDOW_LABEL =
  REFUND_WINDOW_MINUTES >= 60 && REFUND_WINDOW_MINUTES % 60 === 0
    ? `${REFUND_WINDOW_MINUTES / 60}-hour`
    : `${REFUND_WINDOW_MINUTES}-minute`;

export type RefundStatus =
  | 'REQUESTED'
  | 'PENDING'
  | 'APPROVED'
  | 'PROCESSING'
  | 'REFUNDED'
  | 'FAILED'
  | 'DECLINED';

export interface RefundRecord {
  id: string;
  customerId: number;
  userId: number;
  customerName: string;
  customerEmail: string;
  plan: string;
  amountPhp: number;
  paidAmountPhp?: number;
  retainedFeePhp?: number;
  reason: PaymongoRefundReason;
  notes?: string;
  status: RefundStatus;
  paymongoPaymentId?: string;
  paymongoRefundId?: string;
  gatewayStatus?: string;
  failureReason?: string;
  requestedAt: string;
  approvedAt?: string;
  processedAt?: string;
  adminNote?: string;
}

export interface CancellationRecord {
  id: string;
  customerId: number;
  userId: number;
  previousTier: string;
  reason?: string;
  cancelImmediately: boolean;
  accessUntil?: string | null;
  cancelledAt: string;
}

export interface LastPaymentRecord {
  paymentId: string;
  plan: string;
  amountPhp: number;
  paidAt: string;
}

export interface TransactionRecord {
  id: string;
  customerId: number;
  type: 'PAYMENT' | 'REFUND';
  plan: string;
  amountPhp: number;
  paidAmountPhp?: number;
  retainedFeePhp?: number;
  status: string;
  referenceId?: string;
  notes?: string;
  createdAt: string;
}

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
    description: 'Flexible month-to-month access to all features. 2-hour 85% refund policy.',
    features: ALL_BENEFITS,
  },
  {
    id: 'yearly',
    name: 'Pro Yearly',
    billingCycle: 'yearly',
    price: 2388,
    currency: 'PHP',
    trialDays: 0,
    highlight: true,
    savingsBadge: 'Save 33% (4 Months Free)',
    description: 'Best value for dedicated fitness progress. Full year access for only ₱199/month.',
    features: ALL_BENEFITS,
  },
];

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);
  private persistenceLoaded = false;
  private refundRecords: RefundRecord[] = [];
  private cancellationRecords: CancellationRecord[] = [];
  private transactionHistory: TransactionRecord[] = [];
  private refundedPaymentIds: Set<string> = new Set();
  private processedPaymentIds: Set<string> = new Set();
  private customerLastPaymentMap: Map<number, LastPaymentRecord> = new Map();

  constructor(private readonly prisma: PrismaService) { }

  private getPersistencePath(): string {
    const dir = path.resolve(process.cwd(), 'data');
    if (!fs.existsSync(dir)) {
      try {
        fs.mkdirSync(dir, { recursive: true });
      } catch { }
    }
    return path.join(dir, 'subscription_persistence.json');
  }

  private loadPersistence(): void {
    if (this.persistenceLoaded) return;
    this.persistenceLoaded = true;
    try {
      const p = this.getPersistencePath();
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf-8');
        const data = JSON.parse(raw);
        if (Array.isArray(data.refundRecords)) {
          this.refundRecords = data.refundRecords;
        }
        if (Array.isArray(data.cancellationRecords)) {
          this.cancellationRecords = data.cancellationRecords;
        }
        if (Array.isArray(data.transactionHistory)) {
          this.transactionHistory = data.transactionHistory;
        }
        if (Array.isArray(data.refundedPaymentIds)) {
          this.refundedPaymentIds = new Set(data.refundedPaymentIds);
        }
        if (Array.isArray(data.processedPaymentIds)) {
          this.processedPaymentIds = new Set(data.processedPaymentIds);
        }
        if (data.customerLastPaymentMap && typeof data.customerLastPaymentMap === 'object') {
          Object.entries(data.customerLastPaymentMap).forEach(([k, v]) => {
            const id = Number(k);
            if (!Number.isNaN(id) && v && typeof v === 'object') {
              this.customerLastPaymentMap.set(id, v as LastPaymentRecord);
            }
          });
        }
      }
    } catch (e: any) {
      this.logger.warn(`Could not load subscription persistence: ${e?.message || e}`);
    }
  }

  private savePersistence(): void {
    try {
      const p = this.getPersistencePath();
      const mapObj: Record<string, LastPaymentRecord> = {};
      this.customerLastPaymentMap.forEach((val, key) => {
        mapObj[String(key)] = val;
      });
      fs.writeFileSync(
        p,
        JSON.stringify(
          {
            refundRecords: this.refundRecords,
            cancellationRecords: this.cancellationRecords,
            transactionHistory: this.transactionHistory,
            refundedPaymentIds: Array.from(this.refundedPaymentIds),
            processedPaymentIds: Array.from(this.processedPaymentIds),
            customerLastPaymentMap: mapObj,
          },
          null,
          2,
        ),
        'utf-8',
      );
    } catch (e: any) {
      this.logger.warn(`Could not save subscription persistence: ${e?.message || e}`);
    }
  }

  private recordTransaction(entry: TransactionRecord): void {
    const exists = this.transactionHistory.some(
      (t) =>
        t.id === entry.id ||
        (Boolean(entry.referenceId) &&
          t.customerId === entry.customerId &&
          t.type === entry.type &&
          t.referenceId === entry.referenceId),
    );
    if (exists) return;
    this.transactionHistory.unshift(entry);
  }

  private getCustomerTransactions(
    customer: any,
    lastPayment: LastPaymentRecord | null,
  ): TransactionRecord[] {
    const existing = this.transactionHistory.filter((t) => t.customerId === customer.id);
    const items: TransactionRecord[] = [...existing];

    const tierUpper = String((customer as any).subscriptionTier || '').toUpperCase();
    const hasPaidTier = tierUpper === 'MONTHLY' || tierUpper === 'YEARLY';
    const hasPaymentRecorded = items.some((t) => t.type === 'PAYMENT');

    if (!hasPaymentRecorded && lastPayment) {
      items.push({
        id: `tx_pay_${customer.id}_${lastPayment.paymentId}`,
        customerId: customer.id,
        type: 'PAYMENT',
        plan: lastPayment.plan || (hasPaidTier ? tierUpper : 'MONTHLY'),
        amountPhp: lastPayment.amountPhp || this.getPlanPricePhp(lastPayment.plan || tierUpper) || 299,
        status: 'SUCCEEDED',
        referenceId: lastPayment.paymentId,
        createdAt: lastPayment.paidAt || new Date().toISOString(),
      });
    } else if (!hasPaymentRecorded && hasPaidTier) {
      const startIso = (customer as any).subscriptionStartDate
        ? new Date((customer as any).subscriptionStartDate).toISOString()
        : (customer as any).User?.createdAt
          ? new Date((customer as any).User.createdAt).toISOString()
          : new Date().toISOString();
      items.push({
        id: `tx_sub_${customer.id}_${tierUpper}`,
        customerId: customer.id,
        type: 'PAYMENT',
        plan: tierUpper,
        amountPhp: this.getPlanPricePhp(tierUpper) || 299,
        status: 'SUCCEEDED',
        createdAt: startIso,
      });
    }

    const customerRefunds = this.refundRecords.filter((r) => r.customerId === customer.id);
    for (const r of customerRefunds) {
      const refId = r.paymongoRefundId || r.id;
      const alreadyHasRefund = items.some(
        (t) => t.type === 'REFUND' && (t.referenceId === refId || t.id === `tx_ref_${r.id}`),
      );
      if (!alreadyHasRefund) {
        items.push({
          id: `tx_ref_${r.id}`,
          customerId: customer.id,
          type: 'REFUND',
          plan: r.plan,
          amountPhp: r.amountPhp,
          paidAmountPhp: r.paidAmountPhp,
          retainedFeePhp: r.retainedFeePhp,
          status: r.status,
          referenceId: refId,
          notes: r.adminNote || r.notes,
          createdAt: r.processedAt || r.requestedAt,
        });
      }
    }

    return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  private getPlanPricePhp(tier?: string | null): number {
    const normalized = (tier || '').toUpperCase();
    if (normalized === SubscriptionPlanType.YEARLY) return 2388;
    if (normalized === SubscriptionPlanType.MONTHLY) return 299;
    return 0;
  }

  private isPendingRefundStatus(status?: string | null): boolean {
    const normalized = String(status || '').toUpperCase();
    return normalized === 'REQUESTED' || normalized === 'PENDING';
  }

  private getDeduplicatedRefundRecords(): RefundRecord[] {
    this.loadPersistence();
    const seen = new Set<string>();
    const result: RefundRecord[] = [];
    for (const rec of this.refundRecords) {
      const dedupeKey = rec.paymongoRefundId
        ? `pm_ref_${rec.paymongoRefundId}`
        : rec.paymongoPaymentId
          ? `pm_pay_${rec.customerId}_${rec.paymongoPaymentId}`
          : `cust_${rec.customerId}_${rec.status === 'DECLINED' ? rec.id : 'latest'}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      result.push(rec);
    }
    return result;
  }

  private getLatestCustomerRefund(customerId: number): RefundRecord | null {
    return this.getDeduplicatedRefundRecords().find((r) => r.customerId === customerId) || null;
  }

  private getLatestCustomerCancellation(customerId: number): CancellationRecord | null {
    this.loadPersistence();
    return this.cancellationRecords.find((c) => c.customerId === customerId) || null;
  }

  getAvailablePlans(): { plans: PlanDefinition[]; allBenefits: string[] } {
    return {
      plans: SUBSCRIPTION_PLANS,
      allBenefits: ALL_BENEFITS,
    };
  }

  async getCustomerSubscription(userId: number) {
    this.loadPersistence();
    let customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    let tier = (customer as any).subscriptionTier || 'FREE_TRIAL';
    let status = (customer as any).subscriptionStatus || 'TRIALING';

    // If on Free Trial or Expired (and not explicitly Cancelled or Refunded), dynamically check for any recent successful PayMongo payment
    if (status !== 'CANCELLED' && status !== 'REFUNDED' && (tier === 'FREE_TRIAL' || status === 'EXPIRED')) {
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
      } catch { }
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

    if (status === 'REFUNDED' || tier === 'NONE') {
      status = status === 'REFUNDED' ? 'REFUNDED' : status === 'CANCELLED' ? 'CANCELLED' : 'EXPIRED';
      hasFullAccess = false;
      daysRemaining = 0;
    } else if (tier === 'FREE_TRIAL') {
      if (status === 'CANCELLED') {
        hasFullAccess = false;
        daysRemaining = 0;
      } else if (now <= trialEnd) {
        status = 'TRIALING';
        hasFullAccess = true;
        daysRemaining = Math.max(0, Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
      } else {
        status = 'EXPIRED';
        hasFullAccess = false;
        daysRemaining = 0;
      }
    } else if (tier === 'MONTHLY' || tier === 'YEARLY') {
      if (subEnd && now < subEnd) {
        status = status === 'CANCELLED' ? 'CANCELLED' : 'ACTIVE';
        hasFullAccess = true;
        daysRemaining = Math.max(0, Math.ceil((subEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
      } else if (subEnd && now >= subEnd) {
        status = status === 'CANCELLED' ? 'CANCELLED' : 'EXPIRED';
        hasFullAccess = false;
        daysRemaining = 0;
      } else {
        status = status === 'CANCELLED' ? 'CANCELLED' : 'ACTIVE';
        hasFullAccess = status !== 'CANCELLED';
        daysRemaining = status === 'CANCELLED' ? 0 : (tier === 'YEARLY' ? 365 : 30);
      }
    }

    const latestRefund = this.getLatestCustomerRefund(customer.id);
    const latestCancellation = this.getLatestCustomerCancellation(customer.id);
    const lastPayment = this.customerLastPaymentMap.get(customer.id) || null;
    const isPaidTier = tier === 'MONTHLY' || tier === 'YEARLY';
    const cancelledPaidPlan =
      latestCancellation?.previousTier === 'MONTHLY' || latestCancellation?.previousTier === 'YEARLY';
    const hasPaidSource =
      isPaidTier ||
      cancelledPaidPlan ||
      Boolean(lastPayment && !this.refundedPaymentIds.has(lastPayment.paymentId));
    const hasPendingRefund = this.isPendingRefundStatus(latestRefund?.status);
    const paymentDate = this.getPaymentDate(customer, lastPayment);
    const refundWindow = this.resolveRefundWindow(paymentDate);
    const refundEligible =
      status !== 'REFUNDED' &&
      !hasPendingRefund &&
      hasPaidSource &&
      refundWindow.withinRefundWindow;
    const paidPlan = isPaidTier
      ? tier
      : cancelledPaidPlan
        ? latestCancellation?.previousTier
        : lastPayment?.plan;
    const paidPricePhp = lastPayment?.amountPhp || this.getPlanPricePhp(paidPlan) || 0;
    const refundBreakdown = paidPricePhp > 0 ? this.calculateRefundBreakdown(paidPricePhp) : null;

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
      latestRefund,
      latestCancellation,
      refundEligible,
      refundDeadline: refundWindow.refundDeadline ? refundWindow.refundDeadline.toISOString() : null,
      refundWindowExpired: hasPaidSource && !refundWindow.withinRefundWindow,
      refundWindowHours: REFUND_WINDOW_HOURS,
      refundPercentage: REFUND_PERCENTAGE,
      retainedPercentage: REFUND_RETENTION_PERCENTAGE,
      refundableAmountPhp: refundBreakdown?.refundAmountPhp ?? 0,
      retainedFeePhp: refundBreakdown?.retainedFeePhp ?? 0,
      lastPaymentId: lastPayment?.paymentId || null,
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
    const currentStatusUpper = String(
      currentSub.subscriptionStatus || (customer as any).subscriptionStatus || ''
    ).toUpperCase();
    const currentTierUpper = String(
      currentSub.subscriptionTier || (customer as any).subscriptionTier || ''
    ).toUpperCase();

    const currentEnd = currentSub.subscriptionEndDate
      ? new Date(currentSub.subscriptionEndDate)
      : (customer as any).subscriptionEndDate
        ? new Date((customer as any).subscriptionEndDate)
        : null;

    const hasActivePaidSubscription =
      currentStatusUpper === 'ACTIVE' &&
      (currentTierUpper === SubscriptionPlanType.MONTHLY || currentTierUpper === SubscriptionPlanType.YEARLY) &&
      Boolean(currentEnd && currentEnd > now);

    // Idempotency guard: if the same paid plan is already active with a full period remaining
    // (e.g. duplicate callback from subscribe + session verify + webhook + sync), do NOT stack extra days.
    if (hasActivePaidSubscription && currentTierUpper === plan && currentEnd) {
      const remainingDaysExact = (currentEnd.getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
      if (remainingDaysExact >= durationDays - 1) {
        return {
          message: `Your ${plan === SubscriptionPlanType.YEARLY ? 'Pro Yearly' : 'Pro Monthly'} plan is already active.`,
          subscription: currentSub,
        };
      }
    }

    // Only stack remaining days when actively upgrading from MONTHLY -> YEARLY or legitimately renewing
    // a nearly-expired active subscription. Refunded/cancelled/expired/trial accounts always start fresh from now.
    let baseDate = now;
    if (hasActivePaidSubscription && currentEnd) {
      baseDate = currentEnd;
    }
    const subEnd = new Date(baseDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

    // Keep original subscriptionStartDate only when extending an already-active paid plan
    const subStart = hasActivePaidSubscription && (customer as any).subscriptionStartDate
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

  async cancelSubscription(userId: number, dto: CancelSubscriptionDto = {}) {
    this.loadPersistence();
    const customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    const currentStatus = ((customer as any).subscriptionStatus || '').toUpperCase();
    const currentTier = ((customer as any).subscriptionTier || 'FREE_TRIAL').toUpperCase();

    if (currentStatus === 'REFUNDED') {
      throw new BadRequestException('Refunded subscriptions cannot be cancelled.');
    }

    const cancelImmediately = dto.cancelImmediately ?? true;

    if (currentStatus === 'CANCELLED' && (!cancelImmediately || currentTier === 'NONE')) {
      throw new BadRequestException('Your subscription renewal is already cancelled.');
    }

    const now = new Date();
    const effectiveImmediate = cancelImmediately || currentTier === 'FREE_TRIAL';
    const immediateEnd = new Date(now.getTime() - 1000);
    const updateData: any = {
      subscriptionStatus: 'CANCELLED',
      isSubscribed: false,
    };

    if (effectiveImmediate) {
      updateData.subscriptionTier = 'NONE';
      if (currentTier === 'FREE_TRIAL') {
        updateData.trialEndDate = immediateEnd;
      } else {
        updateData.subscriptionEndDate = immediateEnd;
      }
    }

    try {
      await this.prisma.customers.update({
        where: { id: customer.id },
        data: updateData,
      });
    } catch (err: any) {
      this.logger.warn(`Prisma update fallback for cancelSubscription: ${err.message}`);
      await this.prisma.$executeRawUnsafe(
        effectiveImmediate
          ? `UPDATE "customers" SET "subscriptionTier" = 'NONE', "subscriptionStatus" = 'CANCELLED', "isSubscribed" = false, "subscriptionEndDate" = NOW() - INTERVAL '1 second' WHERE "id" = $1;`
          : `UPDATE "customers" SET "subscriptionStatus" = 'CANCELLED', "isSubscribed" = false WHERE "id" = $1;`,
        customer.id,
      );
    }

    const accessUntil = effectiveImmediate
      ? now.toISOString()
      : (customer as any).subscriptionEndDate
        ? new Date((customer as any).subscriptionEndDate).toISOString()
        : null;

    const record: CancellationRecord = {
      id: `can_${Date.now()}_${customer.id}`,
      customerId: customer.id,
      userId,
      previousTier: currentTier,
      reason: dto.reason?.trim() || 'Cancelled by customer',
      cancelImmediately: effectiveImmediate,
      accessUntil,
      cancelledAt: now.toISOString(),
    };

    this.cancellationRecords.unshift(record);
    this.savePersistence();

    const message = effectiveImmediate
      ? 'Your subscription has been cancelled and removed immediately.'
      : 'Your subscription renewal has been cancelled. You retain full access until the end of your billing cycle.';

    return {
      message,
      cancellation: record,
      subscription: await this.getCustomerSubscription(userId),
    };
  }

  private async findLatestPaymongoPaymentForCustomer(
    customer: any,
    preferredPaymentId?: string,
    includeRefunded = false,
    failOnAuthError = false,
  ): Promise<any | null> {
    this.loadPersistence();
    const secretKey = this.getPaymongoSecretKey();
    if (!secretKey) return null;

    try {
      const authHeader = `Basic ${Buffer.from(secretKey + ':').toString('base64')}`;

      if (preferredPaymentId) {
        try {
          const singleRes = await axios.get(`https://api.paymongo.com/v1/payments/${preferredPaymentId}`, {
            headers: { Authorization: authHeader },
            timeout: 10000,
          });
          const p = singleRes.data?.data;
          if (p) {
            const amount = p.attributes?.amount || 0;
            const amountRefunded = p.attributes?.amount_refunded || 0;
            const alreadyRefunded =
              p.attributes?.status === 'refunded' ||
              amountRefunded >= amount ||
              this.refundedPaymentIds.has(p.id);
            if (includeRefunded || !alreadyRefunded) {
              return p;
            }
          }
        } catch (singleErr: any) {
          if (failOnAuthError && (singleErr?.response?.status === 401 || singleErr?.response?.status === 403)) {
            throw singleErr;
          }
        }
      }

      const res = await axios.get('https://api.paymongo.com/v1/payments?limit=50', {
        headers: { Authorization: authHeader },
        timeout: 10000,
      });

      const payments = res.data?.data || [];
      const userEmail = (customer.User?.email || '').toLowerCase().trim();
      const customerName = `${customer.firstName || ''} ${customer.lastName || ''}`.toLowerCase().trim();
      const userIdStr = String(customer.userid || '');
      const customerIdStr = String(customer.id || '');

      return (
        payments.find((p: any) => {
          if (p.attributes?.status !== 'paid') return false;

          const amount = p.attributes?.amount || 0;
          const amountRefunded = p.attributes?.amount_refunded || 0;
          const isRefunded = amountRefunded >= amount || this.refundedPaymentIds.has(p.id);
          if (!includeRefunded && isRefunded) return false;

          const billingEmail = (p.attributes?.billing?.email || '').toLowerCase().trim();
          const billingName = (p.attributes?.billing?.name || '').toLowerCase().trim();
          const metaUserId = String(p.attributes?.metadata?.userId || '');
          const metaCustomerId = String(p.attributes?.metadata?.customerId || '');

          if (metaUserId && metaUserId === userIdStr) return true;
          if (metaCustomerId && metaCustomerId === customerIdStr) return true;
          if (userEmail && billingEmail && userEmail === billingEmail) return true;
          if (
            customerName &&
            billingName &&
            (customerName === billingName || billingName.includes(customerName) || customerName.includes(billingName))
          ) {
            return true;
          }

          return false;
        }) || null
      );
    } catch (err: any) {
      if (failOnAuthError && (err?.response?.status === 401 || err?.response?.status === 403)) {
        throw new BadRequestException(
          'PayMongo API key authentication failed. Please check PAYMONGO_SECRET_KEY on the server.',
        );
      }
      this.logger.warn(`Failed to query PayMongo payments for customer ${customer?.id}: ${err?.message || err}`);
      return null;
    }
  }

  private async executePaymongoRefund(
    paymentId: string,
    amountCentavos: number,
    reason: PaymongoRefundReason,
    notes: string,
  ): Promise<{ refundId: string; status: string; amountPhp: number; alreadyRefunded?: boolean }> {
    const secretKey = this.getPaymongoSecretKey();
    if (!secretKey) {
      throw new BadRequestException('PAYMONGO_SECRET_KEY is not configured on the server.');
    }

    const authHeader = `Basic ${Buffer.from(secretKey + ':').toString('base64')}`;

    try {
      const response = await axios.post(
        'https://api.paymongo.com/v1/refunds',
        {
          data: {
            attributes: {
              amount: amountCentavos,
              payment_id: paymentId,
              reason,
              notes: notes.slice(0, 255),
            },
          },
        },
        {
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/json',
          },
          timeout: 20000,
        },
      );

      const refundData = response.data?.data;
      return {
        refundId: refundData?.id || `ref_pm_${Date.now()}`,
        status: refundData?.attributes?.status || 'succeeded',
        amountPhp: Math.round((refundData?.attributes?.amount ?? amountCentavos) / 100),
      };
    } catch (err: any) {
      const detail = err.response?.data?.errors?.[0]?.detail || err.message || 'PayMongo refund failed';
      if (String(detail).toLowerCase().includes('already been fully refunded')) {
        return {
          refundId: `ref_already_${Date.now()}`,
          status: 'already_refunded',
          amountPhp: Math.round(amountCentavos / 100),
          alreadyRefunded: true,
        };
      }
      throw new BadRequestException(`PayMongo Refund Error: ${detail}`);
    }
  }

  private calculateRefundBreakdown(paidAmountPhp: number): {
    paidAmountPhp: number;
    refundAmountPhp: number;
    retainedFeePhp: number;
  } {
    const normalizedPaid = Math.max(1, Math.round(paidAmountPhp));
    const refundAmountPhp = Math.max(1, Math.round(normalizedPaid * (REFUND_PERCENTAGE / 100)));
    const retainedFeePhp = Math.max(0, normalizedPaid - refundAmountPhp);
    return { paidAmountPhp: normalizedPaid, refundAmountPhp, retainedFeePhp };
  }

  private getPaymentDate(
    customer: any,
    lastPayment?: LastPaymentRecord | null,
    livePayment?: any,
  ): Date | null {
    const livePaidAt = livePayment?.attributes?.paid_at ?? livePayment?.attributes?.created_at;
    if (typeof livePaidAt === 'number' && livePaidAt > 0) {
      return new Date(livePaidAt * 1000);
    }
    if (lastPayment?.paidAt) {
      const parsed = new Date(lastPayment.paidAt);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    if (customer?.subscriptionStartDate) {
      const parsed = new Date(customer.subscriptionStartDate);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return null;
  }

  private resolveRefundWindow(paymentDate: Date | null, now: Date = new Date()): {
    paidAt: Date | null;
    refundDeadline: Date | null;
    withinRefundWindow: boolean;
  } {
    if (!paymentDate || Number.isNaN(paymentDate.getTime())) {
      return { paidAt: null, refundDeadline: null, withinRefundWindow: false };
    }
    const refundDeadline = new Date(paymentDate.getTime() + REFUND_WINDOW_MS);
    return {
      paidAt: paymentDate,
      refundDeadline,
      withinRefundWindow: now.getTime() <= refundDeadline.getTime(),
    };
  }

  async requestRefund(userId: number, dto: RequestRefundDto = {}) {
    this.loadPersistence();
    const customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
      include: { User: { select: { email: true } } },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    const currentStatus = ((customer as any).subscriptionStatus || '').toUpperCase();
    const currentTier = ((customer as any).subscriptionTier || 'FREE_TRIAL').toUpperCase();
    const existingPending = this.refundRecords.find(
      (r) =>
        r.customerId === customer.id &&
        (this.isPendingRefundStatus(r.status) || r.status === 'APPROVED' || r.status === 'PROCESSING'),
    );

    if (existingPending) {
      throw new BadRequestException('You already have a refund request pending admin review.');
    }

    if (currentStatus === 'REFUNDED') {
      throw new BadRequestException('Your latest subscription payment has already been refunded.');
    }

    const latestCancellation = this.getLatestCustomerCancellation(customer.id);
    const lastPayment = this.customerLastPaymentMap.get(customer.id);
    const livePayment = await this.findLatestPaymongoPaymentForCustomer(
      customer,
      lastPayment?.paymentId,
    );

    const hasPaidTier = currentTier === 'MONTHLY' || currentTier === 'YEARLY';
    const cancelledPaidTier =
      latestCancellation?.previousTier === 'MONTHLY' || latestCancellation?.previousTier === 'YEARLY'
        ? latestCancellation.previousTier
        : null;
    const resolvedPaidPlan = hasPaidTier ? currentTier : cancelledPaidTier || lastPayment?.plan;

    if (!resolvedPaidPlan && !livePayment && (!lastPayment || this.refundedPaymentIds.has(lastPayment.paymentId))) {
      throw new BadRequestException('Refund requests are only available for paid FitSense Pro subscriptions.');
    }

    const paymentDate = this.getPaymentDate(customer, lastPayment, livePayment);
    const refundWindow = this.resolveRefundWindow(paymentDate);
    if (!refundWindow.withinRefundWindow) {
      throw new BadRequestException(
        `Refund requests are only allowed within ${REFUND_WINDOW_LABEL.replace('-', ' ')}s of purchase. The ${REFUND_WINDOW_LABEL} refund window for this subscription has expired.`,
      );
    }

    const paidAmountPhp = livePayment?.attributes?.amount
      ? Math.round((livePayment.attributes.amount - (livePayment.attributes.amount_refunded || 0)) / 100)
      : lastPayment?.amountPhp || this.getPlanPricePhp(resolvedPaidPlan) || 299;
    const { refundAmountPhp, retainedFeePhp } = this.calculateRefundBreakdown(paidAmountPhp);

    const record: RefundRecord = {
      id: `ref_req_${Date.now()}_${customer.id}`,
      customerId: customer.id,
      userId,
      customerName: `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || 'FitSense Customer',
      customerEmail: customer.User?.email || '-',
      plan: resolvedPaidPlan || 'MONTHLY',
      amountPhp: refundAmountPhp,
      paidAmountPhp,
      retainedFeePhp,
      reason: dto.reason || 'requested_by_customer',
      notes: dto.notes?.trim() || undefined,
      status: 'REQUESTED',
      paymongoPaymentId: livePayment?.id || lastPayment?.paymentId,
      requestedAt: new Date().toISOString(),
    };

    // Merge any previous failed attempt for the same customer so one row tracks the lifecycle
    this.refundRecords = this.refundRecords.filter(
      (r) => !(r.customerId === customer.id && r.status === 'FAILED'),
    );
    this.refundRecords.unshift(record);
    this.savePersistence();

    return {
      message: `Refund request submitted for ₱${refundAmountPhp.toLocaleString('en-PH')} (${REFUND_PERCENTAGE}% of ₱${paidAmountPhp.toLocaleString('en-PH')}; ${REFUND_RETENTION_PERCENTAGE}% platform fee retained). An admin will review and process it back to your original payment method.`,
      refundRequest: record,
      subscription: await this.getCustomerSubscription(userId),
    };
  }

  async withdrawRefundRequest(userId: number, refundId?: string) {
    this.loadPersistence();
    const customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    const idx = this.refundRecords.findIndex(
      (r) =>
        r.customerId === customer.id &&
        this.isPendingRefundStatus(r.status) &&
        (!refundId || r.id === refundId),
    );

    if (idx === -1) {
      throw new NotFoundException('No pending refund request found to withdraw.');
    }

    const [removed] = this.refundRecords.splice(idx, 1);
    this.savePersistence();

    return {
      message: 'Pending refund request withdrawn.',
      withdrawnRequest: removed,
      subscription: await this.getCustomerSubscription(userId),
    };
  }

  async processAdminRefund(customerId: number, dto: ProcessRefundDto = {}, existingRefundId?: string) {
    this.loadPersistence();
    const customer = await this.prisma.customers.findUnique({
      where: { id: customerId },
      include: { User: { select: { email: true } } },
    });

    if (!customer) {
      throw new NotFoundException(`Customer with ID ${customerId} not found`);
    }

    const currentStatus = ((customer as any).subscriptionStatus || '').toUpperCase();
    const currentTier = ((customer as any).subscriptionTier || 'FREE_TRIAL').toUpperCase();

    if (currentStatus === 'REFUNDED' && !dto.paymentId) {
      throw new BadRequestException('Customer subscription has already been refunded.');
    }

    const lastPayment = this.customerLastPaymentMap.get(customer.id);
    const activeRecord = existingRefundId
      ? this.refundRecords.find((r) => r.id === existingRefundId)
      : this.refundRecords.find(
        (r) =>
          r.customerId === customer.id &&
          (this.isPendingRefundStatus(r.status) ||
            r.status === 'APPROVED' ||
            r.status === 'PROCESSING' ||
            r.status === 'FAILED'),
      );

    if (!activeRecord) {
      const refundWindow = this.resolveRefundWindow(this.getPaymentDate(customer, lastPayment));
      if (!refundWindow.withinRefundWindow) {
        throw new BadRequestException(
          `Refunds are only allowed within ${REFUND_WINDOW_LABEL.replace('-', ' ')}s of purchase. The ${REFUND_WINDOW_LABEL} refund window for this subscriber has expired.`,
        );
      }
    }

    const reason: PaymongoRefundReason = dto.reason || activeRecord?.reason || 'requested_by_customer';
    const notes =
      dto.notes?.trim() ||
      activeRecord?.notes ||
      `FitSense subscription refund processed for customer #${customer.id}`;
    const preferredPayId = dto.paymentId || activeRecord?.paymongoPaymentId || lastPayment?.paymentId;
    const planLabel =
      currentTier === 'MONTHLY' || currentTier === 'YEARLY'
        ? currentTier
        : activeRecord?.plan || lastPayment?.plan || 'MONTHLY';
    const paidAmountPhp =
      activeRecord?.paidAmountPhp ??
      (this.getPlanPricePhp(planLabel) || lastPayment?.amountPhp || 299);
    const defaultRefundBreakdown = this.calculateRefundBreakdown(paidAmountPhp);
    const initialAmountPhp =
      dto.amountPhp ?? activeRecord?.amountPhp ?? defaultRefundBreakdown.refundAmountPhp;

    const now = new Date();
    let finalRecord: RefundRecord;
    if (activeRecord) {
      activeRecord.status = 'APPROVED';
      activeRecord.approvedAt = activeRecord.approvedAt || now.toISOString();
      activeRecord.amountPhp = initialAmountPhp;
      activeRecord.paidAmountPhp = activeRecord.paidAmountPhp ?? paidAmountPhp;
      activeRecord.retainedFeePhp = Math.max(0, (activeRecord.paidAmountPhp ?? paidAmountPhp) - initialAmountPhp);
      activeRecord.reason = reason;
      activeRecord.notes = notes;
      activeRecord.adminNote = dto.notes?.trim() || undefined;
      activeRecord.failureReason = undefined;
      finalRecord = activeRecord;
    } else {
      finalRecord = {
        id: `ref_${Date.now()}_${customer.id}`,
        customerId: customer.id,
        userId: customer.userid,
        customerName: `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || 'FitSense Customer',
        customerEmail: customer.User?.email || '-',
        plan: planLabel,
        amountPhp: initialAmountPhp,
        paidAmountPhp,
        retainedFeePhp: Math.max(0, paidAmountPhp - initialAmountPhp),
        reason,
        notes,
        status: 'APPROVED',
        paymongoPaymentId: preferredPayId,
        requestedAt: now.toISOString(),
        approvedAt: now.toISOString(),
        adminNote: dto.notes?.trim() || undefined,
      };
      this.refundRecords.unshift(finalRecord);
    }

    // Remove duplicate active/failed rows for the same customer so one row owns this refund
    this.refundRecords = this.refundRecords.filter(
      (r) =>
        r.id === finalRecord.id ||
        !(
          r.customerId === customer.id &&
          (this.isPendingRefundStatus(r.status) ||
            r.status === 'APPROVED' ||
            r.status === 'PROCESSING' ||
            r.status === 'FAILED')
        ),
    );

    finalRecord.status = 'PROCESSING';
    this.savePersistence();

    let paymongoRefundId: string | undefined;
    let gatewayStatus = 'manual';
    let refundedAmountPhp = initialAmountPhp;
    let resolvedPaymentId = preferredPayId;

    try {
      const paymongoPayment = await this.findLatestPaymongoPaymentForCustomer(
        customer,
        preferredPayId,
        false,
        true,
      );
      resolvedPaymentId = paymongoPayment?.id || preferredPayId;

      if (paymongoPayment?.id) {
        const paymentAmountCentavos = paymongoPayment.attributes?.amount || refundedAmountPhp * 100;
        const alreadyRefundedCentavos = paymongoPayment.attributes?.amount_refunded || 0;
        const remainingCentavos = Math.max(0, paymentAmountCentavos - alreadyRefundedCentavos);

        if (remainingCentavos <= 0) {
          gatewayStatus = 'already_refunded';
          refundedAmountPhp = Math.round(paymentAmountCentavos / 100);
          this.refundedPaymentIds.add(paymongoPayment.id);
        } else {
          const targetRefundPhp =
            dto.amountPhp ??
            activeRecord?.amountPhp ??
            this.calculateRefundBreakdown(Math.round(remainingCentavos / 100)).refundAmountPhp;
          const requestedCentavos = Math.min(Math.round(targetRefundPhp * 100), remainingCentavos);
          const pmResult = await this.executePaymongoRefund(
            paymongoPayment.id,
            requestedCentavos,
            reason,
            notes,
          );
          paymongoRefundId = pmResult.refundId;
          gatewayStatus = pmResult.status;
          refundedAmountPhp = pmResult.amountPhp;
          this.refundedPaymentIds.add(paymongoPayment.id);
        }
      } else if (preferredPayId) {
        this.refundedPaymentIds.add(preferredPayId);
      }
    } catch (err: any) {
      const failMsg = err?.message || 'PayMongo refund failed';
      finalRecord.status = 'FAILED';
      finalRecord.gatewayStatus = 'failed';
      finalRecord.failureReason = failMsg;
      finalRecord.paymongoPaymentId = resolvedPaymentId;
      finalRecord.processedAt = new Date().toISOString();
      this.savePersistence();
      throw err;
    }

    const completedAt = new Date();
    try {
      await this.prisma.customers.update({
        where: { id: customer.id },
        data: {
          subscriptionTier: 'NONE',
          subscriptionStatus: 'REFUNDED',
          isSubscribed: false,
          subscriptionStartDate: completedAt,
          subscriptionEndDate: completedAt,
        } as any,
      });
    } catch (err: any) {
      this.logger.warn(`Prisma update fallback for processAdminRefund: ${err.message}`);
      await this.prisma.$executeRawUnsafe(
        `UPDATE "customers" SET "subscriptionTier" = 'NONE', "subscriptionStatus" = 'REFUNDED', "isSubscribed" = false, "subscriptionStartDate" = NOW(), "subscriptionEndDate" = NOW() WHERE "id" = $1;`,
        customer.id,
      );
    }

    this.customerLastPaymentMap.delete(customer.id);

    finalRecord.status = 'REFUNDED';
    finalRecord.amountPhp = refundedAmountPhp;
    finalRecord.paidAmountPhp = finalRecord.paidAmountPhp ?? paidAmountPhp;
    finalRecord.retainedFeePhp = Math.max(0, (finalRecord.paidAmountPhp ?? paidAmountPhp) - refundedAmountPhp);
    finalRecord.reason = reason;
    finalRecord.paymongoPaymentId = resolvedPaymentId;
    finalRecord.paymongoRefundId = paymongoRefundId;
    finalRecord.gatewayStatus = gatewayStatus;
    finalRecord.failureReason = undefined;
    finalRecord.processedAt = completedAt.toISOString();
    finalRecord.adminNote = dto.notes?.trim() || finalRecord.adminNote;

    this.recordTransaction({
      id: `tx_ref_${finalRecord.id}`,
      customerId: customer.id,
      type: 'REFUND',
      plan: finalRecord.plan,
      amountPhp: refundedAmountPhp,
      paidAmountPhp: finalRecord.paidAmountPhp,
      retainedFeePhp: finalRecord.retainedFeePhp,
      status: 'REFUNDED',
      referenceId: paymongoRefundId || finalRecord.id,
      notes: finalRecord.adminNote || finalRecord.notes,
      createdAt: completedAt.toISOString(),
    });

    this.savePersistence();

    return {
      message: paymongoRefundId
        ? `Refund of ₱${refundedAmountPhp.toLocaleString('en-PH')} processed via PayMongo (${paymongoRefundId}).`
        : `Refund of ₱${refundedAmountPhp.toLocaleString('en-PH')} recorded and subscription access revoked.`,
      refund: finalRecord,
      subscription: await this.getCustomerSubscription(customer.userid),
    };
  }

  async resolveRefundRequest(refundId: string, dto: ResolveRefundRequestDto) {
    this.loadPersistence();
    const req = this.refundRecords.find((r) => r.id === refundId);
    if (!req) {
      throw new NotFoundException(`Refund request ${refundId} not found.`);
    }
    if (!this.isPendingRefundStatus(req.status) && req.status !== 'FAILED') {
      throw new BadRequestException(`Refund request has already been ${req.status.toLowerCase()}.`);
    }

    if (dto.action === 'APPROVE') {
      return this.processAdminRefund(
        req.customerId,
        {
          amountPhp: dto.amountPhp ?? req.amountPhp,
          reason: req.reason,
          notes: dto.adminNote?.trim() || req.notes,
          paymentId: req.paymongoPaymentId,
        },
        req.id,
      );
    }

    req.status = 'DECLINED';
    req.processedAt = new Date().toISOString();
    req.adminNote = dto.adminNote?.trim() || 'Declined by administrator';
    this.savePersistence();

    return {
      message: 'Refund request declined.',
      refund: req,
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
    // Remove enclosing quotes, whitespace, or accidental trailing backslashes from .env values
    raw = raw.replace(/^["'\\\s]+|["'\\\s]+$/g, '').trim();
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

          // Active Plan Protection: Allow MONTHLY -> YEARLY upgrade (stacking remaining days),
          // but block YEARLY -> MONTHLY downgrade and same-plan duplicate purchases.
          if (
            currentSub.subscriptionStatus === 'ACTIVE' &&
            (currentSub.subscriptionTier === SubscriptionPlanType.MONTHLY ||
              currentSub.subscriptionTier === SubscriptionPlanType.YEARLY) &&
            currentSub.daysRemaining > 0
          ) {
            if (
              currentSub.subscriptionTier === SubscriptionPlanType.YEARLY &&
              dto.plan === SubscriptionPlanType.MONTHLY
            ) {
              throw new BadRequestException(
                `You already have an active FitSense Pro Yearly subscription (${currentSub.daysRemaining || 0} days remaining). You cannot downgrade to Monthly until your annual plan expires.`
              );
            }
            if (currentSub.subscriptionTier === dto.plan) {
              const activeLabel = currentSub.subscriptionTier === SubscriptionPlanType.YEARLY ? 'Yearly' : 'Monthly';
              throw new BadRequestException(
                `You already have an active FitSense Pro ${activeLabel} subscription (${currentSub.daysRemaining || 0} days remaining). You cannot subscribe to the same plan again until it expires.`
              );
            }
          }

          this.logger.log(
            `Customer ${userId} creating PayMongo checkout session for ${dto.plan} (Current: ${currentSub.subscriptionTier}, Status: ${currentSub.subscriptionStatus})`
          );
        }
      } catch (err: any) {
        if (err instanceof BadRequestException) {
          throw err;
        }
        this.logger.warn(`Could not lookup customer ${userId} for checkout: ${err.message}`);
      }
    }

    const isYearly = dto.plan === SubscriptionPlanType.YEARLY;
    const pricePhp = isYearly ? 2388 : 299;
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
      const paidPayment = payments.find(
        (p: any) =>
          p.attributes?.status === 'paid' &&
          (p.attributes?.amount_refunded || 0) < (p.attributes?.amount || 1) &&
          !this.refundedPaymentIds.has(p.id),
      );
      const isPaid = Boolean(paidPayment) || attributes?.status === 'paid';

      if (isPaid && metadata.userId) {
        this.loadPersistence();
        const userId = Number(metadata.userId);
        const plan = metadata.plan as SubscriptionPlanType;
        const paymentKey = paidPayment?.id || sessionId;
        const alreadyProcessed =
          this.processedPaymentIds.has(sessionId) ||
          (paidPayment?.id ? this.processedPaymentIds.has(paidPayment.id) : false);

        if (paidPayment?.id) {
          const customer = await this.prisma.customers.findFirst({ where: { userid: userId } });
          if (customer) {
            const amountPhp = Math.round((paidPayment.attributes?.amount || this.getPlanPricePhp(plan) * 100) / 100);
            const paidAt = new Date().toISOString();
            this.customerLastPaymentMap.set(customer.id, {
              paymentId: paidPayment.id,
              plan,
              amountPhp,
              paidAt,
            });
            this.recordTransaction({
              id: `tx_pay_${customer.id}_${paidPayment.id}`,
              customerId: customer.id,
              type: 'PAYMENT',
              plan,
              amountPhp,
              status: 'SUCCEEDED',
              referenceId: paidPayment.id,
              createdAt: paidAt,
            });
          }
        }

        if (!alreadyProcessed) {
          this.processedPaymentIds.add(sessionId);
          if (paymentKey) this.processedPaymentIds.add(paymentKey);
          this.savePersistence();
          await this.subscribe(userId, { plan });
        } else {
          this.savePersistence();
        }
      }

      return {
        sessionId,
        paymentId: paidPayment?.id || payments[0]?.id || null,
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
      this.loadPersistence();
      const customer = await this.prisma.customers.findFirst({
        where: { userid: userId },
        include: { User: true },
      });
      if (!customer) return false;

      const currentStatus = ((customer as any).subscriptionStatus || '').toUpperCase();
      if (currentStatus === 'CANCELLED' || currentStatus === 'REFUNDED') {
        return false;
      }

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

      const latestRefund = this.getLatestCustomerRefund(customer.id);
      const latestRefundMs =
        latestRefund && latestRefund.status === 'REFUNDED'
          ? new Date(latestRefund.processedAt || latestRefund.requestedAt).getTime()
          : 0;

      const matchingPayment = payments.find((p: any) => {
        if (p.attributes?.status !== 'paid') return false;

        // Never re-activate payments that have been refunded or already processed
        const amount = p.attributes?.amount || 0;
        const amountRefunded = p.attributes?.amount_refunded || 0;
        if (
          amountRefunded >= amount ||
          this.refundedPaymentIds.has(p.id) ||
          this.processedPaymentIds.has(p.id)
        ) {
          return false;
        }

        // Ignore historical payments made at or before the latest completed refund
        const paidAtSec = p.attributes?.paid_at || p.attributes?.created_at || 0;
        if (latestRefundMs > 0 && paidAtSec > 0 && paidAtSec * 1000 <= latestRefundMs) {
          return false;
        }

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

        const syncedAmountPhp = Math.round(amount / 100) || this.getPlanPricePhp(plan);
        this.customerLastPaymentMap.set(customer.id, {
          paymentId: matchingPayment.id,
          plan,
          amountPhp: syncedAmountPhp,
          paidAt: paidDate.toISOString(),
        });
        this.recordTransaction({
          id: `tx_pay_${customer.id}_${matchingPayment.id}`,
          customerId: customer.id,
          type: 'PAYMENT',
          plan,
          amountPhp: syncedAmountPhp,
          status: 'SUCCEEDED',
          referenceId: matchingPayment.id,
          createdAt: paidDate.toISOString(),
        });
        this.savePersistence();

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

        // Only stack remaining days when upgrading MONTHLY -> YEARLY or renewing an active paid plan;
        // never stack on top of an already-full period for the same tier.
        const currentTierUpper = String((customer as any).subscriptionTier || '').toUpperCase();
        const isActivePaid =
          isActive &&
          (currentTierUpper === SubscriptionPlanType.MONTHLY || currentTierUpper === SubscriptionPlanType.YEARLY) &&
          Boolean(currentEnd && currentEnd > paidDate);

        if (isActivePaid && currentTierUpper === plan && currentEnd) {
          const remainingDaysExact = (currentEnd.getTime() - paidDate.getTime()) / (24 * 60 * 60 * 1000);
          if (remainingDaysExact >= durationDays - 1) {
            this.processedPaymentIds.add(matchingPayment.id);
            this.savePersistence();
            return false;
          }
        }

        let baseDate = paidDate;
        if (isActivePaid && currentEnd) {
          baseDate = currentEnd;
        }
        const expectedEnd = new Date(baseDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

        if (!currentEnd || currentEnd < paidDate || !isActive || currentTierUpper !== plan) {
          const startDate = (customer as any).subscriptionStartDate && isActivePaid ? (customer as any).subscriptionStartDate : paidDate;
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
          this.processedPaymentIds.add(matchingPayment.id);
          this.savePersistence();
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
      const payments = eventData?.attributes?.payments || [];
      const paidPayment = payments[0];

      if (userId && paidPayment?.id) {
        const customer = await this.prisma.customers.findFirst({ where: { userid: userId } });
        if (customer) {
          this.loadPersistence();
          const webhookAmountPhp = Math.round((paidPayment.attributes?.amount || this.getPlanPricePhp(plan) * 100) / 100);
          const webhookPaidAt = new Date().toISOString();
          this.customerLastPaymentMap.set(customer.id, {
            paymentId: paidPayment.id,
            plan: plan || SubscriptionPlanType.MONTHLY,
            amountPhp: webhookAmountPhp,
            paidAt: webhookPaidAt,
          });
          this.recordTransaction({
            id: `tx_pay_${customer.id}_${paidPayment.id}`,
            customerId: customer.id,
            type: 'PAYMENT',
            plan: plan || SubscriptionPlanType.MONTHLY,
            amountPhp: webhookAmountPhp,
            status: 'SUCCEEDED',
            referenceId: paidPayment.id,
            createdAt: webhookPaidAt,
          });
          this.savePersistence();
        }
      }

      if (userId && (plan === SubscriptionPlanType.MONTHLY || plan === SubscriptionPlanType.YEARLY)) {
        this.loadPersistence();
        const sessionId = eventData?.id;
        const alreadyProcessed =
          (paidPayment?.id ? this.processedPaymentIds.has(paidPayment.id) : false) ||
          (sessionId ? this.processedPaymentIds.has(sessionId) : false);
        if (!alreadyProcessed) {
          if (paidPayment?.id) this.processedPaymentIds.add(paidPayment.id);
          if (sessionId) this.processedPaymentIds.add(sessionId);
          this.savePersistence();
          await this.subscribe(userId, { plan });
        }
      }
    }

    return { received: true, event: eventType };
  }

  async updateCustomerSubscriptionByAdmin(customerId: number, dto: UpdateSubscriptionStatusDto) {
    this.loadPersistence();
    const requestedStatus = String(dto.subscriptionStatus || '').toUpperCase();
    const requestedTier = String(dto.subscriptionTier || '').toUpperCase();
    if (requestedStatus === 'CANCELLED' || requestedTier === 'NONE') {
      throw new ForbiddenException(
        'Administrators cannot cancel customer subscriptions. Only customers may cancel their own plan; admins may process refunds.',
      );
    }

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
      if (dto.subscriptionStatus === 'REFUNDED' || dto.subscriptionStatus === 'EXPIRED') {
        updateData.isSubscribed = false;
      }
      if (dto.subscriptionStatus === 'REFUNDED') {
        updateData.subscriptionEndDate = now;
      }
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
    this.loadPersistence();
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
    let cancelledCount = 0;
    let refundedCount = 0;

    const list = customers.map((c: any) => {
      const tier = c.subscriptionTier || 'FREE_TRIAL';
      let status = (c.subscriptionStatus || 'TRIALING').toUpperCase();
      const trialEnd = c.trialEndDate
        ? new Date(c.trialEndDate)
        : new Date(new Date(c.trialStartDate || c.createdAt).getTime() + 14 * 24 * 60 * 60 * 1000);
      const subEnd = c.subscriptionEndDate ? new Date(c.subscriptionEndDate) : null;

      let hasFullAccess = false;
      let daysRemaining = 0;

      if (status === 'REFUNDED' || tier === 'NONE') {
        status = status === 'REFUNDED' ? 'REFUNDED' : status === 'CANCELLED' ? 'CANCELLED' : 'EXPIRED';
        hasFullAccess = false;
        daysRemaining = 0;
        if (status === 'REFUNDED') {
          refundedCount++;
        } else if (status === 'CANCELLED') {
          cancelledCount++;
        } else {
          expiredUsers++;
        }
      } else if (tier === 'FREE_TRIAL') {
        if (status === 'CANCELLED') {
          hasFullAccess = false;
          daysRemaining = 0;
          cancelledCount++;
        } else if (now <= trialEnd) {
          status = 'TRIALING';
          hasFullAccess = true;
          activeTrials++;
          daysRemaining = Math.max(0, Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
        } else {
          status = 'EXPIRED';
          expiredUsers++;
        }
      } else if (tier === 'MONTHLY' || tier === 'YEARLY') {
        const isCancelled = status === 'CANCELLED';
        if (subEnd && now <= subEnd) {
          hasFullAccess = true;
          daysRemaining = Math.max(0, Math.ceil((subEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
          if (isCancelled) {
            cancelledCount++;
          } else {
            if (tier === 'MONTHLY') monthlySubscribers++;
            else yearlySubscribers++;
            totalSubscribers++;
          }
        } else if (!subEnd && !isCancelled) {
          hasFullAccess = true;
          daysRemaining = tier === 'YEARLY' ? 365 : 30;
          if (tier === 'MONTHLY') monthlySubscribers++;
          else yearlySubscribers++;
          totalSubscribers++;
        } else {
          status = isCancelled ? 'CANCELLED' : 'EXPIRED';
          if (isCancelled) cancelledCount++;
          else expiredUsers++;
        }
      }

      const latestRefund = this.getLatestCustomerRefund(c.id);
      const latestCancellation = this.getLatestCustomerCancellation(c.id);
      const lastPayment = this.customerLastPaymentMap.get(c.id) || null;
      const isPaidTier = tier === 'MONTHLY' || tier === 'YEARLY';
      const cancelledPaidPlan =
        latestCancellation?.previousTier === 'MONTHLY' || latestCancellation?.previousTier === 'YEARLY';
      const hasPaidSource =
        isPaidTier ||
        cancelledPaidPlan ||
        Boolean(lastPayment && !this.refundedPaymentIds.has(lastPayment.paymentId));
      const refundWindow = this.resolveRefundWindow(this.getPaymentDate(c, lastPayment));
      const refundEligible =
        status !== 'REFUNDED' &&
        hasPaidSource &&
        refundWindow.withinRefundWindow;

      return {
        id: c.id,
        userId: c.userid,
        name: `${c.firstName} ${c.lastName}`.trim(),
        email: c.User?.email ?? '-',
        subscriptionTier: tier,
        subscriptionStatus: status,
        hasFullAccess,
        daysRemaining,
        trialEndDate: trialEnd.toISOString(),
        subscriptionStartDate: (c as any).subscriptionStartDate ? new Date((c as any).subscriptionStartDate).toISOString() : null,
        subscriptionEndDate: subEnd ? subEnd.toISOString() : null,
        registered: c.User?.createdAt ? c.User.createdAt.toISOString().split('T')[0] : '-',
        latestRefund,
        latestCancellation,
        refundEligible,
        refundDeadline: refundWindow.refundDeadline ? refundWindow.refundDeadline.toISOString() : null,
        lastPaymentId: lastPayment?.paymentId || null,
        transactions: this.getCustomerTransactions(c, lastPayment),
      };
    });

    const deduplicatedRefunds = this.getDeduplicatedRefundRecords();
    const mrr = monthlySubscribers * 299 + (yearlySubscribers * 2388) / 12;
    const pendingRefundsCount = deduplicatedRefunds.filter((r) => this.isPendingRefundStatus(r.status)).length;
    const refundedItems = deduplicatedRefunds.filter((r) => r.status === 'REFUNDED');
    const totalRefundedPhp = refundedItems.reduce((acc, r) => acc + (r.amountPhp || 0), 0);

    const refundedOriginalCollectionsPhp = refundedItems.reduce((acc, r) => {
      const paidPhp =
        Number((r as any).paidAmountPhp || 0) ||
        (String(r.plan || '').toUpperCase() === 'YEARLY' ? 2388 : 299);
      return acc + paidPhp;
    }, 0);
    const totalRetainedFeesPhp = Math.max(0, refundedOriginalCollectionsPhp - totalRefundedPhp);
    const activeGrossPhp = monthlySubscribers * 299 + yearlySubscribers * 2388;
    const grossRevenuePhp = activeGrossPhp + refundedOriginalCollectionsPhp;
    const netProfitPhp = Math.max(0, grossRevenuePhp - totalRefundedPhp);

    return {
      totalCustomers: customers.length,
      totalPaidSubscribers: totalSubscribers,
      activeTrials,
      monthlySubscribers,
      yearlySubscribers,
      expiredUsers,
      cancelledCount,
      refundedCount,
      pendingRefundsCount,
      grossRevenuePhp,
      totalRefundedPhp,
      netProfitPhp,
      totalRetainedFeesPhp,
      estimatedMrr: Math.round(mrr * 100) / 100,
      subscribers: list,
      refundRequests: deduplicatedRefunds,
      cancellations: this.cancellationRecords,
    };
  }
}

