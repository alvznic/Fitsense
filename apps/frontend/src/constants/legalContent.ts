export interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  bulletPoints?: string[];
}

export interface LegalDocument {
  title: string;
  version: string;
  lastUpdated: string;
  summary: string;
  callout?: {
    type: 'warning' | 'info' | 'success';
    title: string;
    message: string;
  };
  sections: LegalSection[];
  contactEmail?: string;
}

export const TERMS_OF_SERVICE: LegalDocument = {
  title: 'Terms of Service',
  version: '2.1',
  lastUpdated: 'November 19, 2026',
  summary:
    'Please review these Terms of Service carefully before utilizing the FitSense platform. By creating an account or using our applications, you enter into a legally binding agreement.',
  callout: {
    type: 'warning',
    title: 'Medical & Physical Activity Warning',
    message:
      'FitSense is an AI-assisted fitness coaching tool and not a medical device. Always consult a physician prior to commencing any physical fitness or exercise regimen. Exercise involves inherent risks of injury; you voluntarily assume all such risks.',
  },
  sections: [
    {
      id: 'acceptance',
      title: '1. Acceptance of Terms & Eligibility',
      paragraphs: [
        'By accessing, downloading, installing, registering for, or otherwise using the FitSense mobile application, website, and related services (collectively, the "Service" or "FitSense"), you ("User", "you", or "your") acknowledge that you have read, understood, and agreed to be bound by these Terms of Service ("Terms") as well as our Privacy Policy.',
        'To be eligible to create an account and use FitSense, you must be at least 18 years of age, or the legal age of majority in your jurisdiction. If you are between 13 and 17 years of age, you may only access the Service under the direct supervision and affirmative consent of a parent or legal guardian who agrees to these Terms.',
      ],
    },
    {
      id: 'medical-disclaimer',
      title: '2. Health, Fitness & Medical Disclaimer',
      paragraphs: [
        'FitSense offers automated motion tracking, repetition counting, workout planning, and posture feedback using computer vision and artificial intelligence algorithms. All workouts, plans, and instructions provided through the Service are for general fitness and educational purposes only and do not constitute medical, physical therapy, or diagnostic advice.',
        'You should always obtain clearance from a licensed physician or healthcare specialist before starting any new training routine, particularly if you have pre-existing cardiovascular conditions, joint injuries, chronic pain, or respiratory issues.',
        'If at any point during a workout you experience faintness, dizziness, chest tightness, severe pain, or shortness of breath, you must cease exercise immediately and seek emergency medical assistance.',
      ],
      bulletPoints: [
        'FitSense does not diagnose, treat, or prevent any illness, disease, or medical injury.',
        'Automated AI form critiques are algorithmic estimations and not substitutes for an in-person qualified trainer or physical therapist.',
        'You exercise entirely at your own discretion and assume full voluntary liability for your physical well-being.',
      ],
    },
    {
      id: 'camera-use',
      title: '3. Real-Time Camera & Computer Vision Tracking',
      paragraphs: [
        'FitSense requires temporary camera access during active workout tracking sessions to detect your 2D and 3D body keypoints (e.g. shoulders, hips, knees, ankles) to compute joint angles, rep completion, and posture deviations.',
        'Camera tracking is initiated strictly upon your explicit user action (starting a workout set). We do not record or stream camera video without your knowledge, nor do we monitor users outside of workout sessions.',
        'You may revoke camera access at any time through your device operating system settings, with the understanding that automated rep counting and live posture correction will be disabled without camera input.',
      ],
    },
    {
      id: 'account-security',
      title: '4. User Accounts, Registration & Security',
      paragraphs: [
        'When creating an account, you must provide accurate, current, and complete registration details, including your real name and valid email address. You are solely responsible for keeping your password and authentication tokens confidential.',
        'You agree to notify FitSense immediately at support@fitsense.app if you discover or suspect any unauthorized access, breach, or compromise of your account.',
        'FitSense is not liable for any loss, damage, or unauthorized charges resulting from failure to safeguard your account credentials.',
      ],
    },
    {
      id: 'prohibited-conduct',
      title: '5. Permitted Use & Prohibited Conduct',
      paragraphs: [
        'FitSense grants you a limited, revocable, personal, non-exclusive, non-transferable license to access and use the Service for personal, non-commercial fitness tracking purposes.',
      ],
      bulletPoints: [
        'You shall not decompile, reverse-engineer, disassemble, or extract proprietary code or machine learning models from the Service.',
        'You shall not deploy scrapers, bots, crawlers, or automated scripts to harvest information from the platform.',
        'You shall not engage in fraudulent payment transactions or attempt to exploit trial periods or subscription loopholes.',
        'You shall not upload malicious code, viruses, or disruptive network payloads.',
        'You shall not use FitSense for any unlawful, harassing, defamatory, or harmful purposes.',
      ],
    },
    {
      id: 'subscriptions',
      title: '6. Subscriptions, Payments & Billing',
      paragraphs: [
        'FitSense provides free standard features as well as premium subscription tiers ("FitSense Pro", "Elite Athlete") that unlock advanced AI biometric analysis, unlimited routines, and specialized coaching modules.',
        'All subscription fees are billed in advance on a recurring monthly or annual basis via authorized PCI-DSS compliant payment gateways (including PayMongo, credit/debit cards, and mobile wallets).',
        'Subscriptions automatically renew at the end of each billing cycle unless cancelled prior to the renewal date. You may cancel auto-renewal at any time via the in-app Membership screen or Web Customer Portal while keeping access through your current billing period. Paid FitSense Pro refund requests are processed through PayMongo under our Refund Policy.',
      ],
    },
    {
      id: 'intellectual-property',
      title: '7. Intellectual Property Rights',
      paragraphs: [
        'All intellectual property rights in and to FitSense—including but not limited to the user interface, source code, neural network models, motion estimation heuristics, exercise media, audio cues, trademarks, and logos—are the exclusive property of FitSense and its licensors.',
        'No right, title, or interest in any intellectual property is transferred or assigned to you through your use of the Service.',
      ],
    },
    {
      id: 'limitation-of-liability',
      title: '8. Limitation of Liability',
      paragraphs: [
        'To the maximum extent permitted under applicable law, in no event shall FitSense, its directors, developers, employees, contractors, or affiliates be liable to you or any third party for any direct, indirect, incidental, consequential, special, punitive, or exemplary damages.',
        'This limitation applies to any personal injuries, bodily impairment, property damage, loss of data, loss of profits, equipment failure, or business interruption arising from your access to, reliance on, or inability to use the Service.',
        'Our aggregate liability for all claims arising out of or related to these Terms or the Service shall not exceed the amount actually paid by you to FitSense in the six (6) months preceding the incident giving rise to liability.',
      ],
    },
    {
      id: 'termination',
      title: '9. Suspension & Termination',
      paragraphs: [
        'FitSense reserves the right, in its sole discretion, to suspend, terminate, or restrict your account and access to the Service at any time, with or without notice, if we believe you have breached these Terms, engaged in unlawful behavior, or compromised the security of the platform.',
        'You may terminate your account at any time by selecting "Delete Account" in settings or emailing support@fitsense.app.',
      ],
    },
    {
      id: 'governing-law',
      title: '10. Governing Law & Dispute Resolution',
      paragraphs: [
        'These Terms and any disputes arising out of or related to your use of FitSense shall be governed by and construed in accordance with the laws of the jurisdiction in which FitSense is officially registered, without regard to its conflict of law principles.',
        'Prior to filing any formal legal claim, you and FitSense agree to attempt to resolve any dispute informally in good faith by contacting support@fitsense.app.',
      ],
    },
    {
      id: 'changes',
      title: '11. Modifications to Terms',
      paragraphs: [
        'We reserve the right to revise or update these Terms periodically to reflect changes in our service offerings, underlying technologies, or regulatory requirements. Any modifications will be posted within the application with an updated "Last Updated" date.',
        'Your continued use of FitSense after revised Terms become effective constitutes your unconditional acceptance of the updated Terms.',
      ],
    },
    {
      id: 'contact',
      title: '12. Contact Information',
      paragraphs: [
        'If you have any questions, inquiries, or feedback regarding these Terms of Service, please reach out to our legal support team:',
      ],
      bulletPoints: [
        'Email Support: support@fitsense.app',
        'Legal Inquiries: legal@fitsense.app',
        'Application: FitSense Mobile & Dataset Studio',
      ],
    },
  ],
  contactEmail: 'support@fitsense.app',
};

