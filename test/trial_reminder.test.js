const assert = require('assert');
const { test } = require('node:test');
const {
  TRIAL_REMINDER_ID,
  TRIAL_REMINDER_KIND,
  TRIAL_REMINDER_COPY,
  MIN_LEAD_MS,
  nextTrialReminderAt,
  shouldScheduleTrialReminder,
  proAccessVerdict,
  dateFromNotificationTrigger,
  trialReminderDateToKeep,
  requestTrialReminderOpen,
  peekTrialReminderOpen,
  consumeTrialReminderOpen,
  subscribeTrialReminderOpen,
  resetTrialReminderOpenForTests,
  trialReminderTapAction,
  resetTrialReminderTapsForTests,
} = require('../services/trialReminder');
const { emptyQuota, normalizeQuota, stricterQuota, applyIncrement, sealQuota } = require('../services/freeTier');
const { serializeQuota, mergeDeviceAndLocal } = require('../services/secureQuota');

const HOUR = 60 * 60 * 1000;

function at(year, month, day, hour, minute) {
  return new Date(year, month, day, hour, minute, 0, 0);
}

function quota(partial) {
  return { ...emptyQuota(), ...partial };
}

test('the reminder copy is the one-time morning note', () => {
  assert.strictEqual(TRIAL_REMINDER_ID, 'calsnap-trial-reminder');
  assert.strictEqual(TRIAL_REMINDER_KIND, 'trial-reminder');
  assert.strictEqual(TRIAL_REMINDER_COPY.title, 'Your plate is saved');
  assert.strictEqual(TRIAL_REMINDER_COPY.body, 'The next photo starts a 7-day trial. Nothing is due today.');
  assert.strictEqual(MIN_LEAD_MS, 12 * HOUR);
});

test('next 8:00 is at least 12 hours away', () => {
  const cases = [
    [at(2026, 11, 12, 7, 30), at(2026, 11, 13, 8, 0)],
    [at(2026, 11, 12, 7, 59), at(2026, 11, 13, 8, 0)],
    [at(2026, 11, 12, 8, 0), at(2026, 11, 13, 8, 0)],
    [at(2026, 11, 12, 9, 0), at(2026, 11, 13, 8, 0)],
    [at(2026, 11, 12, 15, 0), at(2026, 11, 13, 8, 0)],
    [at(2026, 11, 12, 19, 59), at(2026, 11, 13, 8, 0)],
    [at(2026, 11, 12, 20, 0), at(2026, 11, 13, 8, 0)],
    [at(2026, 11, 12, 20, 1), at(2026, 11, 14, 8, 0)],
    [at(2026, 11, 12, 21, 0), at(2026, 11, 14, 8, 0)],
    [at(2026, 11, 12, 23, 30), at(2026, 11, 14, 8, 0)],
  ];
  for (const [now, expected] of cases) {
    const when = nextTrialReminderAt(now);
    assert.strictEqual(when.getTime(), expected.getTime(), now.toString());
    assert.ok(when.getTime() - now.getTime() >= MIN_LEAD_MS);
    assert.strictEqual(when.getHours(), 8);
    assert.strictEqual(when.getMinutes(), 0);
    assert.strictEqual(when.getSeconds(), 0);
  }
});

test('a missing or invalid clock still returns a future 8:00', () => {
  const when = nextTrialReminderAt(new Date('not-a-date'));
  assert.strictEqual(when.getHours(), 8);
  assert.ok(when.getTime() - Date.now() >= MIN_LEAD_MS - 2000);
});

test('only a free phone with a saved photo and permission is reminded once', () => {
  const ready = { lifetimeLogs: 1, trialReminderSent: false };
  assert.strictEqual(shouldScheduleTrialReminder({
    isPro: false,
    permissionGranted: true,
    quotaReady: true,
    quota: ready,
  }), true);

  assert.strictEqual(shouldScheduleTrialReminder({ isPro: true, permissionGranted: true, quotaReady: true, quota: ready }), false);
  assert.strictEqual(shouldScheduleTrialReminder({ isPro: false, permissionGranted: false, quotaReady: true, quota: ready }), false);
  assert.strictEqual(shouldScheduleTrialReminder({ isPro: false, permissionGranted: true, quotaReady: false, quota: ready }), false);
  assert.strictEqual(shouldScheduleTrialReminder({ isPro: false, permissionGranted: true, quotaReady: true, quota: { lifetimeLogs: 0 } }), false);
  assert.strictEqual(shouldScheduleTrialReminder({
    isPro: false,
    permissionGranted: true,
    quotaReady: true,
    quota: { lifetimeLogs: 1, trialReminderSent: true },
  }), false);
  assert.strictEqual(shouldScheduleTrialReminder(null), false);
  assert.strictEqual(shouldScheduleTrialReminder({ permissionGranted: true, quota: ready }), true);
});

