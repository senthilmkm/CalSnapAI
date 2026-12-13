/**
 * Free-tier meal log rules.
 * One daily log is shared by photo snaps, barcodes, quick add, and staples.
 * The quota record lives outside the profile so account deletion cannot reset it.
 */

const CLOCK_SKEW_MS = 120000;
const DEFAULT_DAILY_LIMIT = 1;

function localDayKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function emptyQuota() {
  return {
    day: '',
    count: 0,
    lifetimeLogs: 0,
    lastLogTimestamp: '',
    lastLaunchPaywallDay: '',
    launchPaywallSeen: false,
    trialReminderSent: false,
  };
}

function readLifetime(raw) {
  const n = Number(raw && raw.lifetimeLogs);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

function readCount(raw) {
  const source = raw.count !== undefined && raw.count !== null ? raw.count : raw.daily_scans_count;
  const n = Number(source);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

function normalizeQuota(raw) {
  if (!raw || typeof raw !== 'object') return emptyQuota();
  const daySource = typeof raw.day === 'string' ? raw.day : raw.last_scan_date;
  const timestampSource = typeof raw.lastLogTimestamp === 'string' ? raw.lastLogTimestamp : raw.last_scan_timestamp;
  return {
    day: typeof daySource === 'string' ? daySource : '',
    count: readCount(raw),
    lastLogTimestamp: typeof timestampSource === 'string' ? timestampSource : '',
    lifetimeLogs: readLifetime(raw),
    lastLaunchPaywallDay: typeof raw.lastLaunchPaywallDay === 'string' ? raw.lastLaunchPaywallDay : '',
    launchPaywallSeen: raw.launchPaywallSeen === true,
    trialReminderSent: raw.trialReminderSent === true,
  };
}

function profileToQuota(profile) {
  if (!profile || typeof profile !== 'object') return emptyQuota();
  return normalizeQuota({
    day: profile.last_scan_date,
    count: profile.daily_scans_count,
    lastLogTimestamp: profile.last_scan_timestamp,
  });
}

function timestampMs(value) {
  if (!value) return NaN;
  return new Date(value).getTime();
}

function isClockRolledBack(quota, nowMs) {
  const last = timestampMs(quota.lastLogTimestamp);
  if (Number.isNaN(last)) return false;
  return nowMs < last - CLOCK_SKEW_MS;
}

function isFutureDay(quota, today) {
  return Boolean(quota.day) && quota.day > today;
}

function effectiveLogCount(quota, now) {
  const q = normalizeQuota(quota);
  const today = localDayKey(now);
  const nowMs = now.getTime();
  if (isClockRolledBack(q, nowMs)) return Math.max(1, q.count || 1);
  if (isFutureDay(q, today)) return Math.max(1, q.count || 1);
  if (q.day !== today) return 0;
  return q.count;
}

function displayedLogCount(quota, now, aiMealCount) {
  const ai = Number(aiMealCount);
  const safeAi = Number.isFinite(ai) && ai > 0 ? Math.floor(ai) : 0;
  return Math.max(effectiveLogCount(quota, now), safeAi);
}

function stricterQuota(ledger, profileQuota, now) {
  const a = normalizeQuota(ledger);
  const b = normalizeQuota(profileQuota);
  const aCount = effectiveLogCount(a, now);
  const bCount = effectiveLogCount(b, now);
  let chosen = a;
  if (bCount > aCount) {
    chosen = b;
  } else if (aCount === bCount) {
    const aTs = timestampMs(a.lastLogTimestamp);
    const bTs = timestampMs(b.lastLogTimestamp);
    const aSafe = Number.isNaN(aTs) ? 0 : aTs;
    const bSafe = Number.isNaN(bTs) ? 0 : bTs;
    chosen = bSafe > aSafe ? b : a;
  }
  return {
    day: chosen.day,
    count: chosen.count,
    lastLogTimestamp: chosen.lastLogTimestamp,
    lifetimeLogs: Math.max(a.lifetimeLogs, b.lifetimeLogs),
    lastLaunchPaywallDay: a.lastLaunchPaywallDay || b.lastLaunchPaywallDay || '',
    launchPaywallSeen: a.launchPaywallSeen === true || b.launchPaywallSeen === true,
    trialReminderSent: a.trialReminderSent === true || b.trialReminderSent === true,
  };
}

function sealQuota(ledger, profile, now) {
  return stricterQuota(ledger, profileToQuota(profile), now);
}

function applyIncrement(quota, now) {
  const q = normalizeQuota(quota);
  const today = localDayKey(now);
  const nowMs = now.getTime();
  const iso = now.toISOString();
  const lifetimeLogs = q.lifetimeLogs + 1;
  if (isClockRolledBack(q, nowMs) || isFutureDay(q, today)) {
    return {
      ...q,
      count: Math.max(1, q.count || 1) + 1,
      lifetimeLogs,
      lastLogTimestamp: q.lastLogTimestamp || iso,
    };
  }
  const base = q.day === today ? q.count : 0;
  return {
    ...q,
    day: today,
    count: base + 1,
    lifetimeLogs,
    lastLogTimestamp: iso,
  };
}

function dailyLimitFromConfig(config) {
  const raw = config && config.free_tier ? config.free_tier.daily_snap_limit : undefined;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) return DEFAULT_DAILY_LIMIT;
  return Math.floor(n);
}

const DEFAULT_LIFETIME_LIMIT = 2;

function lifetimeLimitFromConfig(config) {
  const raw = config && config.free_tier ? config.free_tier.lifetime_log_limit : undefined;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) return DEFAULT_LIFETIME_LIMIT;
  return Math.floor(n);
}

