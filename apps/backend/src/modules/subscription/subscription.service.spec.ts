import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import axios from 'axios';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { SubscriptionPlanType } from './dto/subscribe.dto';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('SubscriptionService (Cancellation & Refund)', () => {
  let service: SubscriptionService;
  let prismaMock: any;
  let tempDir: string;
  let customerRecord: any;

  beforeEach(() => {
    jest.resetAllMocks();
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fitsense-sub-test-'));
    jest.spyOn(process, 'cwd').mockReturnValue(tempDir);

    const futureDate = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);
    customerRecord = {
      id: 101,
      userid: 501,
      firstName: 'Kristine',
      lastName: 'Hernandez',
      createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      subscriptionTier: 'MONTHLY',
      subscriptionStatus: 'ACTIVE',
      isSubscribed: true,
      subscriptionStartDate: new Date(Date.now() - 2 * 60 * 1000),
      subscriptionEndDate: futureDate,
      trialStartDate: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
      trialEndDate: new Date(Date.now() - 11 * 24 * 60 * 60 * 1000),
      User: { email: 'kristine@fitsense.com', createdAt: new Date() },
    };

    prismaMock = {
      customers: {
        findFirst: jest.fn().mockImplementation(async () => ({ ...customerRecord })),
        findUnique: jest.fn().mockImplementation(async () => ({ ...customerRecord })),
        findMany: jest.fn().mockImplementation(async () => [{ ...customerRecord }]),
        update: jest.fn().mockImplementation(async ({ data }: any) => {
          customerRecord = { ...customerRecord, ...data };
          return { ...customerRecord };
        }),
      },
      $executeRawUnsafe: jest.fn(),
    };

    service = new SubscriptionService(prismaMock);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('cancels subscription at period end while retaining access until cycle end', async () => {
    const res = await service.cancelSubscription(501, {
      reason: 'Too expensive',
      cancelImmediately: false,
    });

    expect(customerRecord.subscriptionStatus).toBe('CANCELLED');
    expect(customerRecord.isSubscribed).toBe(false);
    expect(res.subscription.subscriptionStatus).toBe('CANCELLED');
    expect(res.subscription.hasFullAccess).toBe(true);
    expect(res.subscription.daysRemaining).toBeGreaterThan(0);
    expect(res.cancellation.reason).toBe('Too expensive');
  });

  it('cancels subscription immediately by default and removes active plan while preserving refund eligibility', async () => {
    const res = await service.cancelSubscription(501, {
      reason: 'Switching plans',
    });

    expect(customerRecord.subscriptionStatus).toBe('CANCELLED');
    expect(customerRecord.subscriptionTier).toBe('NONE');
    expect(customerRecord.isSubscribed).toBe(false);
    expect(res.subscription.subscriptionTier).toBe('NONE');
    expect(res.subscription.hasFullAccess).toBe(false);
    expect(res.subscription.daysRemaining).toBe(0);
    expect(res.subscription.refundEligible).toBe(true);
  });

  it('submits and withdraws a refund request for a paid customer', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      data: {
        data: [
          {
            id: 'pay_test_123',
            attributes: {
              status: 'paid',
              amount: 29900,
              amount_refunded: 0,
              billing: { email: 'kristine@fitsense.com', name: 'Kristine Hernandez' },
              metadata: { userId: '501', customerId: '101' },
            },
          },
        ],
      },
    } as any);

    const created = await service.requestRefund(501, {
      reason: 'requested_by_customer',
      notes: 'Changed my mind within billing period',
    });

    expect(created.refundRequest.status).toBe('REQUESTED');
    expect(created.refundRequest.amountPhp).toBe(254);
    expect(created.refundRequest.paidAmountPhp).toBe(299);
    expect(created.refundRequest.retainedFeePhp).toBe(45);
    expect(created.refundRequest.paymongoPaymentId).toBe('pay_test_123');

    await expect(
      service.requestRefund(501, { reason: 'requested_by_customer' }),
    ).rejects.toThrow(BadRequestException);

    const withdrawn = await service.withdrawRefundRequest(501);
    expect(withdrawn.withdrawnRequest.id).toBe(created.refundRequest.id);
    expect(withdrawn.subscription.latestRefund).toBeNull();
  });

  it('rejects refund requests from a free trial user with no paid payment', async () => {
    customerRecord.subscriptionTier = 'FREE_TRIAL';
    customerRecord.subscriptionStatus = 'TRIALING';
    customerRecord.isSubscribed = false;
    mockedAxios.get.mockResolvedValueOnce({ data: { data: [] } } as any);

    await expect(
      service.requestRefund(501, { reason: 'requested_by_customer' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('processes an approved PayMongo refund and guards sync against re-activating it', async () => {
    mockedAxios.get.mockResolvedValue({
      data: {
        data: [
          {
            id: 'pay_pm_999',
            attributes: {
              status: 'paid',
              amount: 29900,
              amount_refunded: 0,
              billing: { email: 'kristine@fitsense.com' },
              metadata: { userId: '501' },
            },
          },
        ],
      },
    } as any);

    mockedAxios.post.mockResolvedValueOnce({
      data: {
        data: {
          id: 'ref_pm_777',
          attributes: {
            amount: 25400,
            status: 'succeeded',
            payment_id: 'pay_pm_999',
          },
        },
      },
    } as any);

    const reqRes = await service.requestRefund(501, {
      reason: 'requested_by_customer',
      notes: 'Please refund',
    });

    const approveRes: any = await service.resolveRefundRequest(reqRes.refundRequest.id, {
      action: 'APPROVE',
      adminNote: 'Approved within policy',
    });

    expect(mockedAxios.post).toHaveBeenCalledWith(
      'https://api.paymongo.com/v1/refunds',
      {
        data: {
          attributes: {
            amount: 25400,
            payment_id: 'pay_pm_999',
            reason: 'requested_by_customer',
            notes: 'Approved within policy',
          },
        },
      },
      expect.any(Object),
    );

    expect(customerRecord.subscriptionStatus).toBe('REFUNDED');
    expect(customerRecord.subscriptionTier).toBe('NONE');
    expect(customerRecord.isSubscribed).toBe(false);
    expect(approveRes.refund.paymongoRefundId).toBe('ref_pm_777');
    expect(approveRes.refund.status).toBe('REFUNDED');

    // Sync guard: should NOT re-activate pay_pm_999 after refund
    const synced = await service.syncRecentPaymongoPaymentForCustomer(501);
    expect(synced).toBe(false);
    expect(customerRecord.subscriptionStatus).toBe('REFUNDED');
  });

  it('declines a refund request cleanly without revoking subscription', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { data: [] } } as any);

    const reqRes = await service.requestRefund(501, {
      reason: 'others',
      notes: 'Testing decline',
    });

    const declineRes: any = await service.resolveRefundRequest(reqRes.refundRequest.id, {
      action: 'DECLINE',
      adminNote: 'Outside refund window',
    });

    expect(declineRes.refund.status).toBe('DECLINED');
    expect(declineRes.refund.adminNote).toBe('Outside refund window');
    expect(customerRecord.subscriptionStatus).toBe('ACTIVE');
  });

  it('calculates 85% refund (15% retained) for Yearly plan within refund window', async () => {
    customerRecord.subscriptionTier = 'YEARLY';
    customerRecord.subscriptionStartDate = new Date(Date.now() - 2 * 60 * 1000);
    mockedAxios.get.mockResolvedValueOnce({
      data: {
        data: [
          {
            id: 'pay_yearly_1',
            attributes: {
              status: 'paid',
              amount: 238800,
              amount_refunded: 0,
              paid_at: Math.floor((Date.now() - 2 * 60 * 1000) / 1000),
              billing: { email: 'kristine@fitsense.com' },
              metadata: { userId: '501' },
            },
          },
        ],
      },
    } as any);

    const created = await service.requestRefund(501, { reason: 'requested_by_customer' });
    expect(created.refundRequest.amountPhp).toBe(2030);
    expect(created.refundRequest.paidAmountPhp).toBe(2388);
    expect(created.refundRequest.retainedFeePhp).toBe(358);
  });

  it('rejects refund requests after the 2-hour window expires and marks refundEligible false', async () => {
    const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000);
    customerRecord.subscriptionStartDate = threeHoursAgo;
    mockedAxios.get.mockResolvedValueOnce({
      data: {
        data: [
          {
            id: 'pay_expired_window',
            attributes: {
              status: 'paid',
              amount: 29900,
              amount_refunded: 0,
              paid_at: Math.floor(threeHoursAgo.getTime() / 1000),
              billing: { email: 'kristine@fitsense.com' },
              metadata: { userId: '501' },
            },
          },
        ],
      },
    } as any);

    const status = await service.getCustomerSubscription(501);
    expect(status.refundEligible).toBe(false);
    expect(status.refundWindowExpired).toBe(true);
    expect(status.refundableAmountPhp).toBe(254);
    expect(status.retainedFeePhp).toBe(45);

    await expect(
      service.requestRefund(501, { reason: 'requested_by_customer' }),
    ).rejects.toThrow('refund window for this subscription has expired');

    await expect(service.processAdminRefund(101, {})).rejects.toThrow('refund window for this subscriber has expired');
  });

  it('sanitizes malformed PAYMONGO_SECRET_KEY values with quotes, spaces, and trailing backslashes', async () => {
    const prevKey = process.env.PAYMONGO_SECRET_KEY;
    process.env.PAYMONGO_SECRET_KEY = '" sk_test_clean_key_123\\';

    try {
      mockedAxios.get.mockResolvedValueOnce({ data: { data: [] } } as any);
      await service.requestRefund(501, { reason: 'requested_by_customer' });

      const expectedHeader = `Basic ${Buffer.from('sk_test_clean_key_123:').toString('base64')}`;
      expect(mockedAxios.get).toHaveBeenCalledWith(
        'https://api.paymongo.com/v1/payments?limit=50',
        expect.objectContaining({
          headers: { Authorization: expectedHeader },
        }),
      );
    } finally {
      if (prevKey === undefined) delete process.env.PAYMONGO_SECRET_KEY;
      else process.env.PAYMONGO_SECRET_KEY = prevKey;
    }
  });

  it('records FAILED status and throws an explicit error when PayMongo returns 401 instead of silently marking a manual refund', async () => {
    mockedAxios.get.mockRejectedValueOnce({
      response: { status: 401 },
      message: 'Request failed with status code 401',
    } as any);

    await expect(service.processAdminRefund(101, {})).rejects.toThrow(BadRequestException);
    expect(customerRecord.subscriptionStatus).toBe('ACTIVE');

    const metrics = await service.getAdminSubscriptionMetrics();
    expect(metrics.refundRequests).toHaveLength(1);
    expect(metrics.refundRequests[0].status).toBe('FAILED');
    expect(metrics.refundRequests[0].failureReason).toContain('PayMongo API key authentication failed');
  });

  it('prevents admins from cancelling customer subscriptions via admin update', async () => {
    await expect(
      service.updateCustomerSubscriptionByAdmin(101, { subscriptionStatus: 'CANCELLED' }),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.updateCustomerSubscriptionByAdmin(101, { subscriptionTier: 'NONE' }),
    ).rejects.toThrow(ForbiddenException);

    expect(customerRecord.subscriptionStatus).toBe('ACTIVE');
    expect(customerRecord.subscriptionTier).toBe('MONTHLY');
  });

  it('does not stack days after refund + repurchase or across duplicate subscribe/session/webhook calls', async () => {
    // 1. Refund existing MONTHLY subscription
    mockedAxios.get.mockResolvedValueOnce({
      data: {
        data: [
          {
            id: 'pay_first_299',
            attributes: {
              status: 'paid',
              amount: 29900,
              amount_refunded: 0,
              billing: { email: 'alex@fitsense.com', name: 'Alex Mercer' },
              metadata: { userId: '501', customerId: '101' },
            },
          },
        ],
      },
    } as any);
    mockedAxios.post.mockResolvedValueOnce({
      data: { data: { id: 'ref_first_299', attributes: { status: 'succeeded', amount: 29900 } } },
    } as any);

    await service.processAdminRefund(101, {});
    expect(customerRecord.subscriptionStatus).toBe('REFUNDED');
    expect(customerRecord.subscriptionTier).toBe('NONE');

    // 2. Re-purchase MONTHLY via PayMongo session verification, duplicate subscribe(), and webhook
    const paidSessionPayload = {
      data: {
        data: {
          id: 'cs_repurchase_1',
          attributes: {
            status: 'paid',
            metadata: { userId: '501', plan: 'MONTHLY' },
            payments: [
              {
                id: 'pay_second_299',
                attributes: { status: 'paid', amount: 29900, amount_refunded: 0 },
              },
            ],
          },
        },
      },
    };
    mockedAxios.get.mockResolvedValueOnce(paidSessionPayload as any);
    await service.verifyPaymongoSession('cs_repurchase_1');

    // Duplicate session verification, direct subscribe call, and webhook for the same purchase
    mockedAxios.get.mockResolvedValueOnce(paidSessionPayload as any);
    await service.verifyPaymongoSession('cs_repurchase_1');
    await service.subscribe(501, { plan: SubscriptionPlanType.MONTHLY });
    await service.handlePaymongoWebhook({
      data: {
        attributes: {
          type: 'checkout_session.payment.paid',
          data: paidSessionPayload.data.data,
        },
      },
    });

    const sub = await service.getCustomerSubscription(501);
    expect(sub.subscriptionStatus).toBe('ACTIVE');
    expect(sub.subscriptionTier).toBe('MONTHLY');
    expect(sub.daysRemaining).toBe(30);
  });

  it('stacks remaining days once on MONTHLY -> YEARLY upgrade and ignores duplicate YEARLY callbacks', async () => {
    // Customer has 10 days left on MONTHLY
    customerRecord.subscriptionStatus = 'ACTIVE';
    customerRecord.subscriptionTier = 'MONTHLY';
    customerRecord.subscriptionEndDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);

    await service.subscribe(501, { plan: SubscriptionPlanType.YEARLY });
    // Duplicate YEARLY activation right after must NOT add another 365 days
    await service.subscribe(501, { plan: SubscriptionPlanType.YEARLY });

    const sub = await service.getCustomerSubscription(501);
    expect(sub.subscriptionTier).toBe('YEARLY');
    expect(sub.daysRemaining).toBeGreaterThanOrEqual(374);
    expect(sub.daysRemaining).toBeLessThanOrEqual(376);
  });

  it('blocks duplicate/downgrade checkouts while allowing MONTHLY -> YEARLY upgrade', async () => {
    customerRecord.subscriptionStatus = 'ACTIVE';
    customerRecord.subscriptionTier = 'MONTHLY';
    customerRecord.subscriptionEndDate = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);

    // Same-plan MONTHLY -> MONTHLY blocked
    await expect(
      service.createPaymongoCheckoutSession(501, { plan: SubscriptionPlanType.MONTHLY }),
    ).rejects.toThrow(BadRequestException);

    // Upgrade MONTHLY -> YEARLY allowed (proceeds to PayMongo checkout API)
    mockedAxios.post.mockResolvedValueOnce({
      data: {
        data: {
          id: 'cs_upgrade_yearly',
          attributes: { checkout_url: 'https://checkout.paymongo.com/cs_upgrade_yearly' },
        },
      },
    } as any);
    const upgradeRes = await service.createPaymongoCheckoutSession(501, {
      plan: SubscriptionPlanType.YEARLY,
    });
    expect(upgradeRes.checkoutUrl).toBe('https://checkout.paymongo.com/cs_upgrade_yearly');

    // YEARLY active blocks both downgrade to MONTHLY and same-plan YEARLY
    customerRecord.subscriptionTier = 'YEARLY';
    customerRecord.subscriptionEndDate = new Date(Date.now() + 200 * 24 * 60 * 60 * 1000);

    await expect(
      service.createPaymongoCheckoutSession(501, { plan: SubscriptionPlanType.MONTHLY }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createPaymongoCheckoutSession(501, { plan: SubscriptionPlanType.YEARLY }),
    ).rejects.toThrow(BadRequestException);
  });
});

