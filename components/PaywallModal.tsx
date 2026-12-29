import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator, Alert, Platform, Linking, Image, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Check, Zap, ShieldCheck, Sparkles, Flame, Sliders, FileText, Calendar, ChevronLeft, Bell } from 'lucide-react-native';
import Purchases, { PurchasesPackage } from 'react-native-purchases';
import { useAppStore } from '../services/storage';
import pricingConfig from '../config/pricing.json';
import { paywallCopy, PaywallReason, resolvePaywallPricing, trialReminderDayOffset } from '../services/freeTier';
import { scheduleTrialEndingReminder } from '../services/notifications';

interface PlanSummary {
  daily_calories: number;
  daily_protein_g: number;
  daily_carbs_g: number;
  daily_fat_g: number;
  weight_goal?: string;
  target_weight_lbs?: number;
  weight_unit?: 'lbs' | 'kg';
  target_date?: string;
}

interface PaywallModalProps {
  visible: boolean;
  onClose: () => void;
  reason?: PaywallReason;
  locked?: boolean;
  embedded?: boolean;
  calorieTarget?: number;
  planSummary?: PlanSummary;
  onChangeAnswers?: () => void;
}

const PRIVACY_URL = 'https://senthilmkm.github.io/CalSnapAI/privacy.html';
const TERMS_URL = 'https://senthilmkm.github.io/CalSnapAI/terms.html';

