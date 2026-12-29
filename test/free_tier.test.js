const assert = require('assert');
const {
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
  canConsume,
  foodLogAccess,
  canUseLifetimeLog,
  lifetimeLimitFromConfig,
  shouldShowLaunchPaywall,
  shouldShowPaywallAfterOnboarding,
  withLaunchPrompt,
  paywallCopy,
  resolvePaywallPricing,
  trialReminderDayOffset,
  computeTrialEndingReminderDate,
  getActivePlanLabel,
  DEFAULT_DAILY_LIMIT,
} = require('../services/freeTier');
const pricing = require('../config/pricing.json');

const now = new Date(2026, 10, 13, 15, 30, 0);
const today = localDayKey(now);

function quota(partial) {
  return { ...emptyQuota(), ...partial };
}

// localDayKey
assert.strictEqual(localDayKey(now), '2026-11-13');
assert.strictEqual(localDayKey(now.toISOString()), '2026-11-13');

// empty + normalize
assert.deepStrictEqual(emptyQuota(), { day: '', count: 0, lifetimeLogs: 0, lastLogTimestamp: '', lastLaunchPaywallDay: '', launchPaywallSeen: false, trialReminderSent: false });
assert.strictEqual(normalizeQuota({ lifetimeLogs: 'nope' }).lifetimeLogs, 0);
assert.strictEqual(normalizeQuota({ lifetimeLogs: -3 }).lifetimeLogs, 0);
assert.strictEqual(normalizeQuota({ lifetimeLogs: 2.8 }).lifetimeLogs, 2);
assert.strictEqual(normalizeQuota({ count: 4 }).lifetimeLogs, 0);
assert.deepStrictEqual(normalizeQuota(null), emptyQuota());
assert.deepStrictEqual(normalizeQuota('nope'), emptyQuota());
assert.strictEqual(normalizeQuota({ count: 'nope' }).count, 0);
assert.strictEqual(normalizeQuota({ count: -4 }).count, 0);
assert.strictEqual(normalizeQuota({ count: 1.9 }).count, 1);
assert.strictEqual(normalizeQuota({ daily_scans_count: 2 }).count, 2);
assert.strictEqual(normalizeQuota({ day: 12, last_scan_date: '2026-11-01' }).day, '2026-11-01');
assert.strictEqual(normalizeQuota({ lastLogTimestamp: 5, last_scan_timestamp: '2026-11-13T12:00:00.000Z' }).lastLogTimestamp, '2026-11-13T12:00:00.000Z');
assert.strictEqual(normalizeQuota({ lastLaunchPaywallDay: 1 }).lastLaunchPaywallDay, '');
assert.strictEqual(normalizeQuota({ launchPaywallSeen: 'yes' }).launchPaywallSeen, false);
assert.strictEqual(normalizeQuota({ launchPaywallSeen: true }).launchPaywallSeen, true);
assert.strictEqual(normalizeQuota({ day: '2026-11-13', lastLaunchPaywallDay: '2026-11-13' }).lastLaunchPaywallDay, '2026-11-13');

// profile mapping
assert.deepStrictEqual(profileToQuota(null), emptyQuota());
assert.strictEqual(profileToQuota('x').count, 0);
assert.strictEqual(profileToQuota({ last_scan_date: today, daily_scans_count: 1, last_scan_timestamp: now.toISOString() }).count, 1);

// effective counts
assert.strictEqual(effectiveLogCount(quota({ day: '2020-01-01', count: 4 }), now), 0);
assert.strictEqual(effectiveLogCount(quota({ day: today, count: 0 }), now), 0);
assert.strictEqual(effectiveLogCount(quota({ day: today, count: 1 }), now), 1);
assert.strictEqual(effectiveLogCount(quota({ day: today, count: 1, lastLogTimestamp: 'not-a-date' }), now), 1);

const futureStamp = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
assert.strictEqual(effectiveLogCount(quota({ day: today, count: 0, lastLogTimestamp: futureStamp }), now), 1);
assert.strictEqual(effectiveLogCount(quota({ day: '2020-01-01', count: 0, lastLogTimestamp: futureStamp }), now), 1);
assert.strictEqual(effectiveLogCount(quota({ day: '2099-01-01', count: 0 }), now), 1);
assert.strictEqual(effectiveLogCount(quota({ day: '2099-01-01', count: 3 }), now), 3);

// just inside the 2 minute skew does not lock
const nearStamp = new Date(now.getTime() + 60 * 1000).toISOString();
assert.strictEqual(effectiveLogCount(quota({ day: today, count: 0, lastLogTimestamp: nearStamp }), now), 0);

