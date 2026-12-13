import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useAppStore } from './storage';
import { cancelTrialReminder } from './notifications';
import {
  requestTrialReminderOpen,
  trialReminderTapAction,
} from './trialReminder';

export function markPurchasesConfigured(): void {}

export async function syncTrialReminder(): Promise<void> {
  if (Platform.OS !== 'ios') return;
  await cancelTrialReminder();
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
