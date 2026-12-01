import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import Purchases from 'react-native-purchases';
import { useAppStore } from '../services/storage';
import { createSecureStoreAdapter, restoreMealQuota } from '../services/secureQuota';

SplashScreen.preventAutoHideAsync().catch(() => {});

const REVENUECAT_PUBLIC_KEY = 'appl_ESiuNWKJXRZSzKvlrDYqeSWTfZp';

export default function RootLayout() {
  const setProfile = useAppStore((state) => state.setProfile);
  const [quotaReady, setQuotaReady] = useState(false);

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
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    // Configure RevenueCat on Native iOS platform
    if (Platform.OS === 'ios') {
      try {
        Purchases.configure({ apiKey: REVENUECAT_PUBLIC_KEY });

        // Listen for subscription status updates
        Purchases.addCustomerInfoUpdateListener((info) => {
          if (!info || !info.entitlements || !info.entitlements.active) return;
          const proEntitlement = info.entitlements.active['pro_access'];
          const isPro = typeof proEntitlement !== 'undefined';
          let tier: 'annual' | 'monthly' | 'free' = 'free';
          if (isPro && proEntitlement) {
            const prodId = (proEntitlement.productIdentifier || '').toLowerCase();
            tier = prodId.includes('yearly') || prodId.includes('annual') ? 'annual' : 'monthly';
          }
          setProfile({ is_pro_subscriber: isPro, subscription_tier: tier });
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
