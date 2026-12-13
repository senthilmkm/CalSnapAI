const { normalizeQuota } = require('./freeTier');

const TRIAL_REMINDER_ID = 'calsnap-trial-reminder';
const TRIAL_REMINDER_KIND = 'trial-reminder';
const TRIAL_REMINDER_COPY = {
  title: 'Your plate is saved',
  body: 'The next photo starts a 7-day trial. Nothing is due today.',
};
const REMINDER_HOUR = 8;
const MIN_LEAD_MS = 12 * 60 * 60 * 1000;

function nextTrialReminderAt(now) {
  const start = now instanceof Date && !Number.isNaN(now.getTime()) ? new Date(now.getTime()) : new Date();
  const candidate = new Date(start.getTime());
  candidate.setHours(REMINDER_HOUR, 0, 0, 0);
  if (candidate.getTime() <= start.getTime()) {
    candidate.setDate(candidate.getDate() + 1);
  }
  while (candidate.getTime() - start.getTime() < MIN_LEAD_MS) {
    candidate.setDate(candidate.getDate() + 1);
  }
  return candidate;
}

function shouldScheduleTrialReminder(params) {
  if (!params || params.isPro === true) return false;
  if (params.permissionGranted !== true) return false;
  if (params.quotaReady === false) return false;
  const quota = normalizeQuota(params.quota);
  if (quota.trialReminderSent) return false;
  if (quota.lifetimeLogs < 1) return false;
  return true;
}

function proAccessVerdict(info) {
  if (!info || !info.entitlements || !info.entitlements.active) return 'unknown';
  if (info.entitlements.active.pro_access) return 'pro';
  return 'free';
}

function dateFromNotificationTrigger(trigger, now) {
  const current = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  let ms = NaN;
  if (trigger instanceof Date) {
    ms = trigger.getTime();
  } else if (typeof trigger === 'number') {
    ms = trigger;
  } else if (trigger && typeof trigger === 'object') {
    const raw = trigger.date != null ? trigger.date : trigger.timestamp;
    if (raw instanceof Date) ms = raw.getTime();
    else if (typeof raw === 'number') ms = raw;
    else if (typeof raw === 'string') ms = new Date(raw).getTime();
  }
  if (!Number.isFinite(ms) || ms <= current.getTime()) return null;
  return new Date(ms);
}

function trialReminderDateToKeep(requests, now) {
  if (!Array.isArray(requests)) return null;
  const trial = requests.find((item) => item && item.identifier === TRIAL_REMINDER_ID);
  if (!trial) return null;
  return dateFromNotificationTrigger(trial.trigger, now);
}

let pendingOpen = false;
const openListeners = new Set();

function requestTrialReminderOpen() {
  pendingOpen = true;
  openListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // A screen listener handles its own errors.
    }
  });
}

function peekTrialReminderOpen() {
  return pendingOpen;
}

function consumeTrialReminderOpen() {
  const open = pendingOpen;
  pendingOpen = false;
  return open;
}

function subscribeTrialReminderOpen(listener) {
  openListeners.add(listener);
  return () => openListeners.delete(listener);
}

function resetTrialReminderOpenForTests() {
  pendingOpen = false;
  openListeners.clear();
}

const handledTaps = new Set();

function trialReminderTapAction(response, isPro) {
  const request = response && response.notification && response.notification.request;
  const data = request && request.content && request.content.data;
  if (!data || data.kind !== TRIAL_REMINDER_KIND) return 'ignore';
  const key = `${request.identifier || ''}:${response.notification.date || 0}`;
  if (handledTaps.has(key)) return 'ignore';
  handledTaps.add(key);
  if (isPro === true) return 'ignore-pro';
  return 'open';
}

function resetTrialReminderTapsForTests() {
  handledTaps.clear();
}

module.exports = {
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
};