assert.strictEqual(displayedLogCount(quota({ day: today, count: 0 }), now, 2), 2);
assert.strictEqual(displayedLogCount(quota({ day: today, count: 1 }), now, 0), 1);
assert.strictEqual(displayedLogCount(quota({ day: today, count: 1 }), now, -3), 1);
assert.strictEqual(displayedLogCount(quota({ day: today, count: 1 }), now, Number.NaN), 1);
assert.strictEqual(displayedLogCount(quota({ day: today, count: 1 }), now, 1.8), 1);

// stricter quota
const ledgerHigh = quota({ day: today, count: 1, lastLogTimestamp: now.toISOString(), lastLaunchPaywallDay: today });
const profileLow = quota({ day: today, count: 0 });
assert.strictEqual(stricterQuota(ledgerHigh, profileLow, now).count, 1);
assert.strictEqual(stricterQuota(profileLow, ledgerHigh, now).count, 1);
assert.strictEqual(stricterQuota(null, null, now).count, 0);

const earlier = quota({ day: today, count: 1, lastLogTimestamp: new Date(now.getTime() - 5000).toISOString() });
const later = quota({ day: today, count: 1, lastLogTimestamp: now.toISOString(), lastLaunchPaywallDay: '2026-11-12' });
assert.strictEqual(stricterQuota(earlier, later, now).lastLogTimestamp, later.lastLogTimestamp);
assert.strictEqual(stricterQuota(earlier, later, now).lastLaunchPaywallDay, '2026-11-12');
assert.strictEqual(stricterQuota(later, earlier, now).lastLogTimestamp, later.lastLogTimestamp);
assert.strictEqual(stricterQuota(quota({ launchPaywallSeen: true }), quota({ launchPaywallSeen: false }), now).launchPaywallSeen, true);
assert.strictEqual(stricterQuota(quota({ launchPaywallSeen: false }), quota({ launchPaywallSeen: true }), now).launchPaywallSeen, true);

const invalidTs = quota({ day: today, count: 1, lastLogTimestamp: 'bogus' });
const validTs = quota({ day: today, count: 1, lastLogTimestamp: now.toISOString() });
assert.strictEqual(stricterQuota(invalidTs, validTs, now).lastLogTimestamp, validTs.lastLogTimestamp);

// delete account cannot drop a used daily log
const sealed = sealQuota(ledgerHigh, { last_scan_date: today, daily_scans_count: 0 }, now);
assert.strictEqual(effectiveLogCount(sealed, now), 1);
const wipedProfile = { last_scan_date: today, daily_scans_count: 0 };
assert.strictEqual(effectiveLogCount(stricterQuota(sealed, profileToQuota(wipedProfile), now), now), 1);
assert.strictEqual(sealQuota(null, { last_scan_date: today, daily_scans_count: 1, last_scan_timestamp: now.toISOString() }, now).count, 1);

// increment
const first = applyIncrement(emptyQuota(), now);
assert.strictEqual(first.count, 1);
assert.strictEqual(first.day, today);
const second = applyIncrement(first, now);
assert.strictEqual(second.count, 2);
const rolled = applyIncrement(quota({ day: '2020-01-02', count: 9, lastLaunchPaywallDay: '2026-11-01' }), now);
assert.strictEqual(rolled.count, 1);
assert.strictEqual(rolled.day, today);
assert.strictEqual(rolled.lastLaunchPaywallDay, '2026-11-01');
const locked = applyIncrement(quota({ day: '2099-01-01', count: 1, lastLogTimestamp: '' }), now);
assert.strictEqual(locked.count, 2);
assert.strictEqual(locked.day, '2099-01-01');
const clockLocked = applyIncrement(quota({ day: '2020-01-01', count: 0, lastLogTimestamp: futureStamp }), now);
assert.ok(clockLocked.count >= 2);

// limits and consume
assert.strictEqual(DEFAULT_DAILY_LIMIT, 1);
assert.strictEqual(dailyLimitFromConfig(pricing), 1);
assert.strictEqual(dailyLimitFromConfig(null), 1);
assert.strictEqual(dailyLimitFromConfig({ free_tier: { daily_snap_limit: 0 } }), 1);
assert.strictEqual(dailyLimitFromConfig({ free_tier: { daily_snap_limit: '3' } }), 3);
assert.strictEqual(dailyLimitFromConfig({ free_tier: { daily_snap_limit: 'no' } }), 1);

