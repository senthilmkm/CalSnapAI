import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Purchases from 'react-native-purchases';
import { useAppStore } from '../services/storage';
import { customerInfoAccess, hardPaywallRoute } from '../services/freeTier';
import { FirstOpenDemo } from './FirstOpenDemo';
import { OnboardingModal } from './OnboardingModal';
import { PaywallModal } from './PaywallModal';

export function HardPaywallGate() {
  const insets = useSafeAreaInsets();
  const profile = useAppStore((state) => state.profile);
  const meals = useAppStore((state) => state.meals);
  const mealQuota = useAppStore((state) => state.mealQuota);
  const goals = useAppStore((state) => state.goals);
  const [hydrated, setHydrated] = useState(useAppStore.persist.hasHydrated());
  const [rc, setRc] = useState<'pro' | 'free' | 'unknown'>('unknown');
  const [local, setLocal] = useState<'flow' | 'questions'>('flow');
  const [retry, setRetry] = useState(0);
  const [checking, setChecking] = useState(Platform.OS === 'ios');
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const proGeneration = useRef(0);

  useEffect(() => {
    if (useAppStore.persist.hasHydrated()) setHydrated(true);
    return useAppStore.persist.onFinishHydration(() => setHydrated(true));
  }, []);

  useEffect(() => {
    return useAppStore.subscribe((state, prev) => {
      if (state.profile.is_pro_subscriber && (!prev || !prev.profile.is_pro_subscriber)) {
        proGeneration.current += 1;
        setRc('pro');
      }
    });
  }, []);

  const applyInfo = useCallback((info: unknown, startedProGeneration: number) => {
    const access = customerInfoAccess(info);
    if (access === 'unknown') return false;
    if (access === 'free' && proGeneration.current !== startedProGeneration) return false;
    setRc(access);
    if (access === 'pro') {
      const active = (info as { entitlements?: { active?: { pro_access?: { productIdentifier?: string } } } }).entitlements?.active;
      const prodId = String(active?.pro_access?.productIdentifier || '').toLowerCase();
      const tier = prodId.includes('yearly') || prodId.includes('annual') ? 'annual' : 'monthly';
      useAppStore.getState().setProfile({ is_pro_subscriber: true, subscription_tier: tier });
      useAppStore.getState().commitPendingGoal();
      return true;
    }
    const current = useAppStore.getState().profile;
    if (current.is_pro_subscriber) {
      useAppStore.getState().setProfile({ is_pro_subscriber: false, subscription_tier: 'free' });
    }
    return true;
  }, []);

  useEffect(() => {
    if (!hydrated || Platform.OS !== 'ios') return;
    let cancelled = false;
    const token = ++generation.current;
    const started = proGeneration.current;
    setChecking(true);
    (async () => {
      try {
        for (let attempt = 0; attempt < 4; attempt += 1) {
          if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 400));
          if (cancelled || token !== generation.current) return;
          try {
            const info = await Purchases.getCustomerInfo();
            if (cancelled || token !== generation.current) return;
            if (applyInfo(info, started)) return;
          } catch {
            // A failed read stays on Checking and does not change a saved plan.
          }
        }
      } finally {
        if (!cancelled && token === generation.current) {
          setChecking(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated, retry, applyInfo]);

  const route = hardPaywallRoute({
    isPro: profile.is_pro_subscriber,
    mealsCount: meals?.length || 0,
    lifetimeLogs: mealQuota?.lifetimeLogs || 0,
    revenueCat: hydrated ? rc : 'unknown',
    pendingGoal: profile.pending_goal,
    onboardingCompleted: !!profile.has_completed_onboarding,
    redoGoal: !!profile.redo_goal,
  });

  const tryAgain = () => {
    if (busy) return;
    setRetry((value) => value + 1);
  };

  const restore = async () => {
    if (busy) return;
    if (Platform.OS !== 'ios') {
      Alert.alert('Store Unavailable', 'Subscriptions are available in the App Store.');
      return;
    }
    setBusy(true);
    const token = ++generation.current;
    const started = proGeneration.current;
    try {
      const info = await Purchases.restorePurchases();
      if (token !== generation.current) return;
      applyInfo(info, started);
    } catch {
      // Checking stays. A failed restore does not open the questions.
    } finally {
      setBusy(false);
    }
  };

  if (hydrated && route === 'today') return null;

  let screen: React.ReactNode = null;
  if (hydrated && route === 'checking') {
    screen = (
      <View style={[styles.checking, { paddingTop: insets.top + 48, paddingBottom: Math.max(insets.bottom, 24) }]}>
        {checking ? <ActivityIndicator size="large" color="#4F46E5" style={{ marginBottom: 16 }} /> : null}
        <Text style={styles.checkingTitle}>
          {checking ? 'Checking your subscription...' : 'Unable to verify subscription'}
        </Text>
        <Text style={styles.checkingBody}>
          {checking
            ? 'Please wait a moment while we connect to the App Store.'
            : 'Check your internet connection and tap Try again, or restore a previous purchase.'}
        </Text>
        <TouchableOpacity style={styles.primary} onPress={tryAgain} disabled={busy || checking} accessibilityLabel="Try again">
          <Text style={styles.primaryText}>{checking ? 'Checking...' : 'Try again'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondary} onPress={restore} disabled={busy || checking} accessibilityLabel="Restore">
          {busy ? <ActivityIndicator color="#4F46E5" /> : <Text style={styles.secondaryText}>Restore</Text>}
        </TouchableOpacity>
      </View>
    );
  } else if (hydrated && local === 'questions') {
    screen = (
      <OnboardingModal
        visible
        embedded
        fullFlow
        onClose={() => {}}
        onBackToIntro={() => setLocal('flow')}
        onGoalReady={(goal) => {
          useAppStore.getState().savePendingGoal(goal);
          setLocal('flow');
        }}
      />
    );
  } else if (hydrated && route === 'intro') {
    screen = <FirstOpenDemo onContinue={() => setLocal('questions')} />;
  } else if (hydrated && route === 'paywall') {
    const sourceGoal = profile.pending_goal || (profile.has_completed_onboarding ? goals : null);
    const target = sourceGoal?.daily_calories || 0;
    const planSummary = sourceGoal && sourceGoal.daily_calories > 0
      ? {
          daily_calories: sourceGoal.daily_calories,
          daily_protein_g: sourceGoal.daily_protein_g,
          daily_carbs_g: sourceGoal.daily_carbs_g,
          daily_fat_g: sourceGoal.daily_fat_g,
          weight_goal: sourceGoal.weight_goal,
          target_weight_lbs: sourceGoal.target_weight_lbs,
          weight_unit: sourceGoal.weight_unit,
          target_date: sourceGoal.target_date,
        }
      : undefined;
    screen = (
      <PaywallModal
        visible
        embedded
        locked
        reason="trial_required"
        calorieTarget={target}
        planSummary={planSummary}
        onChangeAnswers={() => {
          useAppStore.getState().clearGoalForRetry();
          setLocal('questions');
        }}
        onClose={() => {}}
      />
    );
  }

  return (
    <View style={styles.cover} pointerEvents="auto">
      {screen}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#FFFFFF',
    zIndex: 50,
    elevation: 50,
  },
  checking: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  checkingTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  checkingBody: {
    fontSize: 16,
    fontWeight: '400',
    color: '#64748B',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 28,
  },
  primary: {
    backgroundColor: '#4F46E5',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  secondary: {
    marginTop: 12,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  secondaryText: {
    color: '#4F46E5',
    fontSize: 17,
    fontWeight: '700',
  },
});
