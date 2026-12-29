export interface MealQuota {
  day: string;
  count: number;
  lifetimeLogs: number;
  lastLogTimestamp: string;
  lastLaunchPaywallDay: string;
  launchPaywallSeen: boolean;
  trialReminderSent: boolean;
}

export type PaywallReason = 'launch' | 'second_meal' | 'feature' | 'upgrade' | 'free_logs_used' | 'trial_required';

export interface ConsumeResult {
  allowed: boolean;
  reason: 'pro' | 'free' | 'limit';
  count?: number;
}

export interface PaywallCopy {
  headline: string;
  subheadline: string;
  detail: string;
  trialDays: number;
  defaultPlan: 'annual';
}

export function localDayKey(date: Date): string;
export function emptyQuota(): MealQuota;
export function normalizeQuota(raw: unknown): MealQuota;
export function profileToQuota(profile: unknown): MealQuota;
export function effectiveLogCount(quota: unknown, now: Date): number;
export function displayedLogCount(quota: unknown, now: Date, aiMealCount: number): number;
export function stricterQuota(ledger: unknown, profileQuota: unknown, now: Date): MealQuota;
export function sealQuota(ledger: unknown, profile: unknown, now: Date): MealQuota;
export function applyIncrement(quota: unknown, now: Date): MealQuota;
export function dailyLimitFromConfig(config: unknown): number;
export function lifetimeLimitFromConfig(config: unknown): number;
export function foodLogAccess(params?: {
  isPro?: boolean;
  quotaReady?: boolean;
  kind?: 'photo' | 'other';
  freePhotoUsed?: boolean;
}): { allowed: boolean; reason: 'pro' | 'pending' | 'trial' };
export type RevenueCatAccess = 'pro' | 'free' | 'unknown';
export type HardPaywallRoute = 'today' | 'checking' | 'intro' | 'paywall';
export function customerInfoAccess(info: unknown): RevenueCatAccess;
export function hardPaywallRoute(input?: {
  isPro?: boolean;
  mealsCount?: number;
  lifetimeLogs?: number;
  revenueCat?: RevenueCatAccess | string;
  pendingGoal?: unknown;
  onboardingCompleted?: boolean;
  redoGoal?: boolean;
}): HardPaywallRoute;
export function canUseLifetimeLog(params: {
  isPro?: boolean;
  quota?: unknown;
  limit?: number;
}): ConsumeResult;
export function canConsume(params: {
  isPro?: boolean;
  quota?: unknown;
  now?: Date;
  limit?: number;
  aiMealCount?: number;
}): ConsumeResult;
export function shouldShowLaunchPaywall(params: {
  isPro?: boolean;
  onboardingPending?: boolean;
  onboardingVisible?: boolean;
  alreadySeen?: boolean;
}): boolean;
export function shouldShowPaywallAfterOnboarding(params: {
  isPro?: boolean;
  mode?: 'intro' | 'editor' | string;
  completed?: boolean;
  isFirstTime?: boolean;
}): boolean;
export interface ResolvedPaywallPricing {
  annualPrice: string;
  monthlyPrice: string;
  annualMonthlyEquivalent: string;
  savingsPercent: number | null;
  annualTrialDays: number;
  monthlyTrialDays: number;
}

export function withLaunchPrompt(quota: unknown, today: string): MealQuota;
export function paywallCopy(reason: string, config: unknown): PaywallCopy;
export function resolvePaywallPricing(
  packages: { annual?: unknown; monthly?: unknown } | null | undefined,
  config?: unknown
): ResolvedPaywallPricing;
export function trialReminderDayOffset(trialDays: number): number;
export function computeTrialEndingReminderDate(
  now: Date,
  trialDays: number
): { fireDate: Date; reminderDay: number; daysBeforeEnd: number };
export function getActivePlanLabel(profile: unknown, config: unknown): string;
