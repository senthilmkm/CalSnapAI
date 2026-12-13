export const TRIAL_REMINDER_ID: string;
export const TRIAL_REMINDER_KIND: string;
export const TRIAL_REMINDER_COPY: { title: string; body: string };

export function nextTrialReminderAt(now?: Date): Date;

export function shouldScheduleTrialReminder(params: {
  isPro?: boolean;
  permissionGranted?: boolean;
  quotaReady?: boolean;
  quota?: object | null;
}): boolean;

export function proAccessVerdict(info: unknown): 'pro' | 'free' | 'unknown';

export function dateFromNotificationTrigger(trigger: unknown, now?: Date): Date | null;

export function trialReminderDateToKeep(
  requests: Array<{ identifier?: string; trigger?: unknown }> | null | undefined,
  now?: Date
): Date | null;

export function requestTrialReminderOpen(): void;
export function peekTrialReminderOpen(): boolean;
export function consumeTrialReminderOpen(): boolean;
export function subscribeTrialReminderOpen(listener: () => void): () => void;
export function trialReminderTapAction(response: unknown, isPro?: boolean): 'open' | 'ignore' | 'ignore-pro';
