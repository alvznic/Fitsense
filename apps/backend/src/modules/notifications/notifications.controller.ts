import {
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from '../../database/prisma.service';

export interface BackendUserNotification {
  id: string;
  category:
    | 'workout_plan'
    | 'performance_report'
    | 'achievement'
    | 'subscription'
    | 'account'
    | 'announcement';
  title: string;
  message: string;
  createdAt: string;
  route: string;
  read: boolean;
}

interface AuthenticatedRequest {
  user: {
    userId: number;
  };
}

interface CustomerRecord {
  id: number;
  firstName: string;
  lastName: string;
  createdAt: Date;
  updatedAt: Date;
  goal?: string | null;
  availableDays?: string[];
  currentProgramName?: string | null;
  subscriptionTier?: string | null;
  subscriptionStatus?: string | null;
  trialStartDate?: Date | null;
  trialEndDate?: Date | null;
  subscriptionStartDate?: Date | null;
  subscriptionEndDate?: Date | null;
  somatotype?: string | null;
}

interface PlanRecord {
  id: number;
  name: string;
  programName?: string | null;
  createdAt: Date;
  updatedAt: Date;
  exercises?: { id: number }[];
}

interface SessionRecord {
  id: number;
  name: string;
  energyKcal: number;
  averageAccuracy: number;
  completedAt: Date;
  createdAt: Date;
  exercises?: { id: number }[];
}

interface ScanRecord {
  id: number;
  postureScore: number;
  scannedAt: Date;
  createdAt: Date;
}

interface PrismaWithBodyScan {
  bodyScan?: {
    findMany: (args: {
      where: { customerId: number };
      orderBy: { scannedAt: 'desc' };
      take: number;
    }) => Promise<ScanRecord[]>;
  };
}

interface UserInboxState {
  readIds: Set<string>;
  deletedIds: Set<string>;
}

const userInboxStore = new Map<number, UserInboxState>();

function getOrCreateUserState(userId: number): UserInboxState {
  let state = userInboxStore.get(userId);
  if (!state) {
    state = { readIds: new Set<string>(), deletedIds: new Set<string>() };
    userInboxStore.set(userId, state);
  }
  return state;
}

@Controller('notifications')
@UseGuards(AuthGuard('jwt'))
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  private async buildNotificationsForUser(
    userId: number,
  ): Promise<BackendUserNotification[]> {
    const uid = Number(userId);
    const state = getOrCreateUserState(uid);

    const rawCustomer = await this.prisma.customers.findFirst({
      where: { userid: uid },
    });

    if (!rawCustomer) return [];
    const customer = rawCustomer as unknown as CustomerRecord;

    const prismaExt = this.prisma as unknown as PrismaWithBodyScan;

    const [workoutPlans, workoutSessions, bodyScans] = await Promise.all([
      this.prisma.workoutPlan
        .findMany({
          where: { customerId: customer.id },
          include: { exercises: true },
          orderBy: { updatedAt: 'desc' },
        })
        .then((res) => res as unknown as PlanRecord[])
        .catch((): PlanRecord[] => []),
      this.prisma.workoutSession
        .findMany({
          where: { customerId: customer.id },
          include: { exercises: true },
          orderBy: { completedAt: 'desc' },
          take: 25,
        })
        .then((res) => res as unknown as SessionRecord[])
        .catch((): SessionRecord[] => []),
      prismaExt.bodyScan
        ? prismaExt.bodyScan
            .findMany({
              where: { customerId: customer.id },
              orderBy: { scannedAt: 'desc' },
              take: 5,
            })
            .catch((): ScanRecord[] => [])
        : Promise.resolve([] as ScanRecord[]),
    ]);

    const items: BackendUserNotification[] = [];

    // 1. Workout Plan Updates
    if (workoutPlans.length > 0) {
      const latestPlan = workoutPlans[0];
      const totalExercises = workoutPlans.reduce(
        (sum, p) => sum + (p.exercises?.length || 0),
        0,
      );
      const programTitle =
        customer.currentProgramName ||
        latestPlan.programName ||
        latestPlan.name ||
        'Training Split';
      const planUpdatedIso = new Date(
        latestPlan.updatedAt || latestPlan.createdAt || customer.updatedAt,
      ).toISOString();

      items.push({
        id: `plan-update-${customer.id}-${latestPlan.id}-${planUpdatedIso.slice(0, 10)}`,
        category: 'workout_plan',
        title: `Workout Plan Updated: ${programTitle}`,
        message: `Your ${workoutPlans.length}-day training split with ${totalExercises} prescribed exercises is ready in your Workouts tab.`,
        createdAt: planUpdatedIso,
        route: '/(customers)/(tabs)/workouts',
        read: false,
      });
    }

    // 2. Completed Workout Performance Reports (up to 5 most recent sessions)
    const recentSessions = workoutSessions.slice(0, 5);
    for (const s of recentSessions) {
      const setsCount = s.exercises?.length || 0;
      const completedIso = new Date(s.completedAt || s.createdAt).toISOString();
      items.push({
        id: `performance-report-${customer.id}-${s.id}`,
        category: 'performance_report',
        title: `Performance Report: ${s.name}`,
        message: `Completed ${setsCount} ${setsCount === 1 ? 'set' : 'sets'} with ${s.averageAccuracy}% form accuracy and ${s.energyKcal} kcal burned. Tap to view your report.`,
        createdAt: completedIso,
        route: '/(customers)/(tabs)/history',
        read: false,
      });
    }

    // 3. Fitness Progress Achievements (derived from real session & scan records)
    if (workoutSessions.length >= 1) {
      const firstSession = workoutSessions[workoutSessions.length - 1];
      items.push({
        id: `achievement-first-workout-${customer.id}-${firstSession.id}`,
        category: 'achievement',
        title: 'Achievement Unlocked: First AI Workout',
        message: `You logged your first AI-tracked workout (${firstSession.name}). Keep building momentum.`,
        createdAt: new Date(
          firstSession.completedAt || firstSession.createdAt,
        ).toISOString(),
        route: '/(customers)/(tabs)/history',
        read: false,
      });
    }

    const highAccuracySession = workoutSessions.find(
      (s) => (s.averageAccuracy || 0) >= 90,
    );
    if (highAccuracySession) {
      items.push({
        id: `achievement-precision-${customer.id}-${highAccuracySession.id}`,
        category: 'achievement',
        title: `Form Precision Milestone: ${highAccuracySession.averageAccuracy}%`,
        message: `Reached ${highAccuracySession.averageAccuracy}% camera form accuracy during ${highAccuracySession.name}.`,
        createdAt: new Date(
          highAccuracySession.completedAt || highAccuracySession.createdAt,
        ).toISOString(),
        route: '/(customers)/(tabs)/history',
        read: false,
      });
    }

    if (workoutSessions.length >= 3) {
      const totalKcal = workoutSessions.reduce(
        (sum, s) => sum + (s.energyKcal || 0),
        0,
      );
      const latestSession = workoutSessions[0];
      items.push({
        id: `achievement-sessions-${customer.id}-${workoutSessions.length}`,
        category: 'achievement',
        title: `Consistency Milestone: ${workoutSessions.length} Workouts Logged`,
        message: `You have completed ${workoutSessions.length} workouts totaling ${totalKcal.toLocaleString()} kcal burned.`,
        createdAt: new Date(
          latestSession.completedAt || latestSession.createdAt,
        ).toISOString(),
        route: '/(customers)/(tabs)/history',
        read: false,
      });
    }

    if (bodyScans.length > 0) {
      const latestScan = bodyScans[0];
      items.push({
        id: `achievement-scan-${customer.id}-${latestScan.id}`,
        category: 'achievement',
        title: `Biometric Scan Completed: ${latestScan.postureScore}/100`,
        message: `Your posture and somatotype scan (${customer.somatotype || 'Baseline'}) has been recorded.`,
        createdAt: new Date(
          latestScan.scannedAt || latestScan.createdAt,
        ).toISOString(),
        route: '/(customers)/(tabs)/scan',
        read: false,
      });
    }

    // 4. Subscription Updates and Expiration Notices
    const tier = (customer.subscriptionTier || 'FREE_TRIAL').toUpperCase();
    const status = (customer.subscriptionStatus || 'TRIALING').toUpperCase();
    const isPaid = tier === 'MONTHLY' || tier === 'YEARLY';
    const endDate = isPaid
      ? customer.subscriptionEndDate
      : customer.trialEndDate;
    const startDate =
      (isPaid ? customer.subscriptionStartDate : customer.trialStartDate) ||
      customer.createdAt;
    const nowMs = Date.now();
    const daysLeft = endDate
      ? Math.max(
          0,
          Math.ceil(
            (new Date(endDate).getTime() - nowMs) / (1000 * 60 * 60 * 24),
          ),
        )
      : isPaid
        ? 30
        : 14;

    if (status === 'REFUNDED') {
      items.push({
        id: `subscription-refunded-${customer.id}-${tier}`,
        category: 'subscription',
        title: 'Subscription Refunded',
        message: 'Your FitSense Pro refund has been processed and paid access has ended. Resubscribe anytime to resume.',
        createdAt: new Date(customer.updatedAt).toISOString(),
        route: '/(customers)/membership',
        read: false,
      });
    } else if (status === 'CANCELLED') {
      items.push({
        id: `subscription-cancelled-${customer.id}-${tier}`,
        category: 'subscription',
        title: 'Subscription Renewal Cancelled',
        message:
          isPaid && daysLeft > 0
            ? `Your ${tier === 'YEARLY' ? 'Pro Yearly' : 'Pro Monthly'} renewal is cancelled. You retain access for ${daysLeft} more ${daysLeft === 1 ? 'day' : 'days'}.`
            : 'Your subscription has been cancelled. Resubscribe anytime to regain full access.',
        createdAt: new Date(customer.updatedAt).toISOString(),
        route: '/(customers)/membership',
        read: false,
      });
    } else if (status === 'EXPIRED' || (endDate && daysLeft <= 0)) {
      items.push({
        id: `subscription-expired-${customer.id}-${tier}`,
        category: 'subscription',
        title: isPaid ? 'Membership Expired' : 'Free Trial Ended',
        message: isPaid
          ? 'Your FitSense Pro subscription has expired. Renew your plan to keep full access.'
          : 'Your 14-day free trial has ended. Upgrade to FitSense Pro to continue your AI training plan.',
        createdAt: new Date(endDate || customer.updatedAt).toISOString(),
        route: '/(customers)/membership',
        read: false,
      });
    } else if (daysLeft <= 3) {
      items.push({
        id: `subscription-expiring-${customer.id}-${tier}-${daysLeft}`,
        category: 'subscription',
        title: isPaid
          ? 'Membership Renewing Soon'
          : `Free Trial Ending in ${daysLeft} ${daysLeft === 1 ? 'Day' : 'Days'}`,
        message: isPaid
          ? `Your ${tier === 'YEARLY' ? 'Pro Yearly' : 'Pro Monthly'} cycle has ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} remaining.`
          : `You have ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left in your 14-day free trial. View membership options anytime.`,
        createdAt: new Date(customer.updatedAt).toISOString(),
        route: '/(customers)/membership',
        read: false,
      });
    } else {
      items.push({
        id: `subscription-status-${customer.id}-${tier}-${status}`,
        category: 'subscription',
        title: isPaid
          ? `FitSense Pro ${tier === 'YEARLY' ? 'Yearly' : 'Monthly'} Active`
          : '14-Day Free Trial Active',
        message: isPaid
          ? `Your FitSense Pro membership is active with ${daysLeft} days remaining in your current cycle.`
          : `Your 14-day FitSense Pro trial is active (${daysLeft} days remaining).`,
        createdAt: new Date(startDate).toISOString(),
        route: '/(customers)/membership',
        read: false,
      });
    }

    // 5. Account-Related Updates
    const availableDays = Array.isArray(customer.availableDays)
      ? customer.availableDays
      : [];
    items.push({
      id: `account-profile-${customer.id}-${availableDays.join('-')}`,
      category: 'account',
      title:
        `Account Profile: ${customer.firstName} ${customer.lastName}`.trim(),
      message:
        availableDays.length > 0
          ? `Training schedule configured for ${availableDays.join(', ')}${customer.goal ? ` with goal: ${customer.goal}` : ''}.`
          : 'Complete your training days and fitness goal in Profile Settings to personalize your plan.',
      createdAt: new Date(
        customer.updatedAt || customer.createdAt,
      ).toISOString(),
      route: '/(customers)/(tabs)/profile',
      read: false,
    });

    // 6. Important FitSense Announcement
    items.push({
      id: `announcement-ai-vision-${customer.id}`,
      category: 'announcement',
      title: 'FitSense AI Vision & Performance Charts',
      message:
        'Real-time camera form tracking and visual multi-week performance charts are active on your account.',
      createdAt: new Date(customer.createdAt).toISOString(),
      route: '/(customers)/(tabs)/history',
      read: false,
    });

    return items
      .filter((item) => !state.deletedIds.has(item.id))
      .map((item) => ({
        ...item,
        read: state.readIds.has(item.id),
      }))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }

  @Get()
  async list(@Req() req: AuthenticatedRequest) {
    const notifications = await this.buildNotificationsForUser(req.user.userId);
    return { notifications };
  }

  @Patch(':id/read')
  markRead(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const state = getOrCreateUserState(Number(req.user.userId));
    state.readIds.add(id);
    return { success: true, id };
  }

  @Post('read-all')
  async markAllRead(@Req() req: AuthenticatedRequest) {
    const uid = Number(req.user.userId);
    const state = getOrCreateUserState(uid);
    const notifications = await this.buildNotificationsForUser(uid);
    for (const n of notifications) {
      state.readIds.add(n.id);
    }
    return { success: true };
  }

  @Delete(':id')
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const state = getOrCreateUserState(Number(req.user.userId));
    state.deletedIds.add(id);
    state.readIds.delete(id);
    return { success: true, id };
  }
}
