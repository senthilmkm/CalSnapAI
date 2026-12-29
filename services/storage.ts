import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MealRecord, UserGoals, NotificationSettings, HistorySettings, UserProfile, WeightEntry, StapleItem } from '../types/nutrition';
import type { MealQuota } from './freeTier';
import {
  applyIncrement,
  displayedLogCount,
  foodLogAccess,
  localDayKey,
  profileToQuota,
  sealQuota,
  stricterQuota,
  withLaunchPrompt,
} from './freeTier';
import { isQuotaReady } from './secureQuota';
import { macroGramsForCalories } from './goalMath';
import { recalculateMealFromItems } from './mealEdit';

interface AppState {
  // User Profile & Auth
  profile: UserProfile;
  setProfile: (profile: Partial<UserProfile>) => void;
  setAIConsent: (consented: boolean) => void;
  toggleBiometricLock: (enabled: boolean) => void;
  dismissStreakFreezeBanner: () => void;
  signInWithApple: (email: string) => void;
  signOut: () => void;
  deleteAccount: () => void;
  completeOnboarding: (params: {
    current_weight_kg: number;
    target_weight_lbs: number;
    weight_goal: 'Lose Weight' | 'Maintain' | 'Build Muscle';
    cultural_preset: 'Standard' | 'Indian Homestyle' | 'East Asian' | 'Middle Eastern' | 'Latin American';
    weight_unit: 'lbs' | 'kg';
    daily_calories: number;
    daily_protein_g: number;
    daily_carbs_g: number;
    daily_fat_g: number;
    target_date?: string;
  }) => void;
  skipOnboarding: () => void;
  savePendingGoal: (data: {
    current_weight_kg: number;
    target_weight_lbs: number;
    weight_goal: 'Lose Weight' | 'Maintain' | 'Build Muscle';
    cultural_preset: 'Standard' | 'Indian Homestyle' | 'East Asian' | 'Middle Eastern' | 'Latin American';
    weight_unit: 'lbs' | 'kg';
    daily_calories: number;
    daily_protein_g: number;
    daily_carbs_g: number;
    daily_fat_g: number;
    target_date?: string;
  }) => void;
  clearGoalForRetry: () => void;
  commitPendingGoal: () => void;

  // Goals & Targets
  goals: UserGoals;
  updateGoals: (goals: Partial<UserGoals>) => void;
  setWeightUnit: (unit: 'lbs' | 'kg') => void;

  // Water Tracker
  water_target_ml: number;
  water_logs: Record<string, number>; // "YYYY-MM-DD" -> total mL
  addWater: (amount_ml: number, dateStr?: string) => void;
  setWaterTarget: (target_ml: number) => void;
  resetTodayWater: (dateStr?: string) => void;
  getTodayWater: (dateStr?: string) => { current: number; target: number; percentage: number };

  // Weight Tracker & History
  weight_entries: WeightEntry[];
  addWeightEntry: (weightValue: number, isKg?: boolean, note?: string) => void;
  deleteWeightEntry: (id: string) => void;
  getWeightStats: () => { current: number; starting: number; netChange: number; monthChange: number };

  // Fasting Tracker
  toggleFastState: () => void;
  setFastingProtocol: (protocol: '16:8' | '14:10' | '18:6') => void;

  // Meals & History
  meals: MealRecord[];
  addMeal: (meal: Omit<MealRecord, 'id' | 'timestamp'>) => MealRecord;
  updateMealSliders: (mealId: string, portionMultiplier: number, oilGrams: number) => void;
  updateMealItems: (mealId: string, nextItems: MealRecord['items']) => void;
  deleteMeal: (mealId: string) => void;
  clearAllHistory: () => void;
  clearPhotoCache: () => void;

  // Usual Staples (1-Tap Quick Fill)
  staples: StapleItem[];
  addStaple: (staple: Omit<StapleItem, 'id'>) => void;
  deleteStaple: (id: string) => void;
  logStapleAsMeal: (staple: StapleItem, targetDateStr?: string) => MealRecord;