assert.deepStrictEqual(canConsume({ isPro: true, quota: first, now, limit: 1 }), { allowed: true, reason: 'pro' });
assert.strictEqual(canConsume({ isPro: false, quota: emptyQuota(), now, limit: 1 }).allowed, true);
assert.strictEqual(canConsume({ isPro: false, quota: first, now, limit: 1 }).reason, 'limit');
assert.strictEqual(canConsume({ quota: emptyQuota(), now, aiMealCount: 1 }).allowed, false);
assert.strictEqual(canConsume({ quota: emptyQuota(), now, limit: 0 }).reason, 'free');
assert.strictEqual(canConsume().allowed, true);

// launch paywall
assert.strictEqual(shouldShowLaunchPaywall(null), false);
assert.strictEqual(shouldShowLaunchPaywall({ isPro: true, today }), false);
assert.strictEqual(shouldShowLaunchPaywall({ isPro: false, onboardingPending: true, today }), false);
assert.strictEqual(shouldShowLaunchPaywall({ isPro: false, onboardingVisible: true, today }), false);
assert.strictEqual(shouldShowLaunchPaywall({ isPro: false, alreadySeen: true, today }), false);
assert.strictEqual(shouldShowLaunchPaywall({ isPro: false, alreadySeen: false, today }), true);

// onboarding paywall
assert.strictEqual(shouldShowPaywallAfterOnboarding(null), false);
assert.strictEqual(shouldShowPaywallAfterOnboarding({ isPro: true, mode: 'intro' }), false);
assert.strictEqual(shouldShowPaywallAfterOnboarding({ isPro: false, mode: 'editor', completed: true, isFirstTime: true }), false);
assert.strictEqual(shouldShowPaywallAfterOnboarding({ isPro: false, mode: 'intro', completed: false, isFirstTime: false }), true);
assert.strictEqual(shouldShowPaywallAfterOnboarding({ isPro: false, completed: true, isFirstTime: true }), true);
assert.strictEqual(shouldShowPaywallAfterOnboarding({ isPro: false, completed: false, isFirstTime: false }), false);
assert.strictEqual(shouldShowPaywallAfterOnboarding({ isPro: false, mode: 'other', completed: true, isFirstTime: false }), false);

// launch stamp
assert.strictEqual(withLaunchPrompt(null, today).lastLaunchPaywallDay, today);
assert.strictEqual(withLaunchPrompt(null, today).launchPaywallSeen, true);
assert.strictEqual(withLaunchPrompt(first, 12).lastLaunchPaywallDay, '');
assert.strictEqual(withLaunchPrompt(first, today).count, 1);

// paywall copy, including the fallback text used before a trial starts
const launchCopy = paywallCopy('launch', pricing);
assert.strictEqual(launchCopy.defaultPlan, 'annual');
assert.ok(launchCopy.detail.includes('7-day free trial'));
assert.ok(!launchCopy.detail.includes('$'));
assert.ok(launchCopy.detail.includes('7-day'));
assert.strictEqual(launchCopy.headline, pricing.free_tier.launch_headline);
const secondCopy = paywallCopy('second_meal', pricing);
assert.ok(secondCopy.headline.length > 0);
assert.ok(secondCopy.subheadline.toLowerCase().includes('trial'));
const featureCopy = paywallCopy('feature', pricing);
assert.strictEqual(featureCopy.subheadline, pricing.paywall_subheadline);
const upgradeCopy = paywallCopy('upgrade', pricing);
assert.strictEqual(upgradeCopy.headline, pricing.paywall_headline);
const unknownCopy = paywallCopy('something-else', null);
assert.strictEqual(unknownCopy.headline, 'Unlock CalSnap AI Pro');
assert.ok(unknownCopy.detail.includes('Cancel anytime'));
assert.strictEqual(unknownCopy.trialDays, 7);
const monthlyOnly = paywallCopy('feature', { monthly: { trial_days: 9 } });
assert.strictEqual(monthlyOnly.trialDays, 9);
assert.ok(monthlyOnly.subheadline.includes('calorie banking'));

// plan labels (currency-agnostic so localized storefronts never show USD)
assert.strictEqual(getActivePlanLabel(null, pricing), pricing.free_tier.label);
assert.strictEqual(getActivePlanLabel({ is_pro_subscriber: false }, null), 'Free — trial needed to log food');
assert.strictEqual(getActivePlanLabel({ is_pro_subscriber: true, subscription_tier: 'annual' }, pricing), 'Active Plan: CalSnap AI Pro Annual');
assert.strictEqual(getActivePlanLabel({ is_pro_subscriber: true, subscription_tier: 'monthly' }, pricing), 'Active Plan: CalSnap AI Pro Monthly');
assert.strictEqual(getActivePlanLabel({ is_pro_subscriber: true }, pricing), 'Active Plan: CalSnap AI Pro (Unlimited AI Scans)');
assert.ok(!getActivePlanLabel({ is_pro_subscriber: true, subscription_tier: 'annual' }, null).includes('$'));
assert.ok(!getActivePlanLabel({ is_pro_subscriber: true, subscription_tier: 'monthly' }, {}).includes('$'));