test('an empty or failed RevenueCat payload is unknown, never free', () => {
  assert.strictEqual(proAccessVerdict(null), 'unknown');
  assert.strictEqual(proAccessVerdict({}), 'unknown');
  assert.strictEqual(proAccessVerdict({ entitlements: null }), 'unknown');
  assert.strictEqual(proAccessVerdict({ entitlements: {} }), 'unknown');
  assert.strictEqual(proAccessVerdict({ entitlements: { active: null } }), 'unknown');
  assert.strictEqual(proAccessVerdict({ entitlements: { active: {} } }), 'free');
  assert.strictEqual(proAccessVerdict({ entitlements: { active: { pro_access: { productIdentifier: 'yearly' } } } }), 'pro');
});

test('the sent flag is kept across a reinstall, a meal increment, and account seal', () => {
  const now = at(2026, 11, 12, 15, 0);
  assert.strictEqual(emptyQuota().trialReminderSent, false);
  assert.strictEqual(normalizeQuota({ trialReminderSent: 'yes' }).trialReminderSent, false);
  assert.strictEqual(normalizeQuota({ trialReminderSent: true }).trialReminderSent, true);

  const kept = stricterQuota(quota({ trialReminderSent: true, lifetimeLogs: 1 }), quota({ trialReminderSent: false }), now);
  assert.strictEqual(kept.trialReminderSent, true);
  const keptOtherSide = stricterQuota(quota({ trialReminderSent: false }), quota({ trialReminderSent: true, lifetimeLogs: 1 }), now);
  assert.strictEqual(keptOtherSide.trialReminderSent, true);

  const incremented = applyIncrement(quota({ trialReminderSent: true, lifetimeLogs: 1 }), now);
  assert.strictEqual(incremented.trialReminderSent, true);
  assert.strictEqual(incremented.lifetimeLogs, 2);

  const sealed = sealQuota(quota({ trialReminderSent: true, lifetimeLogs: 1 }), { is_pro_subscriber: false }, now);
  assert.strictEqual(sealed.trialReminderSent, true);
  assert.strictEqual(sealed.lifetimeLogs, 1);
});

test('keychain serialize and merge keep the sent flag', () => {
  const now = at(2026, 11, 12, 15, 0);
  const saved = JSON.parse(serializeQuota({ lifetimeLogs: 1, trialReminderSent: true, count: 1 }));
  assert.strictEqual(saved.trialReminderSent, true);
  assert.strictEqual(JSON.parse(serializeQuota({ lifetimeLogs: 1 })).trialReminderSent, false);

  const merged = mergeDeviceAndLocal(
    { ...emptyQuota(), lifetimeLogs: 1, trialReminderSent: true },
    emptyQuota(),
    { last_scan_date: '', daily_scans_count: 0 },
    now
  );
  assert.strictEqual(merged.trialReminderSent, true);
  assert.strictEqual(merged.lifetimeLogs, 1);
});

test('a settings refresh keeps a future reminder and drops one that already passed', () => {
  const now = at(2026, 11, 12, 15, 0);
  const future = at(2026, 11, 13, 8, 0);
  const kept = trialReminderDateToKeep([
    { identifier: 'breakfast', trigger: { type: 'daily', hour: 8, minute: 0 } },
    { identifier: TRIAL_REMINDER_ID, trigger: { type: 'date', date: future } },
  ], now);
  assert.strictEqual(kept.getTime(), future.getTime());

  assert.strictEqual(trialReminderDateToKeep([
    { identifier: TRIAL_REMINDER_ID, trigger: { date: at(2026, 11, 12, 8, 0) } },
  ], now), null);
  assert.strictEqual(trialReminderDateToKeep([{ identifier: 'breakfast', trigger: { date: future } }], now), null);
  assert.strictEqual(trialReminderDateToKeep(null, now), null);
  assert.strictEqual(dateFromNotificationTrigger(future.getTime(), now).getTime(), future.getTime());
  assert.strictEqual(dateFromNotificationTrigger({ timestamp: future.toISOString() }, now).getTime(), future.getTime());
  assert.strictEqual(dateFromNotificationTrigger({ date: 'nope' }, now), null);
});

test('a tap opens the trial once, and a Pro tap does not', () => {
  resetTrialReminderTapsForTests();
  resetTrialReminderOpenForTests();
  const response = {
    notification: {
      date: 100,
      request: {
        identifier: TRIAL_REMINDER_ID,
        content: { data: { kind: TRIAL_REMINDER_KIND } },
      },
    },
  };
  assert.strictEqual(trialReminderTapAction({ notification: { request: { content: { data: { kind: 'meal' } } } } }, false), 'ignore');
  assert.strictEqual(trialReminderTapAction(response, true), 'ignore-pro');
  resetTrialReminderTapsForTests();
  assert.strictEqual(trialReminderTapAction(response, false), 'open');
  assert.strictEqual(trialReminderTapAction(response, false), 'ignore');

  let seen = 0;
  const stop = subscribeTrialReminderOpen(() => { seen += 1; });
  requestTrialReminderOpen();
  assert.strictEqual(peekTrialReminderOpen(), true);
  assert.strictEqual(seen, 1);
  assert.strictEqual(consumeTrialReminderOpen(), true);
  assert.strictEqual(peekTrialReminderOpen(), false);
  stop();
  requestTrialReminderOpen();
  assert.strictEqual(seen, 1);
  consumeTrialReminderOpen();
});
