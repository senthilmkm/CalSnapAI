import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Platform,
  KeyboardAvoidingView,
  Keyboard,
  Image,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useAppStore } from '../services/storage';
import { macroGramsForCalories } from '../services/goalMath';

interface OnboardingModalProps {
  visible: boolean;
  showFreeLogNotice?: boolean;
  onClose: (completed?: boolean, isFirstTime?: boolean) => void;
  fullFlow?: boolean;
  embedded?: boolean;
  onGoalReady?: (goal: {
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
  onBackToIntro?: () => void;
}

type Step = 1 | 2 | 3 | 4 | 5 | 6;
type Sex = 'Male' | 'Female';
type WeightGoal = 'Lose Weight' | 'Maintain' | 'Build Muscle';
type Activity = 'Sedentary' | 'Light' | 'Moderate' | 'Very Active';

const GOAL_SAMPLE: Record<WeightGoal, number> = {
  'Lose Weight': require('../assets/onboarding/goal-sample-lose.jpg'),
  'Build Muscle': require('../assets/onboarding/goal-sample-build.jpg'),
  Maintain: require('../assets/onboarding/goal-sample-maintain.jpg'),
};

export function OnboardingModal({
  visible,
  onClose,
  fullFlow = false,
  embedded = false,
  onGoalReady,
  onBackToIntro,
}: OnboardingModalProps) {
  const completeOnboarding = useAppStore((state) => state.completeOnboarding);
  const skipOnboarding = useAppStore((state) => state.skipOnboarding);
  const updateGoals = useAppStore((state) => state.updateGoals);
  const setProfile = useAppStore((state) => state.setProfile);
  const goals = useAppStore((state) => state.goals);
  const profile = useAppStore((state) => state.profile);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const frameWidth = Math.min(width, 560);
  const sampleHeight = Math.round(Math.min(240, Math.max(132, height * 0.22)));

  const editingSavedGoal = profile.has_completed_onboarding && !fullFlow;
  const flow: Step[] = editingSavedGoal ? [1, 5] : [1, 2, 3, 4, 5, 6];
  const [step, setStep] = useState<Step>(1);
  const [sex, setSex] = useState<Sex | null>(editingSavedGoal ? 'Male' : null);
  const [age, setAge] = useState(editingSavedGoal ? '28' : '');
  const [heightFeet, setHeightFeet] = useState(editingSavedGoal ? '5' : '');
  const [heightInches, setHeightInches] = useState(editingSavedGoal ? '10' : '');
  const [weightUnit, setWeightUnit] = useState<'lbs' | 'kg'>(goals.weight_unit || 'lbs');
  const [heightUnit, setHeightUnit] = useState<'ft' | 'cm'>((goals.weight_unit || 'lbs') === 'kg' ? 'cm' : 'ft');
  const [heightCmInput, setHeightCmInput] = useState(editingSavedGoal ? '178' : '');
  const [currentWeightInput, setCurrentWeightInput] = useState(editingSavedGoal ? '165' : '');
  const [targetWeightInput, setTargetWeightInput] = useState(editingSavedGoal ? '150' : '');
  const [weightGoal, setWeightGoal] = useState<WeightGoal | null>(editingSavedGoal ? goals.weight_goal || 'Lose Weight' : null);
  const [activity, setActivity] = useState<Activity | null>(editingSavedGoal ? 'Light' : null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSelectWeightUnit = (nextUnit: 'lbs' | 'kg') => {
    if (nextUnit === weightUnit) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const convert = (raw: string) => {
      const val = parseFloat(raw);
      if (!Number.isFinite(val) || val <= 0) return raw;
      return nextUnit === 'kg'
        ? String(Math.round((val / 2.20462) * 10) / 10)
        : String(Math.round(val * 2.20462));
    };
    setCurrentWeightInput((prev) => convert(prev));
    setTargetWeightInput((prev) => convert(prev));
    setWeightUnit(nextUnit);
    setValidationError(null);
  };

  const handleSelectHeightUnit = (nextUnit: 'ft' | 'cm') => {
    if (nextUnit === heightUnit) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (nextUnit === 'cm') {
      const ft = parseInt(heightFeet, 10);
      const inc = parseInt(heightInches, 10) || 0;
      if (Number.isFinite(ft) && ft >= 3 && ft <= 7) {
        setHeightCmInput(String(Math.round((ft * 12 + inc) * 2.54)));
      }
    } else {
      const cm = parseFloat(heightCmInput);
      if (Number.isFinite(cm) && cm >= 90 && cm <= 245) {
        const totalIn = Math.round(cm / 2.54);
        setHeightFeet(String(Math.floor(totalIn / 12)));
        setHeightInches(String(totalIn % 12));
      }
    }
    setHeightUnit(nextUnit);
    setValidationError(null);
  };

  const weightForUnit = (kg: number | undefined, unit: 'lbs' | 'kg', fallbackKg: number) => {
    const value = kg && kg > 0 ? kg : fallbackKg;
    return unit === 'kg' ? String(Math.round(value * 10) / 10) : String(Math.round(value * 2.20462));
  };

  useEffect(() => {
    if (!visible) return;
    const unit = goals.weight_unit || 'lbs';
    setStep(1);
    setValidationError(null);
    setWeightUnit(unit);
    setHeightUnit(unit === 'kg' ? 'cm' : 'ft');
    if (!profile.has_completed_onboarding) {
      setWeightGoal(null);
      setSex(null);
      setAge('');
      setHeightFeet('');
      setHeightInches('');
      setHeightCmInput('');
      setCurrentWeightInput('');
      setTargetWeightInput('');
      setActivity(null);
      return;
    }
    setWeightGoal(goals.weight_goal || 'Lose Weight');
    setCurrentWeightInput(weightForUnit(profile.current_weight_kg, unit, unit === 'kg' ? 75 : 165 / 2.20462));
    const targetKg = goals.target_weight_lbs > 0 ? goals.target_weight_lbs / 2.20462 : unit === 'kg' ? 68 : 150 / 2.20462;
    setTargetWeightInput(weightForUnit(targetKg, unit, targetKg));
  }, [visible]);

  const computeRoadmap = () => {
    const ageVal = Math.max(13, Math.min(100, parseInt(age, 10) || 28));
    const ftVal = Math.max(3, Math.min(7, parseInt(heightFeet, 10) || 5));
    const inVal = Math.max(0, Math.min(11, parseInt(heightInches, 10) || 10));
    const currWtVal = Math.max(30, parseFloat(currentWeightInput) || (weightUnit === 'kg' ? 75 : 165));
    const targWtVal = weightGoal === 'Maintain'
      ? currWtVal
      : Math.max(30, parseFloat(targetWeightInput) || (weightUnit === 'kg' ? 68 : 150));
    const heightCm = heightUnit === 'cm'
      ? Math.max(90, Math.min(245, parseFloat(heightCmInput) || 170))
      : (ftVal * 12 + inVal) * 2.54;
    const currentKg = weightUnit === 'kg' ? currWtVal : currWtVal / 2.20462;
    const currentLbs = weightUnit === 'lbs' ? currWtVal : currWtVal * 2.20462;
    const targetLbs = weightUnit === 'lbs' ? targWtVal : targWtVal * 2.20462;
    let bmr = 10 * currentKg + 6.25 * heightCm - 5 * ageVal;
    bmr = sex === 'Female' ? bmr - 161 : bmr + 5;
    const activityMultiplier = activity === 'Sedentary' ? 1.2 : activity === 'Moderate' ? 1.55 : activity === 'Very Active' ? 1.725 : activity === 'Light' ? 1.375 : 1.375;
    const tdee = bmr * activityMultiplier;
    let targetCalories = tdee;
    if (weightGoal === 'Lose Weight') targetCalories = tdee * 0.8;
    if (weightGoal === 'Build Muscle') targetCalories = tdee * 1.15;
    targetCalories = Math.max(1200, Math.round(targetCalories));
    const effectiveDeficit = Math.max(0, Math.round(tdee - targetCalories));
    let daysToGoal = 0;
    let projectedDateStr = '';
    if (weightGoal === 'Lose Weight' && currentLbs > targetLbs) {
      daysToGoal = Math.ceil(((currentLbs - targetLbs) * 3500) / Math.max(250, effectiveDeficit));
    } else if (weightGoal === 'Build Muscle' && targetLbs > currentLbs) {
      daysToGoal = Math.max(2, Math.round((targetLbs - currentLbs) / 0.5)) * 7;
    }
    if (daysToGoal > 0) {
      projectedDateStr = new Date(Date.now() + daysToGoal * 86400000).toISOString().split('T')[0];
    }
    return {
      currentKg,
      targetLbs: Math.round(targetLbs * 10) / 10,
      targetCalories,
      ...macroGramsForCalories(targetCalories),
      projectedDateStr,
    };
  };

  const saveConfirmed = (throughStep: number) => {
    if (throughStep >= 1 && weightGoal) updateGoals({ weight_goal: weightGoal });
    if (throughStep >= 5 && weightsAreValid()) {
      const roadmap = computeRoadmap();
      updateGoals({ weight_unit: weightUnit, target_weight_lbs: roadmap.targetLbs });
      setProfile({ current_weight_kg: roadmap.currentKg });
    }
  };

  const weightsAreValid = () => {
    const minWt = weightUnit === 'kg' ? 30 : 65;
    const maxWt = weightUnit === 'kg' ? 320 : 700;
    const curr = parseFloat(currentWeightInput);
    if (!curr || isNaN(curr) || curr < minWt || curr > maxWt) return false;
    if (weightGoal === 'Maintain') return true;
    const targ = parseFloat(targetWeightInput);
    if (!targ || isNaN(targ) || targ < minWt || targ > maxWt) return false;
    if (weightGoal === 'Lose Weight' && curr <= targ) return false;
    if (weightGoal === 'Build Muscle' && curr >= targ) return false;
    return true;
  };

  const validateStep = () => {
    if (step === 1 && !weightGoal) return 'Choose a goal.';
    if (step === 2 && !sex) return 'Choose one.';
    if (step === 3) {
      const ageVal = parseInt(age, 10);
      if (!ageVal || ageVal < 13 || ageVal > 100) return 'Enter an age from 13 to 100.';
    }
    if (step === 4) {
      if (heightUnit === 'cm') {
        const cm = parseFloat(heightCmInput);
        if (!cm || isNaN(cm) || cm < 90 || cm > 245) {
          return 'Enter a height from 90 to 245 cm.';
        }
      } else {
        const feet = parseInt(heightFeet, 10);
        const inches = parseInt(heightInches, 10);
        if (isNaN(feet) || feet < 3 || feet > 7 || isNaN(inches) || inches < 0 || inches > 11) {
          return 'Enter a height from 3 ft 0 in to 7 ft 11 in.';
        }
      }
    }
    if (step === 5) {
      const minWt = weightUnit === 'kg' ? 30 : 65;
      const maxWt = weightUnit === 'kg' ? 320 : 700;
      const curr = parseFloat(currentWeightInput);
      if (!curr || isNaN(curr) || curr < minWt || curr > maxWt) return 'Enter a realistic current weight.';
      if (weightGoal !== 'Maintain') {
        const targ = parseFloat(targetWeightInput);
        if (!targ || isNaN(targ) || targ < minWt || targ > maxWt) return 'Enter a realistic goal weight.';
        if (weightGoal === 'Lose Weight' && curr <= targ) return 'For weight loss, the goal should be lower than your current weight.';
        if (weightGoal === 'Build Muscle' && curr >= targ) return 'For building muscle, the goal should be higher than your current weight.';
      }
    }
    if (step === 6 && !activity) return 'Choose an activity level.';
    return null;
  };

  const handleContinue = () => {
    Keyboard.dismiss();
    const error = validateStep();
    if (error) {
      setValidationError(error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setValidationError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const flowIndex = Math.max(0, flow.indexOf(step));
    if (flowIndex < flow.length - 1) {
      setStep(flow[flowIndex + 1]);
      return;
    }
    if (!weightGoal) return;
    if (fullFlow) {
      if (!sex || !activity) return;
      const roadmap = computeRoadmap();
      onGoalReady?.({
        current_weight_kg: roadmap.currentKg,
        target_weight_lbs: roadmap.targetLbs,
        weight_goal: weightGoal,
        cultural_preset: goals.cultural_preset || 'Standard',
        weight_unit: weightUnit,
        daily_calories: roadmap.targetCalories,
        daily_protein_g: roadmap.proteinG,
        daily_carbs_g: roadmap.carbsG,
        daily_fat_g: roadmap.fatG,
        target_date: roadmap.projectedDateStr,
      });
      return;
    }
    if (!profile.has_completed_onboarding && (!sex || !activity)) return;
    if (profile.has_completed_onboarding) {
      const curr = parseFloat(currentWeightInput);
      const targ = weightGoal === 'Maintain' ? curr : parseFloat(targetWeightInput);
      const currentKg = Number.isFinite(curr) && curr > 0
        ? weightUnit === 'kg' ? curr : curr / 2.20462
        : profile.current_weight_kg;
      const targetLbs = Number.isFinite(targ) && targ > 0
        ? weightUnit === 'lbs' ? targ : targ * 2.20462
        : goals.target_weight_lbs;
      completeOnboarding({
        current_weight_kg: currentKg || profile.current_weight_kg || 0,
        target_weight_lbs: Math.round((targetLbs || goals.target_weight_lbs) * 10) / 10,
        weight_goal: weightGoal,
        cultural_preset: goals.cultural_preset || 'Standard',
        weight_unit: weightUnit,
        daily_calories: goals.daily_calories,
        daily_protein_g: goals.daily_protein_g,
        daily_carbs_g: goals.daily_carbs_g,
        daily_fat_g: goals.daily_fat_g,
        target_date: goals.target_date || '',
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose(true, false);
      return;
    }
    const roadmap = computeRoadmap();
    completeOnboarding({
      current_weight_kg: roadmap.currentKg,
      target_weight_lbs: roadmap.targetLbs,
      weight_goal: weightGoal,
      cultural_preset: goals.cultural_preset || 'Standard',
      weight_unit: weightUnit,
      daily_calories: roadmap.targetCalories,
      daily_protein_g: roadmap.proteinG,
      daily_carbs_g: roadmap.carbsG,
      daily_fat_g: roadmap.fatG,
      target_date: roadmap.projectedDateStr,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose(true, !profile.has_completed_onboarding);
  };

  const handleSkip = () => {
    Keyboard.dismiss();
    saveConfirmed(step - 1);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    skipOnboarding();
    onClose(false, false);
  };

  const titles: Record<Step, string> = {
    1: 'What is your goal?',
    2: 'What is your sex?',
    3: 'How old are you?',
    4: 'How tall are you?',
    5: 'What is your weight?',
    6: 'How active are you?',
  };

  const leaveQuestion = () => {
    if (flow.indexOf(step) <= 0) {
      if (fullFlow) onBackToIntro?.();
      else handleSkip();
      return;
    }
    setValidationError(null);
    setStep(flow[Math.max(0, flow.indexOf(step) - 1)]);
  };

  const body = (
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.column, { width: frameWidth }]}>
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          {flow.indexOf(step) > 0 || fullFlow ? (
            <TouchableOpacity
              onPress={leaveQuestion}
              style={styles.iconBtn}
              accessibilityLabel="Back"
            >
              <ChevronLeft size={22} color="#0F172A" />
            </TouchableOpacity>
          ) : (
            <View style={styles.iconBtn} />
          )}
          <View style={styles.dots}>
            {flow.map((flowStep, index) => (
              <View key={flowStep} style={[styles.dot, flow.indexOf(step) >= index && styles.dotOn]} />
            ))}
          </View>
          {fullFlow ? (
            <View style={styles.iconBtn} />
          ) : (
            <TouchableOpacity onPress={handleSkip} style={styles.skipBtn} accessibilityLabel="Skip">
              <Text style={styles.skipText}>Skip</Text>
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>{titles[step]}</Text>
          {editingSavedGoal ? (
            <Text style={styles.editNote}>Your daily calorie target stays as it is.</Text>
          ) : null}
          {fullFlow && step === 1 ? (
            <Text style={styles.editNote}>These answers set your daily calorie target.</Text>
          ) : null}

          {step === 1 && weightGoal ? (
            <View style={styles.sampleWrap}>
              <Image
                source={GOAL_SAMPLE[weightGoal]}
                style={{ width: '100%', height: sampleHeight, borderRadius: 16 }}
                resizeMode="cover"
                accessibilityLabel="Sample"
              />
              <Text style={styles.sampleLabel}>Sample</Text>
            </View>
          ) : null}

          {step === 1 && (
            <View style={styles.choiceList}>
              {(['Lose Weight', 'Maintain', 'Build Muscle'] as WeightGoal[]).map((goal) => (
                <TouchableOpacity key={goal} style={[styles.choice, weightGoal === goal && styles.choiceOn]} onPress={() => setWeightGoal(goal)}>
                  <Text style={[styles.choiceText, weightGoal === goal && styles.choiceTextOn]}>{goal}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {step === 2 && (
            <View style={styles.choiceList}>
              {(['Male', 'Female'] as Sex[]).map((option) => (
                <TouchableOpacity key={option} style={[styles.choice, sex === option && styles.choiceOn]} onPress={() => setSex(option)}>
                  <Text style={[styles.choiceText, sex === option && styles.choiceTextOn]}>{option}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {step === 3 && (
            <TextInput
              style={styles.input}
              value={age}
              onChangeText={(value) => {
                setAge(value);
                setValidationError(null);
              }}
              keyboardType="number-pad"
              maxLength={3}
            />
          )}

          {step === 4 && (
            <View>
              <View style={styles.unitToggleRow}>
                {(['ft', 'cm'] as const).map((u) => (
                  <TouchableOpacity
                    key={u}
                    style={[styles.unitToggleBtn, heightUnit === u && styles.unitToggleBtnOn]}
                    onPress={() => handleSelectHeightUnit(u)}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.unitToggleText, heightUnit === u && styles.unitToggleTextOn]}>
                      {u === 'ft' ? 'ft / in' : 'cm'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {heightUnit === 'cm' ? (
                <View style={styles.heightRow}>
                  <TextInput
                    style={styles.input}
                    value={heightCmInput}
                    onChangeText={(value) => {
                      setHeightCmInput(value);
                      setValidationError(null);
                    }}
                    placeholder="170"
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    maxLength={3}
                  />
                  <Text style={styles.unit}>cm</Text>
                </View>
              ) : (
                <View style={styles.heightRow}>
                  <TextInput
                    style={styles.input}
                    value={heightFeet}
                    onChangeText={(value) => {
                      setHeightFeet(value);
                      setValidationError(null);
                    }}
                    placeholder="5"
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    maxLength={1}
                  />
                  <Text style={styles.unit}>ft</Text>
                  <TextInput
                    style={styles.input}
                    value={heightInches}
                    onChangeText={(value) => {
                      setHeightInches(value);
                      setValidationError(null);
                    }}
                    placeholder="10"
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    maxLength={2}
                  />
                  <Text style={styles.unit}>in</Text>
                </View>
              )}
            </View>
          )}

          {step === 5 && (
            <View>
              <View style={styles.unitToggleRow}>
                {(['lbs', 'kg'] as const).map((u) => (
                  <TouchableOpacity
                    key={u}
                    style={[styles.unitToggleBtn, weightUnit === u && styles.unitToggleBtnOn]}
                    onPress={() => handleSelectWeightUnit(u)}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.unitToggleText, weightUnit === u && styles.unitToggleTextOn]}>
                      {u === 'lbs' ? 'Pounds (lbs)' : 'Kilograms (kg)'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.label}>Current ({weightUnit})</Text>
              <TextInput
                style={styles.input}
                value={currentWeightInput}
                onChangeText={(value) => {
                  setCurrentWeightInput(value);
                  setValidationError(null);
                }}
                placeholder={weightUnit === 'kg' ? '70' : '165'}
                placeholderTextColor="#94A3B8"
                keyboardType="decimal-pad"
                maxLength={5}
              />
              {weightGoal !== 'Maintain' ? (
                <>
                  <Text style={styles.label}>Goal ({weightUnit})</Text>
                  <TextInput
                    style={styles.input}
                    value={targetWeightInput}
                    onChangeText={(value) => {
                      setTargetWeightInput(value);
                      setValidationError(null);
                    }}
                    placeholder={weightUnit === 'kg' ? '65' : '150'}
                    placeholderTextColor="#94A3B8"
                    keyboardType="decimal-pad"
                    maxLength={5}
                  />
                </>
              ) : null}
            </View>
          )}

          {step === 6 && (
            <View style={styles.choiceList}>
              {[
                { key: 'Sedentary' as Activity, label: 'Sedentary', detail: 'Desk work, little exercise' },
                { key: 'Light' as Activity, label: 'Light', detail: 'Walking or 1–3 workouts a week' },
                { key: 'Moderate' as Activity, label: 'Moderate', detail: '3–5 workouts a week' },
                { key: 'Very Active' as Activity, label: 'Very active', detail: 'Hard training most days' },
              ].map((option) => (
                <TouchableOpacity key={option.key} style={[styles.choice, activity === option.key && styles.choiceOn]} onPress={() => setActivity(option.key)}>
                  <Text style={[styles.choiceText, activity === option.key && styles.choiceTextOn]}>{option.label}</Text>
                  <Text style={styles.choiceDetail}>{option.detail}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {validationError ? <Text style={styles.error}>{validationError}</Text> : null}
        </ScrollView>

        <TouchableOpacity
          style={[styles.continueBtn, { marginBottom: Math.max(insets.bottom, 12) }, validateStep() !== null && styles.continueBtnOff]}
          onPress={handleContinue}
          activeOpacity={0.85}
        >
          <Text style={styles.continueText}>{flow.indexOf(step) === flow.length - 1 ? 'Done' : 'Continue'}</Text>
          <ChevronRight size={18} color="#FFFFFF" />
        </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
  );

  if (embedded) {
    if (!visible) return null;
    return <View style={{ flex: 1 }}>{body}</View>;
  }

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={leaveQuestion}>
      {body}
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  column: {
    flex: 1,
    maxWidth: 560,
  },
  sampleWrap: {
    marginBottom: 16,
  },
  sampleLabel: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '400',
    color: '#64748B',
  },
  editNote: {
    marginTop: -8,
    marginBottom: 16,
    fontSize: 14,
    color: '#64748B',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 18,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E2E8F0',
  },
  dotOn: {
    backgroundColor: '#4F46E5',
  },
  unitToggleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  unitToggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  unitToggleBtnOn: {
    borderColor: '#4F46E5',
    backgroundColor: '#EEF2FF',
  },
  unitToggleText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  unitToggleTextOn: {
    color: '#4F46E5',
  },
  skipBtn: {
    minWidth: 44,
    alignItems: 'flex-end',
    paddingVertical: 8,
  },
  skipText: {
    fontSize: 16,
    fontWeight: '400',
    color: '#64748B',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 24,
  },
  choiceList: {
    gap: 10,
  },
  choice: {
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
  },
  choiceOn: {
    borderColor: '#4F46E5',
    backgroundColor: '#EEF2FF',
  },
  choiceText: {
    fontSize: 17,
    fontWeight: '600',
    color: '#0F172A',
  },
  choiceTextOn: {
    color: '#4F46E5',
  },
  choiceDetail: {
    fontSize: 14,
    fontWeight: '400',
    color: '#64748B',
    marginTop: 4,
  },
  input: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 22,
    fontWeight: '600',
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  heightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  unit: {
    fontSize: 16,
    fontWeight: '400',
    color: '#64748B',
  },
  unitRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  unitChip: {
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '400',
    color: '#64748B',
    marginBottom: 6,
    marginTop: 12,
  },
  error: {
    fontSize: 14,
    fontWeight: '400',
    color: '#DC2626',
    marginTop: 14,
  },
  continueBtnOff: {
    opacity: 0.4,
  },
  continueBtn: {
    marginHorizontal: 20,
    marginBottom: 12,
    backgroundColor: '#4F46E5',
    borderRadius: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  continueText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
