import React, { useEffect } from 'react';
import { Receipt, ShieldCheck, X } from 'lucide-react';
import { cn } from '../utils/cn';

interface PolicySection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export const REFUND_POLICY_META = {
  version: '2.2',
  lastUpdated: 'November 20, 2026',
};

export const REFUND_POLICY_SECTIONS: PolicySection[] = [
  {
    id: 'covered-plans',
    title: '1. Covered Plans & 14-Day Free Trial',
    paragraphs: [
      'This Refund Policy applies to paid FitSense Pro plans billed via PayMongo: FitSense Pro Monthly (₱299/month) and FitSense Pro Yearly (₱2,388/year).',
      'The 14-Day Free Trial provides full access with no upfront charge or card authorization required. Because no fee is billed during the trial window, free trial accounts are not eligible for a monetary refund.',
    ],
  },
  {
    id: 'how-to-request',
    title: '2. 2-Hour Refund Window & Submitting a Request',
    paragraphs: [
      'Paid subscribers may submit a refund request within 2 hours of purchase from the Web Customer Portal (Profile & Subscription -> Request Refund) or inside the FitSense mobile app.',
      'Requests submitted after the 2-hour window from your payment timestamp are no longer eligible for a refund.',
    ],
    bullets: [
      'Select the applicable reason: Requested by customer, Duplicate charge, Unauthorized or fraudulent charge, or Technical issue / Other.',
      'Optionally add notes for the billing reviewer.',
      'Pending ("Requested") requests can be withdrawn by you at any time before admin processing to keep Pro access active.',
    ],
  },
  {
    id: 'review-lifecycle',
    title: '3. Review & Processing Lifecycle',
    paragraphs: [
      'Every refund request moves through a clear status lifecycle: Requested -> Approved -> Processing -> Refunded (or Failed / Declined).',
      'If a PayMongo refund call encounters a gateway error ("Failed"), an administrator can retry directly against PayMongo without requiring you to submit another request.',
    ],
  },
  {
    id: 'access-revocation',
    title: '4. Immediate Revocation of Pro Access',
    paragraphs: [
      'Once an administrator approves and processes a refund through PayMongo, paid FitSense Pro access ends immediately and your account reverts to the Free tier.',
      'Your logged workouts, posture scan history, and profile preferences remain preserved if you resubscribe later.',
    ],
  },
  {
    id: 'payment-timelines',
    title: '5. 85% / 15% Refund Split & Clearing Times',
    paragraphs: [
      'Approved refunds return 85% of the plan payment (₱254 for Pro Monthly ₱299; ₱2,030 for Pro Yearly ₱2,388) exclusively back to your original PayMongo payment method. The remaining 15% (₱45 Monthly; ₱358 Yearly) is retained by FitSense as a non-refundable platform and processing fee.',
    ],
    bullets: [
      'Eligibility Limit: Refund requests must be submitted within 2 hours of purchase.',
      'E-Wallets (GCash, Maya, GrabPay): Typically reflect immediately or within a few business days after PayMongo settlement.',
      'Credit / Debit Cards: Typically take 5 to 15 business days depending on your issuing bank.',
      'Requests past the 2-hour window, already refunded transactions, unbilled Free Trial accounts, and accounts suspended for Terms of Service abuse are ineligible.',
    ],
  },
  {
    id: 'refund-tracking',
    title: '6. Tracking Refund Status & Notifications',
    paragraphs: [
      'Track your refund status, notes, and PayMongo reference ID anytime directly inside the Web Customer Portal (Profile & Subscription) or your FitSense mobile app account.',
      'All refund reviews and failed gateway retries are handled by FitSense administrators in the system, with updates reflected in your account notifications.',
    ],
  },
];

interface RefundPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark?: boolean;
}

export const RefundPolicyModal: React.FC<RefundPolicyModalProps> = ({
  isOpen,
  onClose,
  isDark = false,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fitsense-refund-policy-title"
      onClick={onClose}
    >
      <div
        className={cn(
          'w-full max-w-2xl max-h-[88vh] rounded-3xl border shadow-2xl overflow-hidden flex flex-col',
          isDark
            ? 'bg-[#121217] border-white/15 text-zinc-100'
            : 'bg-white border-zinc-200 text-zinc-900'
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={cn(
            'px-6 py-5 border-b flex items-start justify-between gap-4 shrink-0',
            isDark ? 'border-white/10 bg-[#17171D]' : 'border-zinc-100 bg-zinc-50/70'
          )}
        >
          <div className="flex items-start gap-3">
            <div
              className={cn(
                'w-10 h-10 rounded-xl border flex items-center justify-center shrink-0',
                isDark
                  ? 'bg-[#C8102E]/15 border-[#C8102E]/40 text-[#F87171]'
                  : 'bg-red-50 border-red-200 text-[#8B0000]'
              )}
            >
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h2 id="fitsense-refund-policy-title" className="text-lg font-extrabold tracking-tight">
                FitSense Refund Policy
              </h2>
              <p className={cn('text-xs mt-0.5', isDark ? 'text-zinc-400' : 'text-zinc-500')}>
                Version {REFUND_POLICY_META.version} · Last updated {REFUND_POLICY_META.lastUpdated}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close refund policy"
            className={cn(
              'min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer',
              isDark
                ? 'text-zinc-400 hover:text-white hover:bg-white/10'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
            )}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs sm:text-sm leading-relaxed">
          <div
            className={cn(
              'p-4 rounded-2xl border flex items-start gap-3 text-xs',
              isDark
                ? 'bg-emerald-950/35 border-emerald-500/30 text-emerald-100'
                : 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
            )}
          >
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <div>
              <p className="font-bold">PayMongo Refunds (85% Back · 2-Hour Window)</p>
              <p className="mt-0.5 opacity-90 leading-relaxed">
                Eligible requests must be submitted within 2 hours of purchase. Approved refunds return 85% to your original PayMongo payment method (15% platform fee retained) and immediately revert Pro access back to Free.
              </p>
            </div>
          </div>

          {REFUND_POLICY_SECTIONS.map((section) => (
            <section key={section.id} className="space-y-2">
              <h3
                className={cn(
                  'text-sm font-bold',
                  isDark ? 'text-white' : 'text-zinc-900'
                )}
              >
                {section.title}
              </h3>
              {section.paragraphs.map((p, idx) => (
                <p
                  key={`${section.id}-p-${idx}`}
                  className={cn('text-xs leading-relaxed', isDark ? 'text-zinc-300' : 'text-zinc-600')}
                >
                  {p}
                </p>
              ))}
              {section.bullets && (
                <ul className="space-y-1.5 pl-4 list-disc">
                  {section.bullets.map((b, bIdx) => (
                    <li
                      key={`${section.id}-b-${bIdx}`}
                      className={cn('text-xs leading-relaxed', isDark ? 'text-zinc-300' : 'text-zinc-600')}
                    >
                      {b}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        {/* Footer */}
        <div
          className={cn(
            'px-6 py-4 border-t flex items-center justify-between gap-3 shrink-0',
            isDark ? 'border-white/10 bg-[#17171D]' : 'border-zinc-100 bg-zinc-50/70'
          )}
        >
          <span className={cn('text-xs', isDark ? 'text-zinc-400' : 'text-zinc-500')}>
            Track status in <strong className={isDark ? 'text-zinc-200' : 'text-zinc-800'}>Profile &amp; Subscription</strong>.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-[#8B0000] hover:bg-[#a00000] text-white text-xs font-bold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