function customerInfoAccess(info) {
  if (!info || !info.entitlements || !info.entitlements.active || typeof info.entitlements.active !== 'object') {
    return 'unknown';
  }
  if (info.entitlements.active.pro_access) return 'pro';
  return 'free';
}

function hardPaywallRoute(input) {
  const savedPro = !!(input && input.isPro);
  const access = input && (input.revenueCat === 'pro' || input.revenueCat === 'free' || input.revenueCat === 'unknown')
    ? input.revenueCat
    : 'unknown';
  const meals = Math.max(0, Math.floor(Number(input && input.mealsCount) || 0));
  const logs = Math.max(0, Math.floor(Number(input && input.lifetimeLogs) || 0));
  const pending = !!(input && input.pendingGoal);
  const completed = !!(input && input.onboardingCompleted);
  const redo = !!(input && input.redoGoal);

  if (access === 'pro') return 'today';
  if (savedPro && access !== 'free') return 'today';
  if (meals >= 1 || logs >= 1) return 'today';
  if (access !== 'free') return 'checking';
  if (pending) return 'paywall';
  if (redo) return 'intro';
  if (completed) return 'paywall';
  return 'intro';
}

function foodLogAccess(params) {
  if (params && params.isPro) return { allowed: true, reason: 'pro' };
  if (!params || params.quotaReady === false) return { allowed: false, reason: 'pending' };
  return { allowed: false, reason: 'trial' };
}

function canUseLifetimeLog(params) {
  const isPro = Boolean(params && params.isPro);
  if (isPro) return { allowed: true, reason: 'pro' };
  const requested = params && Number(params.limit);
  const limit = Number.isFinite(requested) ? Math.floor(requested) : DEFAULT_LIFETIME_LIMIT;
  const safeLimit = limit < 1 ? DEFAULT_LIFETIME_LIMIT : limit;
  const used = normalizeQuota(params ? params.quota : null).lifetimeLogs;
  if (used >= safeLimit) return { allowed: false, reason: 'limit', count: used };
  return { allowed: true, reason: 'free', count: used };
}

function canConsume(params) {
  const isPro = Boolean(params && params.isPro);
  if (isPro) return { allowed: true, reason: 'pro' };
  const now = params && params.now instanceof Date ? params.now : new Date();
  const limit = params && Number.isFinite(Number(params.limit)) ? Math.floor(Number(params.limit)) : DEFAULT_DAILY_LIMIT;
  const safeLimit = limit < 1 ? DEFAULT_DAILY_LIMIT : limit;
  const count = displayedLogCount(params ? params.quota : null, now, params ? params.aiMealCount : 0);
  if (count >= safeLimit) return { allowed: false, reason: 'limit', count };
  return { allowed: true, reason: 'free', count };
}

