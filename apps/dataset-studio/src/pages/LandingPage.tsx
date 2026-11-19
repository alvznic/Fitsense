import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  Dumbbell,
  ScanLine,
  TrendingUp,
  CheckCircle2,
  ShieldCheck,
  Smartphone,
  Cpu,
  Menu,
  X,
  ChevronRight,
  ChevronDown,
  Sliders,
  Activity,
  Play,
  Pause,
  Sun,
  Moon,
  CreditCard,
  Clock,
  Sparkles,
  LogIn,
} from 'lucide-react';
import logoLight from '../assets/logo-fitsense-light.png';
import logoDark from '../assets/logo-fitsense.png';
import ctaBannerImg from '../assets/cta-banner.jpg';
import scanFrontImg from '../assets/scan-front.jpg';
import scanSideImg from '../assets/scan-side.jpg';
import {
  AdminLoginModal,
  getCustomerActiveSubscription,
  checkUserSubscriptionStatus,
  redirectToPaymongoCheckout,
  type CustomerSubscriptionInfo,
} from '../components/Login';
import { RefundPolicyModal } from '../components/RefundPolicyModal';

interface LandingPageProps {
  onAdminLogin: () => void;
  onLoginSuccess?: (user: any, token: string) => void;
  currentUser?: any;
  onNavigateToCustomer?: () => void;
}

interface RevealBlockProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  role?: string;
  ariaLabel?: string;
}

