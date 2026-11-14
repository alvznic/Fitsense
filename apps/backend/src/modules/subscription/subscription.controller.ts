import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  ForbiddenException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { SubscriptionService } from './subscription.service';
import {
  SubscribeDto,
  UpdateSubscriptionStatusDto,
  CreateCheckoutSessionDto,
  CancelSubscriptionDto,
  RequestRefundDto,
  WithdrawRefundDto,
  ProcessRefundDto,
  ResolveRefundRequestDto,
} from './dto/subscribe.dto';
import { PrismaService } from '../../database/prisma.service';

@Controller('subscription')
export class SubscriptionController {
  constructor(
    private readonly subscriptionService: SubscriptionService,
    private readonly prisma: PrismaService,
  ) {}

  private async assertAdmin(req: any) {
    if (req.user?.role === 'ADMIN') return;

    if (req.user?.userId) {
      const adminRecord = await this.prisma.admin.findFirst({
        where: { userid: Number(req.user.userId) },
      });
      if (adminRecord) {
        req.user.role = 'ADMIN';
        return;
      }
    }

    if (req.user?.email === 'admin@fitsense.com') {
      return;
    }

    throw new ForbiddenException('Administrator privileges required.');
  }

  // ── Public: View available plans and benefits ──────────────────────────────
  @Get('plans')
  getPlans() {
    return this.subscriptionService.getAvailablePlans();
  }

  // ── Customer: Check current subscription and access ────────────────────────
  @UseGuards(AuthGuard('jwt'))
  @Get('status')
  async getStatus(@Request() req: any) {
    return this.subscriptionService.getCustomerSubscription(req.user.userId);
  }

  // ── Customer: Start 14-day free trial ──────────────────────────────────────
  @UseGuards(AuthGuard('jwt'))
  @Post('start-trial')
  async startTrial(@Request() req: any) {
    return this.subscriptionService.startFreeTrial(req.user.userId);
  }

  // ── Customer: Subscribe to Monthly or Yearly ───────────────────────────────
  @UseGuards(AuthGuard('jwt'))
  @Post('subscribe')
  async subscribe(@Request() req: any, @Body() dto: SubscribeDto) {
    return this.subscriptionService.subscribe(req.user.userId, dto);
  }

  // ── PayMongo: Create Checkout Session for GCash, Maya, Cards, GrabPay ───────
  @Post('paymongo/create-checkout')
  async createPaymongoCheckout(@Request() req: any, @Body() dto: CreateCheckoutSessionDto) {
    const authHeader = req.headers?.authorization || '';
    let userId: number | null = null;
    if (authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = Buffer.from(base64, 'base64').toString('utf8');
        const decoded = JSON.parse(jsonPayload);
        if (decoded?.sub || decoded?.userId || decoded?.id) {
          userId = Number(decoded.sub || decoded.userId || decoded.id);
        }
      } catch {}
    }
    if (!userId && (dto as any)?.userId) {
      const parsed = Number((dto as any).userId);
      if (!isNaN(parsed) && parsed > 0) {
        userId = parsed;
      }
    }
    return this.subscriptionService.createPaymongoCheckoutSession(userId, dto);
  }

  // ── PayMongo: Verify Checkout Session Status ────────────────────────────────
  @Get('paymongo/session/:sessionId')
  async verifyPaymongoSession(@Param('sessionId') sessionId: string) {
    return this.subscriptionService.verifyPaymongoSession(sessionId);
  }

  // ── PayMongo: Dynamically Sync Latest Payment ──────────────────────────────
  @UseGuards(AuthGuard('jwt'))
  @Post('paymongo/sync')
  async syncPaymongoPayment(@Request() req: any, @Body() body: any) {
    const userId = Number(req.user.userId);
    if (body?.sessionId) {
      await this.subscriptionService.verifyPaymongoSession(body.sessionId).catch(() => {});
    }
    await this.subscriptionService.syncRecentPaymongoPaymentForCustomer(userId);
    return this.subscriptionService.getCustomerSubscription(userId);
  }

  // ── PayMongo: Webhook Receiver ──────────────────────────────────────────────
  @Post('paymongo/webhook')
  async handlePaymongoWebhook(@Body() payload: any) {
    return this.subscriptionService.handlePaymongoWebhook(payload);
  }

  // ── Customer: Cancel subscription ──────────────────────────────────────────
  @UseGuards(AuthGuard('jwt'))
  @Post('cancel')
  async cancel(@Request() req: any, @Body() dto: CancelSubscriptionDto = {}) {
    return this.subscriptionService.cancelSubscription(req.user.userId, dto);
  }

  // ── Customer: Request subscription refund ──────────────────────────────────
  @UseGuards(AuthGuard('jwt'))
  @Post('refund/request')
  async requestRefund(@Request() req: any, @Body() dto: RequestRefundDto = {}) {
    return this.subscriptionService.requestRefund(req.user.userId, dto);
  }

  // ── Customer: Withdraw pending refund request ──────────────────────────────
  @UseGuards(AuthGuard('jwt'))
  @Delete('refund/request')
  async withdrawRefundDelete(@Request() req: any) {
    return this.subscriptionService.withdrawRefundRequest(req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('refund/withdraw')
  async withdrawRefundPost(@Request() req: any, @Body() body: WithdrawRefundDto = {}) {
    return this.subscriptionService.withdrawRefundRequest(req.user.userId, body?.refundId);
  }

  // ── Admin: Get subscription stats and metrics ──────────────────────────────
  @UseGuards(AuthGuard('jwt'))
  @Get('admin/stats')
  async getAdminStats(@Request() req: any) {
    await this.assertAdmin(req);
    return this.subscriptionService.getAdminSubscriptionMetrics();
  }

  // ── Admin: Issue refund directly via PayMongo (or record manual refund) ────
  @UseGuards(AuthGuard('jwt'))
  @Post('admin/refund/:customerId')
  async processAdminRefund(
    @Request() req: any,
    @Param('customerId') customerIdStr: string,
    @Body() dto: ProcessRefundDto = {},
  ) {
    await this.assertAdmin(req);
    return this.subscriptionService.processAdminRefund(Number(customerIdStr), dto);
  }

  // ── Admin: Approve or decline a customer refund request ────────────────────
  @UseGuards(AuthGuard('jwt'))
  @Patch('admin/refund-requests/:refundId')
  async resolveRefundRequest(
    @Request() req: any,
    @Param('refundId') refundId: string,
    @Body() dto: ResolveRefundRequestDto,
  ) {
    await this.assertAdmin(req);
    return this.subscriptionService.resolveRefundRequest(refundId, dto);
  }

  // ── Admin: Modify customer subscription status or tier ─────────────────────
  @UseGuards(AuthGuard('jwt'))
  @Patch('admin/users/:customerId')
  async updateCustomerSubscription(
    @Request() req: any,
    @Param('customerId') customerIdStr: string,
    @Body() dto: UpdateSubscriptionStatusDto,
  ) {
    await this.assertAdmin(req);
    return this.subscriptionService.updateCustomerSubscriptionByAdmin(Number(customerIdStr), dto);
  }
}