function shouldShowLaunchPaywall(params) {
  if (!params || params.isPro) return false;
  if (params.onboardingPending) return false;
  if (params.onboardingVisible) return false;
  if (params.alreadySeen) return false;
  return true;
}

function shouldShowPaywallAfterOnboarding(params) {
  if (!params || params.isPro) return false;
  if (params.mode === 'editor') return false;
  if (params.mode === 'intro') return true;
  return Boolean(params.completed && params.isFirstTime);
}

function withLaunchPrompt(quota, today) {
  const q = normalizeQuota(quota);
  return {
    ...q,
    lastLaunchPaywallDay: typeof today === 'string' ? today : '',
    launchPaywallSeen: true,
  };
}

function paywallCopy(reason, config) {
  const days = (config && config.annual && config.annual.trial_days) || (config && config.monthly && config.monthly.trial_days) || 7;
  const free = (config && config.free_tier) || {};
  const detail = free.limit_detail || 'A photo, barcode, Quick Add, or staple starts a 7-day free trial. You pay nothing today. Then $29.99/year or $9.99/month. Cancel anytime in Apple subscriptions before the trial ends.';
  const library = {
    launch: {
      headline: free.launch_headline || 'Start your 7-day free trial',
      subheadline: free.launch_subheadline || 'The next food log starts the trial. You pay nothing today.',
    },
    second_meal: {
      headline: free.second_meal_headline || 'Start your 7-day free trial',
      subheadline: free.second_meal_subheadline || 'You pay nothing today. Cancel anytime before the trial ends.',
    },
    feature: {
      headline: free.feature_headline || 'This unlocks with the 7-day trial',
      subheadline: (config && config.paywall_subheadline) || 'More food logs, calorie banking, portion and cooking oil, and PDF or CSV export.',
    },
    upgrade: {
      headline: (config && config.paywall_headline) || 'Unlock CalSnap AI Pro',
      subheadline: (config && config.paywall_subheadline) || 'More food logs, calorie banking, portion and cooking oil, and PDF or CSV export.',
    },
    free_logs_used: {
      headline: free.free_logs_headline || 'Start your 7-day free trial',
      subheadline: free.free_logs_subheadline || 'A photo, barcode, Quick Add, or staple starts the trial. You pay nothing today.',
    },
    trial_required: {
      headline: free.trial_required_headline || 'Start your 7-day free trial',
      subheadline: free.trial_required_subheadline || 'A photo, barcode, Quick Add, or staple starts the trial. You pay nothing today.',
    },
  };
  const chosen = library[reason] || library.upgrade;
  return {
    headline: chosen.headline,
    subheadline: chosen.subheadline,
    detail,
    trialDays: days,
    defaultPlan: 'annual',
  };
}

function displayPrice(config, tier) {
  const fallback = tier === 'annual' ? '$29.99' : '$9.99';
  if (!config || !config[tier] || !config[tier].display_price) return fallback;
  return config[tier].display_price;
}

function getActivePlanLabel(profile, config) {
  if (!profile || !profile.is_pro_subscriber) {
    return (config && config.free_tier && config.free_tier.label) || 'Free — trial needed to log food';
  }
  if (profile.subscription_tier === 'annual') {
    return `🎉 Active Plan: CalSnap AI Pro Annual (${displayPrice(config, 'annual')}/year)`;
  }
  if (profile.subscription_tier === 'monthly') {
    return `🎉 Active Plan: CalSnap AI Pro Monthly (${displayPrice(config, 'monthly')}/month)`;
  }
  return '🎉 Active Plan: CalSnap AI Pro (Unlimited AI Scans)';
}

module.exports = {
  CLOCK_SKEW_MS,
  DEFAULT_DAILY_LIMIT,
  DEFAULT_LIFETIME_LIMIT,
  localDayKey,
  emptyQuota,
  normalizeQuota,
  profileToQuota,
  effectiveLogCount,
  displayedLogCount,
  stricterQuota,
  sealQuota,
  applyIncrement,
  dailyLimitFromConfig,
  lifetimeLimitFromConfig,
  foodLogAccess,
  canUseLifetimeLog,
  canConsume,
  shouldShowLaunchPaywall,
  shouldShowPaywallAfterOnboarding,
  withLaunchPrompt,
  paywallCopy,
  getActivePlanLabel,
  customerInfoAccess,
  hardPaywallRoute,
};