export const PRIVACY_POLICY: LegalDocument = {
  title: 'Privacy Policy',
  version: '2.1',
  lastUpdated: 'November 19, 2026',
  summary:
    'FitSense values your personal privacy and bodily integrity. This Privacy Policy details what information we collect, how it is processed, and the measures we employ to keep your data secure.',
  callout: {
    type: 'success',
    title: 'Zero Biometric Video Resale Guarantee',
    message:
      'FitSense processes camera frames dynamically to extract mathematical joint angles. We NEVER sell, lease, or monetize your video feeds, bodily landmarks, or personal fitness logs to third-party advertisers or data brokers.',
  },
  sections: [
    {
      id: 'overview',
      title: '1. Introduction & Privacy Principles',
      paragraphs: [
        'FitSense ("we", "our", or "us") is dedicated to protecting your fundamental right to privacy. We design our AI motion tracking and fitness optimization systems with privacy-by-design principles, minimizing the personal data required to deliver an elite training experience.',
        'This Privacy Policy applies to personal information gathered when you download, install, access, or register an account on the FitSense mobile application and associated web portals.',
      ],
    },
    {
      id: 'data-collected',
      title: '2. Information We Collect',
      paragraphs: [
        'We collect only the data necessary to provide personalized fitness intelligence, track workouts, and manage user accounts:',
      ],
      bulletPoints: [
        'Account Credentials: Full name, email address, encrypted password hash, and OAuth identity tokens (when signing in via Google).',
        'Athlete Biometrics & Profile: Biological sex, height, weight, target fitness goals (e.g. hypertrophy, endurance, weight loss), weekly commitment, available equipment, and self-reported injury or safety limitations.',
        'Computer Vision & Landmark Data: Real-time 2D and 3D geometric coordinates representing skeletal joints (shoulders, elbows, wrists, hips, knees, ankles) captured during active workout sessions.',
        'Workout Metrics & Logs: Completed exercises, sets, reps, duration, calculated power and form scores, estimated caloric burn, and athletic streaks.',
        'Technical Device Telemetry: Device model, operating system version, network connection state, crash diagnostics, and anonymous performance logs.',
      ],
    },
    {
      id: 'camera-landmarks',
      title: '3. Camera Feeds & Biometric Landmark Processing',
      paragraphs: [
        'FitSense relies on your smartphone camera to deliver live repetition counting, rep tempo tracking, and biomechanical posture guidance. Here is how your camera feed is handled:',
        '1. Real-Time Geometric Analysis: Video frames captured by your camera are passed through neural network pipelines to extract mathematical keypoints (x, y coordinates and confidence scores).',
        '2. No Unauthorized Video Recording: Raw camera streams are processed locally or in ephemeral streaming memory solely for the duration of your active set. FitSense does NOT record, archive, or broadcast raw video of you exercising without your explicit confirmation.',
        '3. Explicit Control: Camera permissions are requested upfront and are only utilized when you explicitly begin an AI-tracked exercise. You can toggle camera permissions off in your operating system settings at any time.',
      ],
    },
    {
      id: 'how-we-use-data',
      title: '4. How We Use Your Information',
      paragraphs: [
        'We process your personal and fitness information for the following legitimate purposes:',
      ],
      bulletPoints: [
        'Generating dynamic, customized weekly workout splits tailored to your specific somatotype, equipment, and injury restrictions.',
        'Delivering real-time audio and visual feedback during exercises to prevent improper form and assist rep completion.',
        'Calculating accurate athletic progression, volume trends, and calorie expenditure.',
        'Managing authentication, preventing unauthorized account access, and verifying active membership subscriptions.',
        'Providing responsive customer support and debugging platform technical issues.',
      ],
    },
    {
      id: 'third-parties',
      title: '5. Data Sharing & Third-Party Service Providers',
      paragraphs: [
        'We do not sell, rent, trade, or distribute your personal or workout information to third-party advertisers or data brokers. Data is shared solely with vetted, industry-leading infrastructure partners necessary to deliver our services:',
      ],
      bulletPoints: [
        'Authentication: Google Sign-In (OAuth 2.0 identity verification).',
        'Payment Processing: PayMongo and licensed payment gateways. Your sensitive credit/debit card numbers are handled directly by PCI-DSS Level 1 certified processors; FitSense never receives or stores raw card credentials.',
        'Cloud Infrastructure & Storage: Secure cloud hosting and database systems adhering to SOC 2 and ISO 27001 data protection standards.',
      ],
    },
    {
      id: 'security',
      title: '6. Data Security & Cryptographic Safeguards',
      paragraphs: [
        'FitSense implements multi-layered technical, physical, and organizational safeguards to shield your data against unauthorized access, loss, or disclosure:',
        '• In-Transit Encryption: All communication between the FitSense mobile application and our backend APIs is encrypted using Transport Layer Security (TLS 1.3) over HTTPS and secure WebSockets (WSS).',
        '• At-Rest Protection: Passwords are one-way hashed using secure cryptographic algorithms (such as bcrypt with salt). Database tables storing sensitive athlete metrics are secured behind authenticated private VPC networks.',
        '• Restricted Access: Administrative access to production databases is strictly restricted on a least-privilege basis to authorized personnel.',
      ],
    },
    {
      id: 'user-rights',
      title: '7. Your Rights & Data Choices',
      paragraphs: [
        'Regardless of your geographic location, FitSense upholds your rights regarding your personal information:',
      ],
      bulletPoints: [
        'Access & Portability: You may request a copy of the personal data and workout logs associated with your account.',
        'Correction: You can update your athlete metrics, name, and workout preferences at any time in Profile settings.',
        'Account & Data Deletion: You have the right to request permanent deletion of your account and all associated workout histories. Upon verified request, all records are permanently expunged from our active databases.',
        'Permissions Revocation: You can disable camera or push notification permissions anytime via your device settings.',
      ],
    },
    {
      id: 'retention',
      title: '8. Data Retention Policy',
      paragraphs: [
        'We retain your account information, physical attributes, and workout history for as long as your account remains active so that you can view long-term training charts and athletic progression.',
        'If you delete your account, your personal identification records are deleted promptly, with anonymized telemetry retained only as necessary for aggregated analytics or legal compliance.',
      ],
    },
    {
      id: 'children',
      title: '9. Children\'s Privacy',
      paragraphs: [
        'FitSense is not directed to children under the age of 13. We do not knowingly solicit or collect personal information from individuals under 13 years old. If we become aware that a child under 13 has provided personal data, we will immediately delete that information from our records.',
      ],
    },
    {
      id: 'policy-updates',
      title: '10. Changes to This Privacy Policy',
      paragraphs: [
        'We may update this Privacy Policy periodically to reflect advancements in our technology, changes in legal frameworks, or new app features. Any significant changes will be communicated via in-app alerts or registered email prior to becoming effective.',
        'Continued usage of FitSense following notification of updates signifies your understanding of and agreement to the modified policy.',
      ],
    },
    {
      id: 'privacy-contact',
      title: '11. Data Protection Officer & Privacy Inquiries',
      paragraphs: [
        'For inquiries regarding this Privacy Policy, your biometric data, or to exercise your rights of access or deletion, please contact our Data Protection team:',
      ],
      bulletPoints: [
        'Privacy Officer: privacy@fitsense.app',
        'Support Portal: support@fitsense.app',
        'Response Time: We aim to respond to all verified data requests within 30 calendar days.',
      ],
    },
  ],
  contactEmail: 'privacy@fitsense.app',
};