// dynamic localized paywall pricing from StoreKit / RevenueCat packages
const phPricing = resolvePaywallPricing({
  annual: {
    product: {
      price: 899,
      priceString: '₱899.00',
      pricePerMonthString: '₱74.92',
      currencyCode: 'PHP',
      introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 },
    },
  },
  monthly: {
    product: {
      price: 299,
      priceString: '₱299.00',
      currencyCode: 'PHP',
      introPrice: { price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1 },
    },
  },
}, pricing);
assert.strictEqual(phPricing.annualPrice, '₱899.00');
assert.strictEqual(phPricing.monthlyPrice, '₱299.00');
assert.strictEqual(phPricing.annualMonthlyEquivalent, '₱74.92/mo');
assert.strictEqual(phPricing.savingsPercent, 75);
assert.strictEqual(phPricing.annualTrialDays, 7);
assert.strictEqual(phPricing.monthlyTrialDays, 7);

// Intl.NumberFormat fallback when pricePerMonthString is absent + custom 3-day intro trial
const egPricing = resolvePaywallPricing({
  annual: {
    product: {
      price: 750,
      priceString: 'EGP 750.00',
      pricePerMonthString: null,
      currencyCode: 'EGP',
      introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 3 },
    },
  },
  monthly: {
    product: {
      price: 200,
      priceString: 'EGP 200.00',
      currencyCode: 'EGP',
      introPrice: null,
    },
  },
}, pricing);
assert.strictEqual(egPricing.annualPrice, 'EGP 750.00');
assert.strictEqual(egPricing.monthlyPrice, 'EGP 200.00');
assert.ok(egPricing.annualMonthlyEquivalent.endsWith('/mo'));
assert.ok(!egPricing.annualMonthlyEquivalent.includes('$'));
assert.strictEqual(egPricing.savingsPercent, 69);
assert.strictEqual(egPricing.annualTrialDays, 3);
assert.strictEqual(egPricing.monthlyTrialDays, 7);

// unloaded / empty packages never leak hardcoded USD
const emptyPricing = resolvePaywallPricing({}, pricing);
assert.strictEqual(emptyPricing.annualPrice, '');
assert.strictEqual(emptyPricing.monthlyPrice, '');
assert.strictEqual(emptyPricing.annualMonthlyEquivalent, '');
assert.strictEqual(emptyPricing.savingsPercent, null);
assert.strictEqual(emptyPricing.annualTrialDays, 7);
assert.strictEqual(emptyPricing.monthlyTrialDays, 7);

// Day-5 trial-ending reminder date calculation
assert.strictEqual(trialReminderDayOffset(7), 5);
assert.strictEqual(trialReminderDayOffset(14), 12);
assert.strictEqual(trialReminderDayOffset(3), 2);
assert.strictEqual(trialReminderDayOffset(1), 1);

const trialStart = new Date(2026, 11, 29, 14, 0, 0); // Dec 29, 2026 2:00 PM local
const sevenDayReminder = computeTrialEndingReminderDate(trialStart, 7);
assert.strictEqual(sevenDayReminder.reminderDay, 5);
assert.strictEqual(sevenDayReminder.daysBeforeEnd, 2);
assert.strictEqual(sevenDayReminder.fireDate.getFullYear(), 2027);
assert.strictEqual(sevenDayReminder.fireDate.getMonth(), 0); // Jan
assert.strictEqual(sevenDayReminder.fireDate.getDate(), 3); // Jan 3 (5 days later)
assert.strictEqual(sevenDayReminder.fireDate.getHours(), 10);

const threeDayReminder = computeTrialEndingReminderDate(trialStart, 3);
assert.strictEqual(threeDayReminder.reminderDay, 2);
assert.strictEqual(threeDayReminder.daysBeforeEnd, 1);

assert.strictEqual(lifetimeLimitFromConfig(pricing), 2);
assert.strictEqual(lifetimeLimitFromConfig(null), 2);
assert.strictEqual(lifetimeLimitFromConfig({ free_tier: { lifetime_log_limit: 0 } }), 2);
assert.strictEqual(lifetimeLimitFromConfig({ free_tier: { lifetime_log_limit: 'no' } }), 2);
assert.strictEqual(lifetimeLimitFromConfig({ free_tier: { lifetime_log_limit: '4' } }), 4);