  // Settings
  notifications: NotificationSettings;
  updateNotificationSettings: (settings: Partial<NotificationSettings>) => void;
  historySettings: HistorySettings;
  updateHistorySettings: (settings: Partial<HistorySettings>) => void;

  // Security & Scan Limits
  mealQuota: MealQuota;
  incrementDailyScan: () => void;
  getTodayScanCount: () => number;
  isQuotaReady: () => boolean;
  canLogAnotherMeal: () => boolean;
  canLogFoodPhoto: () => boolean;
  consumeFreeMealLog: () => { allowed: boolean; reason: 'pro' | 'free' | 'limit' | 'pending' };
  consumeFreePhoto: () => { allowed: boolean; reason: 'pro' | 'free' | 'limit' | 'pending' };
  markLaunchPaywallShown: () => void;
  markTrialReminderSent: () => void;
  dismissWelcomeCard: () => void;

  // Derived Calculations
  getTodayMeals: () => MealRecord[];
  getTodayTotals: () => { calories: number; protein: number; carbs: number; fat: number; fiber: number };
  getMealsForDate: (dateStr: string) => MealRecord[];
  getTotalsForDate: (dateStr: string) => { calories: number; protein: number; carbs: number; fat: number; fiber: number };
  getWeeklyBankedCalories: () => number;
}

const DEFAULT_GOALS: UserGoals = {
  daily_calories: 2000,
  daily_protein_g: 140,
  daily_carbs_g: 200,
  daily_fat_g: 65,
  weekly_banked_calories: 350,
  cultural_preset: 'Standard',
  weight_goal: 'Maintain',
  weight_unit: 'lbs',
  target_weight_lbs: 162,
};

const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  master_enabled: true,
  breakfast_reminder: true,
  breakfast_time: '08:30',
  lunch_reminder: true,
  lunch_time: '13:00',
  dinner_reminder: true,
  dinner_time: '19:30',
  streak_protection_alert: true,
  weekly_recap_alert: true,
};

const DEFAULT_HISTORY_SETTINGS: HistorySettings = {
  retention_days: -1, // Forever
};

const INITIAL_MEALS: MealRecord[] = [];

const INITIAL_STAPLES: StapleItem[] = [
  { id: 'st-1', icon: '☕', name: 'Black Coffee', calories: 5, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, meal_type: 'Breakfast' },
  { id: 'st-2', icon: '🥤', name: 'Whey Protein Shake', calories: 160, protein_g: 26, carbs_g: 3, fat_g: 2, fiber_g: 1, meal_type: 'Snack' },
  { id: 'st-3', icon: '🥛', name: 'Oat Milk Latte', calories: 140, protein_g: 3, carbs_g: 16, fat_g: 5, fiber_g: 2, meal_type: 'Breakfast' },
  { id: 'st-4', icon: '🥚', name: '2 Eggs & Toast', calories: 260, protein_g: 15, carbs_g: 22, fat_g: 11, fiber_g: 2, meal_type: 'Breakfast' },
  { id: 'st-5', icon: '🍌', name: 'Banana & Almonds', calories: 190, protein_g: 4, carbs_g: 28, fat_g: 8, fiber_g: 5, meal_type: 'Snack' },
];

const getTodayKey = (): string => localDayKey(new Date());

const EMPTY_MEAL_QUOTA: MealQuota = {
  day: '',
  count: 0,
  lifetimeLogs: 0,
  lastLogTimestamp: '',
  lastLaunchPaywallDay: '',
  launchPaywallSeen: false,
  trialReminderSent: false,
};