export const REFUND_POLICY: LegalDocument = {
  title: 'Refund Policy',
  version: '2.2',
  lastUpdated: 'November 20, 2026',
  summary:
    'FitSense provides transparent refund handling via PayMongo for paid Pro memberships. Requests must be submitted within 2 hours of purchase, with 85% refunded and 15% retained as a platform fee.',
  callout: {
    type: 'info',
    title: 'PayMongo Refunds (85% Back · 2-Hour Window)',
    message:
      'Refund requests must be submitted within 2 hours of purchase. Approved refunds return 85% to your original PayMongo payment method (15% retained by FitSense) and immediately revert Pro access to Free.',
  },
  sections: [
    {
      id: 'covered-plans',
      title: '1. Covered Plans & 14-Day Free Trial',
      paragraphs: [
        'This Refund Policy applies to paid FitSense Pro plans processed through PayMongo: FitSense Pro Monthly (₱299/month) and FitSense Pro Yearly (₱2,388/year).',
        'The 14-Day Free Trial grants full unrestricted access at no upfront charge and requires no card pre-authorization. Because no payment is collected during the trial, free trials are not eligible for a monetary refund.',
      ],
    },
    {
      id: 'how-to-request',
      title: '2. 2-Hour Refund Window & Submitting a Request',
      paragraphs: [
        'Paid subscribers may request a refund within 2 hours of purchase directly from the Membership screen in the FitSense app or from Profile & Subscription in the Web Customer Portal.',
        'Once the 2-hour window from your payment timestamp has passed, the subscription is no longer eligible for a refund.',
      ],
      bulletPoints: [
        'Select your refund reason: Requested by customer, Duplicate charge, Unauthorized/fraudulent charge, or Technical issue / Other.',
        'Include optional notes so our billing administrator can review your case quickly.',
        'You can withdraw a pending ("Requested") refund request anytime before admin approval to keep your Pro membership active.',
      ],
    },
    {
      id: 'review-lifecycle',
      title: '3. Admin Review & Processing Lifecycle',
      paragraphs: [
        'Every request moves through a clear status lifecycle: Requested -> Approved -> Processing -> Refunded (or Failed / Declined).',
        'If a PayMongo refund call encounters a temporary gateway failure ("Failed"), FitSense administrators can retry the PayMongo refund without requiring you to resubmit a request.',
      ],
    },
    {
      id: 'pro-access',
      title: '4. Immediate Revocation Upon Refund',
      paragraphs: [
        'Once an administrator approves and submits a refund via PayMongo, your FitSense Pro access ends immediately and your account transitions back to the Free tier.',
        'Your workout logs, posture scan history, and profile preferences remain preserved if you choose to subscribe again later.',
      ],
    },
    {
      id: 'timelines-and-amounts',
      title: '5. 85% / 15% Refund Split & Clearing Times',
      paragraphs: [
        'Approved refunds return 85% of the plan payment (₱254 for Pro Monthly ₱299; ₱2,030 for Pro Yearly ₱2,388) to your original PayMongo payment method. The remaining 15% (₱45 Monthly; ₱358 Yearly) is retained by FitSense as a non-refundable platform and processing fee.',
        'E-wallet refunds (GCash, Maya, GrabPay) typically settle quickly once processed, while credit or debit card refunds generally reflect within 5 to 15 business days depending on your issuing bank.',
      ],
      bulletPoints: [
        'Requests submitted after the 2-hour purchase window are not eligible for a refund.',
        'Payments already refunded cannot be refunded a second time.',
        'Accounts suspended for Terms of Service abuse or fraudulent chargebacks are ineligible.',
      ],
    },
    {
      id: 'refund-tracking',
      title: '6. Tracking Refund Status & Notifications',
      paragraphs: [
        'Track your refund request status, notes, and PayMongo reference ID anytime in the app (Membership) or Web Customer Portal (Profile & Subscription).',
        'All refund reviews and failed PayMongo gateway retries are handled directly by FitSense administrators, with status updates reflected in your account notifications.',
      ],
    },
  ],
};

