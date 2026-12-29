import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FileText, Download, TrendingUp, Award, Flame, Zap, ChartPie, BarChart2, Lock } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useAppStore } from '../../services/storage';
import { exportNutritionPDFReport, exportNutritionCSVReport } from '../../services/pdfExport';
import { WeightTrendChart } from '../../components/WeightTrendChart';
import { PaywallModal } from '../../components/PaywallModal';
import pricingConfig from '../../config/pricing.json';

const SCREEN_W = Dimensions.get('window').width;
const BAR_AREA_W = SCREEN_W - 56; // 20px padding each side + 16px internal

function getLastDays(numDays: number): { key: string; label: string }[] {
  const days: { key: string; label: string }[] = [];
  for (let i = numDays - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const label = i === 0 ? 'Today' : numDays > 14 ? `${d.getMonth() + 1}/${d.getDate()}` : d.toLocaleDateString([], { weekday: 'short' });
    days.push({ key, label });
  }
  return days;
}

export default function InsightsScreen() {
  const [exporting, setExporting] = useState(false);
  const [paywallVisible, setPaywallVisible] = useState(false);
  const [paywallReason, setPaywallReason] = useState<'feature'>('feature');
  const [chartRange, setChartRange] = useState<7 | 14 | 30>(7);
  const meals = useAppStore((state) => state.meals);
  const goals = useAppStore((state) => state.goals);
  const profile = useAppStore((state) => state.profile);

  const handleExportPDF = async () => {
    if (!profile?.is_pro_subscriber) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setPaywallReason('feature');
      setPaywallVisible(true);
      return;
    }

    try {
      setExporting(true);
      await exportNutritionPDFReport(meals, goals);
    } catch {
      Alert.alert('Export Failed', 'Unable to generate PDF report.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportCSV = async () => {
    if (!profile?.is_pro_subscriber) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setPaywallReason('feature');
      setPaywallVisible(true);
      return;
    }

    try {
      setExporting(true);
      await exportNutritionCSVReport(meals);
    } catch {
      Alert.alert('Export Failed', 'Unable to generate CSV report.');
    } finally {
      setExporting(false);
    }
  };

  // Build local date keys & labels based on selected chartRange (7D, 14D, 30D)
  const days = getLastDays(chartRange);
  const dayKeySet = new Set(days.map((d) => d.key));

  // Filter meals strictly within the selected range window using local timezone date keys
  const rangeMeals = meals.filter((meal) => {
    if (!meal || !meal.timestamp) return false;
    const itemDate = new Date(meal.timestamp);
    const dateKey = `${itemDate.getFullYear()}-${String(itemDate.getMonth() + 1).padStart(2, '0')}-${String(itemDate.getDate()).padStart(2, '0')}`;
    return dayKeySet.has(dateKey);
  });

  // Calculate daily calorie totals for the selected range
  const dailyCalories: Record<string, number> = {};
  for (const meal of rangeMeals) {
    const itemDate = new Date(meal.timestamp);
    const dateKey = `${itemDate.getFullYear()}-${String(itemDate.getMonth() + 1).padStart(2, '0')}-${String(itemDate.getDate()).padStart(2, '0')}`;
    dailyCalories[dateKey] = (dailyCalories[dateKey] || 0) + (Number(meal.total_calories) || 0);
  }

  const barValues = days.map((d) => dailyCalories[d.key] || 0);
  const maxBar = Math.max(...barValues, goals.daily_calories || 2000, 1);

  // Streak from store profile
  const streak = profile?.streak_days ?? 0;

  // Range Metrics (Mathematically aligned)
  const totalRangeCalories = barValues.reduce((acc, v) => acc + v, 0);
  const totalRangeMeals = rangeMeals.length;
  const avgKcalPerMeal = totalRangeMeals > 0 ? Math.round(totalRangeCalories / totalRangeMeals) : 0;

  // Real calculated Weekly Calorie Bank
  const getWeeklyBankedCalories = useAppStore((state) => state.getWeeklyBankedCalories);
  const realBankedCalories = getWeeklyBankedCalories();

  // Active Logged Days in selected Range
  const rangeActiveDaysSet = new Set(
    rangeMeals.map((m) => {
      const d = new Date(m.timestamp);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    })
  );
  const rangeActiveDays = rangeActiveDaysSet.size || 1;

  // Macro Totals & Averages for the selected range
  const totalRangeProtein = rangeMeals.reduce((acc, m) => acc + (Number(m.total_protein_g) || 0), 0);
  const totalRangeCarbs = rangeMeals.reduce((acc, m) => acc + (Number(m.total_carbs_g) || 0), 0);
  const totalRangeFat = rangeMeals.reduce((acc, m) => acc + (Number(m.total_fat_g) || 0), 0);
  const mealsByDay = new Map<string, typeof rangeMeals>();
  for (const meal of rangeMeals) {
    const day = new Date(meal.timestamp);
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    const bucket = mealsByDay.get(key) || [];
    bucket.push(meal);
    mealsByDay.set(key, bucket);
  }
  let fiberDays = 0;
  let totalRangeFiber = 0;
  for (const dayMeals of mealsByDay.values()) {
    if (dayMeals.length === 0 || dayMeals.some((meal) => typeof meal.total_fiber_g !== 'number')) continue;
    fiberDays += 1;
    totalRangeFiber += dayMeals.reduce((acc, meal) => acc + Number(meal.total_fiber_g), 0);
  }

  const avgDailyProtein = rangeMeals.length > 0 ? Math.round(totalRangeProtein / rangeActiveDays) : 0;
  const avgDailyCarbs = rangeMeals.length > 0 ? Math.round(totalRangeCarbs / rangeActiveDays) : 0;
  const avgDailyFat = rangeMeals.length > 0 ? Math.round(totalRangeFat / rangeActiveDays) : 0;
  const avgDailyFiber = fiberDays > 0 ? Math.round(totalRangeFiber / fiberDays) : null;

  const totalMacroGrams = totalRangeProtein + totalRangeCarbs + totalRangeFat;
  const proteinPct = totalMacroGrams > 0 ? Math.round((totalRangeProtein / totalMacroGrams) * 100) : 0;
  const carbsPct = totalMacroGrams > 0 ? Math.round((totalRangeCarbs / totalMacroGrams) * 100) : 0;
  const fatPct = totalMacroGrams > 0 ? Math.max(0, 100 - proteinPct - carbsPct) : 0;

  // Weekly Calorie Pace (Active Logged Days Logic - prevents unlogged days skewing averages)
  const last7Days = getLastDays(7);
  const last7DaysSet = new Set(last7Days.map((d) => d.key));
  const last7DaysMeals = meals.filter((meal) => {
    if (!meal || !meal.timestamp) return false;
    const d = new Date(meal.timestamp);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return last7DaysSet.has(key);
  });

  const last7DaysLoggedDates = new Set<string>();
  let actual7DayConsumed = 0;
  for (const m of last7DaysMeals) {
    const d = new Date(m.timestamp);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    last7DaysLoggedDates.add(key);
    actual7DayConsumed += Number(m.total_calories) || 0;
  }
  const loggedDaysCount = last7DaysLoggedDates.size;
  const dailyTarget = goals.daily_calories || 2000;

  const targetForLoggedDays = dailyTarget * loggedDaysCount;
  const avgDailyConsumed = loggedDaysCount > 0 ? Math.round(actual7DayConsumed / loggedDaysCount) : 0;
  const avgDailyDelta = loggedDaysCount > 0 ? avgDailyConsumed - dailyTarget : 0;
  const totalDeltaVsTarget = Math.round(actual7DayConsumed - targetForLoggedDays);

  const isOnTrack =
    loggedDaysCount > 0 &&
    (goals.weight_goal === 'Build Muscle'
      ? avgDailyDelta >= -150
      : goals.weight_goal === 'Maintain'
      ? Math.abs(avgDailyDelta) <= 150
      : avgDailyDelta <= 100);

  const outlookBadgeText =
    loggedDaysCount === 0
      ? 'Need Data'
      : Math.abs(avgDailyDelta) <= 100
      ? 'On Target'
      : isOnTrack
      ? 'On Track'
      : avgDailyDelta > 0
      ? 'Above Target'
      : 'Under Target';

  const weekProtein = last7DaysMeals.reduce((acc, meal) => acc + (Number(meal.total_protein_g) || 0), 0);
  const avgWeekProtein = loggedDaysCount > 0 ? weekProtein / loggedDaysCount : 0;
  const proteinRatio = Math.min(1.5, avgWeekProtein / Math.max(1, goals.daily_protein_g || 140));
  const proteinPts = last7DaysMeals.length > 0 ? Math.round((proteinRatio / 1.5) * 40) : 0;
  const lowGlucoseMeals = last7DaysMeals.filter((meal) => meal.glucose_impact_score === 'LOW').length;
  const steadyShare = last7DaysMeals.length > 0 ? lowGlucoseMeals / last7DaysMeals.length : 0;
  const steadyPts = Math.round(steadyShare * 40);
  const avgOil = last7DaysMeals.length > 0
    ? last7DaysMeals.reduce((acc, meal) => acc + (Number(meal.estimated_oil_g) || 0), 0) / last7DaysMeals.length
    : 0;
  const oilPts = last7DaysMeals.length === 0 ? 0 : avgOil <= 12 ? 20 : avgOil <= 20 ? 12 : 5;
  const qualityScore = Math.min(100, Math.max(0, proteinPts + steadyPts + oilPts));
  const qualityBadge = qualityScore >= 85 ? 'Excellent' : qualityScore >= 70 ? 'Good' : 'Fair';

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <Text style={styles.screenTitle}>Insights & Trends</Text>
      <Text style={styles.screenSubtitle}>Your nutrition trends at a glance, plus weight progress and streak.</Text>

      {/* Unified Weekly Transformation Outlook Card */}
      <View style={styles.outlookCard}>
        <View style={styles.outlookHeader}>
          <View style={{ flex: 1, minWidth: 160, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Award size={18} color="#4F46E5" />
            <Text style={styles.outlookTitle}>Weekly Transformation Outlook</Text>
          </View>
          <View style={[styles.outlookBadge, isOnTrack ? styles.outlookBadgeGood : styles.outlookBadgeNeutral]}>
            <Text style={[styles.outlookBadgeText, isOnTrack ? styles.outlookBadgeTextGood : styles.outlookBadgeTextNeutral]}>
              {outlookBadgeText}
            </Text>
          </View>
        </View>

        {/* 2-Metric Health Row: Avg Daily Intake vs Target + Diet Quality */}
        <View style={styles.outlookMetricsRow}>
          {/* Metric 1: Avg Daily Intake vs Target */}
          <View style={styles.outlookMetricCol}>
            <Text style={styles.outlookMetricLabel}>Avg Daily Intake</Text>
            <Text style={styles.outlookMetricVal}>
              {loggedDaysCount === 0 ? '--' : `${avgDailyConsumed} kcal`}
            </Text>
            <Text style={styles.outlookMetricSub}>
              {loggedDaysCount === 0
                ? '0 days logged'
                : `Target: ${dailyTarget} kcal/day`}
            </Text>
          </View>

          <View style={styles.outlookDivider} />

          {/* Metric 2: Clinical Quality Score */}
          <View style={styles.outlookMetricCol}>
            <Text style={styles.outlookMetricLabel}>Diet Quality Score</Text>
            <Text style={[styles.outlookMetricVal, { color: qualityScore >= 70 && last7DaysMeals.length > 0 ? '#059669' : '#D97706' }]}>
              {last7DaysMeals.length > 0 ? `${qualityScore}/100` : '--/100'}
            </Text>
            <Text style={[styles.outlookMetricSub, { fontWeight: '800', color: qualityScore >= 70 && last7DaysMeals.length > 0 ? '#059669' : '#D97706' }]}>
              {last7DaysMeals.length > 0 ? qualityBadge : 'No meals'}
            </Text>
          </View>
        </View>

        {/* Narrative Summary */}
        <Text style={styles.outlookNarrative}>
          {loggedDaysCount === 0
            ? 'Log a meal to see this week’s calorie pace.'
            : totalDeltaVsTarget === 0
            ? `Across ${loggedDaysCount} logged ${loggedDaysCount === 1 ? 'day' : 'days'}, you matched your ${dailyTarget} kcal/day target.`
            : totalDeltaVsTarget < 0
            ? `Across ${loggedDaysCount} logged ${loggedDaysCount === 1 ? 'day' : 'days'}, you are ${Math.abs(totalDeltaVsTarget)} kcal under your target (${Math.abs(avgDailyDelta)} kcal/day below).`
            : `Across ${loggedDaysCount} logged ${loggedDaysCount === 1 ? 'day' : 'days'}, you are ${totalDeltaVsTarget} kcal over your target (+${avgDailyDelta} kcal/day).`}
        </Text>

        {realBankedCalories > 0 && (
          <View style={styles.deficitBankRow}>
            <View style={styles.bankPillUnified}>
              <Text style={styles.bankPillUnifiedText}>
                +{realBankedCalories} kcal unused from the last 6 days
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Streak + Total Banner */}
      <View style={styles.bannerRow}>
        <View style={[styles.bannerCard, { backgroundColor: '#FFF7ED', borderColor: '#FED7AA' }]}>
          <Flame size={22} color="#F97316" />
          <Text style={[styles.bannerNum, { color: '#F97316' }]}>{streak}</Text>
          <Text style={styles.bannerLabel}>Day Streak</Text>
        </View>
        <View style={[styles.bannerCard, { backgroundColor: '#EEF2FF', borderColor: '#C7D2FE' }]}>
          <Zap size={22} color="#4F46E5" />
          <Text style={[styles.bannerNum, { color: '#4F46E5' }]}>{totalRangeMeals}</Text>
          <Text style={styles.bannerLabel}>{chartRange}D Meals</Text>
        </View>
        <View style={[styles.bannerCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
          <TrendingUp size={22} color="#10B981" />
          <Text style={[styles.bannerNum, { color: '#10B981' }]}>{avgKcalPerMeal}</Text>
          <Text style={styles.bannerLabel}>Avg kcal/Meal</Text>
        </View>
      </View>

      {/* Dynamic Calorie Intake Bar Chart Card */}
      <View style={styles.card}>
        <View style={styles.chartHeader}>
          <View style={{ flex: 1, minWidth: 140, marginRight: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <BarChart2 size={18} color="#4F46E5" />
              <Text style={styles.cardTitle}>Calorie Intake Chart</Text>
            </View>
            <Text style={styles.cardSubtitle}>Target: {goals.daily_calories} kcal/day</Text>
          </View>

          {/* Time Range Selector (7D | 14D | 30D) */}
          <View style={styles.rangePillRow}>
            {([7, 14, 30] as const).map((r) => (
              <TouchableOpacity
                key={r}
                style={[
                  styles.rangeBtn,
                  chartRange === r && styles.rangeBtnActive,
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setChartRange(r);
                }}
              >
                <Text style={[styles.rangeBtnText, chartRange === r && styles.rangeBtnTextActive]}>{r}D</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Scrollable Bar Chart for 14D & 30D */}
        <ScrollView horizontal={chartRange > 7} showsHorizontalScrollIndicator={false}>
          <View style={[styles.barChart, chartRange > 7 && { minWidth: chartRange * 36 }]}>
            {barValues.map((val, i) => {
              const barH = Math.max(4, (val / maxBar) * 120);
              const isOver = val > goals.daily_calories;
              const isToday = days[i].label === 'Today';
              const barColor = val === 0 ? '#E2E8F0' : isOver ? '#EF4444' : '#4F46E5';
              return (
                <View key={days[i].key} style={styles.barCol}>
                  <Text style={styles.barValLabel} numberOfLines={1}>
                    {val > 0 ? (val >= 1000 ? `${(val / 1000).toFixed(1)}k` : String(val)) : ''}
                  </Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.bar,
                        {
                          height: barH,
                          backgroundColor: barColor,
                          opacity: isToday ? 1 : 0.85,
                          borderWidth: isToday ? 2 : 0,
                          borderColor: '#4F46E5',
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.barDayLabel, isToday && { color: '#4F46E5', fontWeight: '900' }]}>
                    {days[i].label}
                  </Text>
                </View>
              );
            })}
          </View>
        </ScrollView>

        {/* Legend */}
        <View style={styles.legendRow}>
          <View style={styles.legendDot} />
          <Text style={styles.legendText}>At or under target</Text>
          <View style={[styles.legendDot, { backgroundColor: '#EF4444', marginLeft: 14 }]} />
          <Text style={styles.legendText}>Over target</Text>
        </View>
      </View>

      {/* Weight Progress SVG Trend Chart */}
      <WeightTrendChart />

      {/* Average Macro Distribution Card */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <ChartPie size={20} color="#4F46E5" />
          <Text style={styles.cardTitle}>Average macros ({chartRange} days)</Text>
        </View>
        <Text style={styles.cardSubtitle}>Grams are the average on days you logged. The percent is that group's share of protein, carbs, and fat. Fiber is not in that split.</Text>

        {rangeMeals.length === 0 ? (
          <Text style={styles.emptyCardText}>No meals logged in this {chartRange}-day window.</Text>
        ) : (
          <>
            {/* Visual 3-Segment Progress Bar */}
            {totalMacroGrams > 0 ? (
              <View style={styles.macroSplitBar}>
                <View style={[styles.macroSplitSegment, { flex: totalRangeProtein, backgroundColor: '#10B981', borderTopLeftRadius: 6, borderBottomLeftRadius: 6 }]} />
                <View style={[styles.macroSplitSegment, { flex: totalRangeCarbs, backgroundColor: '#F59E0B' }]} />
                <View style={[styles.macroSplitSegment, { flex: totalRangeFat, backgroundColor: '#8B5CF6', borderTopRightRadius: 6, borderBottomRightRadius: 6 }]} />
              </View>
            ) : null}

            {/* 3 Macro Summary Boxes */}
            <View style={styles.macroBoxesRow}>
              <View style={[styles.macroBox, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <View style={[styles.dot, { backgroundColor: '#10B981' }]} />
                  <Text style={[styles.macroBoxTitle, { color: '#047857' }]}>Protein</Text>
                </View>
                <Text style={styles.macroBoxVal}>{avgDailyProtein}g <Text style={styles.macroBoxUnit}>/logged day</Text></Text>
                <Text style={styles.macroBoxSub}>{proteinPct}% • Goal {goals.daily_protein_g}g</Text>
              </View>

              <View style={[styles.macroBox, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <View style={[styles.dot, { backgroundColor: '#F59E0B' }]} />
                  <Text style={[styles.macroBoxTitle, { color: '#B45309' }]}>Carbs</Text>
                </View>
                <Text style={styles.macroBoxVal}>{avgDailyCarbs}g <Text style={styles.macroBoxUnit}>/logged day</Text></Text>
                <Text style={styles.macroBoxSub}>{carbsPct}% • Goal {goals.daily_carbs_g}g</Text>
              </View>

              <View style={[styles.macroBox, { backgroundColor: '#F5F3FF', borderColor: '#DDD6FE' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <View style={[styles.dot, { backgroundColor: '#8B5CF6' }]} />
                  <Text style={[styles.macroBoxTitle, { color: '#6D28D9' }]}>Fat</Text>
                </View>
                <Text style={styles.macroBoxVal}>{avgDailyFat}g <Text style={styles.macroBoxUnit}>/logged day</Text></Text>
                <Text style={styles.macroBoxSub}>{fatPct}% • Goal {goals.daily_fat_g}g</Text>
              </View>

              {avgDailyFiber !== null ? (
                <View style={[styles.macroBox, { backgroundColor: '#F0FDFA', borderColor: '#99F6E4' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <View style={[styles.dot, { backgroundColor: '#0F766E' }]} />
                    <Text style={[styles.macroBoxTitle, { color: '#0F766E' }]}>Fiber</Text>
                  </View>
                  <Text style={styles.macroBoxVal}>{avgDailyFiber}g <Text style={styles.macroBoxUnit}>/day</Text></Text>
                  <Text style={styles.macroBoxSub}>Days where every meal has fiber</Text>
                </View>
              ) : null}
            </View>
          </>
        )}
      </View>

      {/* Export Card */}
      <View style={styles.exportCard}>
        <View style={styles.exportHeader}>
          <FileText size={24} color="#4F46E5" />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.exportTitle}>Export Health Report</Text>
            <Text style={styles.exportDesc}>PDF and CSV need the 7-day trial or a paid plan. Both open the share sheet.</Text>
          </View>
        </View>
        <View style={styles.exportBtnRow}>
          <TouchableOpacity style={styles.pdfBtn} onPress={handleExportPDF} disabled={exporting} activeOpacity={0.85}>
            {profile?.is_pro_subscriber ? (
              <Download size={16} color="#FFF" style={{ marginRight: 6 }} />
            ) : (
              <Lock size={15} color="#FFF" style={{ marginRight: 6 }} />
            )}
            <Text style={styles.pdfBtnText} numberOfLines={2}>
              {profile?.is_pro_subscriber ? 'Export PDF' : pricingConfig.pdf_export_lock_notice || 'Export PDF (Pro)'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.csvBtn} onPress={handleExportCSV} disabled={exporting} activeOpacity={0.85}>
            {!profile?.is_pro_subscriber ? <Lock size={14} color="#4F46E5" style={{ marginRight: 6 }} /> : null}
            <Text style={styles.csvBtnText} numberOfLines={2}>
              {profile?.is_pro_subscriber ? 'Export CSV' : pricingConfig.csv_export_lock_notice || 'Export CSV (Pro)'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <PaywallModal visible={paywallVisible} reason={paywallReason} onClose={() => setPaywallVisible(false)} />
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  contentContainer: { padding: 20, paddingTop: 12, paddingBottom: 140 },
  screenTitle: { fontSize: 26, fontWeight: '900', color: '#0F172A' },
  screenSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 16,
  },
  outlookCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  outlookHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  outlookTitle: {
    flex: 1,
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  outlookBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  outlookBadgeGood: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  outlookBadgeNeutral: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  outlookBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  outlookBadgeTextGood: {
    color: '#047857',
  },
  outlookBadgeTextNeutral: {
    color: '#64748B',
  },
  outlookMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  outlookMetricCol: {
    flex: 1,
    alignItems: 'center',
  },
  outlookMetricLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 2,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  outlookMetricVal: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
  },
  outlookMetricSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '700',
    textAlign: 'center',
  },
  outlookDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#CBD5E1',
    marginHorizontal: 8,
  },
  outlookNarrative: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    lineHeight: 18,
  },
  deficitPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  deficitPillPos: {
    backgroundColor: '#EEF2FF',
    borderColor: '#A5B4FC',
  },
  deficitPillNeg: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  deficitPillNeutral: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  deficitPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  deficitPillTextPos: {
    color: '#4F46E5',
  },
  deficitPillTextNeg: {
    color: '#DC2626',
  },
  deficitDesc: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginTop: 8,
    lineHeight: 18,
  },
  deficitBankRow: {
    marginTop: 10,
    flexDirection: 'row',
  },
  bankPillUnified: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  bankPillUnifiedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#065F46',
  },

  bannerRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  bannerCard: {
    flex: 1, borderRadius: 16, borderWidth: 1.5,
    alignItems: 'center', paddingVertical: 14, gap: 4,
  },
  bannerNum: { fontSize: 22, fontWeight: '900' },
  bannerLabel: { fontSize: 11, fontWeight: '600', color: '#64748B', textAlign: 'center' },

  card: {
    backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20,
    marginBottom: 16, borderWidth: 1.5, borderColor: '#CBD5E1',
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', flexShrink: 1 },
  cardSubtitle: { fontSize: 12, color: '#94A3B8' },

  rangePillRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    gap: 3,
  },
  rangeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  rangeBtnActive: {
    backgroundColor: '#4F46E5',
  },
  rangeBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
  },
  rangeBtnTextActive: {
    color: '#FFFFFF',
  },

  barChart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 160 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  barValLabel: { fontSize: 8, fontWeight: '800', color: '#64748B', marginBottom: 3, textAlign: 'center', width: '100%' },
  barTrack: { width: '100%', alignItems: 'center', justifyContent: 'flex-end', height: 120 },
  bar: { width: '80%', borderRadius: 6, minHeight: 4 },
  barDayLabel: { fontSize: 10, fontWeight: '700', color: '#94A3B8', marginTop: 6 },

  legendRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  legendDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#4F46E5' },
  legendText: { fontSize: 11, color: '#64748B', marginLeft: 5 },

  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 8 },
  scoreNumber: { fontSize: 32, fontWeight: '900', color: '#0F172A' },
  scoreBadge: {
    fontSize: 12, fontWeight: '800', color: '#D97706',
    backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
  },
  scoreDesc: { fontSize: 13, color: '#64748B', lineHeight: 18 },

  emptyCardText: { fontSize: 13, color: '#64748B', fontStyle: 'italic', marginVertical: 8 },

  macroSplitBar: {
    flexDirection: 'row',
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 14,
    backgroundColor: '#E2E8F0',
  },
  macroSplitSegment: {
    height: '100%',
  },
  macroBoxesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  macroBox: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 10,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  macroBoxTitle: {
    fontSize: 11,
    fontWeight: '800',
  },
  macroBoxVal: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 4,
  },
  macroBoxUnit: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
  },
  macroBoxSub: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    marginTop: 2,
  },

  exportCard: {
    backgroundColor: '#EEF2FF', borderRadius: 20, padding: 20,
    marginBottom: 20, borderWidth: 1, borderColor: '#C7D2FE',
  },
  exportHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  exportTitle: { fontSize: 16, fontWeight: '800', color: '#3730A3' },
  exportDesc: { fontSize: 12, color: '#4338CA', marginTop: 2, lineHeight: 16 },
  exportBtnRow: { flexDirection: 'row', gap: 10 },
  pdfBtn: {
    flex: 1, backgroundColor: '#4F46E5', paddingVertical: 14, paddingHorizontal: 10,
    borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row',
  },
  pdfBtnText: { flexShrink: 1, fontSize: 13, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  csvBtn: {
    flex: 1, backgroundColor: '#FFFFFF', paddingVertical: 14, paddingHorizontal: 10,
    borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#C7D2FE',
  },
  csvBtnText: { flexShrink: 1, fontSize: 13, fontWeight: '800', color: '#4F46E5', textAlign: 'center' },
});
