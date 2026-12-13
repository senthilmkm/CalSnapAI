import React, { useState, useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator, Alert, Platform, Linking, Image, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Check, Zap, ShieldCheck, Sparkles, Flame, Sliders, FileText, Calendar, ChevronLeft } from 'lucide-react-native';
import Purchases, { PurchasesPackage } from 'react-native-purchases';
import { useAppStore } from '../services/storage';
import pricingConfig from '../config/pricing.json';
import { paywallCopy, PaywallReason } from '../services/freeTier';

interface PaywallModalProps {
  visible: boolean;
  onClose: () => void;
  reason?: PaywallReason;
  locked?: boolean;
  embedded?: boolean;
  calorieTarget?: number;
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
          const trialDays = selectedPlan === 'annual' ? pricingConfig.annual.trial_days : pricingConfig.monthly.trial_days;
          const period = String(proEntitlement?.periodType || '');
          Alert.alert(
            'Welcome to CalSnap AI Pro',
            period === 'TRIAL' || period === 'INTRO'
              ? `Your ${trialDays}-day free trial is now active. You will not be charged until the trial ends.`
              : 'CalSnap AI Pro is active.'
          );
          onClose();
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
          Alert.alert('Purchases Restored', 'Your CalSnap Pro access has been restored!');
          onClose();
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
  const annualPrice = packages.annual?.product.priceString || pricingConfig.annual.display_price;
  const monthlyPrice = packages.monthly?.product.priceString || pricingConfig.monthly.display_price;
  const priceLine = selectedPlan === 'annual'
    ? `${pricingConfig.annual.trial_days} days free, then ${annualPrice} per year. Cancel anytime.`
    : `${pricingConfig.monthly.trial_days} days free, then ${monthlyPrice} per month. Cancel anytime.`;

  if (isTrialScreen) {
    const calorieLine = locked && typeof calorieTarget === 'number' && calorieTarget > 0
      ? `Your target is ${Math.round(calorieTarget).toLocaleString('en-US')} calories a day.`
      : null;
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
            <View style={{ height: insets.top + (locked ? 24 : 52) }} />
            {!locked && savedPhoto?.image_uri ? (
              <Image
                source={{ uri: savedPhoto.image_uri }}
                style={[styles.trialPhoto, { height: trialPhotoHeight }]}
                resizeMode="contain"
              />
            ) : null}
            {calorieLine ? <Text style={styles.trialHeadline}>{calorieLine}</Text> : null}
            <Text style={styles.trialHeadline}>Start your 7-day free trial</Text>
            <Text style={styles.trialSub}>You pay nothing today. Cancel anytime in Apple subscriptions.</Text>
            {locked ? null : (
              <Text style={styles.trialSub}>A photo, barcode, Quick Add, or staple starts a 7-day free trial. You pay nothing today. Meals already saved stay on this phone.</Text>
            )}

            <TouchableOpacity
              style={[styles.trialPlan, selectedPlan === 'annual' && styles.trialPlanOn]}
              onPress={() => setSelectedPlan('annual')}
              activeOpacity={0.9}
            >
              <Text style={styles.trialPill}>7 DAYS FREE</Text>
              <Text style={styles.trialPlanTitle}>Start for free and save 75%</Text>
              <Text style={styles.trialPlanPrice}>{annualPrice} billed annually</Text>
              <Text style={styles.trialPlanEq}>{pricingConfig.annual.monthly_equivalent}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.trialPlan, selectedPlan === 'monthly' && styles.trialPlanOn]}
              onPress={() => setSelectedPlan('monthly')}
              activeOpacity={0.9}
            >
              <Text style={styles.trialPlanTitle}>Monthly</Text>
              <Text style={styles.trialPlanPrice}>{monthlyPrice}/mo</Text>
              <Text style={styles.trialPlanEq}>7 days free</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.trialCta} onPress={handleStartTrial} disabled={loading} activeOpacity={0.85}>
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.trialCtaTitle}>Start 7-Day Free Trial</Text>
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
                {pricingConfig.paywall_badge || `🔥 ${pricingConfig.annual.trial_days}-Day Free Trial Included on All Plans`}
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
              {pricingConfig.coffee_callout || '☕ Less than a cup of coffee per month'} (<Text style={{ fontWeight: '900', color: '#4F46E5' }}>{pricingConfig.annual.monthly_equivalent}</Text>)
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

          {/* Pricing Selection */}
          <View style={styles.plansContainer}>
            {/* Annual Option */}
            <TouchableOpacity
              style={[styles.planCard, selectedPlan === 'annual' && styles.selectedPlanCard]}
              onPress={() => setSelectedPlan('annual')}
              activeOpacity={0.9}
            >
              <View style={styles.savingsTag}>
                <Text style={styles.savingsTagText}>{pricingConfig.annual.savings_badge} (BEST VALUE)</Text>
              </View>

              <View style={styles.planHeader}>
                <View>
                  <Text style={styles.planTitle}>Yearly Access</Text>
                  <Text style={styles.planSubtitle}>
                    {packages.annual
                      ? packages.annual.product.priceString + ' / year'
                      : `${pricingConfig.annual.display_price} / year (${pricingConfig.annual.monthly_equivalent})`}
                  </Text>
                </View>
                <View style={[styles.radioCircle, selectedPlan === 'annual' && styles.selectedRadio]}>
                  {selectedPlan === 'annual' && <Check size={14} color="#FFF" />}
                </View>
              </View>
              <Text style={styles.trialNote}>Includes {pricingConfig.annual.trial_days}-Day Free Trial ($0.00 today)</Text>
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
                    {packages.monthly
                      ? packages.monthly.product.priceString + ' / month'
                      : `${pricingConfig.monthly.display_price} / month`}
                  </Text>
                </View>
                <View style={[styles.radioCircle, selectedPlan === 'monthly' && styles.selectedRadio]}>
                  {selectedPlan === 'monthly' && <Check size={14} color="#FFF" />}
                </View>
              </View>
              <Text style={styles.trialNote}>Includes {pricingConfig.monthly.trial_days}-Day Free Trial ($0.00 today)</Text>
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
                  Start {selectedPlan === 'annual' ? pricingConfig.annual.trial_days : pricingConfig.monthly.trial_days}-Day Free Trial
                </Text>
              </>
            )}
          </TouchableOpacity>

          <View style={styles.guaranteeRow}>
            <ShieldCheck size={16} color="#10B981" />
            <Text style={styles.guaranteeText}>
              {selectedPlan === 'annual'
                ? `${pricingConfig.annual.trial_days} days free, then ${packages.annual?.product.priceString || pricingConfig.annual.display_price}/year (${pricingConfig.annual.monthly_equivalent}).`
                : `${pricingConfig.monthly.trial_days} days free, then ${packages.monthly?.product.priceString || pricingConfig.monthly.display_price}/month.`}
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