const none = canUseLifetimeLog();
assert.strictEqual(none.allowed, true);
assert.strictEqual(none.reason, 'free');
assert.strictEqual(none.count, 0);
assert.deepStrictEqual(canUseLifetimeLog({ isPro: true, quota: { lifetimeLogs: 9 } }), { allowed: true, reason: 'pro' });
assert.strictEqual(canUseLifetimeLog({ quota: { lifetimeLogs: 1 }, limit: 2 }).allowed, true);
assert.strictEqual(canUseLifetimeLog({ quota: { lifetimeLogs: 2 }, limit: 2 }).reason, 'limit');
assert.strictEqual(canUseLifetimeLog({ quota: { lifetimeLogs: 1 }, limit: 0 }).allowed, true);
assert.strictEqual(canUseLifetimeLog({ quota: { lifetimeLogs: -4 } }).allowed, true);

const dayOne = applyIncrement(emptyQuota(), now);
const nextDay = new Date(2026, 10, 14, 9, 0, 0);
const dayTwo = applyIncrement(dayOne, nextDay);
assert.strictEqual(dayTwo.lifetimeLogs, 2);
assert.strictEqual(dayTwo.count, 1);
const kept = applyIncrement(quota({ lifetimeLogs: 2, day: '2099-01-01', count: 1, lastLogTimestamp: futureStamp }), now);
assert.strictEqual(kept.lifetimeLogs, 3);
const sealedLifetime = sealQuota(quota({ lifetimeLogs: 2, day: today, count: 1 }), { daily_scans_count: 0 }, now);
assert.strictEqual(sealedLifetime.lifetimeLogs, 2);
assert.strictEqual(stricterQuota(quota({ lifetimeLogs: 1 }), quota({ lifetimeLogs: 2 }), now).lifetimeLogs, 2);

const usedCopy = paywallCopy('free_logs_used', pricing);
assert.strictEqual(usedCopy.headline, 'Start your 7-day free trial');
assert.ok(usedCopy.subheadline.includes('You pay nothing today'));
assert.ok(!usedCopy.subheadline.toLowerCase().includes('first food photo'));
const usedFallback = paywallCopy('free_logs_used', null);
assert.strictEqual(usedFallback.headline, 'Start your 7-day free trial');
const trialCopy = paywallCopy('trial_required', pricing);
assert.strictEqual(trialCopy.headline, 'Start your 7-day free trial');
assert.strictEqual(trialCopy.defaultPlan, 'annual');
assert.ok(!trialCopy.detail.includes('$'));
const trialFallback = paywallCopy('trial_required', null);
assert.strictEqual(trialFallback.headline, 'Start your 7-day free trial');
assert.ok(!trialFallback.detail.includes('$'));
assert.deepStrictEqual(foodLogAccess(), { allowed: false, reason: 'pending' });
assert.deepStrictEqual(foodLogAccess(null), { allowed: false, reason: 'pending' });
assert.deepStrictEqual(foodLogAccess({ quotaReady: false }), { allowed: false, reason: 'pending' });
assert.deepStrictEqual(foodLogAccess({ isPro: true, quotaReady: false }), { allowed: true, reason: 'pro' });
assert.deepStrictEqual(foodLogAccess({ isPro: true }), { allowed: true, reason: 'pro' });
assert.deepStrictEqual(foodLogAccess({ isPro: false, quotaReady: true }), { allowed: false, reason: 'trial' });
assert.deepStrictEqual(foodLogAccess({ quotaReady: true }), { allowed: false, reason: 'trial' });
assert.deepStrictEqual(foodLogAccess({ isPro: false, quotaReady: true, kind: 'photo', freePhotoUsed: false }), { allowed: false, reason: 'trial' });
assert.deepStrictEqual(foodLogAccess({ quotaReady: true, kind: 'photo' }), { allowed: false, reason: 'trial' });
assert.deepStrictEqual(foodLogAccess({ quotaReady: true, kind: 'photo', freePhotoUsed: true }), { allowed: false, reason: 'trial' });
assert.deepStrictEqual(foodLogAccess({ isPro: true, quotaReady: true, kind: 'photo', freePhotoUsed: true }), { allowed: true, reason: 'pro' });
assert.deepStrictEqual(foodLogAccess({ quotaReady: false, kind: 'photo', freePhotoUsed: false }), { allowed: false, reason: 'pending' });
assert.deepStrictEqual(foodLogAccess({ quotaReady: true, kind: 'other' }), { allowed: false, reason: 'trial' });

console.log('free tier rules: all branches passed');
