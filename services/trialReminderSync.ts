import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Purchases from 'react-native-purchases';
import { useAppStore } from './storage';
import { isQuotaReady } from './secureQuota';
import { cancelTrialReminder, scheduleTrialReminder } from './notifications';
import {
  nextTrialReminderAt,
  proAccessVerdict,
  requestTrialReminderOpen,
  shouldScheduleTrialReminder,
  trialReminderTapAction,
} from './trialReminder';

let purchasesConfigured = false;

export function markPurchasesConfigured(): void {
  purchasesConfigured = true;
}

async function readProVerdict(): Promise<'pro' | 'free' | 'unknown'> {
  try {
    const info = await Purchases.getCustomerInfo();
    return proAccessVerdict(info);
  } catch {
    return 'unknown';
  }
}

export async function syncTrialReminder(options?: { knownFree?: boolean }): Promise<void> {
  if (Platform.OS !== 'ios') return;

  if (useAppStore.getState().profile.is_pro_subscriber) {
    await cancelTrialReminder();
    return;
  }

  if (!options?.knownFree) {
    if (!purchasesConfigured) return;
    const verdict = await readProVerdict();
    if (verdict === 'pro') {
      await cancelTrialReminder();
      return;
    }
    if (verdict !== 'free') return;
  }

  let permissionGranted = false;
  try {
    const permission = await Notifications.getPermissionsAsync();
    permissionGranted = permission.status === 'granted';
  } catch {
    return;
  }

  const state = useAppStore.getState();
  if (!shouldScheduleTrialReminder({
    isPro: state.profile.is_pro_subscriber,
    permissionGranted,
    quotaReady: isQuotaReady(),
    quota: state.mealQuota,
  })) {
    return;
  }

  try {
    await scheduleTrialReminder(nextTrialReminderAt(new Date()));
  } catch {
    return;
  }

  if (useAppStore.getState().profile.is_pro_subscriber) {
    await cancelTrialReminder();
  }
  useAppStore.getState().markTrialReminderSent();
}

export function openTrialFromNotificationResponse(response: Notifications.NotificationResponse | null | undefined): boolean {
  const action = trialReminderTapAction(response, useAppStore.getState().profile.is_pro_subscriber);
  if (action !== 'open') return false;
  requestTrialReminderOpen();
  return true;
}

export function installTrialReminderListener(onOpen?: () => void): () => void {
  if (Platform.OS === 'web') return () => {};
  const deliver = (response: Notifications.NotificationResponse | null | undefined) => {
    if (!openTrialFromNotificationResponse(response)) return;
    try {
      onOpen?.();
    } catch {
      // Today still opens the trial from the pending request.
    }
  };
  try {
    deliver(Notifications.getLastNotificationResponse());
  } catch {
    // Native notifications are unavailable.
  }
  let subscription: { remove: () => void } | null = null;
  try {
    subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      deliver(response);
    });
  } catch {
    return () => {};
  }
  return () => subscription?.remove();
}