export const PaywallModal: React.FC<PaywallModalProps> = ({
  visible,
  onClose,
  reason = 'upgrade',
  locked = false,
  embedded = false,
  calorieTarget,
  planSummary,
  onChangeAnswers,
}) => {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const trialPhotoHeight = Math.round(Math.min(280, Math.max(150, windowHeight * 0.3)));
  const [selectedPlan, setSelectedPlan] = useState<'annual' | 'monthly'>('annual');
  const copy = paywallCopy(reason, pricingConfig);
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [packages, setPackages] = useState<{ monthly?: PurchasesPackage; annual?: PurchasesPackage }>({});
  const pendingAlertRef = useRef<{ title: string; message: string } | null>(null);

  const flushPendingAlert = () => {
    const next = pendingAlertRef.current;
    if (!next) return;
    pendingAlertRef.current = null;
    Alert.alert(next.title, next.message);
  };

  const closeWithAlert = (title: string, message: string) => {
    if (embedded || Platform.OS !== 'ios') {
      onClose();
      setTimeout(() => Alert.alert(title, message), 350);
      return;
    }
    pendingAlertRef.current = { title, message };
    onClose();
  };

  const setProfile = useAppStore((state) => state.setProfile);
  const meals = useAppStore((state) => state.meals);
  const savedPhoto = [...meals].reverse().find((meal) => {
    const uri = meal?.image_uri || '';
    return uri.length > 20 && uri !== 'MOCK_IMAGE_DATA';
  });

  // Fetch Offerings from RevenueCat
  useEffect(() => {
    if (!visible) return;
    setSelectedPlan('annual');
    if (Platform.OS === 'ios') {
      fetchOfferings();
    }
  }, [visible]);

  const fetchOfferings = async (): Promise<{ monthly?: PurchasesPackage; annual?: PurchasesPackage }> => {
    try {
      const offerings = await Purchases.getOfferings();
      if (offerings.current !== null) {
        const loaded = {
          monthly: offerings.current.monthly || undefined,
          annual: offerings.current.annual || undefined,
        };
        setPackages(loaded);
        return loaded;
      }
    } catch (e) {
      console.warn('RevenueCat fetchOfferings warning:', e);
    }
    return {};
  };

  const handleStartTrial = async () => {
    setLoading(true);

    try {
      if (Platform.OS === 'ios') {
        let pkgToPurchase = selectedPlan === 'annual' ? packages.annual : packages.monthly;
        if (!pkgToPurchase) {
          for (let attempt = 0; attempt < 2 && !pkgToPurchase; attempt++) {
            if (attempt > 0) {
              await new Promise((resolve) => setTimeout(resolve, 400));
            }
            const loaded = await fetchOfferings();
            pkgToPurchase = selectedPlan === 'annual' ? loaded.annual : loaded.monthly;
          }
        }
        if (!pkgToPurchase) {
          Alert.alert('Store Unavailable', 'Subscription plans are currently loading from the App Store. Please check your network connection and try again.');
          return;
        }

        const { customerInfo } = await Purchases.purchasePackage(pkgToPurchase);
        const proEntitlement = customerInfo.entitlements.active['pro_access'];
        if (typeof proEntitlement !== 'undefined') {
          const prodId = (proEntitlement?.productIdentifier || '').toLowerCase();
          const tier = prodId.includes('yearly') || prodId.includes('annual') || selectedPlan === 'annual' ? 'annual' : 'monthly';
          setProfile({ is_pro_subscriber: true, subscription_tier: tier });
          useAppStore.getState().commitPendingGoal();
          const trialDays = selectedPlan === 'annual' ? pricing.annualTrialDays : pricing.monthlyTrialDays;
          const period = String(proEntitlement?.periodType || '');
          const isTrial = period === 'TRIAL' || period === 'INTRO';
          if (isTrial) {
            scheduleTrialEndingReminder(trialDays).catch(() => {});
          }
          closeWithAlert(
            'Welcome to CalSnap AI Pro',
            isTrial
              ? `Your ${trialDays}-day free trial is now active. You will not be charged until the trial ends.`
              : 'CalSnap AI Pro is active.'
          );
          return;
        } else {
          Alert.alert('Purchase Pending', 'Your purchase was completed, but Pro status is not active yet.');
          return;
        }
      } else {
        Alert.alert('In-App Purchases', 'In-App Purchases are configured for iOS App Store via RevenueCat.');
      }
    } catch (e: any) {
      if (!e.userCancelled) {
        Alert.alert('Purchase Error', e.message || 'Unable to complete checkout. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRestorePurchases = async () => {
    setRestoring(true);
    try {
      if (Platform.OS === 'ios') {
        const customerInfo = await Purchases.restorePurchases();
        const proEntitlement = customerInfo.entitlements.active['pro_access'];
        if (typeof proEntitlement !== 'undefined') {
          const prodId = (proEntitlement?.productIdentifier || '').toLowerCase();
          const tier = prodId.includes('yearly') || prodId.includes('annual') ? 'annual' : 'monthly';
          setProfile({ is_pro_subscriber: true, subscription_tier: tier });
          useAppStore.getState().commitPendingGoal();
          closeWithAlert('Purchases Restored', 'Your CalSnap Pro access has been restored!');
          return;
        }
      }
      Alert.alert('No active subscription found.');
    } catch (e: any) {
      Alert.alert('Restore Failed', e.message || 'Unable to restore purchases at this time.');
    } finally {
      setRestoring(false);
    }
  };

  const openURL = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Link Error', `Unable to open ${url}`);
      }
    } catch (e) {
      Alert.alert('Link Error', 'Unable to open browser.');
    }
  };

  const legalRow = (
    <View style={styles.legalFooter}>
      <TouchableOpacity onPress={() => openURL(TERMS_URL)} style={styles.legalLinkBtn}>
        <Text style={styles.legalLinkText}>Terms</Text>
      </TouchableOpacity>
      <Text style={styles.legalDivider}>·</Text>
      <TouchableOpacity onPress={() => openURL(PRIVACY_URL)} style={styles.legalLinkBtn}>
        <Text style={styles.legalLinkText}>Privacy</Text>
      </TouchableOpacity>
      <Text style={styles.legalDivider}>·</Text>
      <TouchableOpacity onPress={handleRestorePurchases} disabled={restoring} style={styles.legalLinkBtn}>
        {restoring ? (
          <ActivityIndicator size="small" color="#4F46E5" />
        ) : (
          <Text style={styles.legalRestoreText}>Restore</Text>
        )}
      </TouchableOpacity>
    </View>
  );

  const isTrialScreen = reason === 'free_logs_used' || reason === 'trial_required';
  const pricing = resolvePaywallPricing(packages, pricingConfig);
  const {
    annualPrice,
    monthlyPrice,
    annualMonthlyEquivalent,
    savingsPercent,
    annualTrialDays,
    monthlyTrialDays,
  } = pricing;
  const selectedTrialDays = selectedPlan === 'annual' ? annualTrialDays : monthlyTrialDays;
  const reminderDay = trialReminderDayOffset(selectedTrialDays);
  const daysBeforeEnd = Math.max(1, selectedTrialDays - reminderDay);
  const selectedRateLabel = selectedPlan === 'annual'
    ? (annualPrice ? `${annualPrice}/year` : 'your selected annual rate')
    : (monthlyPrice ? `${monthlyPrice}/month` : 'your selected monthly rate');

  const trialTimeline = (
    <View style={[styles.timelineCard, isTrialScreen && { marginHorizontal: 20, marginTop: 18, marginBottom: 4, width: undefined }]}>
      <Text style={styles.timelineHeading}>How your free trial works</Text>

      <View style={styles.timelineRow}>
        <View style={styles.timelineTrackCol}>
          <View style={[styles.timelineDot, { backgroundColor: '#4F46E5' }]}>
            <Check size={14} color="#FFFFFF" strokeWidth={3} />
          </View>
          <View style={styles.timelineLine} />
        </View>
        <View style={styles.timelineTextCol}>
          <Text style={styles.timelineTitle}>Today — Full Pro access</Text>
          <Text style={styles.timelineDesc}>Unlimited photo scans, barcode, portion & oil sliders, and exports. Nothing due today.</Text>
        </View>
      </View>

      <View style={styles.timelineRow}>
        <View style={styles.timelineTrackCol}>
          <View style={[styles.timelineDot, { backgroundColor: '#F59E0B' }]}>
            <Bell size={13} color="#FFFFFF" />
          </View>
          <View style={styles.timelineLine} />
        </View>
        <View style={styles.timelineTextCol}>
          <Text style={styles.timelineTitle}>Day {reminderDay} — Trial reminder</Text>
          <Text style={styles.timelineDesc}>
            Get a reminder {daysBeforeEnd} {daysBeforeEnd === 1 ? 'day' : 'days'} before your trial ends (when notifications are enabled).
          </Text>
        </View>
      </View>

      <View style={styles.timelineRow}>
        <View style={styles.timelineTrackCol}>
          <View style={[styles.timelineDot, { backgroundColor: '#10B981' }]}>
            <Sparkles size={13} color="#FFFFFF" />
          </View>
        </View>
        <View style={[styles.timelineTextCol, { paddingBottom: 0 }]}>
          <Text style={styles.timelineTitle}>Day {selectedTrialDays} — Billing starts</Text>
          <Text style={styles.timelineDesc}>
            Your plan starts at {selectedRateLabel} unless canceled anytime in Apple Subscriptions.
          </Text>
        </View>
      </View>
    </View>
  );
  const priceLine = selectedPlan === 'annual'
    ? annualPrice
      ? `${annualTrialDays} days free, then ${annualPrice} per year. Cancel anytime.`
      : `${annualTrialDays} days free. Cancel anytime.`
    : monthlyPrice
      ? `${monthlyTrialDays} days free, then ${monthlyPrice} per month. Cancel anytime.`
      : `${monthlyTrialDays} days free. Cancel anytime.`;

  if (isTrialScreen) {
    const calorieLine = !planSummary && locked && typeof calorieTarget === 'number' && calorieTarget > 0
      ? `Your target is ${Math.round(calorieTarget).toLocaleString('en-US')} calories a day.`
      : null;

    const formatPlanTargetDate = (dateStr?: string) => {
      if (!dateStr) return '';
      const parts = dateStr.split('-').map(Number);
      if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
      const dt = new Date(parts[0], parts[1] - 1, parts[2]);
      return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const planGoalWeightLabel = (() => {
      if (!planSummary || planSummary.weight_goal === 'Maintain' || !planSummary.target_weight_lbs) return '';
      const isKg = planSummary.weight_unit === 'kg';
      const val = isKg
        ? Math.round((planSummary.target_weight_lbs / 2.20462) * 10) / 10
        : Math.round(planSummary.target_weight_lbs * 10) / 10;
      const dateLabel = formatPlanTargetDate(planSummary.target_date);
      return dateLabel
        ? `Goal: ${val} ${isKg ? 'kg' : 'lbs'} by ${dateLabel}`
        : `Goal: ${val} ${isKg ? 'kg' : 'lbs'}`;
    })();

    const trialTree = (
        <View style={styles.container}>
          {locked ? null : (
            <TouchableOpacity
              style={[styles.backCircle, { top: insets.top + 8 }]}
              onPress={onClose}
              accessibilityLabel="Back"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <ChevronLeft size={22} color="#0F172A" />
            </TouchableOpacity>
          )}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.trialScroll, { paddingBottom: 16 }]} showsVerticalScrollIndicator={false}>
            <View style={{ height: insets.top + (locked ? 16 : 52) }} />
            {!locked && savedPhoto?.image_uri ? (
              <Image
                source={{ uri: savedPhoto.image_uri }}
                style={[styles.trialPhoto, { height: trialPhotoHeight }]}
                resizeMode="contain"
              />
            ) : null}
            {locked && planSummary && planSummary.daily_calories > 0 ? (
              <View style={styles.customPlanCard}>
                <View style={styles.customPlanHeader}>
                  <View style={styles.customPlanBadge}>
                    <Sparkles size={13} color="#4F46E5" />
                    <Text style={styles.customPlanBadgeText}>YOUR CUSTOM PLAN</Text>
                  </View>
                  {planSummary.weight_goal ? (
                    <Text style={styles.customPlanGoalTag}>{planSummary.weight_goal}</Text>
                  ) : null}
                </View>
                <View style={styles.customPlanCalRow}>
                  <Text style={styles.customPlanCals}>
                    {Math.round(planSummary.daily_calories).toLocaleString('en-US')}
                  </Text>
                  <Text style={styles.customPlanCalUnit}>kcal / day</Text>
                </View>
                <View style={styles.customPlanMacrosRow}>
                  <View style={[styles.customPlanMacroPill, { backgroundColor: '#ECFDF5' }]}>
                    <Text style={[styles.customPlanMacroVal, { color: '#047857' }]}>{Math.round(planSummary.daily_protein_g)}g</Text>
                    <Text style={styles.customPlanMacroLbl}>Protein</Text>
                  </View>
                  <View style={[styles.customPlanMacroPill, { backgroundColor: '#FFFBEB' }]}>
                    <Text style={[styles.customPlanMacroVal, { color: '#B45309' }]}>{Math.round(planSummary.daily_carbs_g)}g</Text>
                    <Text style={styles.customPlanMacroLbl}>Carbs</Text>
                  </View>
                  <View style={[styles.customPlanMacroPill, { backgroundColor: '#EEF2FF' }]}>
                    <Text style={[styles.customPlanMacroVal, { color: '#4338CA' }]}>{Math.round(planSummary.daily_fat_g)}g</Text>
                    <Text style={styles.customPlanMacroLbl}>Fat</Text>
                  </View>
                </View>
                {planGoalWeightLabel ? (
                  <View style={styles.customPlanDateRow}>
                    <Calendar size={13} color="#059669" />
                    <Text style={styles.customPlanDateText}>{planGoalWeightLabel}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
            {calorieLine ? <Text style={styles.trialHeadline}>{calorieLine}</Text> : null}
            <Text style={styles.trialHeadline}>Start your {selectedTrialDays}-day free trial</Text>
            <Text style={styles.trialSub}>You pay nothing today. Cancel anytime in Apple subscriptions.</Text>
            {locked ? null : (
              <Text style={styles.trialSub}>A photo, barcode, Quick Add, or staple starts a {selectedTrialDays}-day free trial. You pay nothing today. Meals already saved stay on this phone.</Text>
            )}

            {trialTimeline}

            <TouchableOpacity
              style={[styles.trialPlan, selectedPlan === 'annual' && styles.trialPlanOn]}
              onPress={() => setSelectedPlan('annual')}
              activeOpacity={0.9}
            >
              <Text style={styles.trialPill}>{annualTrialDays} DAYS FREE</Text>
              <Text style={styles.trialPlanTitle}>
                {savingsPercent ? `Start for free and save ${savingsPercent}%` : 'Yearly Access'}
              </Text>
              <Text style={styles.trialPlanPrice}>
                {annualPrice ? `${annualPrice} billed annually` : 'Loading price...'}
              </Text>
              {annualMonthlyEquivalent ? (
                <Text style={styles.trialPlanEq}>{annualMonthlyEquivalent}</Text>
              ) : null}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.trialPlan, selectedPlan === 'monthly' && styles.trialPlanOn]}
              onPress={() => setSelectedPlan('monthly')}
              activeOpacity={0.9}
            >
              <Text style={styles.trialPlanTitle}>Monthly</Text>
              <Text style={styles.trialPlanPrice}>
                {monthlyPrice ? `${monthlyPrice}/mo` : 'Loading price...'}
              </Text>
              <Text style={styles.trialPlanEq}>{monthlyTrialDays} days free</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.trialCta} onPress={handleStartTrial} disabled={loading} activeOpacity={0.85}>
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.trialCtaTitle}>Start {selectedTrialDays}-Day Free Trial</Text>
                  <Text style={styles.trialCtaSub}>Nothing due today</Text>
                </>
              )}
            </TouchableOpacity>
            <Text style={styles.trialFine}>{priceLine}</Text>
            {locked && onChangeAnswers ? (
              <TouchableOpacity
                style={styles.changeAnswers}
                onPress={() => {
                  if (loading || restoring) return;
                  onChangeAnswers();
                }}
                accessibilityLabel="Change my answers"
              >
                <Text style={styles.changeAnswersText}>Change my answers</Text>
              </TouchableOpacity>
            ) : null}
          </ScrollView>
          <View style={[styles.legalDock, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            {legalRow}
          </View>
        </View>
    );
    if (embedded) return trialTree;
    return (
      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={locked ? () => {} : onClose}
        onDismiss={flushPendingAlert}
      >
        {trialTree}
      </Modal>
    );
  }

  const logsAreUsed = false;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={logsAreUsed ? 'fullScreen' : 'pageSheet'}
      onRequestClose={logsAreUsed ? () => {} : onClose}
      onDismiss={flushPendingAlert}
    >
      <View style={styles.container}>
        {!logsAreUsed && (
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <X size={24} color="#64748B" />
          </TouchableOpacity>
        )}

        <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.scrollContent, { paddingBottom: 16 }]} showsVerticalScrollIndicator={false}>
          {/* Header Badge */}
          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <Sparkles size={14} color="#6366F1" />
              <Text style={styles.badgeText}>
                {pricingConfig.paywall_badge || `${pricingConfig.annual.trial_days}-Day Free Trial Included on All Plans`}
              </Text>
            </View>
          </View>

          <Text style={styles.headline}>{copy.headline}</Text>
          <Text style={styles.subheadline}>{copy.subheadline}</Text>

          <View style={styles.limitCard}>
            <Text style={styles.limitTitle}>Before the {copy.trialDays}-day trial</Text>
            <Text style={styles.limitBody}>{copy.detail}</Text>
          </View>

          {/* High-Converting Value Callout Banner */}
          <View style={styles.coffeeBanner}>
            <Text style={styles.coffeeBannerText}>
              {pricingConfig.coffee_callout || 'Less than a cup of coffee per month'}
              {annualMonthlyEquivalent ? (
                <> (<Text style={{ fontWeight: '900', color: '#4F46E5' }}>{annualMonthlyEquivalent}</Text>)</>
              ) : null}
            </Text>
          </View>

          {/* Premium Feature Highlights */}
          <View style={styles.featuresCard}>
            {pricingConfig.paywall_features.map((feature, idx) => (
              <View key={idx} style={styles.featureItem}>
                <View style={styles.featureIconBox}>
                  {idx === 0 && <Flame size={18} color="#4F46E5" />}
                  {idx === 1 && <Calendar size={18} color="#10B981" />}
                  {idx === 2 && <Sliders size={18} color="#F59E0B" />}
                  {idx >= 3 && <FileText size={18} color="#6366F1" />}
                </View>
                <View style={styles.featureTextBox}>
                  <Text style={styles.featureTitle}>{feature}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Trial Timeline */}
          {trialTimeline}

          {/* Pricing Selection */}
          <View style={styles.plansContainer}>
            {/* Annual Option */}
            <TouchableOpacity
              style={[styles.planCard, selectedPlan === 'annual' && styles.selectedPlanCard]}
              onPress={() => setSelectedPlan('annual')}
              activeOpacity={0.9}
            >
              <View style={styles.savingsTag}>
                <Text style={styles.savingsTagText}>
                  {savingsPercent ? `SAVE ${savingsPercent}% (BEST VALUE)` : 'BEST VALUE'}
                </Text>
              </View>

              <View style={styles.planHeader}>
                <View>
                  <Text style={styles.planTitle}>Yearly Access</Text>
                  <Text style={styles.planSubtitle}>
                    {annualPrice
                      ? annualMonthlyEquivalent
                        ? `${annualPrice} / year (${annualMonthlyEquivalent})`
                        : `${annualPrice} / year`
                      : 'Loading price...'}
                  </Text>
                </View>
                <View style={[styles.radioCircle, selectedPlan === 'annual' && styles.selectedRadio]}>
                  {selectedPlan === 'annual' && <Check size={14} color="#FFF" />}
                </View>
              </View>
              <Text style={styles.trialNote}>Includes {annualTrialDays}-Day Free Trial (Nothing due today)</Text>
            </TouchableOpacity>

            {/* Monthly Option */}
            <TouchableOpacity
              style={[styles.planCard, selectedPlan === 'monthly' && styles.selectedPlanCard]}
              onPress={() => setSelectedPlan('monthly')}
              activeOpacity={0.9}
            >
              <View style={styles.planHeader}>
                <View>
                  <Text style={styles.planTitle}>Monthly Plan</Text>
                  <Text style={styles.planSubtitle}>
                    {monthlyPrice ? `${monthlyPrice} / month` : 'Loading price...'}
                  </Text>
                </View>
                <View style={[styles.radioCircle, selectedPlan === 'monthly' && styles.selectedRadio]}>
                  {selectedPlan === 'monthly' && <Check size={14} color="#FFF" />}
                </View>
              </View>
              <Text style={styles.trialNote}>Includes {monthlyTrialDays}-Day Free Trial (Nothing due today)</Text>
            </TouchableOpacity>
          </View>

          {/* No Payment Due Now Reassurance */}
          <View style={styles.noPayPill}>
            <Check size={15} color="#059669" strokeWidth={3} />
            <Text style={styles.noPayText}>Nothing due today. Cancel in Apple subscriptions.</Text>
          </View>

          {/* Main CTA */}
          <TouchableOpacity style={styles.ctaBtn} onPress={handleStartTrial} disabled={loading} activeOpacity={0.85}>
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Zap size={20} color="#FFF" style={{ marginRight: 8 }} />
                <Text style={styles.ctaText}>
                  Start {selectedTrialDays}-Day Free Trial
                </Text>
              </>
            )}
          </TouchableOpacity>

          <View style={styles.guaranteeRow}>
            <ShieldCheck size={16} color="#10B981" />
            <Text style={styles.guaranteeText}>
              {selectedPlan === 'annual'
                ? annualPrice
                  ? annualMonthlyEquivalent
                    ? `${annualTrialDays} days free, then ${annualPrice}/year (${annualMonthlyEquivalent}).`
                    : `${annualTrialDays} days free, then ${annualPrice}/year.`
                  : `${annualTrialDays} days free. Cancel anytime in Apple subscriptions.`
                : monthlyPrice
                  ? `${monthlyTrialDays} days free, then ${monthlyPrice}/month.`
                  : `${monthlyTrialDays} days free. Cancel anytime in Apple subscriptions.`}
            </Text>
          </View>

        </ScrollView>
        <View style={[styles.legalDock, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {legalRow}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  backCircle: {
    position: 'absolute',
    left: 16,
    zIndex: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trialScroll: {
    paddingBottom: 32,
  },
  trialPhoto: {
    width: '100%',
    height: 280,
    backgroundColor: '#F8FAFC',
  },
  customPlanCard: {
    marginHorizontal: 20,
    marginTop: 4,
    backgroundColor: '#F8FAFC',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#C7D2FE',
  },
  customPlanHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  customPlanBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  customPlanBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4F46E5',
    letterSpacing: 0.4,
  },
  customPlanGoalTag: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  customPlanCalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginBottom: 12,
  },
  customPlanCals: {
    fontSize: 34,
    fontWeight: '900',
    color: '#0F172A',
  },
  customPlanCalUnit: {
    fontSize: 15,
    fontWeight: '700',
    color: '#64748B',
  },
  customPlanMacrosRow: {
    flexDirection: 'row',
    gap: 8,
  },
  customPlanMacroPill: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  customPlanMacroVal: {
    fontSize: 15,
    fontWeight: '900',
  },
  customPlanMacroLbl: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  customPlanDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2E8F0',
  },
  customPlanDateText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
  },
  trialHeadline: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginTop: 22,
    paddingHorizontal: 24,
  },
  trialSub: {
    fontSize: 16,
    fontWeight: '400',
    color: '#64748B',
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 24,
  },
  trialPlan: {
    marginHorizontal: 20,
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    padding: 16,
  },
  trialPlanOn: {
    borderColor: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  trialPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#0F172A',
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 8,
  },
  trialPlanTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  trialPlanPrice: {
    fontSize: 14,
    fontWeight: '400',
    color: '#334155',
    marginTop: 4,
  },
  trialPlanEq: {
    fontSize: 14,
    fontWeight: '400',
    color: '#64748B',
    marginTop: 2,
  },
  trialCta: {
    marginHorizontal: 20,
    marginTop: 22,
    backgroundColor: '#4F46E5',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  trialCtaTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  trialCtaSub: {
    fontSize: 13,
    fontWeight: '400',
    color: '#E0E7FF',
    marginTop: 2,
  },
  trialFine: {
    fontSize: 13,
    fontWeight: '400',
    color: '#64748B',
    textAlign: 'center',
    marginTop: 12,
    paddingHorizontal: 28,
  },
  changeAnswers: {
    marginTop: 8,
    alignItems: 'center',
    paddingVertical: 12,
  },
  changeAnswersText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#4F46E5',
  },
  closeBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 10,
    padding: 8,
  },
  scrollContent: {
    padding: 24,
    paddingTop: 40,
    paddingBottom: 36,
    alignItems: 'center',
  },
  badgeRow: {
    marginBottom: 12,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4F46E5',
  },
  headline: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
  },
  subheadline: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 20,
  },
  coffeeBanner: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  coffeeBannerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3730A3',
    textAlign: 'center',
  },
  featuresCard: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 14,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  featureIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  featureTextBox: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  plansContainer: {
    width: '100%',
    gap: 12,
    marginBottom: 20,
  },
  planCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  selectedPlanCard: {
    borderColor: '#4F46E5',
    backgroundColor: '#F5F3FF',
  },
  savingsTag: {
    position: 'absolute',
    top: -12,
    right: 16,
    backgroundColor: '#10B981',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  savingsTagText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  planTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  planSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  trialNote: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '600',
    marginTop: 8,
  },
  monthlyNote: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 8,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedRadio: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
  },
  timelineCard: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  timelineHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 14,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  timelineTrackCol: {
    alignItems: 'center',
    width: 26,
  },
  timelineDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineLine: {
    flex: 1,
    width: 2,
    backgroundColor: '#CBD5E1',
    marginVertical: 3,
  },
  timelineTextCol: {
    flex: 1,
    paddingBottom: 14,
  },
  timelineTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  timelineDesc: {
    fontSize: 12,
    lineHeight: 17,
    color: '#64748B',
  },
  noPayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginBottom: 12,
    gap: 6,
  },
  noPayText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#065F46',
  },
  ctaBtn: {
    width: '100%',
    backgroundColor: '#4F46E5',
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
    paddingHorizontal: 16,
  },
  limitCard: {
    width: '100%',
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  limitTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E',
    marginBottom: 4,
  },
  limitBody: {
    fontSize: 13,
    lineHeight: 18,
    color: '#78350F',
  },
  ctaText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    flexGrow: 1,
    flexShrink: 1,
  },
  guaranteeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 20,
    gap: 6,
  },
  guaranteeText: {
    flex: 1,
    flexShrink: 1,
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  legalDock: {
    backgroundColor: '#FFFFFF',
    paddingTop: 4,
  },
  legalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 10,
    paddingTop: 16,
    borderTopWidth: 1,
    borderColor: '#F1F5F9',
    width: '100%',
  },
  legalLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  legalRestoreText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#4F46E5',
  },
  legalLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  legalDivider: {
    fontSize: 13,
    color: '#CBD5E1',
  },
});
