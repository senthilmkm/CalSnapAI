const assert = require('assert');
const { test } = require('node:test');
const { customerInfoAccess, hardPaywallRoute, foodLogAccess, paywallCopy } = require('../services/freeTier');
const pricing = require('../config/pricing.json');

function route(partial) {
  return hardPaywallRoute({
    isPro: false,
    mealsCount: 0,
    lifetimeLogs: 0,
    revenueCat: 'free',
    pendingGoal: false,
    onboardingCompleted: false,
    redoGoal: false,
    ...partial,
  });
}

test('a saved Pro phone stays on Today until a successful free read', () => {
  assert.strictEqual(route({ isPro: true, revenueCat: 'unknown' }), 'today');
  assert.strictEqual(route({ isPro: true, revenueCat: 'pro' }), 'today');
  assert.strictEqual(route({ isPro: true, revenueCat: 'free', mealsCount: 2 }), 'today');
  assert.strictEqual(route({ isPro: true, revenueCat: 'free', lifetimeLogs: 1 }), 'today');
  assert.strictEqual(route({ revenueCat: 'pro', mealsCount: 0 }), 'today');
});

test('a phone with a saved meal or a used log stays on Today', () => {
  assert.strictEqual(route({ mealsCount: 1, revenueCat: 'unknown' }), 'today');
  assert.strictEqual(route({ lifetimeLogs: 1, revenueCat: 'free' }), 'today');
  assert.strictEqual(route({ mealsCount: 0, lifetimeLogs: 3, revenueCat: 'unknown' }), 'today');
});

test('a new phone waits for RevenueCat, then starts at screen 1', () => {
  assert.strictEqual(route({ revenueCat: 'unknown' }), 'checking');
  assert.strictEqual(hardPaywallRoute({ isPro: false }), 'checking');
  assert.strictEqual(hardPaywallRoute(null), 'checking');
  assert.strictEqual(route({ revenueCat: 'free' }), 'intro');
});

test('a pending goal or a finished questionnaire opens the paywall, and change answers returns to screen 1', () => {
  assert.strictEqual(route({ pendingGoal: { daily_calories: 1840 } }), 'paywall');
  assert.strictEqual(route({ onboardingCompleted: true }), 'paywall');
  assert.strictEqual(route({ onboardingCompleted: true, redoGoal: true }), 'intro');
  assert.strictEqual(route({ onboardingCompleted: true, redoGoal: true, pendingGoal: { daily_calories: 1840 } }), 'paywall');
});

test('a missing RevenueCat payload is unknown and an empty active list is free', () => {
  assert.strictEqual(customerInfoAccess(null), 'unknown');
  assert.strictEqual(customerInfoAccess({}), 'unknown');
  assert.strictEqual(customerInfoAccess({ entitlements: {} }), 'unknown');
  assert.strictEqual(customerInfoAccess({ entitlements: { active: null } }), 'unknown');
  assert.strictEqual(customerInfoAccess({ entitlements: { active: {} } }), 'free');
  assert.strictEqual(customerInfoAccess({ entitlements: { active: { pro_access: { productIdentifier: 'yearly' } } } }), 'pro');
});

test('a non-Pro photo is not a free snap, and the copy does not promise one', () => {
  assert.deepStrictEqual(
    foodLogAccess({ isPro: false, quotaReady: true, kind: 'photo', freePhotoUsed: false }),
    { allowed: false, reason: 'trial' }
  );
  const copy = paywallCopy('trial_required', pricing);
  const blob = `${copy.headline} ${copy.subheadline} ${copy.detail} ${pricing.free_tier.banner_text} ${pricing.free_tier.home_note}`.toLowerCase();
  assert.ok(!blob.includes('first food photo'));
  assert.ok(!blob.includes('free photo'));
  assert.ok(!blob.includes('one free'));
  assert.ok(!blob.includes('your plate is saved'));
  assert.ok(!blob.includes('to continue'));
  assert.strictEqual(pricing.free_tier.hard_paywall_headline, 'Start your 7-day free trial');
});
