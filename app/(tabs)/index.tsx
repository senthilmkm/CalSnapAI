import React, { useState, useEffect, useRef } from 'react';
import pricingConfig from '../../config/pricing.json';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Image, Alert, AppState } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Flame, ChevronRight, ChevronLeft, ChevronDown, ChevronUp, Calendar, Zap, ShieldCheck, Sparkles, Target, Snowflake, Lock, Sunrise, Sun, Moon, Utensils, Camera } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useAppStore } from '../../services/storage';
import { MacroRing } from '../../components/MacroRing';
import { PaywallModal } from '../../components/PaywallModal';
import { MealDetailSheet } from '../../components/MealDetailSheet';
import { StaplesBar } from '../../components/StaplesBar';
import { QuickAddModal } from '../../components/QuickAddModal';
import { WeightLogModal } from '../../components/WeightLogModal';
import { OnboardingModal } from '../../components/OnboardingModal';
import { AnimatedHourglass } from '../../components/AnimatedHourglass';
import { MealRecord } from '../../types/nutrition';
import { PaywallReason } from '../../services/freeTier';
import { describeDayStability } from '../../services/dayStability';
import { consumeTrialReminderOpen, peekTrialReminderOpen, subscribeTrialReminderOpen } from '../../services/trialReminder';

export default function TodayDashboardScreen() {
  const [paywallVisible, setPaywallVisible] = useState(false);
  const [paywallReason, setPaywallReason] = useState<PaywallReason>('launch');
  const [quickAddVisible, setQuickAddVisible] = useState(false);
  const [weightLogVisible, setWeightLogVisible] = useState(false);
  const [onboardingModalVisible, setOnboardingModalVisible] = useState(false);
  const [storageReady, setStorageReady] = useState(useAppStore.persist.hasHydrated());
  const onboardingModeRef = useRef<'intro' | 'editor'>('intro');
  const onboardingVisibleRef = useRef(false);
  const [showUtilities, setShowUtilities] = useState(false);
  const [detailMeal, setDetailMeal] = useState<MealRecord | null>(null);
  const [selectedDateOffset, setSelectedDateOffset] = useState<number>(0); // 0 = Today, -1 = Yesterday, etc.

  const meals = useAppStore((state) => state.meals);
  const mealQuota = useAppStore((state) => state.mealQuota);
  const profile = useAppStore((state) => state.profile);
  const goals = useAppStore((state) => state.goals);
  const getMealsForDate = useAppStore((state) => state.getMealsForDate);
  const getTotalsForDate = useAppStore((state) => state.getTotalsForDate);
  const getWeeklyBankedCalories = useAppStore((state) => state.getWeeklyBankedCalories);
  const deleteMeal = useAppStore((state) => state.deleteMeal);
  const updateMealSliders = useAppStore((state) => state.updateMealSliders);
  const updateMealItems = useAppStore((state) => state.updateMealItems);
  const dismissStreakFreezeBanner = useAppStore((state) => state.dismissStreakFreezeBanner);
  const dismissWelcomeCard = useAppStore((state) => state.dismissWelcomeCard);
  const toggleFastState = useAppStore((state) => state.toggleFastState);
  const setFastingProtocol = useAppStore((state) => state.setFastingProtocol);
  const water_logs = useAppStore((state) => state.water_logs);
  const water_target_ml = useAppStore((state) => state.water_target_ml);
  const getTodayWater = useAppStore((state) => state.getTodayWater);
  const addWater = useAppStore((state) => state.addWater);
  const resetTodayWater = useAppStore((state) => state.resetTodayWater);

  const getTargetDateStr = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Live 1-Second Fasting Clock Ticker (Runs strictly when fasting is active)
  const [ticker, setTicker] = useState(Date.now());

  useEffect(() => {
    if (!profile.is_fasting) return;
    const interval = setInterval(() => {
      setTicker(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [profile.is_fasting]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        setTicker(Date.now());
      }
    });
    return () => sub.remove();
  }, []);

  const getFastingInfo = () => {
    if (!profile.is_fasting || !profile.fast_start_timestamp) {
      return { hours: 0, minutes: 0, seconds: 0, formattedTime: '00:00:00', targetHours: 16, percentage: 0, isFasting: false };
    }
    const elapsedMs = Math.max(0, Date.now() - new Date(profile.fast_start_timestamp).getTime());
    const totalSeconds = Math.floor(elapsedMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const pad = (n: number) => String(n).padStart(2, '0');
    const formattedTime = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

    const targetHours = profile.fasting_protocol === '18:6' ? 18 : profile.fasting_protocol === '14:10' ? 14 : 16;
    const hoursFloat = elapsedMs / (1000 * 60 * 60);
    const percentage = Math.min(100, Math.round((hoursFloat / targetHours) * 100));

    return { hours, minutes, seconds, formattedTime, targetHours, percentage, isFasting: true };
  };

  const fastingInfo = getFastingInfo();

  const selectedDateStr = getTargetDateStr(selectedDateOffset);
  const todayWater = getTodayWater(selectedDateStr);
  const todayMeals = getMealsForDate(selectedDateStr);
  const dayStability = describeDayStability(todayMeals);
  const totals = getTotalsForDate(selectedDateStr);
  const dayFiberKnown = todayMeals.length > 0 && todayMeals.every((meal) => typeof meal.total_fiber_g === 'number');
  const dayFiber = todayMeals.reduce((sum, meal) => sum + (typeof meal.total_fiber_g === 'number' ? meal.total_fiber_g : 0), 0);
  const bankedCalories = getWeeklyBankedCalories();

  const getDateLabel = (offset: number) => {
    if (offset === 0) return 'Today';
    if (offset === -1) return 'Yesterday';
    if (offset === 1) return 'Tomorrow';
    const targetDate = new Date(Date.now() + offset * 86400000);
    return targetDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  onboardingVisibleRef.current = onboardingModalVisible;

  const openPaywall = (reason: PaywallReason) => {
    setPaywallReason(reason);
    setPaywallVisible(true);
  };

  useEffect(() => {
    if (useAppStore.persist.hasHydrated()) {
      setStorageReady(true);
    }
    return useAppStore.persist.onFinishHydration(() => setStorageReady(true));
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    const alreadyUsing = profile.has_completed_onboarding || profile.onboarding_skipped || profile.is_pro_subscriber || meals.length > 0;
    if (!alreadyUsing) return;
    if (!profile.has_completed_onboarding && !profile.onboarding_skipped && (profile.is_pro_subscriber || meals.length > 0)) {
      useAppStore.getState().skipOnboarding();
    }
  }, [storageReady, profile.has_completed_onboarding, profile.onboarding_skipped, profile.is_pro_subscriber, meals.length]);

  useEffect(() => {
    if (!storageReady) return;
    if (!profile.goal_setup_pending || profile.has_completed_onboarding) return;
    if (profile.is_pro_subscriber || meals.length > 0 || (mealQuota?.lifetimeLogs ?? 0) >= 1) {
      useAppStore.getState().skipOnboarding();
    }
  }, [storageReady, profile.goal_setup_pending, profile.has_completed_onboarding, profile.is_pro_subscriber, meals.length, mealQuota?.lifetimeLogs]);

  useEffect(() => {
    if (!storageReady) return;
    const openIfRequested = () => {
      if (!peekTrialReminderOpen()) return;
      if (useAppStore.getState().profile.is_pro_subscriber) {
        consumeTrialReminderOpen();
        return;
      }
      const state = useAppStore.getState();
      const covered = !state.profile.is_pro_subscriber
        && state.meals.length === 0
        && (state.mealQuota?.lifetimeLogs ?? 0) < 1;
      if (covered || onboardingModalVisible || paywallVisible) {
        consumeTrialReminderOpen();
        return;
      }
      consumeTrialReminderOpen();
      openPaywall('trial_required');
    };
    openIfRequested();
    return subscribeTrialReminderOpen(openIfRequested);
  }, [storageReady, profile.is_pro_subscriber, onboardingModalVisible, paywallVisible]);

  const formatRoadmapDate = (dateStr?: string) => {
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatDisplayTargetWeight = () => {
    const isKg = goals.weight_unit === 'kg';
    const targetLbs = goals.target_weight_lbs || 162;
    const val = isKg ? Math.round((targetLbs / 2.20462) * 10) / 10 : Math.round(targetLbs * 10) / 10;
    return `${val} ${isKg ? 'kg' : 'lbs'}`;
  };

  const handleConfirmDeleteMeal = (mealId: string, dishName: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const dateLabel = getDateLabel(selectedDateOffset);
    const dayDesc = dateLabel === 'Today' ? "today's" : dateLabel === 'Yesterday' ? "yesterday's" : `${dateLabel}'s`;
    Alert.alert(
      'Delete Meal?',
      `Are you sure you want to remove "${dishName}" from ${dayDesc} journal?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteMeal(mealId);
            setDetailMeal(null);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          },
        },
      ]
    );
  };

  const getDynamicGreeting = () => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good Morning';
    if (hr < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const handleShieldPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      'Streak Freeze Protection',
      `You have ${profile.streak_freeze_count ?? 1} Streak Freeze active. If you ever miss logging meals for a day, your streak will be protected automatically!`
    );
  };

  const handleWaterOptions = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      'Water Tracker',
      `Logged: ${todayWater.current} ml / Goal: ${todayWater.target} ml`,
      [
        {
          text: '+250 ml (1 Glass)',
          onPress: () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            addWater(250, selectedDateStr);
          },
        },
        {
          text: '+500 ml (1 Bottle)',
          onPress: () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            addWater(500, selectedDateStr);
          },
        },
        {
          text: 'Reset Water to 0 ml',
          style: 'destructive',
          onPress: () => {
            resetTodayWater(selectedDateStr);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleSelectFastingProtocol = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      '⏳ Fasting Protocol',
      `Current schedule: ${profile.fasting_protocol || '16:8'}`,
      [
        {
          text: '16:8 (Standard - 16h fast, 8h eat)',
          onPress: () => {
            setFastingProtocol('16:8');
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          },
        },
        {
          text: '14:10 (Gentle - 14h fast, 10h eat)',
          onPress: () => {
            setFastingProtocol('14:10');
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          },
        },
        {
          text: '18:6 (Advanced - 18h fast, 6h eat)',
          onPress: () => {
            setFastingProtocol('18:6');
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeContainer}>
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
      {/* Header Bar */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{getDynamicGreeting()}</Text>
          <Text style={styles.headerTitle}>
            {selectedDateOffset === 0 ? "Today's Nutrition" : `${getDateLabel(selectedDateOffset)}'s Nutrition`}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {profile.is_pro_subscriber ? (
            <TouchableOpacity style={styles.streakBadge} onPress={handleShieldPress} activeOpacity={0.8}>
              <Flame size={15} color="#FF6B00" fill="#FF6B00" />
              <Text style={styles.streakText}>{profile.streak_days}d Streak ·</Text>
              <Snowflake size={13} color="#0284C7" />
              <Text style={styles.streakText}>{profile.streak_freeze_count ?? 1}</Text>
            </TouchableOpacity>
          ) : profile.streak_days >= 1 ? (
            <TouchableOpacity style={styles.streakBadge} onPress={handleShieldPress} activeOpacity={0.8}>
              <Flame size={15} color="#FF6B00" fill="#FF6B00" />
              <Text style={styles.streakText}>{profile.streak_days}d Streak</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Option B: Gentle Setup Prompt if user skipped Option A modal on launch */}
      {!profile.has_completed_onboarding && profile.onboarding_skipped && (
        <View style={styles.roadmapPromptCard}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
              <Sparkles size={16} color="#4F46E5" />
              <Text style={styles.roadmapPromptTitle}>
                {profile.is_pro_subscriber ? 'Personalize Your Finish Line' : 'Set your calorie target'}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.roadmapPromptBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onboardingModeRef.current = 'editor';
              setOnboardingModalVisible(true);
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.roadmapPromptBtnText}>Set Goal</Text>
            <ChevronRight size={14} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}

      {/* Live Roadmap Progress Card once completed */}
      {profile.has_completed_onboarding && (
        <TouchableOpacity
          style={styles.liveRoadmapCard}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onboardingModeRef.current = 'editor';
            setOnboardingModalVisible(true);
          }}
          activeOpacity={0.9}
        >
          <View style={styles.liveRoadmapHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <Target size={16} color="#10B981" />
              <Text style={styles.liveRoadmapGoalText}>
                {goals.weight_goal === 'Maintain'
                  ? 'Goal: Maintain Weight'
                  : `Goal: ${formatDisplayTargetWeight()}`}
              </Text>
            </View>
            {goals.weight_goal !== 'Maintain' && goals.target_date && (
              <View style={styles.targetDateBadge}>
                <Calendar size={12} color="#047857" />
                <Text style={styles.targetDateBadgeText}>
                  {formatRoadmapDate(goals.target_date)}
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
      )}

      {/* Date Navigation Strip */}
      <View style={styles.dateSelectorBar}>
        <TouchableOpacity
          style={styles.dateArrowBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setSelectedDateOffset((prev) => prev - 1);
          }}
          activeOpacity={0.7}
        >
          <ChevronLeft size={18} color="#4F46E5" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dateCenterBtn}
          onPress={() => {
            if (selectedDateOffset !== 0) {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setSelectedDateOffset(0);
            }
          }}
          activeOpacity={0.8}
        >
          <View style={styles.dateLabelRow}>
            <Calendar size={15} color="#4F46E5" />
            <Text style={styles.dateCenterText} numberOfLines={1}>{getDateLabel(selectedDateOffset)}</Text>
          </View>
          {selectedDateOffset !== 0 && (
            <View style={styles.todayPill}>
              <Text style={styles.todayPillText}>Back to Today</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.dateArrowBtn, selectedDateOffset >= 0 && { opacity: 0.3 }]}
          disabled={selectedDateOffset >= 0}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setSelectedDateOffset((prev) => Math.min(0, prev + 1));
          }}
          activeOpacity={0.7}
        >
          <ChevronRight size={18} color="#4F46E5" />
        </TouchableOpacity>

        <View style={styles.dateHabitSplit} />

        <TouchableOpacity
          style={styles.dateHabit}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            addWater(250, selectedDateStr);
          }}
          onLongPress={handleWaterOptions}
          activeOpacity={0.7}
        >
          <Text style={styles.dateHabitLabel}>Water</Text>
          <Text style={styles.dateHabitValue} numberOfLines={1}>{todayWater.current}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dateHabit}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setWeightLogVisible(true);
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.dateHabitLabel}>{goals.weight_unit === 'kg' ? 'kg' : 'lb'}</Text>
          <Text style={styles.dateHabitValue} numberOfLines={1}>
            {profile.current_weight_kg
              ? goals.weight_unit === 'kg'
                ? `${Math.round(profile.current_weight_kg * 10) / 10}`
                : `${Math.round(profile.current_weight_kg * 2.20462 * 10) / 10}`
              : 'Log'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Celebratory Streak Freeze Saved Banner */}
      {profile.streak_freeze_saved_recently && (
        <View style={styles.freezeSavedBanner}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Sparkles size={18} color="#4F46E5" />
            <Text style={styles.freezeSavedText}>
              Phew! Your Streak Freeze protected your {profile.streak_days}-day streak yesterday!
            </Text>
          </View>
          <TouchableOpacity style={styles.freezeDismissBtn} onPress={dismissStreakFreezeBanner}>
            <Text style={styles.freezeDismissText}>Got it!</Text>
          </TouchableOpacity>
        </View>
      )}

      {!profile.is_pro_subscriber && (mealQuota?.lifetimeLogs ?? 0) >= 1 && (
        <TouchableOpacity style={styles.proBanner} onPress={() => openPaywall('trial_required')} activeOpacity={0.9}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={styles.proBannerText}>A photo, barcode, Quick Add, or staple starts a 7-day free trial. You pay nothing today. Meals already saved stay on this phone.</Text>
          </View>
          <ChevronRight size={16} color="#4F46E5" />
        </TouchableOpacity>
      )}

      {/* Hero Card: Macro Ring (Daily Target Progress) */}
      <View style={styles.ringCard}>
        <MacroRing
          currentCalories={totals.calories}
          targetCalories={goals.daily_calories}
          proteinG={totals.protein}
          targetProteinG={goals.daily_protein_g}
          carbsG={totals.carbs}
          targetCarbsG={goals.daily_carbs_g}
          fatG={totals.fat}
          targetFatG={goals.daily_fat_g}
        />

        {profile.is_pro_subscriber ? (
          bankedCalories > 0 ? (
            <Text style={styles.bankCaption}>+{bankedCalories} kcal unused from the last 6 days</Text>
          ) : null
        ) : (
          <TouchableOpacity
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              openPaywall('feature');
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.bankCaption}>Calorie Banking — Unlock Pro</Text>
          </TouchableOpacity>
        )}

        {/* Macro Breakdown Pills */}
        <View style={styles.macroPillsRow}>
          <View style={styles.macroPill}>
            <View style={[styles.dot, { backgroundColor: '#10B981' }]} />
            <Text style={styles.macroLabel}>Protein</Text>
            <Text style={styles.macroVal}>{Math.round(totals.protein)}/{goals.daily_protein_g}g</Text>
          </View>

          <View style={styles.macroPill}>
            <View style={[styles.dot, { backgroundColor: '#F59E0B' }]} />
            <Text style={styles.macroLabel}>Carbs</Text>
            <Text style={styles.macroVal}>{Math.round(totals.carbs)}/{goals.daily_carbs_g}g</Text>
          </View>

          <View style={styles.macroPill}>
            <View style={[styles.dot, { backgroundColor: '#8B5CF6' }]} />
            <Text style={styles.macroLabel}>Fat</Text>
            <Text style={styles.macroVal}>{Math.round(totals.fat)}/{goals.daily_fat_g}g</Text>
          </View>
          {dayFiberKnown ? (
            <View style={styles.macroPill}>
              <View style={[styles.dot, { backgroundColor: '#0F766E' }]} />
              <Text style={styles.macroLabel}>Fiber</Text>
              <Text style={styles.macroVal}>{Math.round(dayFiber)}g</Text>
            </View>
          ) : null}
        </View>
      </View>

      <TouchableOpacity
        style={styles.moreLink}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setShowUtilities((prev) => !prev);
        }}
        activeOpacity={0.8}
      >
        <Text style={styles.moreLinkText}>
          {showUtilities ? 'Hide extras' : 'Staples, Quick Add, fasting'}
        </Text>
        {showUtilities ? <ChevronUp size={14} color="#64748B" /> : <ChevronDown size={14} color="#64748B" />}
      </TouchableOpacity>

      {showUtilities && (
        <View style={styles.morePanel}>
          <StaplesBar selectedDateStr={selectedDateStr} />
          <TouchableOpacity
            style={styles.moreAction}
            onPress={() => {
              if (!useAppStore.getState().isQuotaReady()) return;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              if (!useAppStore.getState().canLogAnotherMeal()) {
                openPaywall('trial_required');
                return;
              }
              setQuickAddVisible(true);
            }}
            activeOpacity={0.8}
          >
            <Zap size={16} color="#16A34A" />
            <Text style={styles.moreActionText}>Quick Add</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.compactHabitCard, fastingInfo.isFasting && { borderColor: '#A7F3D0', backgroundColor: '#ECFDF5' }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              toggleFastState();
            }}
            onLongPress={handleSelectFastingProtocol}
            activeOpacity={0.7}
          >
            <View style={styles.compactHabitTop}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <AnimatedHourglass
                  isFasting={fastingInfo.isFasting}
                  size={13}
                  color={fastingInfo.isFasting ? '#047857' : '#64748B'}
                />
                <Text style={[styles.compactHabitTitle, fastingInfo.isFasting && { color: '#047857' }]}>
                  Fasting
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.fastingProtocolMini, fastingInfo.isFasting && styles.fastingProtocolMiniActive]}
                onPress={handleSelectFastingProtocol}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.7}
              >
                <Text style={[styles.fastingProtocolMiniText, fastingInfo.isFasting && styles.fastingProtocolMiniTextActive]}>
                  {profile.fasting_protocol || '16:8'}
                </Text>
                <ChevronDown
                  size={10}
                  color={fastingInfo.isFasting ? '#065F46' : '#64748B'}
                />
              </TouchableOpacity>
            </View>
            <Text style={[styles.compactHabitValue, fastingInfo.isFasting && { color: '#047857' }]}>
              {fastingInfo.isFasting ? `${fastingInfo.formattedTime} Active` : 'Tap to Start'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.glucoseCard}
            onPress={() => {
              if (!profile.is_pro_subscriber) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                openPaywall('feature');
              }
            }}
            activeOpacity={profile.is_pro_subscriber ? 1 : 0.85}
          >
            <View style={styles.glucoseHeader}>
              <ShieldCheck size={18} color={!profile.is_pro_subscriber ? '#6366F1' : dayStability.tone === 'caution' ? '#F59E0B' : '#10B981'} />
              <Text style={[styles.glucoseTitle, { color: !profile.is_pro_subscriber ? '#4F46E5' : dayStability.tone === 'caution' ? '#92400E' : '#065F46' }]}>
                Glucose & Energy Stability
              </Text>
              {!profile.is_pro_subscriber && <Lock size={14} color="#4F46E5" />}
            </View>
            {!profile.is_pro_subscriber ? (
              <Text style={[styles.glucoseText, { color: '#4F46E5', fontWeight: '700' }]}>
                {pricingConfig.glucose_lock_notice || 'Upgrade to Pro to unlock glucose and energy notes.'}
              </Text>
            ) : (
              <Text style={[styles.glucoseText, { color: dayStability.tone === 'caution' ? '#B45309' : '#047857' }]}>
                {dayStability.text}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Clean Horizontal Section Demarcation Line */}
      <View style={styles.sectionDivider} />

      {/* Today's Meals Timeline */}
      <View style={styles.timelineSection}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <Text style={styles.sectionTitle}>
            {selectedDateOffset === 0 ? "Today's Meals" : `${getDateLabel(selectedDateOffset)}'s Meals`} ({todayMeals.length})
          </Text>
          {todayMeals.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                const dateName = selectedDateOffset === 0 ? "Today's" : `${getDateLabel(selectedDateOffset)}'s`;
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                Alert.alert(`Clear ${dateName} Meals?`, `Are you sure you want to clear all logged meals for ${dateName.toLowerCase()}?`, [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Clear All',
                    style: 'destructive',
                    onPress: () => {
                      todayMeals.forEach((m) => deleteMeal(m.id));
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    },
                  },
                ]);
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#EF4444' }}>
                {selectedDateOffset === 0 ? 'Clear Today' : `Clear ${getDateLabel(selectedDateOffset)}`}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {meals.length > 0 && meals.length < 3 ? (
          <View style={styles.starterCard}>
            <View style={styles.starterHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.starterTitle}>Starter habit: {meals.length} of 3 meals logged</Text>
                <Text style={styles.starterSub}>Log {3 - meals.length} more {3 - meals.length === 1 ? 'meal' : 'meals'} to build your daily nutrition trend.</Text>
              </View>
              <TouchableOpacity
                style={styles.starterSnapBtn}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.navigate('/(tabs)/snap');
                }}
                activeOpacity={0.85}
              >
                <Camera size={14} color="#FFFFFF" />
                <Text style={styles.starterSnapBtnText}>Snap</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.starterSegments}>
              {[0, 1, 2].map((idx) => (
                <View
                  key={idx}
                  style={[styles.starterSegment, idx < meals.length && styles.starterSegmentOn]}
                />
              ))}
            </View>
          </View>
        ) : null}

        {todayMeals.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {meals.length === 0 ? 'Ready for your first meal scan?' : 'No meals logged yet for this date'}
            </Text>
            <Text style={styles.emptySub}>
              {meals.length === 0
                ? 'Snap a photo of your plate to see calories, protein, carbs, and fat in seconds.'
                : 'Tap below to snap a photo or quick-add calories.'}
            </Text>
            <TouchableOpacity
              style={styles.emptyPrimaryBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                router.navigate('/(tabs)/snap');
              }}
              activeOpacity={0.85}
            >
              <Camera size={17} color="#FFFFFF" />
              <Text style={styles.emptyPrimaryBtnText}>
                {meals.length === 0 ? 'Snap Your First Meal' : 'Snap a Meal'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.emptySecondaryBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setQuickAddVisible(true);
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.emptySecondaryBtnText}>Or Quick Add calories</Text>
            </TouchableOpacity>
          </View>
        ) : (
          (['Breakfast', 'Lunch', 'Dinner', 'Snack'] as const).map((mealType) => {
            const categoryMeals = todayMeals.filter((m) => m.meal_type === mealType);
            if (categoryMeals.length === 0) return null; // Zero empty clutter!

            const categoryCals = categoryMeals.reduce((acc, m) => acc + (Number(m.total_calories) || 0), 0);
            const categoryProtein = Math.round(categoryMeals.reduce((acc, m) => acc + (Number(m.total_protein_g) || 0), 0));
            const MealTypeIcon = mealType === 'Breakfast' ? Sunrise : mealType === 'Lunch' ? Sun : mealType === 'Dinner' ? Moon : Utensils;
            const mealTypeColor = mealType === 'Breakfast' ? '#F59E0B' : mealType === 'Lunch' ? '#EA580C' : mealType === 'Dinner' ? '#4F46E5' : '#10B981';

            return (
              <View key={mealType} style={{ marginBottom: 8 }}>
                {/* Sleek Category Group Header */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4, paddingHorizontal: 4 }}>
                  <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <MealTypeIcon size={16} color={mealTypeColor} />
                    <Text style={{ fontSize: 15, fontWeight: '800', color: '#1E293B' }}>{mealType}</Text>
                    <View style={{ backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, borderWidth: 1, borderColor: '#C7D2FE' }}>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#4F46E5' }}>{categoryMeals.length}</Text>
                    </View>
                  </View>

                  <Text style={{ flexShrink: 1, fontSize: 13, fontWeight: '800', color: '#4F46E5', textAlign: 'right' }}>
                    {Math.round(categoryCals)} <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '700' }}>kcal</Text>
                    <Text style={{ fontSize: 11, color: '#94A3B8', fontWeight: '600' }}> • {categoryProtein}g P</Text>
                  </Text>
                </View>

                {/* Category Meal Group (iOS Inset-Grouped List) */}
                <View style={styles.mealGroupCard}>
                {categoryMeals.map((meal, mealIdx) => {
                  const hasPhoto = meal.image_uri && meal.image_uri.length > 20 && meal.image_uri !== 'MOCK_IMAGE_DATA';
                  const mealTime = new Date(meal.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  const isLast = mealIdx === categoryMeals.length - 1;
                  return (
                    <TouchableOpacity
                      key={meal.id}
                      style={[styles.mealCard, !isLast && styles.mealCardDivider]}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setDetailMeal(meal);
                      }}
                      activeOpacity={0.75}
                    >
                      {hasPhoto ? (
                        <Image source={{ uri: meal.image_uri }} style={styles.mealThumb} />
                      ) : (
                        <View style={[styles.mealThumb, styles.mealThumbEmpty]}>
                          <MealTypeIcon size={18} color={mealTypeColor} />
                        </View>
                      )}
                      <Text style={styles.mealDish} numberOfLines={1}>
                        {meal.dish_name}
                        <Text style={styles.mealMeta}>  {mealTime}</Text>
                      </Text>
                      <Text style={styles.mealCals}>{meal.total_calories}</Text>
                    </TouchableOpacity>
                  );
                })}
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Quick Add Modal */}
      <QuickAddModal
        visible={quickAddVisible}
        onClose={() => setQuickAddVisible(false)}
        onRequirePaywall={() => openPaywall('trial_required')}
      />

      {/* Scale Weight Log Modal */}
      <WeightLogModal visible={weightLogVisible} onClose={() => setWeightLogVisible(false)} />

      {/* Paywall Modal */}
      <PaywallModal visible={paywallVisible} reason={paywallReason} onClose={() => setPaywallVisible(false)} />

      {/* Meal Detail Sheet */}
      <MealDetailSheet
        meal={detailMeal ? meals.find((m) => m.id === detailMeal.id) ?? null : null}
        isPro={profile.is_pro_subscriber}
        onClose={() => setDetailMeal(null)}
        onPressLock={() => openPaywall('feature')}
        onUpdateSliders={(mealId, multiplier, oilGrams) => {
          Haptics.selectionAsync();
          updateMealSliders(mealId, multiplier, oilGrams);
        }}
        onUpdateItems={(mealId, nextItems) => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          updateMealItems(mealId, nextItems);
        }}
        onDelete={() => {
          const openMeal = detailMeal ? meals.find((m) => m.id === detailMeal.id) : null;
          if (!openMeal) return;
          handleConfirmDeleteMeal(openMeal.id, openMeal.dish_name);
        }}
      />

      <OnboardingModal
        visible={onboardingModalVisible}
        showFreeLogNotice={onboardingModeRef.current === 'intro'}
        onClose={() => {
          onboardingModeRef.current = 'editor';
          setOnboardingModalVisible(false);
        }}
      />
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 140,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  greeting: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0F172A',
    flexShrink: 1,
  },
  shieldBadge: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  shieldText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0284C7',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: '#FFEDD5',
  },
  trashBtn: {
    padding: 6,
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
  },
  streakText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '800',
    color: '#C2410C',
  },
  proBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    padding: 14,
    borderRadius: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  proBannerText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#4F46E5',
    flexShrink: 1,
  },
  proBannerSub: {
    fontSize: 12,
    lineHeight: 16,
    color: '#4338CA',
    marginTop: 4,
  },
  compactHabitsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  smallHabit: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  smallHabitLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  smallHabitValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  moreLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    marginBottom: 4,
  },
  moreLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  morePanel: {
    gap: 10,
    marginBottom: 8,
  },
  moreAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  moreActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  compactHabitCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    justifyContent: 'space-between',
  },
  compactHabitTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  compactHabitTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  waterQuickAddMini: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  waterQuickAddMiniText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#4F46E5',
  },
  fastingProtocolMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  fastingProtocolMiniActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  fastingProtocolMiniText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
  },
  fastingProtocolMiniTextActive: {
    color: '#065F46',
  },
  compactHabitValue: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  compactHabitUnit: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  freezeSavedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EEF2FF',
    marginHorizontal: 20,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#A5B4FC',
    gap: 8,
  },
  freezeSavedText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3730A3',
    flex: 1,
  },
  freezeDismissBtn: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  freezeDismissText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  sectionDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E2E8F0',
    marginVertical: 8,
    width: '100%',
  },
  bankCaption: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '700',
    color: '#4F46E5',
    textAlign: 'center',
  },
  embeddedBankHeader: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 10,
  },
  bankPillInRing: {
    maxWidth: '100%',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#A5B4FC',
  },
  bankPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4F46E5',
    textAlign: 'center',
  },
  ringCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    marginBottom: 4,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  macroPillsRow: {
    flexDirection: 'row',
    width: '100%',
    marginTop: 6,
    gap: 4,
  },
  macroPill: {
    flex: 1,
    alignItems: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginBottom: 2,
  },
  macroLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  macroVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  glucoseCard: {
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
  },
  glucoseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  glucoseTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#065F46',
  },
  glucoseText: {
    fontSize: 12,
    color: '#047857',
    lineHeight: 17,
  },
  timelineSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  emptyPrimaryBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    width: '100%',
  },
  emptyPrimaryBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  emptySecondaryBtn: {
    marginTop: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  emptySecondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4F46E5',
  },
  starterCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  starterHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  starterTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  starterSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  starterSnapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  starterSnapBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  starterSegments: {
    flexDirection: 'row',
    gap: 6,
  },
  starterSegment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E2E8F0',
  },
  starterSegmentOn: {
    backgroundColor: '#4F46E5',
  },
  mealGroupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 8,
  },
  mealCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  mealCardDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  mealThumb: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  mealThumbEmpty: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealDish: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  mealMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  mealCals: {
    fontSize: 15,
    fontWeight: '900',
    color: '#6366F1',
  },
  mealMacroBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  fiberTag: {
    marginTop: 4,
    marginBottom: 8,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F766E',
  },
  macroTag: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  oilTag: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D97706',
  },
  aiTipText: {
    fontSize: 12,
    color: '#4F46E5',
    fontStyle: 'italic',
    marginTop: 4,
  },
  dateSelectorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 6,
    paddingVertical: 4,
    marginBottom: 10,
  },
  dateHabitSplit: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: '#E2E8F0',
    marginHorizontal: 4,
  },
  dateHabit: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
    paddingHorizontal: 4,
  },
  dateHabitLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  dateHabitValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  dateArrowBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
  },
  dateCenterBtn: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  dateLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  dateCenterText: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  todayPill: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  todayPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4F46E5',
  },
  welcomeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EEF2FF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  welcomeBannerText: {
    fontSize: 12,
    color: '#334155',
    flex: 1,
    lineHeight: 16,
  },
  roadmapPromptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EEF2FF',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: '#C7D2FE',
  },
  roadmapPromptTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#3730A3',
  },
  roadmapPromptSub: {
    fontSize: 11,
    color: '#4F46E5',
    lineHeight: 15,
    marginTop: 2,
  },
  roadmapPromptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  roadmapPromptBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  liveRoadmapCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  liveRoadmapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveRoadmapGoalText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  targetDateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  targetDateBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#065F46',
  },
  liveRoadmapSub: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
});