const RevealBlock: React.FC<RevealBlockProps> = ({
  children,
  className = '',
  delayMs = 0,
  role,
  ariaLabel,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState<boolean>(
    () => typeof window !== 'undefined' && typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      role={role}
      aria-label={ariaLabel}
      style={{
        transitionDelay: `${delayMs}ms`,
        transitionDuration: '700ms',
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className={`transition-all will-change-transform ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-7'
        } ${className}`}
    >
      {children}
    </div>
  );
};

interface JointPoint {
  x: number;
  y: number;
}

interface TrackedExerciseSample {
  id: string;
  name: string;
  jointCheck: string;
  minAngle: number;
  maxAngle: number;
  targetAngleLabel: string;
  liveCue: string;
  muscles: string;
  primaryJointIdx: number;
  startPose: JointPoint[];
  peakPose: JointPoint[];
}

const TRACKED_EXERCISE_SAMPLES: TrackedExerciseSample[] = [
  {
    id: 'shoulder_press',
    name: 'Dumbbell Shoulder Press',
    jointCheck: 'Shoulder-Elbow-Wrist alignment',
    minAngle: 92,
    maxAngle: 168,
    targetAngleLabel: '168° overhead lockout',
    liveCue: 'Hold stable starting posture at shoulder level, then press to full extension.',
    muscles: 'Deltoids & Triceps',
    primaryJointIdx: 4,
    startPose: [
      { x: 240, y: 48 },
      { x: 204, y: 82 },
      { x: 276, y: 82 },
      { x: 166, y: 108 },
      { x: 314, y: 108 },
      { x: 172, y: 66 },
      { x: 308, y: 66 },
      { x: 218, y: 146 },
      { x: 262, y: 146 },
      { x: 214, y: 194 },
      { x: 266, y: 194 },
    ],
    peakPose: [
      { x: 240, y: 46 },
      { x: 208, y: 76 },
      { x: 272, y: 76 },
      { x: 192, y: 44 },
      { x: 288, y: 44 },
      { x: 198, y: 16 },
      { x: 282, y: 16 },
      { x: 218, y: 146 },
      { x: 262, y: 146 },
      { x: 214, y: 194 },
      { x: 266, y: 194 },
    ],
  },
  {
    id: 'squats',
    name: 'Bodyweight Squats',
    jointCheck: 'Hip-Knee-Ankle flexion depth',
    minAngle: 170,
    maxAngle: 88,
    targetAngleLabel: '88° parallel crease',
    liveCue: 'Keep chest upright and drive knees in line with toes through the ascent.',
    muscles: 'Quads, Glutes & Core',
    primaryJointIdx: 8,
    startPose: [
      { x: 240, y: 34 },
      { x: 210, y: 66 },
      { x: 270, y: 66 },
      { x: 192, y: 102 },
      { x: 288, y: 102 },
      { x: 212, y: 96 },
      { x: 268, y: 96 },
      { x: 220, y: 126 },
      { x: 260, y: 126 },
      { x: 218, y: 164 },
      { x: 262, y: 164 },
    ],
    peakPose: [
      { x: 240, y: 68 },
      { x: 208, y: 98 },
      { x: 272, y: 98 },
      { x: 188, y: 122 },
      { x: 292, y: 122 },
      { x: 214, y: 108 },
      { x: 266, y: 108 },
      { x: 204, y: 150 },
      { x: 276, y: 150 },
      { x: 190, y: 188 },
      { x: 290, y: 188 },
    ],
  },
  {
    id: 'lateral_raises',
    name: 'Dumbbell Lateral Raises',
    jointCheck: 'Torso sway & arm elevation arc',
    minAngle: 22,
    maxAngle: 86,
    targetAngleLabel: '86° shoulder-level peak',
    liveCue: 'Maintain a slight elbow bend and raise weights smoothly without swinging the torso.',
    muscles: 'Lateral Deltoids & Traps',
    primaryJointIdx: 2,
    startPose: [
      { x: 240, y: 44 },
      { x: 208, y: 78 },
      { x: 272, y: 78 },
      { x: 194, y: 118 },
      { x: 286, y: 118 },
      { x: 188, y: 152 },
      { x: 292, y: 152 },
      { x: 220, y: 146 },
      { x: 260, y: 146 },
      { x: 216, y: 194 },
      { x: 264, y: 194 },
    ],
    peakPose: [
      { x: 240, y: 44 },
      { x: 206, y: 76 },
      { x: 274, y: 76 },
      { x: 162, y: 80 },
      { x: 318, y: 80 },
      { x: 126, y: 84 },
      { x: 354, y: 84 },
      { x: 220, y: 146 },
      { x: 260, y: 146 },
      { x: 216, y: 194 },
      { x: 264, y: 194 },
    ],
  },
];

const SKELETON_EDGES: [number, number][] = [
  [1, 2],
  [1, 3],
  [3, 5],
  [2, 4],
  [4, 6],
  [1, 7],
  [2, 8],
  [7, 8],
  [7, 9],
  [8, 10],
];

const HERO_STRIP_INDICATORS = [
  { icon: Camera, label: 'Pose Tracking' },
  { icon: Activity, label: 'Real-Time Form Cues' },
  { icon: ScanLine, label: '2-Angle Body Scanner' },
  { icon: Dumbbell, label: '7-Day Workout Plans' },
  { icon: TrendingUp, label: 'Workout Progress Logs' },
  { icon: ShieldCheck, label: 'No Wearables Needed' },
];

interface CapabilityCardData {
  id: string;
  category: string;
  heroValue: string;
  heroUnit: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  liveSummary: string;
  specs: { label: string; value: string }[];
  highlights: string[];
}

const CAPABILITY_CARDS: CapabilityCardData[] = [
  {
    id: 'form-correction',
    category: 'Real-Time Coaching',
    heroValue: 'Live',
    heroUnit: 'Form Feedback',
    icon: Camera,
    title: 'AI Form Correction',
    subtitle:
      'Guides your exercise posture and movement range in real time using your phone camera.',
    liveSummary:
      'Tracks your key body joints during each set to help you maintain proper starting posture, complete full repetitions, and avoid swinging.',
    specs: [
      { label: 'Setup', value: 'Phone Camera' },
      { label: 'Guidance', value: 'Voice & Visual Cues' },
      { label: 'Rep Counting', value: 'Full Range of Motion' },
    ],
    highlights: [
      'Checks your starting posture before each set begins',
      'Guides you through a full, controlled range of motion',
      'Alerts you when swinging or incomplete reps occur',
      'Works with your phone camera without extra sensors',
    ],
  },
  {
    id: 'workout-recommendations',
    category: 'Custom Routines',
    heroValue: '7-Day',
    heroUnit: 'Workout Plan',
    icon: Dumbbell,
    title: 'Personalized Workouts',
    subtitle:
      'Builds weekly workout routines around your fitness goals, experience level, and available equipment.',
    liveSummary:
      'Creates a balanced 7-day schedule tailored to your goals and gear while keeping your completed workouts saved when updating your plan.',
    specs: [
      { label: 'Schedule', value: '7-Day Weekly Plan' },
      { label: 'Equipment', value: 'Home or Gym Gear' },
      { label: 'Pacing', value: 'Guided Rest Timers' },
    ],
    highlights: [
      'Matches your fitness goal and experience level',
      'Adapts to bodyweight, dumbbells, or gym equipment',
      'Keeps completed workout days saved when regenerating',
      'Includes active recovery on non-training days',
    ],
  },
  {
    id: 'body-scanning',
    category: 'Posture Assessment',
    heroValue: '2-Angle',
    heroUnit: 'Body Scan',
    icon: ScanLine,
    title: 'AI Body Scanning',
    subtitle:
      'Uses front and side photos to assess your posture and help tailor your training plan.',
    liveSummary:
      'Guides you through capturing front and side views to review shoulder balance, spine posture, and overall body proportions.',
    specs: [
      { label: 'Views', value: 'Front · Side' },
      { label: 'Focus', value: 'Posture & Alignment' },
      { label: 'Purpose', value: 'Plan Personalization' },
    ],
    highlights: [
      'Simple guided framing for front and side views',
      'Reviews shoulder balance and overall posture alignment',
      'Helps tailor weekly workout volume and focus areas',
      'Supports posture awareness alongside your workouts',
    ],
  },
  {
    id: 'progress-tracking',
    category: 'Workout History',
    heroValue: 'Daily',
    heroUnit: 'Session Logs',
    icon: TrendingUp,
    title: 'Progress Tracking',
    subtitle:
      'Keeps a clear record of your completed workouts, sets, reps, and form feedback over time.',
    liveSummary:
      'Saves your completed sessions, repetition counts, and post-set form summaries so you can stay consistent and see your improvement week by week.',
    specs: [
      { label: 'History', value: 'Completed Sessions' },
      { label: 'Feedback', value: 'Post-Set Form Summary' },
      { label: 'Consistency', value: 'Weekly Progress' },
    ],
    highlights: [
      'Saves form feedback and rep counts after every set',
      'Tracks completed workouts across your weekly schedule',
      'Highlights exercises where your form is improving',
      'Keeps your training history organized in one place',
    ],
  },
];

interface WorkflowStep {
  number: string;
  title: string;
  summary: string;
  userInputs: string[];
  systemOutput: string;
  screenPreviewTitle: string;
  screenPreviewItems: { label: string; value: string }[];
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    number: '01',
    title: 'Set Goals & Body Profile',
    summary:
      'Enter your fitness goals, available equipment, injury constraints, and training days, with an optional 2-angle body scan.',
    userInputs: [
      'Choose your main goal, fitness level, and preferred weekly schedule',
      'Select available home or gym gear and any joint sensitivities',
      'Optionally capture front and side photos for posture calibration',
    ],
    systemOutput:
      'Builds your personalized training profile so routines match your body metrics, safety limits, and equipment.',
    screenPreviewTitle: 'Your Training Profile',
    screenPreviewItems: [
      { label: 'Fitness Goal', value: 'Build Muscle & Improve Posture' },
      { label: 'Available Equipment', value: 'Dumbbells & Bodyweight' },
      { label: 'Safety Profile', value: 'Joint-Safe Exercise Filtering' },
      { label: 'Optional Body Scan', value: 'Front & Side Views Completed' },
    ],
  },
  {
    number: '02',
    title: 'Receive Personalized Workouts',
    summary:
      'Follow a structured 7-day workout plan with daily exercises, target sets and reps, rest timers, and demo videos.',
    userInputs: [
      'Open your workout for the day on your 7-day schedule',
      'Watch short exercise demonstration videos and form tips',
      'Log completed sets manually or launch the AI camera coach',
    ],
    systemOutput:
      'Organizes weekly training and recovery days while keeping your previously completed sessions saved.',
    screenPreviewTitle: 'Today’s Workout Plan',
    screenPreviewItems: [
      { label: '01. Dumbbell Shoulder Press', value: '4 sets × 12 reps · 60s rest' },
      { label: '02. Dumbbell Lateral Raises', value: '3 sets × 15 reps · 45s rest' },
      { label: '03. Bodyweight Push-Ups', value: '4 sets × 15 reps · 60s rest' },
      { label: '04. Plank Core Hold', value: '3 sets × 45 secs · 45s rest' },
    ],
  },
  {
    number: '03',
    title: 'Train with AI Form Coach',
    summary:
      'Use your phone camera during exercises to count repetitions automatically and receive real-time posture and pacing cues.',
    userInputs: [
      'Place your phone so your full body is visible in frame',
      'Hold your starting position to begin pose tracking',
      'Follow live on-screen and voice cues on every repetition',
    ],
    systemOutput:
      'Counts completed reps, checks range of motion, and alerts you when form deviations occur.',
    screenPreviewTitle: 'Live Camera Form Coach',
    screenPreviewItems: [
      { label: 'Pose Tracking', value: 'Real-Time Joint & Posture Guide' },
      { label: 'Rep Counting', value: 'Counts Full, Controlled Reps' },
      { label: 'Voice Coaching', value: 'Hands-Free Posture Reminders' },
      { label: 'Live Accuracy', value: 'Real-Time Movement Feedback' },
    ],
  },
  {
    number: '04',
    title: 'Track Workouts & Progress',
    summary:
      'Review saved workout sessions, total sets and reps lifted, workout consistency, and post-set form summaries.',
    userInputs: [
      'Tap Finish Workout when your daily exercises are complete',
      'Inspect completed sets, repetitions, and workout duration',
      'Track form improvements and training volume across weeks',
    ],
    systemOutput:
      'Stores every completed session in your history so you can monitor progression and adjust plans safely.',
    screenPreviewTitle: 'Workout History & Progress',
    screenPreviewItems: [
      { label: 'Completed Sessions', value: 'Logged Automatically After Sets' },
      { label: 'Training Volume', value: 'Sets, Reps & Weight History' },
      { label: 'Form Feedback', value: 'Post-Set Form Summary Saved' },
      { label: 'Weekly Consistency', value: 'Streak & Progress Tracking' },
    ],
  },
];

const SCAN_ANGLES = [
  {
    key: 'Front View',
    image: scanFrontImg,
    check: 'Shoulder & Hip Alignment',
    finding: 'Balanced posture alignment · Personalized split ready',
  },
  {
    key: 'Side View',
    image: scanSideImg,
    check: 'Spine & Pelvic Alignment',
    finding: 'Natural spine alignment · Core stability focus',
  },
];

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-pose-tracking',
    question: 'How does FitSense check my exercise form without wearable sensors?',
    answer:
      'FitSense uses your phone camera to track key body joints in real time during your workout. It checks your starting posture, follows your range of motion, and gives you visual and audio cues if you swing your body or cut a repetition short.',
  },
  {
    id: 'faq-equipment',
    question: 'Do I need a full gym setup to receive personalized workouts?',
    answer:
      'No. When setting up your profile, you choose the exact equipment you have available, such as bodyweight only, dumbbells, barbells, kettlebells, or resistance bands. FitSense builds your 7-day workout plan around your selected gear and training days.',
  },
  {
    id: 'faq-body-scan',
    question: 'How does the 2-angle AI body scan work?',
    answer:
      'The mobile app guides you through taking front and side full-body photos. It reviews your posture alignment and overall body frame to help recommend a balanced weekly workout routine tailored to your goals.',
  },
  {
    id: 'faq-past-workouts',
    question: 'What happens to my completed workouts if I update my weekly plan?',
    answer:
      'FitSense protects your training history. Regenerating your routine updates only today and upcoming days in the week while keeping your completed workouts and logged sessions saved.',
  },
  {
    id: 'faq-progress-tracking',
    question: 'How can I track my fitness progress over time?',
    answer:
      'After every workout, FitSense saves your completed exercises, sets, repetitions, and form feedback to your training history. You can review your past sessions anytime to stay consistent and see how your form and training volume progress week by week.',
  },
  {
    id: 'faq-refund-policy',
    question: 'What is the FitSense Refund Policy for Pro subscriptions?',
    answer:
      'Paid Monthly (₱299/mo) and Yearly (₱2,388/yr) subscribers can request a refund anytime from Membership or the Web Customer Portal for admin review. Approved refunds are sent back to your original PayMongo payment method (GCash, Maya, GrabPay, or Card) and immediately revert Pro access back to Free. The 14-day Free Trial is unbilled and requires no payment method, so no refund applies.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onAdminLogin,
  onLoginSuccess,
  currentUser,
  onNavigateToCustomer,
}) => {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('fitsense_landing_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const isDark = theme === 'dark';

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [showRefundPolicy, setShowRefundPolicy] = useState(false);
  const [loginModalMode, setLoginModalMode] = useState<'customer' | 'admin'>('admin');
  const [loginModalAuthMode, setLoginModalAuthMode] = useState<'login' | 'register'>('login');
  const [activeNavSection, setActiveNavSection] = useState('home');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [heroParallaxY, setHeroParallaxY] = useState(0);

  const [selectedExerciseIdx, setSelectedExerciseIdx] = useState(0);
  const [isHudMotionPlaying, setIsHudMotionPlaying] = useState(true);
  const [simProgress, setSimProgress] = useState(0);
  const [simRepCount, setSimRepCount] = useState(1);
  const [heroTilt, setHeroTilt] = useState({ rotateX: 0, rotateY: 0 });

  const [selectedScanAngleIdx, setSelectedScanAngleIdx] = useState(0);
  const [isScanAutoPlaying, setIsScanAutoPlaying] = useState(true);
  const [activeCapIdx, setActiveCapIdx] = useState(0);
  const [isCapAutoPlaying, setIsCapAutoPlaying] = useState(true);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [isStepAutoPlaying, setIsStepAutoPlaying] = useState(true);
  const [openFaqId, setOpenFaqId] = useState<string>(FAQ_ITEMS[0].id);
  const [pendingCheckoutPlan, setPendingCheckoutPlan] = useState<'MONTHLY' | 'YEARLY' | null>(null);

  const toggleTheme = () => {
    const nextTheme = isDark ? 'light' : 'dark';
    setTheme(nextTheme);
    try {
      localStorage.setItem('fitsense_landing_theme', nextTheme);
    } catch {
      // Ignore storage errors when restricted
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      setScrollProgress(pct);
      setHeroParallaxY(Math.min(28, scrollTop * 0.05));

      const sections = ['home', 'about', 'features', 'how-it-works', 'pricing', 'faq'];
      for (let i = sections.length - 1; i >= 0; i--) {
        const el = document.getElementById(sections[i]);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 180) {
            setActiveNavSection(sections[i]);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const scrollToHash = () => {
      const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
      if (rawHash && rawHash !== 'customer') {
        const el = document.getElementById(rawHash);
        if (el) {
          window.setTimeout(() => {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }
      }
    };
    scrollToHash();
    window.addEventListener('hashchange', scrollToHash);
    return () => window.removeEventListener('hashchange', scrollToHash);
  }, []);

  useEffect(() => {
    if (!isHudMotionPlaying) return;

    let animationFrameId: number;
    let startTimestamp: number | null = null;
    const cycleDurationMs = 3400;

    const step = (timestamp: number) => {
      if (startTimestamp === null) startTimestamp = timestamp;
      const elapsed = timestamp - startTimestamp;
      const cyclePos = (elapsed % cycleDurationMs) / cycleDurationMs;
      const wave = 0.5 - 0.5 * Math.cos(cyclePos * Math.PI * 2);
      setSimProgress(wave);

      const currentRep = (Math.floor(elapsed / cycleDurationMs) % 12) + 1;
      setSimRepCount(currentRep);

      animationFrameId = window.requestAnimationFrame(step);
    };

    animationFrameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(animationFrameId);
  }, [isHudMotionPlaying, selectedExerciseIdx]);

  useEffect(() => {
    if (!isScanAutoPlaying) return;
    const timer = window.setInterval(() => {
      setSelectedScanAngleIdx((prev) => (prev + 1) % SCAN_ANGLES.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isScanAutoPlaying, selectedScanAngleIdx]);

  useEffect(() => {
    if (!isCapAutoPlaying) return;
    const timer = window.setInterval(() => {
      setActiveCapIdx((prev) => (prev + 1) % CAPABILITY_CARDS.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isCapAutoPlaying]);

  useEffect(() => {
    if (!isStepAutoPlaying) return;
    const timer = window.setInterval(() => {
      setActiveStepIdx((prev) => (prev + 1) % WORKFLOW_STEPS.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isStepAutoPlaying]);

  const scrollToSection = (
    e: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>,
    sectionId: string,
    stepIdx?: number
  ) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    setActiveNavSection(sectionId);
    if (typeof stepIdx === 'number') {
      setActiveStepIdx(stepIdx);
      setIsStepAutoPlaying(false);
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState(null, '', `#${sectionId}`);
    }
  };

  const [verifiedSub, setVerifiedSub] = useState<CustomerSubscriptionInfo | null>(null);

  useEffect(() => {
    if (!currentUser || currentUser.role !== 'CUSTOMER') {
      setVerifiedSub(null);
      return;
    }
    const token = localStorage.getItem('fitsense_admin_token') || '';
    checkUserSubscriptionStatus(currentUser, token).then((info) => {
      if (info && info.isSubscribed) {
        setVerifiedSub(info);
      }
    });
  }, [currentUser]);

  const customerSub = React.useMemo(() => {
    if (!currentUser || currentUser.role !== 'CUSTOMER') return null;
    return verifiedSub || getCustomerActiveSubscription(currentUser);
  }, [currentUser, verifiedSub]);
  const isAlreadySubscribed = Boolean(customerSub?.isSubscribed);

  const customerDisplayName = currentUser?.firstName
    ? `${currentUser.firstName} ${currentUser.lastName || ''}`.trim()
    : currentUser?.name || currentUser?.email?.split('@')[0] || 'Athlete';
  const customerInitials = (
    (currentUser?.firstName?.charAt(0) || '') + (currentUser?.lastName?.charAt(0) || '')
  ).toUpperCase() || customerDisplayName.slice(0, 2).toUpperCase() || 'FA';
  const customerFirstName = currentUser?.firstName || customerDisplayName.split(' ')[0];
  const customerIsPaid = Boolean(customerSub?.isSubscribed);

  const handlePlanSelection = async (plan: 'MONTHLY' | 'YEARLY') => {
    const storedToken = localStorage.getItem('fitsense_admin_token') || '';
    const rawUser = localStorage.getItem('fitsense_admin_user');
    const storedUser = currentUser || (rawUser ? JSON.parse(rawUser) : null);

    // User must log in first before checking out!
    if (!storedToken || !storedUser || storedUser.role !== 'CUSTOMER') {
      openLoginModal('customer', plan);
      return;
    }

    // Authenticated customer -> If they already have an active current plan, redirect to their dashboard!
    if (isAlreadySubscribed || customerIsPaid) {
      try {
        sessionStorage.setItem(
          'fitsense_active_plan_notice',
          `Welcome back! You already have an active FitSense Pro ${customerSub?.tier === 'YEARLY' ? 'Yearly' : 'Monthly'
          } plan (${customerSub?.daysRemaining || 30} days remaining). Redirected to your dashboard.`
        );
      } catch { }
      if (onNavigateToCustomer) {
        onNavigateToCustomer();
      } else {
        window.location.hash = 'customer';
      }
      return;
    }

    const existingSub = await checkUserSubscriptionStatus(storedUser, storedToken);
    if (existingSub && existingSub.isSubscribed) {
      try {
        sessionStorage.setItem(
          'fitsense_active_plan_notice',
          `Welcome back! You already have an active FitSense Pro ${existingSub.tier === 'YEARLY' ? 'Yearly' : 'Monthly'
          } plan (${existingSub.daysRemaining} days remaining). Redirected to your dashboard.`
        );
      } catch { }
      if (onNavigateToCustomer) {
        onNavigateToCustomer();
      } else {
        window.location.hash = 'customer';
      }
      return;
    }

    // Authenticated customer without active subscription -> Proceed to PayMongo checkout
    await redirectToPaymongoCheckout(plan, storedToken, storedUser);
  };

  const openLoginModal = (
    mode: 'customer' | 'admin' = 'admin',
    checkoutPlan: 'MONTHLY' | 'YEARLY' | null = null,
    authMode: 'login' | 'register' = 'login'
  ) => {
    setLoginModalMode(mode);
    setLoginModalAuthMode(authMode);
    setPendingCheckoutPlan(checkoutPlan);
    setMobileMenuOpen(false);
    setIsLoginModalOpen(true);
  };

  const handleLoginClick = (e: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => {
    e.preventDefault();
    openLoginModal('customer');
  };

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xRatio = (e.clientX - rect.left) / rect.width - 0.5;
    const yRatio = (e.clientY - rect.top) / rect.height - 0.5;
    setHeroTilt({
      rotateX: Number((-yRatio * 4).toFixed(2)),
      rotateY: Number((xRatio * 5).toFixed(2)),
    });
  };

  const handleHeroMouseLeave = () => {
    setHeroTilt({ rotateX: 0, rotateY: 0 });
  };

  const activeSample = TRACKED_EXERCISE_SAMPLES[selectedExerciseIdx];
  const activeStep = WORKFLOW_STEPS[activeStepIdx];
  const activeScanAngle = SCAN_ANGLES[selectedScanAngleIdx];

  const currentJoints: JointPoint[] = activeSample.startPose.map((pt, idx) => {
    const peak = activeSample.peakPose[idx] || pt;
    return {
      x: pt.x + (peak.x - pt.x) * simProgress,
      y: pt.y + (peak.y - pt.y) * simProgress,
    };
  });

  const liveAngleValue = Math.round(
    activeSample.minAngle + (activeSample.maxAngle - activeSample.minAngle) * simProgress
  );

  const repPhaseLabel =
    simProgress < 0.25
      ? 'Posture Locked'
      : simProgress < 0.72
        ? 'Concentric Drive'
        : 'Lockout Verified';

  const highlightedJoint =
    currentJoints[activeSample.primaryJointIdx] || currentJoints[2] || { x: 240, y: 80 };

  const activeLogo = isDark ? logoLight : logoDark;

  return (
    <div
      className={`min-h-screen w-full overflow-x-clip transition-colors duration-300 selection:bg-[#C8102E] selection:text-white ${isDark ? 'bg-[#0B0B0D] text-white' : 'bg-[#F8FAFC] text-[#0F172A]'
        }`}
      style={{ fontFamily: "'DM Sans', sans-serif", overflowX: 'clip' }}
    >
      <header className="sticky top-0 z-50 w-full px-3 sm:px-6 lg:px-8 pt-3 sm:pt-4 pointer-events-none">
        <div
          style={
            isDark
              ? {
                background:
                  'linear-gradient(135deg, rgba(11, 11, 15, 0.94) 0%, rgba(15, 23, 42, 0.96) 52%, rgba(200, 16, 46, 0.12) 100%)',
                backdropFilter: 'blur(22px) saturate(180%)',
                WebkitBackdropFilter: 'blur(22px) saturate(180%)',
              }
              : undefined
          }
          className={`pointer-events-auto max-w-6xl mx-auto rounded-2xl border transition-all duration-300 relative overflow-hidden ${isDark
            ? 'bg-[#0B0B0D]/90 border-white/20 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6),inset_0_1px_1px_0_rgba(255,255,255,0.24),inset_0_-1px_1px_0_rgba(255,255,255,0.06)]'
            : 'bg-white/90 backdrop-blur-xl border-slate-300/90 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.12),inset_0_1px_0_0_rgba(255,255,255,0.8)]'
            }`}
        >
          {isDark && (
            <div
              className="absolute top-0 inset-x-8 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent pointer-events-none"
              aria-hidden="true"
            />
          )}

          <div
            className="absolute bottom-0 left-0 h-[2px] bg-[#C8102E] transition-all duration-150"
            style={{ width: `${scrollProgress}%` }}
            aria-hidden="true"
          />

          <div className="px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
            <a
              href="#home"
              onClick={(e) => scrollToSection(e, 'home')}
              className="flex items-center gap-2.5 py-1.5 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C8102E]"
              aria-label="FitSense Home"
            >
              <img
                src={activeLogo}
                alt="FitSense"
                className="h-7 sm:h-8 w-auto object-contain"
              />
            </a>

            <nav className="hidden md:flex items-center gap-1 lg:gap-2" aria-label="Primary Navigation">
              {[
                { label: 'About', id: 'about' },
                { label: 'Features', id: 'features' },
                { label: 'How It Works', id: 'how-it-works' },
                { label: 'Pricing', id: 'pricing' },
                { label: 'FAQ', id: 'faq' },
              ].map((item) => {
                const isCurrent = activeNavSection === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => scrollToSection(e, item.id)}
                    className={`min-h-[38px] px-3.5 inline-flex items-center text-xs sm:text-sm font-medium rounded-xl transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E] ${isCurrent
                      ? isDark
                        ? 'text-white font-semibold bg-white/[0.11] border border-white/15 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]'
                        : 'text-[#0F172A] font-bold bg-slate-100'
                      : isDark
                        ? 'text-[#E4E4E7] hover:text-white hover:bg-white/[0.07]'
                        : 'text-[#334155] hover:text-[#0F172A] hover:bg-slate-100/70'
                      }`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>

            <div className="hidden md:flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-pressed={!isDark}
                className={`w-[38px] h-[38px] rounded-xl inline-flex items-center justify-center border transition-all duration-200 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E] ${isDark
                  ? 'bg-white/[0.07] hover:bg-white/[0.14] text-white border-white/20 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]'
                  : 'bg-slate-100 hover:bg-slate-200 text-[#0F172A] border-slate-300'
                  }`}
              >
                {isDark ? (
                  <Sun className="w-4 h-4 text-[#F59E0B]" />
                ) : (
                  <Moon className="w-4 h-4 text-[#C8102E]" />
                )}
              </button>

              {/* Customer Access / Login */}
              {currentUser && currentUser.role === 'CUSTOMER' ? (
                <button
                  type="button"
                  onClick={onNavigateToCustomer}
                  title="Go to Customer Dashboard"
                  aria-label="Go to Customer Dashboard"
                  className={`flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border transition-all cursor-pointer select-none ${isDark
                    ? 'bg-white/[0.08] hover:bg-white/[0.14] border-white/20 text-white shadow-sm'
                    : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800 shadow-xs'
                    }`}
                >
                  <div className="relative w-8 h-8 rounded-full bg-gradient-to-br from-[#8B0000] to-red-700 text-white font-extrabold text-xs flex items-center justify-center shrink-0 border border-white/30">
                    <span>{customerInitials}</span>
                    <span
                      className={`absolute bottom-0 right-0 w-2 h-2 rounded-full border border-[#0F172A] ${customerIsPaid ? 'bg-emerald-400' : 'bg-blue-400'
                        }`}
                    />
                  </div>
                  <div className="text-left hidden sm:block">
                    <p className={`text-xs font-bold leading-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {customerFirstName}
                    </p>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-300 transition-transform hidden sm:block" />
                </button>
              ) : (
                <a
                  href="#login"
                  onClick={handleLoginClick}
                  className={`group min-h-[38px] px-3.5 py-1.5 rounded-xl font-semibold text-xs tracking-wide inline-flex items-center gap-1.5 border transition-all duration-200 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E] ${isDark
                    ? 'bg-[#C8102E]/25 hover:bg-[#C8102E] text-white border-[#EF4444]/55 hover:border-[#C8102E] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25),0_0_20px_-6px_rgba(200,16,46,0.45)]'
                    : 'bg-[#C8102E] hover:bg-[#a80d26] text-white border-[#C8102E] shadow-sm'
                    }`}
                >
                  <LogIn
                    className={`w-3.5 h-3.5 transition-colors ${isDark ? 'text-[#F87171] group-hover:text-white' : 'text-white'
                      }`}
                  />
                  <span>Log In</span>
                </a>
              )}
            </div>

            <div className="flex md:hidden items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-pressed={!isDark}
                className={`w-[40px] h-[40px] rounded-xl inline-flex items-center justify-center border cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] ${isDark
                  ? 'bg-white/[0.08] text-white border-white/20 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]'
                  : 'bg-slate-100 text-[#0F172A] border-slate-300'
                  }`}
              >
                {isDark ? (
                  <Sun className="w-4 h-4 text-[#F59E0B]" />
                ) : (
                  <Moon className="w-4 h-4 text-[#C8102E]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-navigation-menu"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] ${isDark
                  ? 'bg-white/[0.08] hover:bg-white/[0.14] text-white border-white/20 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]'
                  : 'bg-slate-100 hover:bg-slate-200 text-[#0F172A] border-slate-300'
                  }`}
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                <span>{mobileMenuOpen ? 'Close' : 'Menu'}</span>
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <nav
              id="mobile-navigation-menu"
              aria-label="Mobile Navigation"
              className={`md:hidden border-t px-4 pt-2 pb-4 space-y-1.5 ${isDark ? 'bg-white/[0.04] border-white/15' : 'bg-white/95 border-slate-200'
                }`}
            >
              {[
                { label: 'About', id: 'about' },
                { label: 'Features', id: 'features' },
                { label: 'How It Works', id: 'how-it-works' },
                { label: 'Pricing', id: 'pricing' },
                { label: 'FAQ', id: 'faq' },
              ].map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => scrollToSection(e, item.id)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl flex items-center text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] ${isDark
                    ? 'text-[#E4E4E7] hover:text-white hover:bg-white/10'
                    : 'text-[#334155] hover:text-[#0F172A] hover:bg-slate-100'
                    }`}
                >
                  {item.label}
                </a>
              ))}
              <div className="pt-2 space-y-2">
                {currentUser && currentUser.role === 'CUSTOMER' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateToCustomer?.();
                    }}
                    className={`min-h-[44px] w-full px-4 py-2 rounded-xl flex items-center justify-between border transition-all cursor-pointer ${isDark
                      ? 'bg-white/10 hover:bg-white/15 border-white/20 text-white'
                      : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="relative w-7 h-7 rounded-full bg-gradient-to-br from-[#8B0000] to-red-700 text-white font-extrabold text-xs flex items-center justify-center shrink-0 border border-white/30">
                        <span>{customerInitials}</span>
                        <span
                          className={`absolute bottom-0 right-0 w-2 h-2 rounded-full border border-[#0F172A] ${customerIsPaid ? 'bg-emerald-400' : 'bg-blue-400'
                            }`}
                        />
                      </div>
                      <div className="text-left">
                        <p className="text-xs font-bold leading-tight">{customerFirstName}</p>
                      </div>
                    </div>
                    <span className="text-xs text-zinc-400 font-medium">Dashboard →</span>
                  </button>
                ) : (
                  <a
                    href="#login"
                    onClick={handleLoginClick}
                    className="min-h-[42px] w-full px-4 py-2 rounded-xl bg-[#C8102E] hover:bg-[#a80d26] text-white font-semibold text-sm flex items-center justify-center gap-2 border border-white/20 transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E]"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Log In</span>
                  </a>
                )}
              </div>
            </nav>
          )}
        </div>
      </header>

      <main>
        <section
          id="home"
          className={`relative w-full overflow-hidden -mt-20 pt-28 sm:pt-32 pb-6 sm:pb-8 border-b transition-colors duration-300 ${isDark
            ? 'bg-[#07070B] border-white/[0.08]'
            : 'bg-[#F8FAFC] border-slate-200'
            }`}
        >
          <div
            className="absolute inset-0 pointer-events-none select-none"
            aria-hidden="true"
            style={{
              backgroundImage: isDark
                ? 'linear-gradient(to right, rgba(255, 255, 255, 0.065) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.065) 1px, transparent 1px)'
                : 'linear-gradient(to right, rgba(15, 23, 42, 0.065) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.065) 1px, transparent 1px)',
              backgroundSize: '56px 56px',
              maskImage:
                'radial-gradient(ellipse 80% 70% at 50% 34%, #000 30%, transparent 100%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 80% 70% at 50% 34%, #000 30%, transparent 100%)',
            }}
          />

          <div
            className="absolute inset-0 pointer-events-none select-none"
            aria-hidden="true"
            style={{
              background: isDark
                ? 'radial-gradient(ellipse 62% 48% at 50% 28%, rgba(200, 16, 46, 0.24) 0%, rgba(200, 16, 46, 0.06) 48%, transparent 78%)'
                : 'radial-gradient(ellipse 62% 48% at 50% 28%, rgba(200, 16, 46, 0.11) 0%, rgba(200, 16, 46, 0.03) 48%, transparent 78%)',
            }}
          />

          <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <RevealBlock className="text-center max-w-3xl mx-auto flex flex-col items-center">
              <div
                className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-xs font-mono font-bold uppercase tracking-wider mb-6 ${isDark
                  ? 'bg-white/[0.04] border-white/15 text-[#F87171] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]'
                  : 'bg-white border-slate-300 text-[#C8102E] shadow-xs'
                  }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                <span>AI Vision Engine · Live Pose Tracking</span>
              </div>

              <h1
                className={`text-4xl sm:text-6xl lg:text-[64px] font-extrabold tracking-tight leading-[1.08] ${isDark ? 'text-white' : 'text-[#0F172A]'
                  }`}
              >
                Train <span className={isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}>Smarter.</span>{' '}
                <span className="block sm:inline">
                  Move <span className={isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}>Better.</span>
                </span>
              </h1>

              <p
                className={`text-sm sm:text-base lg:text-lg leading-relaxed max-w-2xl mt-5 ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                  }`}
              >
                Your AI-powered gym companion for personalized workouts, exercise form guidance, and smarter fitness progress.
              </p>
            </RevealBlock>

            <RevealBlock className="mt-9 sm:mt-11 max-w-3xl mx-auto" delayMs={120}>
              <div
                onMouseMove={handleHeroMouseMove}
                onMouseLeave={handleHeroMouseLeave}
                style={{
                  transform: `translateY(${-heroParallaxY * 0.5}px) perspective(1200px) rotateX(${heroTilt.rotateX * 0.6}deg) rotateY(${heroTilt.rotateY * 0.6}deg)`,
                  transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
                className={`relative rounded-2xl border overflow-hidden transition-colors duration-300 ${isDark
                  ? 'bg-[#0C0C14]/90 border-white/15 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85),0_0_40px_-10px_rgba(200,16,46,0.22),inset_0_1px_0_0_rgba(255,255,255,0.12)]'
                  : 'bg-white/95 border-slate-300 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.14)]'
                  }`}
              >
                <div
                  className={`px-4 sm:px-5 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${isDark
                    ? 'bg-[#10101A] border-white/10'
                    : 'bg-slate-50 border-slate-200'
                    }`}
                >
                  <div className="flex items-center gap-2">
                    <Camera className={`w-4 h-4 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}`} />
                    <span
                      className={`text-xs font-bold tracking-wide ${isDark ? 'text-white' : 'text-[#0F172A]'
                        }`}
                    >
                      FitSense AI Vision HUD
                    </span>
                    <span
                      className={`hidden sm:inline-block text-[11px] font-mono px-2 py-0.5 rounded ${isDark
                        ? 'bg-white/[0.06] text-[#A1A1AA]'
                        : 'bg-slate-200/80 text-[#475569]'
                        }`}
                    >
                      {activeSample.jointCheck} · Target {activeSample.targetAngleLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[#C8102E] text-white">
                      {repPhaseLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsHudMotionPlaying((prev) => !prev)}
                      aria-label={isHudMotionPlaying ? 'Pause pose simulation' : 'Play pose simulation'}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] ${isDark
                        ? 'bg-white/10 hover:bg-white/15 text-white border-white/15'
                        : 'bg-white hover:bg-slate-100 text-[#0F172A] border-slate-300'
                        }`}
                    >
                      {isHudMotionPlaying ? (
                        <>
                          <Pause className="w-3 h-3" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3" />
                          <span>Play</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div
                  className={`relative h-[220px] sm:h-[245px] w-full overflow-hidden transition-colors duration-300 ${isDark ? 'bg-[#08080E]' : 'bg-[#F1F5F9]'
                    }`}
                >
                  <div
                    className={`absolute top-3 left-3 sm:top-4 sm:left-4 z-10 border rounded-xl px-3.5 py-2 flex items-center gap-3 ${isDark
                      ? 'bg-[#12121C]/95 border-white/15'
                      : 'bg-white/95 border-slate-300 shadow-xs'
                      }`}
                  >
                    <div>
                      <span
                        className={`block text-[10px] font-bold uppercase ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
                          }`}
                      >
                        Rep Counter
                      </span>
                      <span
                        className={`text-base sm:text-lg font-extrabold font-mono ${isDark ? 'text-white' : 'text-[#0F172A]'
                          }`}
                      >
                        {String(simRepCount).padStart(2, '0')} / 12
                      </span>
                    </div>
                    <div className={`h-7 w-px ${isDark ? 'bg-white/15' : 'bg-slate-300'}`} />
                    <div>
                      <span
                        className={`block text-[10px] font-bold uppercase ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
                          }`}
                      >
                        Joint Angle
                      </span>
                      <span
                        className={`text-base sm:text-lg font-extrabold font-mono ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'
                          }`}
                      >
                        {liveAngleValue}°
                      </span>
                    </div>
                  </div>

                  <div
                    className={`hidden sm:flex absolute top-4 right-4 z-10 border rounded-lg px-2.5 py-1.5 items-center gap-1.5 ${isDark
                      ? 'bg-[#12121C]/95 border-white/10'
                      : 'bg-white/95 border-slate-300 shadow-xs'
                      }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                    <span
                      className={`text-[11px] font-mono font-semibold ${isDark ? 'text-[#D4D4D8]' : 'text-[#0F172A]'
                        }`}
                    >
                      Pose Tracking Active
                    </span>
                  </div>

                  <svg
                    viewBox="0 0 440 215"
                    className="w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    <g
                      stroke={isDark ? '#FFFFFF' : '#0F172A'}
                      strokeOpacity={isDark ? '0.06' : '0.07'}
                      strokeWidth="1"
                    >
                      <line x1="0" y1="55" x2="440" y2="55" />
                      <line x1="0" y1="108" x2="440" y2="108" />
                      <line x1="0" y1="160" x2="440" y2="160" />
                      <line x1="140" y1="0" x2="140" y2="215" />
                      <line x1="240" y1="0" x2="240" y2="215" />
                      <line x1="340" y1="0" x2="340" y2="215" />
                    </g>

                    <circle
                      cx="240"
                      cy="112"
                      r="76"
                      fill="none"
                      stroke="#C8102E"
                      strokeOpacity={isDark ? '0.16' : '0.18'}
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                    <circle
                      cx="240"
                      cy="112"
                      r="48"
                      fill="none"
                      stroke={isDark ? '#FFFFFF' : '#0F172A'}
                      strokeOpacity={isDark ? '0.08' : '0.1'}
                      strokeWidth="1"
                    />

                    <line
                      x1="150"
                      y1="198"
                      x2="330"
                      y2="198"
                      stroke={isDark ? '#FFFFFF' : '#0F172A'}
                      strokeOpacity={isDark ? '0.15' : '0.25'}
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                    />

                    <circle
                      cx={highlightedJoint.x}
                      cy={highlightedJoint.y}
                      r="16"
                      fill="none"
                      stroke="#C8102E"
                      strokeOpacity={isDark ? '0.45' : '0.55'}
                      strokeWidth="1.8"
                      strokeDasharray="3 3"
                    />

                    <g
                      stroke={isDark ? '#EF4444' : '#C8102E'}
                      strokeWidth="3.4"
                      strokeLinecap="round"
                      opacity="0.95"
                    >
                      {SKELETON_EDGES.map(([fromIdx, toIdx], edgeIdx) => {
                        const p1 = currentJoints[fromIdx];
                        const p2 = currentJoints[toIdx];
                        if (!p1 || !p2) return null;
                        return (
                          <line
                            key={edgeIdx}
                            x1={p1.x}
                            y1={p1.y}
                            x2={p2.x}
                            y2={p2.y}
                          />
                        );
                      })}
                    </g>

                    {currentJoints.map((pt, idx) => (
                      <circle
                        key={idx}
                        cx={pt.x}
                        cy={pt.y}
                        r={idx === 0 ? 6.5 : 5}
                        fill="#FFFFFF"
                        stroke={isDark ? '#C8102E' : '#0F172A'}
                        strokeWidth="2.8"
                      />
                    ))}

                    <g
                      transform={`translate(${Math.min(375, highlightedJoint.x + 14)}, ${Math.max(
                        24,
                        highlightedJoint.y - 8
                      )})`}
                    >
                      <rect
                        x="0"
                        y="-14"
                        width="42"
                        height="20"
                        rx="4"
                        fill={isDark ? '#14141C' : '#0F172A'}
                        stroke="#C8102E"
                        strokeOpacity="0.85"
                        strokeWidth="1.2"
                      />
                      <text
                        x="21"
                        y="-1"
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="10"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        {liveAngleValue}°
                      </text>
                    </g>
                  </svg>

                  <div
                    className={`absolute bottom-3 inset-x-3 sm:inset-x-4 px-3.5 py-2 rounded-xl border backdrop-blur-md flex items-center justify-between gap-3 ${isDark
                      ? 'bg-[#0D0D14]/90 border-white/10'
                      : 'bg-white/90 border-slate-300'
                      }`}
                  >
                    <p
                      className={`text-xs font-medium truncate ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                        }`}
                    >
                      <span className={`font-bold ${isDark ? 'text-[#F87171]' : 'text-[#C8102E]'}`}>
                        Form Cue:{' '}
                      </span>
                      <span className={isDark ? 'text-white' : 'text-[#0F172A]'}>
                        {activeSample.liveCue}
                      </span>
                    </p>
                    <div
                      className={`hidden sm:block w-24 h-1.5 rounded-full overflow-hidden shrink-0 ${isDark ? 'bg-white/10' : 'bg-slate-200'
                        }`}
                    >
                      <div
                        className="h-full bg-[#C8102E] transition-all duration-75"
                        style={{ width: `${Math.round(simProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div
                  className={`p-3 sm:p-3.5 border-t flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${isDark
                    ? 'bg-[#0E0E17] border-white/10'
                    : 'bg-slate-50 border-slate-200'
                    }`}
                >
                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    role="group"
                    aria-label="Sample tracked exercises"
                  >
                    {TRACKED_EXERCISE_SAMPLES.map((sample, idx) => {
                      const isSelected = idx === selectedExerciseIdx;
                      return (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => setSelectedExerciseIdx(idx)}
                          aria-pressed={isSelected}
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-all duration-200 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] ${isSelected
                            ? isDark
                              ? 'bg-[#C8102E]/25 text-white border-[#EF4444]/60 shadow-xs'
                              : 'bg-red-50 text-[#991B1B] border-red-300 font-bold'
                            : isDark
                              ? 'bg-white/[0.04] text-[#D4D4D8] border-white/10 hover:text-white hover:border-white/25'
                              : 'bg-white text-[#334155] border-slate-300 hover:text-[#0F172A]'
                            }`}
                        >
                          <Dumbbell
                            className={`w-3.5 h-3.5 ${isSelected
                              ? isDark
                                ? 'text-[#F87171]'
                                : 'text-[#C8102E]'
                              : isDark
                                ? 'text-[#A1A1AA]'
                                : 'text-[#475569]'
                              }`}
                          />
                          <span>{sample.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-end gap-2 shrink-0">
                    <a
                      href="#features"
                      onClick={(e) => scrollToSection(e, 'features')}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#C8102E] hover:bg-[#a80d26] active:scale-[0.98] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25)] transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E]"
                    >
                      <span>Explore Features</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </RevealBlock>
          </div>

          <RevealBlock className="relative z-10 mt-12 sm:mt-16 w-full" delayMs={200}>
            <div
              className={`w-full py-4 sm:py-5 border-y transition-colors duration-300 ${isDark
                ? 'bg-[#1B1B22] border-white/10'
                : 'bg-[#E2E8F0]/80 border-slate-300/90'
                }`}
              aria-label="FitSense Capability Highlights"
            >
              <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-wrap lg:flex-nowrap items-center justify-center lg:justify-between gap-x-4 gap-y-2.5 xl:gap-x-6">
                  {HERO_STRIP_INDICATORS.map((item) => {
                    const IconComponent = item.icon;
                    return (
                      <div
                        key={item.label}
                        className={`inline-flex items-center gap-2 whitespace-nowrap transition-colors ${isDark
                          ? 'text-[#E4E4E7] hover:text-white'
                          : 'text-[#1E293B] hover:text-[#0F172A]'
                          }`}
                      >
                        <IconComponent
                          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'
                            }`}
                        />
                        <span className="text-[11px] xl:text-xs font-extrabold uppercase tracking-wide">
                          {item.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </RevealBlock>
        </section>

        <section
          id="about"
          className={`py-16 sm:py-20 lg:py-24 border-b transition-colors duration-300 ${isDark
            ? 'bg-[#0B0B0D] border-white/[0.08]'
            : 'bg-white border-slate-200'
            }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <RevealBlock className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
              <div className="max-w-2xl">
                <span
                  className={`inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-[#F87171]' : 'text-[#C8102E]'
                    }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                  <span>Posture & Body Scan · {activeScanAngle.key}</span>
                </span>
                <h2
                  className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#0F172A]'
                    }`}
                >
                  Why use <span className={isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}>FitSense?</span>
                </h2>
                <p
                  className={`text-sm sm:text-base mt-2.5 leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                    }`}
                >
                  Designed as your AI fitness companion, FitSense brings real-time exercise form coaching and personalized workout plans to your everyday training.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsScanAutoPlaying((prev) => !prev)}
                className={`min-h-[40px] self-start md:self-auto px-3.5 py-2 rounded-lg text-xs font-bold border inline-flex items-center gap-2 cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] ${isDark
                  ? 'bg-[#131318] hover:bg-[#1A1A22] text-white border-white/15'
                  : 'bg-slate-100 hover:bg-slate-200 text-[#0F172A] border-slate-300'
                  }`}
              >
                {isScanAutoPlaying ? (
                  <>
                    <Pause className={`w-3.5 h-3.5 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}`} />
                    <span>Auto-Advance On</span>
                  </>
                ) : (
                  <>
                    <Play className={`w-3.5 h-3.5 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}`} />
                    <span>Resume Auto-Advance</span>
                  </>
                )}
              </button>
            </RevealBlock>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              <RevealBlock className="lg:col-span-6 flex">
                <div
                  className={`w-full rounded-2xl border overflow-hidden flex flex-col justify-between transition-colors duration-300 ${isDark
                    ? 'bg-[#0C0C12] border-white/15 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.75)]'
                    : 'bg-white border-slate-200/90 shadow-lg'
                    }`}
                >
                  <div
                    className={`px-4 sm:px-5 py-3 border-b flex items-center justify-between gap-2 ${isDark
                      ? 'bg-[#111119] border-white/10'
                      : 'bg-slate-50 border-slate-200'
                      }`}
                  >
                    <div className="flex items-center gap-2">
                      <ScanLine className={`w-4 h-4 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}`} />
                      <span
                        className={`text-xs font-bold tracking-wide ${isDark ? 'text-white' : 'text-[#0F172A]'
                          }`}
                      >
                        2-Angle Body & Posture Scanner
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold border ${isDark
                          ? 'bg-[#C8102E]/20 text-[#F87171] border-[#C8102E]/40'
                          : 'bg-red-50 text-[#C8102E] border-red-200'
                          }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444] animate-pulse" />
                        <span>0{selectedScanAngleIdx + 1} / 02 · {activeScanAngle.key}</span>
                      </span>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-black border border-white/10">
                      <img
                        key={activeScanAngle.key}
                        src={activeScanAngle.image}
                        alt={`FitSense ${activeScanAngle.key} posture and body scan analysis preview`}
                        className="w-full h-full object-cover object-top brightness-95 contrast-110 transition-opacity duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />

                      <div
                        className="absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-[#EF4444]/80 rounded-tl-sm pointer-events-none"
                        aria-hidden="true"
                      />
                      <div
                        className="absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-[#EF4444]/80 rounded-tr-sm pointer-events-none"
                        aria-hidden="true"
                      />

                      <div
                        className="absolute left-0 right-0 h-0.5 bg-[#EF4444] shadow-[0_0_12px_#EF4444] animate-scan-sweep pointer-events-none"
                        aria-hidden="true"
                      />

                      <div className="absolute bottom-3 left-3 right-3 bg-[#0B0B10]/90 backdrop-blur-md border border-white/15 rounded-xl p-3.5">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#F87171]">
                            <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                            <span>{activeScanAngle.check}</span>
                          </span>
                          <span className="text-[11px] font-mono font-bold text-white bg-[#C8102E] px-2.5 py-0.5 rounded-md">
                            {activeScanAngle.key}
                          </span>
                        </div>
                        <p className="text-xs text-[#E4E4E7]">
                          {activeScanAngle.finding}
                        </p>
                      </div>
                    </div>

                    <div
                      className={`p-1.5 rounded-xl border grid grid-cols-2 gap-1.5 ${isDark
                        ? 'bg-[#08080C] border-white/10'
                        : 'bg-slate-100 border-slate-200/90'
                        }`}
                      role="group"
                      aria-label="Select body scan angle"
                    >
                      {SCAN_ANGLES.map((angle, idx) => {
                        const isSelected = idx === selectedScanAngleIdx;
                        return (
                          <button
                            key={angle.key}
                            type="button"
                            onClick={() => setSelectedScanAngleIdx(idx)}
                            aria-pressed={isSelected}
                            className={`group relative min-h-[54px] px-3 py-2.5 rounded-lg text-left transition-all duration-200 border cursor-pointer flex flex-col justify-between focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] ${isSelected
                              ? isDark
                                ? 'bg-[#161620] text-white border-[#C8102E]/80 shadow-[0_6px_18px_-6px_rgba(200,16,46,0.45),inset_0_1px_0_0_rgba(255,255,255,0.12)]'
                                : 'bg-white text-[#0F172A] border-[#C8102E] shadow-xs'
                              : isDark
                                ? 'bg-transparent text-[#A1A1AA] border-transparent hover:bg-white/[0.04] hover:text-white'
                                : 'bg-transparent text-[#475569] border-transparent hover:bg-white/60 hover:text-[#0F172A]'
                              }`}
                          >
                            <div className="flex items-center justify-between gap-1.5 w-full">
                              <span
                                className={`text-[10px] font-mono font-bold uppercase tracking-wider ${isSelected
                                  ? isDark
                                    ? 'text-[#F87171]'
                                    : 'text-[#C8102E]'
                                  : isDark
                                    ? 'text-[#71717A]'
                                    : 'text-[#64748B]'
                                  }`}
                              >
                                Angle 0{idx + 1}
                              </span>
                              <span
                                className={`w-1.5 h-1.5 rounded-full transition-colors ${isSelected
                                  ? 'bg-[#EF4444] animate-pulse'
                                  : isDark
                                    ? 'bg-white/15 group-hover:bg-white/30'
                                    : 'bg-slate-300 group-hover:bg-slate-400'
                                  }`}
                              />
                            </div>

                            <span className="text-xs sm:text-[13px] font-bold tracking-tight mt-0.5 block">
                              {angle.key}
                            </span>

                            <div
                              className={`mt-2 h-1 w-full rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-slate-200'
                                }`}
                              aria-hidden="true"
                            >
                              {isSelected && isScanAutoPlaying && (
                                <div
                                  key={`scan-progress-${selectedScanAngleIdx}`}
                                  className="h-full rounded-full bg-gradient-to-r from-[#C8102E] to-[#EF4444] animate-step-progress"
                                />
                              )}
                              {isSelected && !isScanAutoPlaying && (
                                <div className="h-full w-full rounded-full bg-[#C8102E]" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </RevealBlock>

              <div className="lg:col-span-6 flex flex-col justify-between gap-4">
                <RevealBlock delayMs={80}>
                  <div
                    className={`group p-5 sm:p-6 rounded-2xl border transition-all duration-300 hover:-translate-y-0.5 ${isDark
                      ? 'bg-[#111117] border-white/10 hover:border-[#C8102E]/50 shadow-[0_12px_30px_-15px_rgba(0,0,0,0.6)]'
                      : 'bg-slate-50/80 hover:bg-white border-slate-200/90 hover:border-[#C8102E]/40 hover:shadow-md'
                      }`}
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className={`w-12 h-12 rounded-xl border flex items-center justify-center flex-shrink-0 transition-colors duration-300 ${isDark
                          ? 'bg-[#181822] border-[#C8102E]/40 text-[#EF4444] group-hover:bg-[#C8102E] group-hover:text-white group-hover:border-[#C8102E]'
                          : 'bg-red-50 border-red-200 text-[#C8102E] group-hover:bg-[#C8102E] group-hover:text-white group-hover:border-[#C8102E]'
                          }`}
                      >
                        <Camera className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <span
                          className={`text-[11px] font-mono font-bold uppercase tracking-wider block mb-1 ${isDark ? 'text-[#F87171]' : 'text-[#C8102E]'
                            }`}
                        >
                          Live Camera Coaching
                        </span>
                        <h3
                          className={`text-lg sm:text-xl font-bold ${isDark ? 'text-white' : 'text-[#0F172A]'
                            }`}
                        >
                          Real-Time Form Feedback
                        </h3>
                        <p
                          className={`text-sm mt-1.5 leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                            }`}
                        >
                          Tracks your body movement through your phone camera to check your starting posture, guide your range of motion, and help prevent swinging during sets.
                        </p>
                      </div>
                    </div>
                  </div>
                </RevealBlock>

                <RevealBlock delayMs={160}>
                  <div
                    className={`group p-5 sm:p-6 rounded-2xl border transition-all duration-300 hover:-translate-y-0.5 ${isDark
                      ? 'bg-[#111117] border-white/10 hover:border-[#C8102E]/50 shadow-[0_12px_30px_-15px_rgba(0,0,0,0.6)]'
                      : 'bg-slate-50/80 hover:bg-white border-slate-200/90 hover:border-[#C8102E]/40 hover:shadow-md'
                      }`}
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className={`w-12 h-12 rounded-xl border flex items-center justify-center flex-shrink-0 transition-colors duration-300 ${isDark
                          ? 'bg-[#181822] border-[#C8102E]/40 text-[#EF4444] group-hover:bg-[#C8102E] group-hover:text-white group-hover:border-[#C8102E]'
                          : 'bg-red-50 border-red-200 text-[#C8102E] group-hover:bg-[#C8102E] group-hover:text-white group-hover:border-[#C8102E]'
                          }`}
                      >
                        <Sliders className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <span
                          className={`text-[11px] font-mono font-bold uppercase tracking-wider block mb-1 ${isDark ? 'text-[#F87171]' : 'text-[#C8102E]'
                            }`}
                        >
                          Home & Gym Flexibility
                        </span>
                        <h3
                          className={`text-lg sm:text-xl font-bold ${isDark ? 'text-white' : 'text-[#0F172A]'
                            }`}
                        >
                          Equipment-Adaptive Workouts
                        </h3>
                        <p
                          className={`text-sm mt-1.5 leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                            }`}
                        >
                          Builds personalized 7-day workout schedules around your available gear, fitness goals, and training days while keeping completed sessions saved.
                        </p>
                      </div>
                    </div>
                  </div>
                </RevealBlock>

                <RevealBlock delayMs={240}>
                  <div
                    className={`group p-5 sm:p-6 rounded-2xl border transition-all duration-300 hover:-translate-y-0.5 ${isDark
                      ? 'bg-[#111117] border-white/10 hover:border-[#C8102E]/50 shadow-[0_12px_30px_-15px_rgba(0,0,0,0.6)]'
                      : 'bg-slate-50/80 hover:bg-white border-slate-200/90 hover:border-[#C8102E]/40 hover:shadow-md'
                      }`}
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className={`w-12 h-12 rounded-xl border flex items-center justify-center flex-shrink-0 transition-colors duration-300 ${isDark
                          ? 'bg-[#181822] border-[#C8102E]/40 text-[#EF4444] group-hover:bg-[#C8102E] group-hover:text-white group-hover:border-[#C8102E]'
                          : 'bg-red-50 border-red-200 text-[#C8102E] group-hover:bg-[#C8102E] group-hover:text-white group-hover:border-[#C8102E]'
                          }`}
                      >
                        <Cpu className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <span
                          className={`text-[11px] font-mono font-bold uppercase tracking-wider block mb-1 ${isDark ? 'text-[#F87171]' : 'text-[#C8102E]'
                            }`}
                        >
                          Tailored Progression
                        </span>
                        <h3
                          className={`text-lg sm:text-xl font-bold ${isDark ? 'text-white' : 'text-[#0F172A]'
                            }`}
                        >
                          Personalized Fitness Guidance
                        </h3>
                        <p
                          className={`text-sm mt-1.5 leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                            }`}
                        >
                          Get workout recommendations tailored to your fitness goals, available equipment, and training schedule, while tracking your progress over time.
                        </p>
                      </div>
                    </div>
                  </div>
                </RevealBlock>
              </div>
            </div>
          </div>
        </section>

        <section
          id="features"
          className={`py-16 sm:py-20 lg:py-24 border-b transition-colors duration-300 ${isDark
            ? 'bg-[#0E0E12] border-white/[0.08]'
            : 'bg-[#F8FAFC] border-slate-200'
            }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <RevealBlock className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
              <div className="max-w-2xl">
                <span
                  className={`inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-[#F87171]' : 'text-[#C8102E]'
                    }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                  <span>Feature Spotlight · {CAPABILITY_CARDS[activeCapIdx].title}</span>
                </span>
                <h2
                  className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#0F172A]'
                    }`}
                >
                  Core <span className={isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}>Capabilities</span>
                </h2>
                <p
                  className={`text-sm sm:text-base mt-2 ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                    }`}
                >
                  AI-assisted training features built to guide every stage of your fitness journey
                </p>
              </div>

              <div className="flex items-center gap-3 self-start md:self-auto">
                <div className="flex items-center gap-1.5" role="tablist" aria-label="Capability Spotlight Selector">
                  {CAPABILITY_CARDS.map((c, cIdx) => {
                    const isCurrent = cIdx === activeCapIdx;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        role="tab"
                        aria-selected={isCurrent}
                        aria-label={`Focus ${c.title}`}
                        onClick={() => {
                          setActiveCapIdx(cIdx);
                          setIsCapAutoPlaying(false);
                        }}
                        className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] ${isCurrent
                          ? 'w-8 bg-[#C8102E]'
                          : isDark
                            ? 'w-2.5 bg-white/20 hover:bg-white/40'
                            : 'w-2.5 bg-slate-300 hover:bg-slate-400'
                          }`}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setIsCapAutoPlaying((prev) => !prev)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-bold border inline-flex items-center gap-2 cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] ${isDark
                    ? 'bg-[#131318] hover:bg-[#1A1A22] text-white border-white/15'
                    : 'bg-white hover:bg-slate-100 text-[#0F172A] border-slate-300 shadow-xs'
                    }`}
                >
                  {isCapAutoPlaying ? (
                    <>
                      <Pause className={`w-3.5 h-3.5 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}`} />
                      <span>Auto-Advance On</span>
                    </>
                  ) : (
                    <>
                      <Play className={`w-3.5 h-3.5 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}`} />
                      <span>Resume Auto-Advance</span>
                    </>
                  )}
                </button>
              </div>
            </RevealBlock>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
              {CAPABILITY_CARDS.map((card, idx) => {
                const IconComponent = card.icon;
                const isActive = idx === activeCapIdx;
                return (
                  <RevealBlock key={card.id} delayMs={idx * 80} className="h-full">
                    <article
                      onClick={() => {
                        setActiveCapIdx(idx);
                        setIsCapAutoPlaying(false);
                      }}
                      className={`group relative h-full rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-300 cursor-pointer ${isActive
                        ? isDark
                          ? 'bg-[#15151D] border-2 border-[#C8102E] -translate-y-1.5 shadow-[0_18px_38px_-14px_rgba(200,16,46,0.35)]'
                          : 'bg-white border-2 border-[#C8102E] -translate-y-1.5 shadow-[0_18px_38px_-14px_rgba(200,16,46,0.22)]'
                        : isDark
                          ? 'bg-[#121217] border border-white/10 hover:border-white/25 hover:-translate-y-0.5'
                          : 'bg-white border border-slate-200/90 shadow-xs hover:shadow-md hover:border-slate-300 hover:-translate-y-0.5'
                        }`}
                    >
                      <div
                        className={`relative h-1.5 w-full overflow-hidden ${isDark ? 'bg-white/[0.06]' : 'bg-slate-100'
                          }`}
                        aria-hidden="true"
                      >
                        {isActive && isCapAutoPlaying && (
                          <div
                            key={`cap-progress-${activeCapIdx}`}
                            className="h-full bg-[#C8102E] animate-step-progress"
                          />
                        )}
                        {isActive && !isCapAutoPlaying && (
                          <div className="h-full w-full bg-[#C8102E]" />
                        )}
                      </div>

                      <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                        <div>
                          <div className="flex items-start justify-between gap-3 mb-5">
                            <div
                              className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-colors duration-300 ${isActive
                                ? 'bg-[#C8102E] border-[#C8102E] text-white shadow-sm'
                                : isDark
                                  ? 'bg-[#1B1B24] border-white/10 text-[#EF4444]'
                                  : 'bg-red-50 border-red-200 text-[#C8102E]'
                                }`}
                            >
                              <IconComponent className="w-5 h-5" />
                            </div>

                            <div className="text-right">
                              <span
                                className={`block text-2xl font-extrabold leading-none tracking-tight ${isActive
                                  ? isDark
                                    ? 'text-[#F87171]'
                                    : 'text-[#C8102E]'
                                  : isDark
                                    ? 'text-white'
                                    : 'text-[#0F172A]'
                                  }`}
                              >
                                {card.heroValue}
                              </span>
                              <span
                                className={`block text-[11px] font-mono font-semibold uppercase tracking-wider mt-1 ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
                                  }`}
                              >
                                {card.heroUnit}
                              </span>
                            </div>
                          </div>

                          <div className="mb-1.5 flex items-center gap-2">
                            <span
                              className={`text-[11px] font-mono font-bold uppercase tracking-wider ${isActive
                                ? isDark
                                  ? 'text-[#F87171]'
                                  : 'text-[#B91C1C]'
                                : isDark
                                  ? 'text-[#A1A1AA]'
                                  : 'text-[#475569]'
                                }`}
                            >
                              {card.category}
                            </span>
                          </div>

                          <h3
                            className={`text-xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#0F172A]'
                              }`}
                          >
                            {card.title}
                          </h3>
                          <p
                            className={`text-xs sm:text-[13px] mt-1.5 leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                              }`}
                          >
                            {card.subtitle}
                          </p>
                        </div>

                        <div className="space-y-4">
                          <div
                            className={`rounded-xl border divide-y ${isDark
                              ? 'bg-[#0B0B0F] border-white/[0.08] divide-white/[0.06]'
                              : 'bg-slate-50/90 border-slate-200/90 divide-slate-200/80'
                              }`}
                          >
                            {card.specs.map((s) => (
                              <div
                                key={s.label}
                                className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                              >
                                <span
                                  className={`font-medium ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
                                    }`}
                                >
                                  {s.label}
                                </span>
                                <span
                                  className={`font-mono font-bold ${isActive
                                    ? isDark
                                      ? 'text-[#F87171]'
                                      : 'text-[#B91C1C]'
                                    : isDark
                                      ? 'text-white'
                                      : 'text-[#0F172A]'
                                    }`}
                                >
                                  {s.value}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div
                            className={`pt-3 border-t flex items-center justify-between text-[11px] font-mono font-semibold ${isDark ? 'border-white/[0.08]' : 'border-slate-200'
                              }`}
                          >
                            <span
                              className={
                                isActive
                                  ? isDark
                                    ? 'text-[#F87171]'
                                    : 'text-[#B91C1C]'
                                  : isDark
                                    ? 'text-[#A1A1AA]'
                                    : 'text-[#475569]'
                              }
                            >
                              {isActive ? 'Active Feature' : 'Select Feature'}
                            </span>
                            <span
                              className={`w-2 h-2 rounded-full transition-colors ${isActive
                                ? 'bg-[#EF4444] animate-pulse'
                                : isDark
                                  ? 'bg-white/15'
                                  : 'bg-slate-300'
                                }`}
                            />
                          </div>
                        </div>
                      </div>
                    </article>
                  </RevealBlock>
                );
              })}
            </div>

            <RevealBlock className="mt-6" delayMs={180}>
              <div
                className={`rounded-2xl border p-6 sm:p-7 transition-colors duration-300 ${isDark
                  ? 'bg-[#121218] border-white/15'
                  : 'bg-white border-slate-200/95 shadow-sm'
                  }`}
                role="region"
                aria-live="polite"
                aria-label="Active Capability Live Breakdown"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-5 space-y-2">
                    <div className="inline-flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#C8102E] text-white text-[11px] font-mono font-bold uppercase tracking-wider">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        <span>Highlighted Feature</span>
                      </span>
                      <span
                        className={`text-xs font-mono font-semibold uppercase tracking-wider ${isDark ? 'text-[#F87171]' : 'text-[#B91C1C]'
                          }`}
                      >
                        {CAPABILITY_CARDS[activeCapIdx].category}
                      </span>
                    </div>
                    <h3
                      className={`text-lg sm:text-xl font-extrabold ${isDark ? 'text-white' : 'text-[#0F172A]'
                        }`}
                    >
                      {CAPABILITY_CARDS[activeCapIdx].title}
                    </h3>
                    <p
                      className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                        }`}
                    >
                      {CAPABILITY_CARDS[activeCapIdx].liveSummary}
                    </p>
                  </div>

                  <div className="lg:col-span-7">
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {CAPABILITY_CARDS[activeCapIdx].highlights.map((item, hIdx) => (
                        <li
                          key={hIdx}
                          className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs sm:text-[13px] leading-snug ${isDark
                            ? 'bg-[#0B0B0F] border-white/[0.08] text-[#E4E4E7]'
                            : 'bg-slate-50 border-slate-200 text-[#1E293B]'
                            }`}
                        >
                          <CheckCircle2
                            className={`w-4 h-4 mt-0.5 shrink-0 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'
                              }`}
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </RevealBlock>
          </div>
        </section>

        <section
          id="how-it-works"
          className={`py-16 sm:py-20 lg:py-24 border-b transition-colors duration-300 ${isDark
            ? 'bg-[#0B0B0D] border-white/[0.08]'
            : 'bg-white border-slate-200'
            }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <RevealBlock className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
              <div className="max-w-2xl">
                <span
                  className={`inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-[#F87171]' : 'text-[#C8102E]'
                    }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                  <span>Training Workflow · {activeStep.number} / {String(WORKFLOW_STEPS.length).padStart(2, '0')}</span>
                </span>
                <h2
                  className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#0F172A]'
                    }`}
                >
                  How FitSense <span className={isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}>Works</span>
                </h2>
                <p
                  className={`text-sm sm:text-base mt-2.5 leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                    }`}
                >
                  Follow four simple steps: set your profile, get your personalized workout plan, train with AI form coaching, and track your progress.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsStepAutoPlaying((prev) => !prev)}
                className={`min-h-[44px] self-start md:self-auto px-4 py-2.5 rounded-lg text-xs font-bold border inline-flex items-center gap-2 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] ${isDark
                  ? 'bg-[#131318] hover:bg-[#1A1A22] text-white border-white/15'
                  : 'bg-slate-100 hover:bg-slate-200 text-[#0F172A] border-slate-300'
                  }`}
              >
                {isStepAutoPlaying ? (
                  <>
                    <Pause className={`w-3.5 h-3.5 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}`} />
                    <span>Pause Auto-Advance</span>
                  </>
                ) : (
                  <>
                    <Play className={`w-3.5 h-3.5 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}`} />
                    <span>Resume Auto-Advance</span>
                  </>
                )}
              </button>
            </RevealBlock>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <RevealBlock className="lg:col-span-5 space-y-3" role="tablist" ariaLabel="How FitSense Works Steps">
                {WORKFLOW_STEPS.map((step, idx) => {
                  const isActive = idx === activeStepIdx;
                  return (
                    <button
                      key={step.number}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        setActiveStepIdx(idx);
                        setIsStepAutoPlaying(false);
                      }}
                      className={`w-full text-left p-5 rounded-xl border transition-all duration-300 cursor-pointer relative overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E] ${isActive
                        ? isDark
                          ? 'bg-[#131318] border-[#C8102E] shadow-lg translate-x-1'
                          : 'bg-red-50/50 border-[#C8102E] shadow-md translate-x-1'
                        : isDark
                          ? 'bg-[#131318]/50 border-white/10 hover:bg-[#131318] hover:border-white/25'
                          : 'bg-slate-50 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                        }`}
                    >
                      {isActive && isStepAutoPlaying && (
                        <div
                          key={`progress-${activeStepIdx}`}
                          className="absolute bottom-0 left-0 h-1 bg-[#C8102E] animate-step-progress"
                          aria-hidden="true"
                        />
                      )}
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded ${isActive
                            ? 'bg-[#C8102E] text-white'
                            : isDark
                              ? 'bg-white/10 text-[#D4D4D8]'
                              : 'bg-slate-200 text-[#334155]'
                            }`}
                        >
                          STEP {step.number}
                        </span>
                        <span
                          className={`text-xs font-semibold ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
                            }`}
                        >
                          {isActive ? 'Active Stage' : 'Select Stage'}
                        </span>
                      </div>
                      <h3
                        className={`text-lg font-bold mt-2 ${isDark ? 'text-white' : 'text-[#0F172A]'
                          }`}
                      >
                        {step.title}
                      </h3>
                      <p
                        className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                          }`}
                      >
                        {step.summary}
                      </p>
                    </button>
                  );
                })}
              </RevealBlock>

              <RevealBlock className="lg:col-span-7" delayMs={140}>
                <div
                  className={`rounded-2xl border p-6 sm:p-8 ${isDark
                    ? 'bg-[#131318] border-white/15'
                    : 'bg-slate-50 border-slate-200 shadow-md'
                    }`}
                  role="tabpanel"
                  aria-live="polite"
                >
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 pb-4 border-b ${isDark ? 'border-white/10' : 'border-slate-200'
                      }`}
                  >
                    <div>
                      <span
                        className={`inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider ${isDark ? 'text-[#F87171]' : 'text-[#B91C1C]'
                          }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                        <span>Step {activeStep.number} Breakdown</span>
                      </span>
                      <h3
                        className={`text-2xl font-extrabold mt-0.5 ${isDark ? 'text-white' : 'text-[#0F172A]'
                          }`}
                      >
                        {activeStep.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsStepAutoPlaying(false);
                          setActiveStepIdx((prev) =>
                            prev === 0 ? WORKFLOW_STEPS.length - 1 : prev - 1
                          );
                        }}
                        className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] ${isDark
                          ? 'bg-white/10 hover:bg-white/15 text-white border-white/15'
                          : 'bg-white hover:bg-slate-100 text-[#0F172A] border-slate-300'
                          }`}
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsStepAutoPlaying(false);
                          setActiveStepIdx((prev) =>
                            prev === WORKFLOW_STEPS.length - 1 ? 0 : prev + 1
                          );
                        }}
                        className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#C8102E] hover:bg-[#a80d26] text-xs font-semibold text-white border border-[#C8102E] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E]"
                      >
                        Next Step
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                    <div>
                      <h4
                        className={`text-xs font-bold uppercase tracking-wider mb-3 ${isDark ? 'text-[#D4D4D8]' : 'text-[#475569]'
                          }`}
                      >
                        What You Do in the App
                      </h4>
                      <ul className="space-y-2.5">
                        {activeStep.userInputs.map((input, i) => (
                          <li
                            key={i}
                            className={`flex items-start gap-2.5 text-sm ${isDark ? 'text-white' : 'text-[#0F172A]'
                              }`}
                          >
                            <CheckCircle2
                              className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'
                                }`}
                            />
                            <span>{input}</span>
                          </li>
                        ))}
                      </ul>

                      <div
                        className={`mt-5 p-4 rounded-xl border ${isDark
                          ? 'bg-[#0B0B0D] border-white/10'
                          : 'bg-white border-slate-200'
                          }`}
                      >
                        <p
                          className={`text-xs font-bold uppercase tracking-wider mb-1 ${isDark ? 'text-[#F87171]' : 'text-[#B91C1C]'
                            }`}
                        >
                          How FitSense Responds
                        </p>
                        <p
                          className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                            }`}
                        >
                          {activeStep.systemOutput}
                        </p>
                      </div>
                    </div>

                    <div
                      className={`border rounded-xl p-4 sm:p-5 ${isDark
                        ? 'bg-[#0B0B0D] border-white/10'
                        : 'bg-white border-slate-200'
                        }`}
                    >
                      <div
                        className={`flex items-center justify-between pb-3 mb-3 border-b ${isDark ? 'border-white/10' : 'border-slate-200'
                          }`}
                      >
                        <span
                          className={`text-xs font-bold ${isDark ? 'text-white' : 'text-[#0F172A]'
                            }`}
                        >
                          {activeStep.screenPreviewTitle}
                        </span>
                        <Smartphone className={`w-4 h-4 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}`} />
                      </div>
                      <div className="space-y-2.5">
                        {activeStep.screenPreviewItems.map((item, i) => (
                          <div
                            key={`${activeStep.number}-${i}`}
                            className={`p-3 rounded-lg border transition-colors duration-200 hover:border-[#C8102E]/50 ${isDark
                              ? 'bg-[#131318] border-white/10'
                              : 'bg-slate-50 border-slate-200'
                              }`}
                          >
                            <p
                              className={`text-[11px] font-semibold ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
                                }`}
                            >
                              {item.label}
                            </p>
                            <p
                              className={`text-xs sm:text-sm font-bold mt-0.5 ${isDark ? 'text-white' : 'text-[#0F172A]'
                                }`}
                            >
                              {item.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </RevealBlock>
            </div>
          </div>
        </section>

        {/* -- PRICING & SUBSCRIPTIONS SECTION ----------------------------- */}
        <section
          id="pricing"
          className={`relative py-16 sm:py-20 lg:py-24 border-b overflow-hidden transition-colors duration-300 ${isDark
            ? 'bg-[#0B0B0E] border-white/[0.08]'
            : 'bg-white border-slate-200'
            }`}
        >
          <div
            className="pointer-events-none select-none absolute top-1/3 left-1/2 -translate-x-1/2 w-[620px] h-[420px] rounded-full blur-[140px] opacity-[0.14] bg-[#C8102E]"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <RevealBlock className="text-center mb-12 lg:mb-14">
              <div className="flex justify-center mb-3">
                <span
                  className={`inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${isDark
                    ? 'bg-[#C8102E]/15 text-[#F87171] border-[#C8102E]/30'
                    : 'bg-red-50 text-[#C8102E] border-red-200'
                    }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                  <span>Choose Your Plan</span>
                </span>
              </div>
              <h2
                className={`text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#0F172A]'
                  }`}
              >
                Start Free. <span className={isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}>Unlock Everything.</span>
              </h2>
              <p
                className={`text-sm sm:text-base mt-3 max-w-2xl mx-auto leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                  }`}
              >
                Every subscription and free trial grants 100% unrestricted access to real-time AI camera tracking, customized workout routines, and performance analytics. Choose the rhythm that fits your goals.
              </p>

              {/* Active Subscription Banner for Logged-In Customers */}
              {currentUser && currentUser.role === 'CUSTOMER' && isAlreadySubscribed && customerSub && (
                <div
                  className={`mt-8 max-w-2xl mx-auto p-4 sm:p-5 rounded-2xl border text-left flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors ${isDark
                    ? 'bg-emerald-950/30 border-emerald-500/35 text-white'
                    : 'bg-emerald-50 border-emerald-200 text-[#0F172A] shadow-sm'
                    }`}
                >
                  <div className="flex items-center gap-3.5">
                    <span
                      className={`p-2.5 rounded-xl border shrink-0 ${isDark
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        : 'bg-white text-emerald-700 border-emerald-200'
                        }`}
                    >
                      <Sparkles className="w-5 h-5" />
                    </span>
                    <div>
                      <span
                        className={`text-[11px] font-mono font-bold uppercase tracking-wider block mb-0.5 ${isDark ? 'text-emerald-300' : 'text-emerald-800'
                          }`}
                      >
                        Active Subscription
                      </span>
                      <p className={`text-xs sm:text-sm font-medium ${isDark ? 'text-[#E4E4E7]' : 'text-[#334155]'}`}>
                        You are active on{' '}
                        <span className={`font-bold ${isDark ? 'text-white' : 'text-[#0F172A]'}`}>
                          FitSense Pro {customerSub.tier === 'YEARLY' ? 'Yearly' : 'Monthly'}
                        </span>{' '}
                        ({customerSub.daysRemaining} days remaining). Duplicate subscriptions are disabled.
                      </p>
                    </div>
                  </div>
                  {onNavigateToCustomer && (
                    <button
                      type="button"
                      onClick={onNavigateToCustomer}
                      className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-[#C8102E] hover:bg-[#a80d26] text-white shrink-0 transition-colors shadow-sm cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]"
                    >
                      View Profile
                    </button>
                  )}
                </div>
              )}
            </RevealBlock>

            {/* Plans Grid */}
            {(() => {
              const cardBase = `group relative overflow-hidden w-full rounded-3xl border p-6 sm:p-8 flex flex-col transition-all duration-300 ease-out hover:-translate-y-2 ${isDark
                ? 'bg-[#121217] hover:bg-[#16161E] border-white/10 hover:border-[#C8102E]/70 shadow-lg hover:shadow-[0_24px_50px_-16px_rgba(200,16,46,0.38)]'
                : 'bg-white border-slate-200 hover:border-[#C8102E]/70 shadow-sm hover:shadow-[0_24px_50px_-16px_rgba(200,16,46,0.22)]'
                }`;
              const featuredBase = `group relative w-full rounded-3xl border-2 p-6 sm:p-8 flex flex-col transition-all duration-300 ease-out hover:-translate-y-2 ${isDark
                ? 'bg-gradient-to-b from-[#1D1016] via-[#131318] to-[#121217] border-[#C8102E] hover:border-[#EF4444] shadow-[0_24px_56px_-16px_rgba(200,16,46,0.45)] hover:shadow-[0_30px_64px_-14px_rgba(200,16,46,0.6)]'
                : 'bg-gradient-to-b from-red-50 via-white to-white border-[#C8102E] hover:border-[#a80d26] shadow-[0_22px_48px_-16px_rgba(200,16,46,0.25)] hover:shadow-[0_30px_60px_-14px_rgba(200,16,46,0.35)]'
                }`;
              const pillClass = `px-3 py-1 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors duration-300 ${isDark
                ? 'bg-white/[0.06] text-[#E4E4E7] border-white/15 group-hover:bg-[#C8102E]/15 group-hover:border-[#C8102E]/40'
                : 'bg-slate-100 text-[#1E293B] border-slate-200 group-hover:bg-red-50 group-hover:text-[#C8102E] group-hover:border-red-200'
                }`;
              const tagClass = `text-xs font-mono font-semibold uppercase tracking-wider ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'}`;
              const titleClass = `text-xl sm:text-2xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#0F172A]'}`;
              const descClass = `text-xs sm:text-[13px] mt-1.5 min-h-[40px] leading-relaxed ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'}`;
              const priceClass = `text-4xl sm:text-5xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#0F172A]'}`;
              const unitClass = `text-xs font-medium ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'}`;
              const dividerClass = `pt-5 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`;
              const headingClass = `text-[11px] font-mono font-bold uppercase tracking-wider mb-3.5 ${isDark ? 'text-[#F87171]' : 'text-[#C8102E]'}`;
              const itemClass = `flex items-start gap-2.5 text-xs sm:text-[13px] leading-snug ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'}`;
              const checkClass = `w-4 h-4 shrink-0 mt-0.5 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}`;
              const noteClass = `text-[11px] text-center mt-2.5 ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'}`;
              const secondaryBtn = `w-full min-h-[48px] py-3 px-4 rounded-xl text-xs sm:text-sm font-bold border transition-all duration-300 text-center block cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E] ${isDark
                ? 'bg-white/[0.08] hover:!bg-[#a80d26] group-hover:bg-[#C8102E] text-white border-white/15 group-hover:border-[#C8102E]'
                : 'bg-slate-900 hover:!bg-[#a80d26] group-hover:bg-[#C8102E] text-white border-slate-900 group-hover:border-[#C8102E]'
                }`;
              const ownedBtn = `w-full min-h-[48px] py-3 px-4 rounded-xl text-xs sm:text-sm font-bold border transition-colors text-center block cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E] ${isDark
                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                }`;
              const goToDashboard = onNavigateToCustomer || (() => { window.location.hash = 'customer'; });

              const paymentRow = (
                <div
                  className={`mt-4 pt-3.5 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] min-h-[44px] ${isDark ? 'border-white/10' : 'border-slate-200'
                    }`}
                >
                  <span className={`font-medium ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'}`}>Pay with PayMongo</span>
                  <div className="flex items-center gap-1">
                    {['GCash', 'Maya', 'Cards', 'GrabPay'].map((method) => (
                      <span
                        key={method}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${isDark
                          ? 'bg-white/[0.05] text-[#D4D4D8] border-white/10'
                          : 'bg-slate-100 text-[#334155] border-slate-200'
                          }`}
                      >
                        {method}
                      </span>
                    ))}
                  </div>
                </div>
              );

              return (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-7 items-stretch pt-3">
                  {/* Card 1: 14-Day Free Trial */}
                  <RevealBlock delayMs={50} className="flex">
                    <article className={cardBase}>
                      <div
                        className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#C8102E] via-[#EF4444] to-[#C8102E] opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                        aria-hidden="true"
                      />
                      <div className="flex items-center justify-between gap-2 mb-5 min-h-[30px]">
                        <span className={pillClass}>
                          <Clock className={`w-3.5 h-3.5 ${isDark ? 'text-[#F87171]' : 'text-[#C8102E]'}`} />
                          <span>14-Day Free Trial</span>
                        </span>
                        <span className={tagClass}>Zero Risk</span>
                      </div>

                      <h3 className={titleClass}>Free Trial</h3>
                      <p className={descClass}>
                        Experience full access for 14 days. No upfront payment or credit card required.
                      </p>

                      <div className="mt-5 mb-6 min-h-[74px] flex flex-col justify-center">
                        <div className="flex items-baseline gap-2">
                          <span className={priceClass}>₱0</span>
                          <span className={unitClass}>/ 14 days full access</span>
                        </div>
                      </div>

                      <div className={`${dividerClass} flex-1`}>
                        <p className={headingClass}>What You Get</p>
                        <ul className="space-y-2.5">
                          {[
                            'Full Real-Time AI Camera Pose Tracking',
                            'Real-time Rep Counting & Form Guidance',
                            'Personalized Weekly AI Workout Plans',
                            'Joint Angle Lockout & Posture Verification',
                            'Workout Logging & Calorie Burn Analytics',
                          ].map((item) => (
                            <li key={item} className={itemClass}>
                              <CheckCircle2 className={checkClass} />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-8">
                        {isAlreadySubscribed ? (
                          <button
                            type="button"
                            disabled
                            aria-disabled="true"
                            className={`w-full min-h-[48px] py-3 px-4 rounded-xl text-xs sm:text-sm font-bold border cursor-not-allowed text-center block ${isDark
                              ? 'bg-white/[0.04] text-[#71717A] border-white/10'
                              : 'bg-slate-100 text-slate-400 border-slate-200'
                              }`}
                          >
                            Free Trial Completed
                          </button>
                        ) : currentUser && currentUser.role === 'CUSTOMER' ? (
                          <button type="button" onClick={onNavigateToCustomer} className={secondaryBtn}>
                            Go to Customer Portal
                          </button>
                        ) : (
                          <button type="button" onClick={() => openLoginModal('customer')} className={secondaryBtn}>
                            Start 14-Day Free Trial
                          </button>
                        )}
                        <p className={noteClass}>Instant activation, no credit card needed</p>
                        <div
                          className={`mt-4 pt-3.5 border-t flex items-center justify-between gap-2 text-[11px] min-h-[44px] ${isDark ? 'border-white/10 text-[#A1A1AA]' : 'border-slate-200 text-[#475569]'
                            }`}
                        >
                          <span className="font-medium">Trial Access</span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${isDark
                              ? 'bg-white/[0.05] text-[#D4D4D8] border-white/10'
                              : 'bg-slate-100 text-[#334155] border-slate-200'
                              }`}
                          >
                            14 Days Unrestricted
                          </span>
                        </div>
                      </div>
                    </article>
                  </RevealBlock>

                  {/* Card 2: Pro Monthly */}
                  <RevealBlock delayMs={100} className="flex">
                    <article className={cardBase}>
                      <div
                        className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#C8102E] via-[#EF4444] to-[#C8102E] opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                        aria-hidden="true"
                      />
                      <div className="flex items-center justify-between gap-2 mb-5 min-h-[30px]">
                        <span className={pillClass}>
                          <CreditCard className={`w-3.5 h-3.5 ${isDark ? 'text-[#F87171]' : 'text-[#C8102E]'}`} />
                          <span>Monthly Plan</span>
                        </span>
                        <span className={tagClass}>Flexible</span>
                      </div>

                      <h3 className={titleClass}>Pro Monthly</h3>
                      <p className={descClass}>
                        Month-to-month freedom. Complete access with the flexibility to cancel anytime.
                      </p>

                      <div className="mt-5 mb-6 min-h-[74px] flex flex-col justify-center">
                        <div className="flex items-baseline gap-2">
                          <span className={priceClass}>₱299</span>
                          <span className={unitClass}>/ month</span>
                        </div>
                      </div>

                      <div className={`${dividerClass} flex-1`}>
                        <p className={headingClass}>All Features Included</p>
                        <ul className="space-y-2.5">
                          {[
                            'Everything in 14-Day Free Trial',
                            'Unlimited AI Workout Plan Generations',
                            'Real-time Posture & Alignment Guidance',
                            'Biometrics, Calorie & Rep Accuracy Analytics',
                          ].map((item) => (
                            <li key={item} className={itemClass}>
                              <CheckCircle2 className={checkClass} />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-8">
                        {isAlreadySubscribed ? (
                          <button type="button" onClick={goToDashboard} className={ownedBtn}>
                            {customerSub?.tier === 'MONTHLY' ? 'Current Plan ✓ (Go to Dashboard)' : 'Subscribed ✓ (Go to Dashboard)'}
                          </button>
                        ) : (
                          <button type="button" onClick={() => handlePlanSelection('MONTHLY')} className={secondaryBtn}>
                            Subscribe Monthly
                          </button>
                        )}
                        <p className={noteClass}>Billed monthly (₱299/mo), cancel anytime</p>
                        {paymentRow}
                      </div>
                    </article>
                  </RevealBlock>

                  {/* Card 3: Pro Yearly (Featured) */}
                  <RevealBlock delayMs={150} className="flex">
                    <article className={featuredBase}>
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#C8102E] text-white text-[11px] font-bold uppercase tracking-wider shadow-md whitespace-nowrap">
                        <Sparkles className="w-3.5 h-3.5" />
                        Best Value
                      </span>

                      <div className="flex items-center justify-between gap-2 mb-5 min-h-[30px]">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 ${isDark
                            ? 'bg-[#C8102E]/15 text-white border-[#C8102E]/40'
                            : 'bg-red-50 text-[#C8102E] border-red-200'
                            }`}
                        >
                          <CreditCard className={`w-3.5 h-3.5 ${isDark ? 'text-[#F87171]' : 'text-[#C8102E]'}`} />
                          <span>4 Months Free</span>
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider border ${isDark
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                        >
                          Save 33%
                        </span>
                      </div>

                      <h3 className={titleClass}>Pro Yearly</h3>
                      <p className={`${descClass} ${isDark ? '!text-[#D4D4D8]' : '!text-[#334155]'}`}>
                        The ultimate fitness investment. Full access for an entire year at our lowest rate.
                      </p>

                      <div className="mt-5 mb-6 min-h-[74px] flex flex-col justify-center">
                        <div className="flex items-baseline gap-2">
                          <span className={priceClass}>₱2,388</span>
                          <span className={unitClass}>/ year</span>
                        </div>
                        <p className={`text-[11px] font-semibold mt-1.5 ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                          Only ₱199 / month (₱199 × 12), saves ₱1,200 annually
                        </p>
                      </div>

                      <div className={`pt-5 border-t flex-1 ${isDark ? 'border-white/15' : 'border-red-100'}`}>
                        <p className={headingClass}>Everything Included, Unrestricted</p>
                        <ul className="space-y-2.5">
                          {[
                            'All features in Monthly Plan included',
                            '4 Full Months Free (Save 33%)',
                          ].map((item) => (
                            <li
                              key={item}
                              className={`${itemClass} font-medium ${isDark ? '!text-white' : '!text-[#0F172A]'}`}
                            >
                              <CheckCircle2 className={checkClass} />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-8">
                        {isAlreadySubscribed ? (
                          <button type="button" onClick={goToDashboard} className={`${ownedBtn} font-extrabold`}>
                            {customerSub?.tier === 'YEARLY' ? 'Current Plan ✓ (Go to Dashboard)' : 'Subscribed ✓ (Go to Dashboard)'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handlePlanSelection('YEARLY')}
                            className="w-full min-h-[48px] py-3.5 px-4 rounded-xl text-xs sm:text-sm font-extrabold bg-[#C8102E] hover:bg-[#a80d26] active:scale-[0.99] text-white transition-all duration-300 shadow-[0_12px_28px_-8px_rgba(200,16,46,0.55)] group-hover:shadow-[0_16px_34px_-6px_rgba(200,16,46,0.7)] text-center block cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]"
                          >
                            Subscribe Yearly - Save 33%
                          </button>
                        )}
                        <p className={noteClass}>Billed annually (₱2,388/yr), cancel anytime</p>
                        {paymentRow}
                      </div>
                    </article>
                  </RevealBlock>
                </div>
              );
            })()}

            {/* Unrestricted Full Access Guarantee Banner */}
            <RevealBlock delayMs={200} className="mt-10 lg:mt-12">
              <div
                className={`p-6 sm:p-8 rounded-3xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-6 transition-colors ${isDark
                  ? 'bg-[#121217] border-white/10'
                  : 'bg-slate-50 border-slate-200'
                  }`}
              >
                <div className="flex items-start sm:items-center gap-4">
                  <div
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${isDark
                      ? 'bg-[#C8102E]/15 border-[#C8102E]/35 text-[#F87171]'
                      : 'bg-red-50 border-red-200 text-[#C8102E]'
                      }`}
                  >
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className={`text-base sm:text-lg font-extrabold ${isDark ? 'text-white' : 'text-[#0F172A]'}`}>
                      The FitSense All-Access Guarantee
                    </h4>
                    <p
                      className={`text-xs sm:text-sm mt-1 max-w-2xl leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                        }`}
                    >
                      We believe in honest, straightforward fitness. Whether you are on the 14-day free trial, monthly, or yearly plan, you gain complete access to every guided workout, real-time AI tracking feature, and workout analytics with zero artificial paywalls.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (currentUser && currentUser.role === 'CUSTOMER' && onNavigateToCustomer) {
                      onNavigateToCustomer();
                    } else {
                      openLoginModal('customer');
                    }
                  }}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-[#C8102E] hover:bg-[#a80d26] text-white transition-colors shrink-0 shadow-sm cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]"
                >
                  {currentUser && currentUser.role === 'CUSTOMER' ? 'Go to Customer Portal' : 'Get Started'}
                </button>
              </div>
            </RevealBlock>
          </div>
        </section>

        <section
          id="faq"
          className={`relative py-16 sm:py-20 lg:py-24 border-b overflow-hidden transition-colors duration-300 ${isDark
            ? 'bg-[#0E0E12] border-white/[0.08]'
            : 'bg-[#F8FAFC] border-slate-200'
            }`}
        >
          <div
            className="hidden md:block absolute -left-16 top-16 w-40 h-72 rounded-3xl border-[10px] border-[#C8102E]/25 pointer-events-none select-none"
            aria-hidden="true"
          />
          <div
            className="hidden md:block absolute -right-16 bottom-12 w-44 h-44 rounded-full border-[10px] border-[#C8102E]/25 pointer-events-none select-none"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <RevealBlock className="text-center mb-12">
              <div className="flex justify-center mb-2">
                <span
                  className={`inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider ${isDark ? 'text-[#F87171]' : 'text-[#C8102E]'
                    }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                  <span>Knowledge Base</span>
                </span>
              </div>
              <h2
                className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#0F172A]'
                  }`}
              >
                Frequently Asked <span className={isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'}>Questions</span>
              </h2>
              <p
                className={`text-sm sm:text-base mt-2.5 max-w-xl mx-auto ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                  }`}
              >
                Answers to common questions about camera form coaching, personalized workout plans, and tracking your fitness progress.
              </p>
            </RevealBlock>

            <div
              className={`divide-y border-y ${isDark
                ? 'divide-white/10 border-white/10'
                : 'divide-slate-200 border-slate-200'
                }`}
            >
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqId === item.id;
                return (
                  <RevealBlock key={item.id} delayMs={idx * 60}>
                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                        aria-expanded={isOpen}
                        aria-controls={`${item.id}-content`}
                        className={`min-h-[56px] w-full py-4 px-2 flex items-center justify-between gap-4 text-left text-sm sm:text-base font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] rounded-lg ${isDark
                          ? 'text-white hover:text-[#F87171]'
                          : 'text-[#0F172A] hover:text-[#C8102E]'
                          }`}
                      >
                        <span>{item.question}</span>
                        <ChevronDown
                          className={`w-5 h-5 flex-shrink-0 transition-transform duration-300 ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'
                            } ${isOpen ? 'rotate-180' : 'rotate-0'}`}
                        />
                      </button>

                      <div
                        id={`${item.id}-content`}
                        role="region"
                        aria-labelledby={item.id}
                        className={`grid transition-all duration-300 ease-in-out ${isOpen ? 'grid-rows-[1fr] opacity-100 pb-5 px-2' : 'grid-rows-[0fr] opacity-0'
                          }`}
                      >
                        <div className="overflow-hidden">
                          <p
                            className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                              }`}
                          >
                            {item.answer}
                          </p>
                        </div>
                      </div>
                    </div>
                  </RevealBlock>
                );
              })}
            </div>
          </div>
        </section>

        <section
          className={`py-16 sm:py-20 lg:py-24 transition-colors duration-300 ${isDark ? 'bg-[#0B0B0D]' : 'bg-white'
            }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <RevealBlock
              className={`rounded-2xl border overflow-hidden ${isDark
                ? 'bg-[#131318] border-white/15'
                : 'bg-white border-slate-300 shadow-xl'
                }`}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-7 relative px-5 py-7 sm:px-7 sm:py-9 lg:pl-7 lg:pr-8 lg:py-10 flex flex-col justify-between min-h-[320px] overflow-hidden bg-[#0B0B0D]">
                  <img
                    src={ctaBannerImg}
                    alt="Athlete training with dumbbells in FitSense gym studio"
                    className="absolute inset-0 w-full h-full object-cover object-[68%_22%] sm:object-[75%_22%] brightness-105 contrast-105"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(11,11,13,0.95) 0%, rgba(11,11,13,0.82) 38%, rgba(11,11,13,0.22) 56%, rgba(11,11,13,0) 72%)',
                    }}
                  />

                  <div className="relative z-10 max-w-[235px] sm:max-w-[285px] lg:max-w-[295px] space-y-3.5">
                    <span className="inline-flex items-center gap-2 text-[11px] font-mono font-bold text-[#F87171] uppercase tracking-wider">
                      <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                      <span>FitSense Mobile Companion</span>
                    </span>
                    <h2 className="text-2xl sm:text-[26px] lg:text-[28px] font-extrabold text-white tracking-tight leading-tight">
                      Ready to Train <span className="text-[#EF4444]">Smarter?</span>
                    </h2>
                    <p className="text-xs sm:text-sm text-[#E4E4E7] leading-relaxed">
                      Launch personalized weekly routines, scan your body posture, and receive real-time repetition coaching through the FitSense mobile app.
                    </p>
                  </div>

                  <div className="relative z-10 pt-5 max-w-[235px] sm:max-w-[285px] lg:max-w-[295px]">
                    <a
                      href="#how-it-works"
                      onClick={(e) => scrollToSection(e, 'how-it-works')}
                      className="group inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#F87171] hover:text-white transition-colors min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#EF4444] rounded"
                    >
                      <span>Review the Mobile Training Workflow</span>
                      <ChevronRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                    </a>
                  </div>
                </div>

                <div
                  className={`lg:col-span-5 border-t lg:border-t-0 lg:border-l p-8 sm:p-10 flex flex-col justify-between space-y-6 ${isDark
                    ? 'bg-[#16161D] border-white/10'
                    : 'bg-slate-50 border-slate-200'
                    }`}
                >
                  <div>
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#C8102E]/15 border border-[#C8102E]/30 mb-3">
                      <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                      <span
                        className={`text-[11px] font-mono font-bold uppercase tracking-wider ${isDark ? 'text-[#F87171]' : 'text-[#991B1B]'
                          }`}
                      >
                        Mobile App Release Status
                      </span>
                    </div>
                    <h3
                      className={`text-lg sm:text-xl font-extrabold ${isDark ? 'text-white' : 'text-[#0F172A]'
                        }`}
                    >
                      FitSense Is Coming Soon to Download
                    </h3>
                    <p
                      className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#334155]'
                        }`}
                    >
                      The FitSense mobile app for Android and iOS is in final preparation. Soon you will be able to download it to your phone for live AI repetition counting, form cues, and 2-angle posture scanning.
                    </p>

                    <div className="grid grid-cols-2 gap-3 mt-5">
                      <div
                        className={`p-3 rounded-xl border ${isDark
                          ? 'bg-[#0B0B0D] border-white/10'
                          : 'bg-white border-slate-200'
                          }`}
                      >
                        <span
                          className={`text-[11px] font-semibold block ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
                            }`}
                        >
                          Android Release
                        </span>
                        <span
                          className={`text-xs font-bold mt-0.5 block ${isDark ? 'text-white' : 'text-[#0F172A]'
                            }`}
                        >
                          APK & Google Play (Soon)
                        </span>
                      </div>
                      <div
                        className={`p-3 rounded-xl border ${isDark
                          ? 'bg-[#0B0B0D] border-white/10'
                          : 'bg-white border-slate-200'
                          }`}
                      >
                        <span
                          className={`text-[11px] font-semibold block ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
                            }`}
                        >
                          iOS Release
                        </span>
                        <span
                          className={`text-xs font-bold mt-0.5 block ${isDark ? 'text-white' : 'text-[#0F172A]'
                            }`}
                        >
                          App Store Build (Soon)
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div
                      role="status"
                      aria-label="FitSense mobile app is coming soon for download"
                      className="min-h-[48px] flex-1 px-5 py-3 rounded-lg bg-[#C8102E] text-white font-bold text-sm inline-flex items-center justify-center gap-2.5 border border-[#C8102E] shadow-sm select-none"
                    >
                      <Smartphone className="w-4 h-4 shrink-0" />
                      <span>Coming Soon for Download</span>
                    </div>
                  </div>
                </div>
              </div>
            </RevealBlock>
          </div>
        </section>
      </main>

      <footer
        className={`border-t pt-14 pb-10 transition-colors duration-300 ${isDark
          ? 'bg-[#08080A] text-[#D4D4D8] border-white/10'
          : 'bg-slate-100 text-[#334155] border-slate-200'
          }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 pb-10 border-b ${isDark ? 'border-white/10' : 'border-slate-300'
              }`}
          >
            <div className="lg:col-span-4 space-y-3">
              <a
                href="#home"
                onClick={(e) => scrollToSection(e, 'home')}
                className="inline-block focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] rounded"
              >
                <img
                  src={activeLogo}
                  alt="FitSense"
                  className="h-8 w-auto object-contain"
                />
              </a>
              <p
                className={`text-xs sm:text-sm leading-relaxed max-w-sm ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
                  }`}
              >
                Your AI-powered fitness companion for personalized workout routines, posture scanning, and real-time exercise form guidance.
              </p>
            </div>

            <div className="lg:col-span-2 space-y-2.5">
              <h3
                className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'
                  }`}
              >
                Quick Links
              </h3>
              <ul className="space-y-1 text-xs sm:text-sm">
                {[
                  { label: 'Home', id: 'home' },
                  { label: 'Why FitSense', id: 'about' },
                  { label: 'Capabilities', id: 'features' },
                  { label: 'How It Works', id: 'how-it-works' },
                  { label: 'Pricing & Plans', id: 'pricing' },
                  { label: 'FAQ', id: 'faq' },
                ].map((link) => (
                  <li key={link.id}>
                    <a
                      href={`#${link.id}`}
                      onClick={(e) => scrollToSection(e, link.id)}
                      className={`min-h-[36px] inline-flex items-center no-underline transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E] rounded px-1 ${isDark
                        ? 'text-[#D4D4D8] hover:text-[#F87171]'
                        : 'text-[#334155] hover:text-[#C8102E]'
                        }`}
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-2.5">
              <h3
                className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'
                  }`}
              >
                Core Features
              </h3>
              <ul
                className={`space-y-2 text-xs sm:text-sm ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
                  }`}
              >
                <li>AI Form Correction</li>
                <li>Personalized Workouts</li>
                <li>AI Body Scanning</li>
                <li>Progress Tracking</li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <h3
                className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-[#EF4444]' : 'text-[#C8102E]'
                  }`}
              >
                Mobile Training
              </h3>
              <p
                className={`text-xs leading-relaxed ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
                  }`}
              >
                Train at home or in the gym using your phone camera, with no wearable sensors or extra hardware required.
              </p>
            </div>
          </div>

          <div
            className={`pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs ${isDark ? 'text-[#A1A1AA]' : 'text-[#475569]'
              }`}
          >
              <p>© {new Date().getFullYear()} FitSense. All rights reserved.</p>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setShowRefundPolicy(true)}
                  className={`underline-offset-4 hover:underline transition-colors cursor-pointer font-semibold ${isDark
                    ? 'text-[#D4D4D8] hover:text-[#F87171]'
                    : 'text-[#334155] hover:text-[#C8102E]'
                    }`}
                >
                  Refund Policy
                </button>
                <img
                  src={activeLogo}
                  alt="FitSense"
                  className="h-5 w-auto object-contain opacity-90"
                />
              </div>
          </div>
        </div>
      </footer>

      <RefundPolicyModal
        isOpen={showRefundPolicy}
        onClose={() => setShowRefundPolicy(false)}
        isDark={isDark}
      />

      <AdminLoginModal
        isOpen={isLoginModalOpen}
        initialMode={loginModalMode}
        initialAuthMode={loginModalAuthMode}
        pendingCheckoutPlan={pendingCheckoutPlan}
        onClose={() => {
          setIsLoginModalOpen(false);
          setPendingCheckoutPlan(null);
        }}
        isDark={isDark}
        onLoginSuccess={(user, token) => {
          setIsLoginModalOpen(false);
          setPendingCheckoutPlan(null);
          if (onLoginSuccess) {
            onLoginSuccess(user, token);
          } else {
            onAdminLogin();
          }
        }}
      />
    </div>
  );
};