function resolvedMealQuota(mealQuota: MealQuota | undefined, profile: UserProfile, now: Date): MealQuota {
  return stricterQuota(mealQuota || EMPTY_MEAL_QUOTA, profileToQuota(profile), now);
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      profile: {
        id: 'guest-user-101',
        is_guest: true,
        is_pro_subscriber: false,
        subscription_tier: 'free',
        has_completed_onboarding: false,
        onboarding_skipped: false,
        streak_days: 0,
        streak_freeze_count: 1,
        last_logged_date: undefined,
        daily_scans_count: 0,
        last_scan_date: new Date().toISOString().split('T')[0],
        has_consented_ai_data_sharing: false,
      },
      setProfile: (updatedProfile) =>
        set((state) => ({ profile: { ...state.profile, ...updatedProfile } })),

      setAIConsent: (consented) =>
        set((state) => ({ profile: { ...state.profile, has_consented_ai_data_sharing: consented } })),

      toggleBiometricLock: (enabled) =>
        set((state) => ({ profile: { ...state.profile, biometric_lock_enabled: enabled } })),

      dismissStreakFreezeBanner: () =>
        set((state) => ({
          profile: {
            ...state.profile,
            streak_freeze_saved_recently: false,
          },
        })),

      signInWithApple: (email) =>
        set((state) => ({
          profile: {
            ...state.profile,
            email,
            is_guest: false,
            // is_pro_subscriber status is verified strictly by RevenueCat SDK listeners
          },
        })),

      signOut: () =>
        set((state) => ({
          profile: {
            ...state.profile,
            email: undefined,
            is_guest: true,
          },
        })),

      deleteAccount: () =>
        set((state) => {
          const now = new Date();
          const preserved = sealQuota(state.mealQuota, state.profile, now);
          return {
            mealQuota: preserved,
            meals: [],
            profile: {
              id: `guest-user-${Date.now()}`,
              is_guest: true,
              email: undefined,
              is_pro_subscriber: false,
              subscription_tier: 'free',
              has_completed_onboarding: false,
              onboarding_skipped: false,
              streak_days: 0,
              streak_freeze_count: 1,
              last_logged_date: undefined,
              daily_scans_count: 0,
              last_scan_date: localDayKey(now),
              has_consented_ai_data_sharing: false,
            },
            goals: DEFAULT_GOALS,
            water_logs: {},
            weight_entries: [],
          };
        }),

      completeOnboarding: (data) =>
        set((state) => {
          const startingLbs = Math.round(data.current_weight_kg * 2.20462 * 10) / 10;
          const initialWeightEntry: WeightEntry = {
            id: `w-${Date.now()}`,
            timestamp: new Date().toISOString(),
            date: getTodayKey(),
            weight_kg: data.current_weight_kg,
            weight_lbs: startingLbs,
            note: 'Starting weight check-in',
          };
          return {
            profile: {
              ...state.profile,
              has_completed_onboarding: true,
              onboarding_skipped: false,
              goal_setup_pending: false,
              has_seen_welcome_card: true,
              current_weight_kg: data.current_weight_kg,
            },
            goals: {
              ...state.goals,
              daily_calories: data.daily_calories,
              daily_protein_g: data.daily_protein_g,
              daily_carbs_g: data.daily_carbs_g,
              daily_fat_g: data.daily_fat_g,
              weight_goal: data.weight_goal,
              weight_unit: data.weight_unit,
              target_weight_lbs: data.target_weight_lbs,
              cultural_preset: data.cultural_preset,
              target_date: data.target_date,
              starting_weight_lbs: startingLbs,
            },
            weight_entries: state.weight_entries && state.weight_entries.length > 0
              ? state.weight_entries
              : [initialWeightEntry],
          };
        }),

      savePendingGoal: (data) =>
        set((state) => ({
          profile: {
            ...state.profile,
            pending_goal: data,
            redo_goal: false,
          },
        })),

      clearGoalForRetry: () =>
        set((state) => ({
          profile: {
            ...state.profile,
            pending_goal: null,
            redo_goal: true,
          },
        })),

      commitPendingGoal: () => {
        const pending = get().profile.pending_goal;
        if (!pending) {
          if (get().profile.redo_goal) {
            set((state) => ({ profile: { ...state.profile, redo_goal: false } }));
          }
          return;
        }
        get().completeOnboarding(pending);
        set((state) => ({
          profile: {
            ...state.profile,
            pending_goal: null,
            redo_goal: false,
          },
        }));
      },

      skipOnboarding: () =>
        set((state) => ({
          profile: {
            ...state.profile,
            onboarding_skipped: true,
            goal_setup_pending: false,
          },
        })),

      goals: DEFAULT_GOALS,
      updateGoals: (newGoals) =>
        set((state) => {
          const updated = { ...state.goals, ...newGoals };
          if (
            newGoals.daily_calories &&
            newGoals.daily_calories !== state.goals.daily_calories &&
            newGoals.daily_protein_g === undefined &&
            newGoals.daily_carbs_g === undefined &&
            newGoals.daily_fat_g === undefined
          ) {
            const macros = macroGramsForCalories(newGoals.daily_calories);
            updated.daily_protein_g = macros.proteinG;
            updated.daily_carbs_g = macros.carbsG;
            updated.daily_fat_g = macros.fatG;
          }
          return { goals: updated };
        }),
      setWeightUnit: (unit) =>
        set((state) => ({ goals: { ...state.goals, weight_unit: unit } })),

      // Water Tracker
      water_target_ml: 2500,
      water_logs: {},
      addWater: (amount_ml, dateStr) => {
        const targetDate = dateStr || getTodayKey();
        const add = Number(amount_ml);
        if (!Number.isFinite(add) || add === 0) return;
        set((state) => {
          const logs = state.water_logs || {};
          const current = Number(logs[targetDate]) || 0;
          const nextVal = Math.max(0, current + add);
          return {
            water_logs: {
              ...logs,
              [targetDate]: nextVal,
            },
          };
        });
      },
      setWaterTarget: (target_ml) => set({ water_target_ml: target_ml }),
      resetTodayWater: (dateStr?: string) => {
        const targetDate = dateStr || getTodayKey();
        set((state) => ({
          water_logs: {
            ...(state.water_logs || {}),
            [targetDate]: 0,
          },
        }));
      },
      getTodayWater: (dateStr?: string) => {
        const targetDate = dateStr || getTodayKey();
        const utcDate = new Date().toISOString().split('T')[0];
        const logs = get().water_logs || {};
        const current = Math.max(0, logs[targetDate] ?? (targetDate === getTodayKey() ? logs[utcDate] : 0) ?? 0);
        const target = Math.max(1, get().water_target_ml || 2500);
        const percentage = Math.round((current / target) * 100);
        return { current, target, percentage };
      },

      // Weight Tracker
      weight_entries: [],
      addWeightEntry: (weightValue, isKg = false, note) => {
        const numWeight = parseFloat(String(weightValue));
        if (isNaN(numWeight) || numWeight <= 0 || !Number.isFinite(numWeight)) return;

        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const todayStr = `${year}-${month}-${day}`;

        const weight_lbs = isKg ? Math.round(numWeight * 2.20462 * 10) / 10 : Math.round(numWeight * 10) / 10;
        const weight_kg = isKg ? Math.round(numWeight * 10) / 10 : Math.round((numWeight / 2.20462) * 10) / 10;

        const newEntry: WeightEntry = {
          id: `w-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          timestamp: now.toISOString(),
          date: todayStr,
          weight_lbs,
          weight_kg,
          note: note ? note.trim() : undefined,
        };
        set((state) => ({
          weight_entries: [...(state.weight_entries || []), newEntry].sort(
            (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          ),
          profile: {
            ...state.profile,
            current_weight_kg: weight_kg,
          },
        }));
      },

      toggleFastState: () => {
        set((state) => {
          const currentlyFasting = !!state.profile.is_fasting;
          return {
            profile: {
              ...state.profile,
              is_fasting: !currentlyFasting,
              fast_start_timestamp: !currentlyFasting ? new Date().toISOString() : undefined,
              fasting_protocol: state.profile.fasting_protocol || '16:8',
            },
          };
        });
      },

      setFastingProtocol: (protocol) => {
        set((state) => ({
          profile: {
            ...state.profile,
            fasting_protocol: protocol,
          },
        }));
      },
      deleteWeightEntry: (id) => {
        set((state) => ({
          weight_entries: (state.weight_entries || []).filter((w) => w.id !== id),
        }));
      },
      getWeightStats: () => {
        const entries = (get().weight_entries || []).filter(
          (e) => e && typeof e.weight_lbs === 'number' && !isNaN(e.weight_lbs) && e.weight_lbs > 0
        );
        if (entries.length === 0) {
          return { current: 0, starting: 0, netChange: 0, monthChange: 0 };
        }
        const sorted = [...entries].sort(
          (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );
        const starting = sorted[0].weight_lbs;
        const current = sorted[sorted.length - 1].weight_lbs;
        const netChange = Math.round((current - starting) * 10) / 10;

        // Month change
        const thirtyDaysAgo = Date.now() - 30 * 86400000;
        const monthStartEntry = sorted.find(
          (e) => new Date(e.timestamp).getTime() >= thirtyDaysAgo
        ) || sorted[0];
        const monthChange = Math.round((current - monthStartEntry.weight_lbs) * 10) / 10;

        return { current, starting, netChange, monthChange };
      },

      meals: INITIAL_MEALS,

      addMeal: (mealData) => {
        const timestamp = new Date().toISOString();
        const id = `meal-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;

        const newMeal: MealRecord = {
          ...mealData,
          id,
          timestamp,
        };

        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const todayStr = `${year}-${month}-${day}`;

        set((state) => {
          let newStreak = state.profile.streak_days;
          let freezeCount = state.profile.streak_freeze_count;
          let freezeTriggered = false;

          if (state.profile.last_logged_date && state.profile.last_logged_date !== todayStr) {
            const lastDate = new Date(state.profile.last_logged_date);
            const currentDate = new Date(todayStr);
            const diffDays = Math.round((currentDate.getTime() - lastDate.getTime()) / (1000 * 3600 * 24));

            if (diffDays === 1) {
              newStreak += 1;
            } else if (diffDays > 1) {
              if (freezeCount > 0) {
                freezeCount -= 1;
                freezeTriggered = true;
                newStreak += 1; // Freeze saved streak
              } else {
                newStreak = 1; // Reset streak
              }
            }
          } else if (!state.profile.last_logged_date) {
            newStreak = 1;
          }

          return {
            meals: [newMeal, ...state.meals],
            profile: {
              ...state.profile,
              streak_days: newStreak,
              streak_freeze_count: freezeCount,
              streak_freeze_saved_recently: freezeTriggered,
              last_logged_date: todayStr,
            },
          };
        });

        return newMeal;
      },

      updateMealSliders: (mealId, portionMultiplier, oilGrams) => {
        const safePortion = Math.max(0.25, Math.min(3.0, portionMultiplier));
        const safeOil = Math.max(0, Math.min(100, oilGrams));

        set((state) => ({
          meals: state.meals.map((meal) => {
            if (meal.id !== mealId) return meal;

            const items = meal.items || [];
            const baseCal = items.reduce((acc, item) => acc + (Number(item.calories) || 0), 0);
            const baseProtein = items.reduce((acc, item) => acc + (Number(item.protein_g) || 0), 0);
            const baseCarbs = items.reduce((acc, item) => acc + (Number(item.carbs_g) || 0), 0);
            const baseFat = items.reduce((acc, item) => acc + (Number(item.fat_g) || 0), 0);
            const baseFiber = items.reduce((acc, item) => acc + (Number(item.fiber_g) || 0), 0);

            const oilCalories = safeOil * 9;

            return {
              ...meal,
              portion_multiplier: safePortion,
              estimated_oil_g: safeOil,
              total_calories: Math.round(baseCal * safePortion + oilCalories),
              total_protein_g: Math.round(baseProtein * safePortion),
              total_carbs_g: Math.round(baseCarbs * safePortion),
              total_fat_g: Math.round(baseFat * safePortion + safeOil),
              ...(items.some((item) => typeof item.fiber_g === 'number')
                ? { total_fiber_g: Math.round(baseFiber * safePortion) }
                : {}),
            };
          }),
        }));
      },

      updateMealItems: (mealId, nextItems) => {
        if (!Array.isArray(nextItems) || nextItems.length === 0) return;
        set((state) => ({
          meals: state.meals.map((meal) =>
            meal.id === mealId ? recalculateMealFromItems(meal, nextItems) : meal
          ),
        }));
      },

      deleteMeal: (mealId) =>
        set((state) => ({
          meals: state.meals.filter((m) => m.id !== mealId),
        })),

      clearAllHistory: () =>
        set(() => ({
          meals: [],
          profile: { ...get().profile, streak_days: 0 },
        })),

      clearPhotoCache: () =>
        set((state) => ({
          meals: state.meals.map((m) => ({ ...m, image_uri: undefined })),
        })),

      // Usual Staples (1-Tap Quick Fill)
      staples: INITIAL_STAPLES,
      addStaple: (stapleData) => {
        const id = `st-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        const newStaple: StapleItem = { ...stapleData, id };
        set((state) => ({ staples: [...(state.staples || []), newStaple] }));
      },
      deleteStaple: (id) =>
        set((state) => ({ staples: (state.staples || []).filter((s) => s.id !== id) })),

      logStapleAsMeal: (staple, targetDateStr) => {
        let timestamp = new Date().toISOString();
        if (targetDateStr) {
          const now = new Date();
          const [year, month, day] = targetDateStr.split('-').map(Number);
          const d = new Date(year, month - 1, day, now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
          timestamp = d.toISOString();
        }

        const mealData: Omit<MealRecord, 'id' | 'timestamp'> = {
          dish_name: `${staple.icon || '☕'} ${staple.name}`,
          meal_type: staple.meal_type || 'Breakfast',
          items: [
            {
              id: `item-${Date.now()}`,
              name: staple.name,
              weight_g: 150,
              calories: staple.calories,
              protein_g: staple.protein_g,
              carbs_g: staple.carbs_g,
              fat_g: staple.fat_g,
              fiber_g: Number(staple.fiber_g) || 0,
            },
          ],
          estimated_oil_g: 0,
          portion_multiplier: 1.0,
          total_calories: staple.calories,
          total_protein_g: staple.protein_g,
          total_carbs_g: staple.carbs_g,
          total_fat_g: staple.fat_g,
          total_fiber_g: Number(staple.fiber_g) || 0,
          glucose_impact_score: 'LOW',
          energy_crash_risk: 'VERY_LOW',
          ai_tip: '1-Tap Quick Fill staple logged instantly.',
        };

        const id = `meal-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        const newMeal: MealRecord = { ...mealData, id, timestamp };

        const itemDate = new Date(timestamp);
        const year = itemDate.getFullYear();
        const month = String(itemDate.getMonth() + 1).padStart(2, '0');
        const day = String(itemDate.getDate()).padStart(2, '0');
        const dateKey = `${year}-${month}-${day}`;

        set((state) => {
          let newStreak = state.profile.streak_days || 0;
          let freezeCount = state.profile.streak_freeze_count ?? 1;
          let freezeTriggered = false;

          if (state.profile.last_logged_date && state.profile.last_logged_date !== dateKey) {
            const lastDate = new Date(state.profile.last_logged_date);
            const currentDate = new Date(dateKey);
            const diffDays = Math.round((currentDate.getTime() - lastDate.getTime()) / (1000 * 3600 * 24));

            if (diffDays === 1) {
              newStreak += 1;
            } else if (diffDays > 1) {
              if (freezeCount > 0) {
                freezeCount -= 1;
                freezeTriggered = true;
                newStreak += 1;
              } else {
                newStreak = 1;
              }
            }
          } else if (!state.profile.last_logged_date) {
            newStreak = 1;
          }

          return {
            meals: [newMeal, ...state.meals],
            profile: {
              ...state.profile,
              streak_days: newStreak,
              streak_freeze_count: freezeCount,
              streak_freeze_saved_recently: freezeTriggered,
              last_logged_date: dateKey,
            },
          };
        });

        return newMeal;
      },

      notifications: DEFAULT_NOTIFICATIONS,
      updateNotificationSettings: (newNotifs) =>
        set((state) => ({
          notifications: { ...state.notifications, ...newNotifs },
        })),

      historySettings: DEFAULT_HISTORY_SETTINGS,
      updateHistorySettings: (newHist) => {
        set((state) => ({
          historySettings: { ...state.historySettings, ...newHist },
        }));

        // Execute purge if retention days is set
        if (newHist.retention_days && newHist.retention_days > 0) {
          const cutoffTime = Date.now() - newHist.retention_days * 24 * 60 * 60 * 1000;
          set((state) => ({
            meals: state.meals.filter((m) => new Date(m.timestamp).getTime() >= cutoffTime),
          }));
        }
      },

      getTodayMeals: () => {
        const todayKey = getTodayKey();
        return (get().meals || []).filter((m) => {
          if (!m || !m.timestamp) return false;
          const itemDate = new Date(m.timestamp);
          const year = itemDate.getFullYear();
          const month = String(itemDate.getMonth() + 1).padStart(2, '0');
          const day = String(itemDate.getDate()).padStart(2, '0');
          const itemDateKey = `${year}-${month}-${day}`;
          return itemDateKey === todayKey;
        });
      },

      getTodayTotals: () => {
        const todayMeals = get().getTodayMeals();
        const raw = todayMeals.reduce(
          (acc, m) => ({
            calories: acc.calories + (Number(m.total_calories) || 0),
            protein: acc.protein + (Number(m.total_protein_g) || 0),
            carbs: acc.carbs + (Number(m.total_carbs_g) || 0),
            fat: acc.fat + (Number(m.total_fat_g) || 0),
            fiber: acc.fiber + (Number(m.total_fiber_g) || 0),
          }),
          { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
        );

        return {
          calories: Math.round(raw.calories),
          protein: Number(raw.protein.toFixed(2)),
          carbs: Number(raw.carbs.toFixed(2)),
          fat: Number(raw.fat.toFixed(2)),
          fiber: Number(raw.fiber.toFixed(2)),
        };
      },

      getMealsForDate: (dateStr) => {
        if (!dateStr) return get().getTodayMeals();
        const targetDateKey = dateStr.split('T')[0];

        return (get().meals || []).filter((m) => {
          if (!m || !m.timestamp) return false;
          const itemDate = new Date(m.timestamp);
          const year = itemDate.getFullYear();
          const month = String(itemDate.getMonth() + 1).padStart(2, '0');
          const day = String(itemDate.getDate()).padStart(2, '0');
          const itemDateKey = `${year}-${month}-${day}`;
          return itemDateKey === targetDateKey;
        });
      },
      mealQuota: EMPTY_MEAL_QUOTA,

      incrementDailyScan: () => {
        const now = new Date();
        set((state) => {
          const base = resolvedMealQuota(state.mealQuota, state.profile, now);
          const next = applyIncrement(base, now);
          return {
            mealQuota: next,
            profile: {
              ...state.profile,
              last_scan_date: next.day,
              last_scan_timestamp: next.lastLogTimestamp,
              daily_scans_count: next.count,
            },
          };
        });
      },

      getTodayScanCount: () => {
        const now = new Date();
        const state = get();
        const quota = resolvedMealQuota(state.mealQuota, state.profile, now);
        const todayMeals = state.getTodayMeals();
        const todayAIScanMeals = todayMeals.filter(
          (m) => m && m.image_uri && m.image_uri.length > 20 && m.image_uri !== 'MOCK_IMAGE_DATA'
        );
        return displayedLogCount(quota, now, todayAIScanMeals.length);
      },

      isQuotaReady: () => isQuotaReady(),

      canLogAnotherMeal: () => {
        const state = get();
        return foodLogAccess({
          isPro: state.profile.is_pro_subscriber,
          quotaReady: isQuotaReady(),
          kind: 'other',
        }).allowed;
      },

      canLogFoodPhoto: () => {
        const state = get();
        const now = new Date();
        const quota = resolvedMealQuota(state.mealQuota, state.profile, now);
        return foodLogAccess({
          isPro: state.profile.is_pro_subscriber,
          quotaReady: isQuotaReady(),
          kind: 'photo',
          freePhotoUsed: quota.lifetimeLogs >= 1,
        }).allowed;
      },

      consumeFreeMealLog: () => {
        const state = get();
        const access = foodLogAccess({
          isPro: state.profile.is_pro_subscriber,
          quotaReady: isQuotaReady(),
          kind: 'other',
        });
        if (access.reason === 'pending') {
          return { allowed: false, reason: 'pending' as const };
        }
        if (!access.allowed) {
          return { allowed: false, reason: 'limit' as const };
        }
        return { allowed: true, reason: 'pro' as const };
      },

      consumeFreePhoto: () => {
        const state = get();
        const now = new Date();
        const quota = resolvedMealQuota(state.mealQuota, state.profile, now);
        const access = foodLogAccess({
          isPro: state.profile.is_pro_subscriber,
          quotaReady: isQuotaReady(),
          kind: 'photo',
          freePhotoUsed: quota.lifetimeLogs >= 1,
        });
        if (access.reason === 'pending') {
          return { allowed: false, reason: 'pending' as const };
        }
        if (!access.allowed || access.reason !== 'pro') {
          return { allowed: false, reason: 'limit' as const };
        }
        return { allowed: true, reason: 'pro' as const };
      },

      markLaunchPaywallShown: () => {
        const now = new Date();
        set((state) => {
          const base = resolvedMealQuota(state.mealQuota, state.profile, now);
          return { mealQuota: withLaunchPrompt(base, localDayKey(now)) };
        });
      },

      markTrialReminderSent: () => {
        set((state) => {
          const base = resolvedMealQuota(state.mealQuota, state.profile, new Date());
          return { mealQuota: { ...base, trialReminderSent: true } };
        });
      },

      dismissWelcomeCard: () =>
        set((state) => ({ profile: { ...state.profile, has_seen_welcome_card: true } })),

      getTotalsForDate: (dateStr) => {
        const dateMeals = get().getMealsForDate(dateStr);
        const raw = dateMeals.reduce(
          (acc, m) => ({
            calories: acc.calories + (Number(m.total_calories) || 0),
            protein: acc.protein + (Number(m.total_protein_g) || 0),
            carbs: acc.carbs + (Number(m.total_carbs_g) || 0),
            fat: acc.fat + (Number(m.total_fat_g) || 0),
            fiber: acc.fiber + (Number(m.total_fiber_g) || 0),
          }),
          { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
        );

        return {
          calories: Math.round(raw.calories),
          protein: Number(raw.protein.toFixed(2)),
          carbs: Number(raw.carbs.toFixed(2)),
          fat: Number(raw.fat.toFixed(2)),
          fiber: Number(raw.fiber.toFixed(2)),
        };
      },

      getWeeklyBankedCalories: () => {
        const target = get().goals.daily_calories || 2000;
        const meals = get().meals || [];
        const now = new Date();
        let totalBanked = 0;

        for (let i = 1; i <= 6; i++) {
          const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
          const dateKey = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;

          const dayMeals = meals.filter((m) => {
            if (!m || !m.timestamp) return false;
            const itemDate = new Date(m.timestamp);
            const itemKey = `${itemDate.getFullYear()}-${String(itemDate.getMonth() + 1).padStart(2, '0')}-${String(itemDate.getDate()).padStart(2, '0')}`;
            return itemKey === dateKey;
          });

          const dayCals = dayMeals.reduce((acc, m) => acc + (Number(m.total_calories) || 0), 0);
          if (dayCals > 0 && dayCals < target) {
            totalBanked += Math.round(target - dayCals);
          }
        }

        return totalBanked;
      },
    }),
    {
      name: 'calsnap-storage-v2',
      storage: createJSONStorage(() => AsyncStorage),
      merge: (persisted, current) => {
        const saved = (persisted && typeof persisted === 'object' ? persisted : {}) as Partial<AppState>;
        const next = { ...current, ...saved };
        const demoWeightIds = new Set(['w-1', 'w-2', 'w-3', 'w-4', 'w-5', 'w-6']);
        next.weight_entries = (next.weight_entries || []).filter((entry) => entry && !demoWeightIds.has(entry.id));
        const builtinFiber: Record<string, number> = { 'st-1': 0, 'st-2': 1, 'st-3': 2, 'st-4': 2, 'st-5': 5 };
        next.staples = (next.staples || []).map((staple) => {
          if (!staple || staple.fiber_g != null || builtinFiber[staple.id] == null) return staple;
          return { ...staple, fiber_g: builtinFiber[staple.id] };
        });
        return next;
      },
    }
  )
);
