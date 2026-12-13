import React, { useEffect, useRef, useState } from 'react';
import { Stack, router } from 'expo-router';
import { Platform } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import Purchases from 'react-native-purchases';
import { useAppStore } from '../services/storage';
import { customerInfoAccess } from '../services/freeTier';
import { createSecureStoreAdapter, restoreMealQuota } from '../services/secureQuota';
import { cancelTrialReminder } from '../services/notifications';
import { installTrialReminderListener, markPurchasesConfigured, syncTrialReminder } from '../services/trialReminderSync';

SplashScreen.preventAutoHideAsync().catch(() => {});

const REVENUECAT_PUBLIC_KEY = 'appl_ESiuNWKJXRZSzKvlrDYqeSWTfZp';

export default function RootLayout() {
  const setProfile = useAppStore((state) => state.setProfile);
  const [quotaReady, setQuotaReady] = useState(false);
  const quotaReadyRef = useRef(false);
  quotaReadyRef.current = quotaReady;

  useEffect(() => {
    let active = true;
    restoreMealQuota({
      store: useAppStore,
      adapter: createSecureStoreAdapter(),
    })
      .catch(() => {})
      .finally(() => {
        if (!active) return;
        setQuotaReady(true);
        SplashScreen.hideAsync().catch(() => {});
        syncTrialReminder().catch(() => {});
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const removeListener = installTrialReminderListener(() => {
      if (!quotaReadyRef.current) return;
      router.navigate('/');
    });
    const unsub = useAppStore.subscribe((state, prev) => {
      if (state.profile.is_pro_subscriber && prev && !prev.profile.is_pro_subscriber) {
        cancelTrialReminder().catch(() => {});
      }
    });
    return () => {
      removeListener();
      unsub();
    };
  }, []);

  useEffect(() => {
    // Configure RevenueCat on Native iOS platform
    if (Platform.OS === 'ios') {
      try {
        Purchases.configure({ apiKey: REVENUECAT_PUBLIC_KEY });
        markPurchasesConfigured();
        syncTrialReminder().catch(() => {});

        // Listen for subscription status updates
        Purchases.addCustomerInfoUpdateListener((info) => {
          const access = customerInfoAccess(info);
          if (access === 'unknown') return;
          if (access === 'free') {
            const current = useAppStore.getState().profile;
            if (current.is_pro_subscriber || current.subscription_tier !== 'free') {
              setProfile({ is_pro_subscriber: false, subscription_tier: 'free' });
            }
            return;
          }
          const proEntitlement = info.entitlements.active['pro_access'];
          const prodId = (proEntitlement?.productIdentifier || '').toLowerCase();
          const tier = prodId.includes('yearly') || prodId.includes('annual') ? 'annual' : 'monthly';
          setProfile({ is_pro_subscriber: true, subscription_tier: tier });
          useAppStore.getState().commitPendingGoal();
          cancelTrialReminder().catch(() => {});
        });
      } catch (e) {
        console.warn('RevenueCat SDK Initialization Warning:', e);
      }
    }
  }, []);

  if (!quotaReady) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}
