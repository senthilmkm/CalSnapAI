import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  Modal,
  Platform,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TextInput,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
} from 'react-native';
import { X, Zap, Flame, Droplets, Beef, Trash2, Pencil, Plus, Check, Sparkles, Utensils } from 'lucide-react-native';
import { FoodItem, MealRecord } from '../types/nutrition';
import { PortionSlider } from './PortionSlider';
import { OilSlider } from './OilSlider';

interface Props {
  meal: MealRecord | null;
  onClose: () => void;
  isPro?: boolean;
  onPressLock?: () => void;
  onUpdateSliders?: (mealId: string, multiplier: number, oilGrams: number) => void;
  onUpdateItems?: (mealId: string, nextItems: FoodItem[]) => void;
  onDelete?: () => void;
}

const GLUCOSE_COLOR: Record<string, string> = {
  LOW: '#10B981',
  MEDIUM: '#F59E0B',
  HIGH: '#EF4444',
};

const CRASH_COLOR: Record<string, string> = {
  VERY_LOW: '#10B981',
  LOW: '#34D399',
  MODERATE: '#F59E0B',
  HIGH: '#EF4444',
};

export function MealDetailSheet({ meal, onClose, isPro = false, onPressLock, onUpdateSliders, onUpdateItems, onDelete }: Props) {
  const askPaywallRef = useRef(false);
  const lastMealRef = useRef<MealRecord | null>(null);
  if (meal) {
    lastMealRef.current = meal;
  }
  const displayMeal = meal || lastMealRef.current;

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [addingItem, setAddingItem] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftWeight, setDraftWeight] = useState('');
  const [draftCals, setDraftCals] = useState('');
  const [draftProtein, setDraftProtein] = useState('');
  const [draftCarbs, setDraftCarbs] = useState('');
  const [draftFat, setDraftFat] = useState('');

  useEffect(() => {
    setEditingIndex(null);
    setAddingItem(false);
  }, [meal?.id]);

  const startEditItem = (index: number, item: FoodItem) => {
    setAddingItem(false);
    setEditingIndex(index);
    setDraftName(item.name || '');
    setDraftWeight(String(item.weight_g ?? 0));
    setDraftCals(String(item.calories ?? 0));
    setDraftProtein(String(item.protein_g ?? 0));
    setDraftCarbs(String(item.carbs_g ?? 0));
    setDraftFat(String(item.fat_g ?? 0));
  };

  const startAddItem = () => {
    setEditingIndex(null);
    setAddingItem(true);
    setDraftName('');
    setDraftWeight('100');
    setDraftCals('');
    setDraftProtein('0');
    setDraftCarbs('0');
    setDraftFat('0');
  };

  const cancelItemEdit = () => {
    Keyboard.dismiss();
    setEditingIndex(null);
    setAddingItem(false);
  };

  const saveItemEdit = () => {
    if (!displayMeal || !onUpdateItems) return;
    const trimmedName = draftName.trim();
    if (!trimmedName) {
      Alert.alert('Enter a food name', 'Please enter a name for this food item.');
      return;
    }
    const parsedCals = parseInt(draftCals.trim(), 10);
    if (!Number.isFinite(parsedCals) || parsedCals < 0) {
      Alert.alert('Invalid calories', 'Please enter a valid calorie number (0 or higher).');
      return;
    }

    const weightVal = Math.max(0, Math.round(parseFloat(draftWeight) || 0));
    const proteinVal = Math.max(0, Math.round((parseFloat(draftProtein) || 0) * 10) / 10);
    const carbsVal = Math.max(0, Math.round((parseFloat(draftCarbs) || 0) * 10) / 10);
    const fatVal = Math.max(0, Math.round((parseFloat(draftFat) || 0) * 10) / 10);

    const existing = displayMeal.items || [];
    let nextItems: FoodItem[];
    if (addingItem) {
      const newItem: FoodItem = {
        id: `item-${Date.now()}`,
        name: trimmedName,
        weight_g: weightVal,
        calories: parsedCals,
        protein_g: proteinVal,
        carbs_g: carbsVal,
        fat_g: fatVal,
      };
      nextItems = [...existing, newItem];
    } else if (editingIndex !== null && existing[editingIndex]) {
      nextItems = existing.map((it, idx) =>
        idx === editingIndex
          ? {
              ...it,
              name: trimmedName,
              weight_g: weightVal,
              calories: parsedCals,
              protein_g: proteinVal,
              carbs_g: carbsVal,
              fat_g: fatVal,
            }
          : it
      );
    } else {
      return;
    }

    Keyboard.dismiss();
    onUpdateItems(displayMeal.id, nextItems);
    setEditingIndex(null);
    setAddingItem(false);
  };

  const removeEditingItem = () => {
    if (!displayMeal || !onUpdateItems || editingIndex === null) return;
    const existing = displayMeal.items || [];
    if (existing.length <= 1) {
      Alert.alert('Last item in meal', 'Use the trash button at the top right if you want to delete the whole meal.');
      return;
    }
    const nextItems = existing.filter((_, idx) => idx !== editingIndex);
    Keyboard.dismiss();
    onUpdateItems(displayMeal.id, nextItems);
    setEditingIndex(null);
  };

  const handleLockedPress = () => {
    if (!onPressLock) return;
    askPaywallRef.current = true;
    onClose();
    if (Platform.OS !== 'ios') {
      setTimeout(() => {
        if (!askPaywallRef.current) return;
        askPaywallRef.current = false;
        onPressLock();
      }, 50);
    }
  };

  const hasPhoto = Boolean(
    displayMeal?.image_uri && displayMeal.image_uri.length > 20 && displayMeal.image_uri !== 'MOCK_IMAGE_DATA'
  );

  const isBarcode = Boolean(
    displayMeal &&
      (displayMeal.source === 'barcode' ||
        (!displayMeal.source &&
          (displayMeal.ai_tip?.includes('OpenFoodFacts') || displayMeal.ai_tip?.includes('Smart Fallback'))))
  );

  return (
    <Modal
      animationType="slide"
      transparent={false}
      visible={!!meal}
      onRequestClose={onClose}
      onDismiss={() => {
        lastMealRef.current = null;
        if (!askPaywallRef.current) return;
        askPaywallRef.current = false;
        onPressLock?.();
      }}
    >
      {displayMeal ? (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#0F172A" />

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.8}>
            <X size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>{displayMeal.dish_name}</Text>
          {onDelete ? (
            <TouchableOpacity onPress={onDelete} style={styles.closeBtn} activeOpacity={0.8}>
              <Trash2 size={18} color="#FCA5A5" />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 36 }} />
          )}
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {/* Food Photo */}
          {hasPhoto ? (
            <Image
              source={{ uri: displayMeal.image_uri }}
              style={styles.foodPhoto}
              resizeMode="contain"
            />
          ) : (
            <View style={[styles.foodPhoto, styles.noPhotoPlaceholder]}>
              <Utensils size={48} color="#4F46E5" />
              <Text style={styles.noPhotoLabel}>{displayMeal.meal_type}</Text>
            </View>
          )}

          {/* Meal Meta */}
          <View style={styles.metaRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{displayMeal.meal_type}</Text>
            </View>
            <Text style={styles.metaTime}>
              {new Date(displayMeal.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>

          {/* User Typed / Voice Note Callout */}
          {displayMeal.voice_transcript ? (
            <View style={styles.userNoteCard}>
              <Text style={styles.userNoteTitle}>Your note</Text>
              <Text style={styles.userNoteText}>"{displayMeal.voice_transcript}"</Text>
            </View>
          ) : null}

          {/* Calorie Hero */}
          <View style={styles.calsCard}>
            <Flame size={28} color="#F97316" />
            <View style={{ marginLeft: 12 }}>
              <Text style={styles.calsNumber}>{displayMeal.total_calories} kcal</Text>
              <Text style={styles.calsLabel}>
                Total Energy · {(displayMeal.portion_multiplier || 1).toFixed(1)}x {isBarcode ? 'servings' : 'portion'}
              </Text>
            </View>
          </View>

          {/* Macro Pills */}
          <View style={styles.macrosRow}>
            <View style={[styles.macroPill, { backgroundColor: '#EEF2FF', borderColor: '#C7D2FE' }]}>
              <Beef size={16} color="#4F46E5" />
              <Text style={[styles.macroVal, { color: '#4F46E5' }]}>{Number(displayMeal.total_protein_g).toFixed(1)}g</Text>
              <Text style={styles.macroLbl}>Protein</Text>
            </View>
            <View style={[styles.macroPill, { backgroundColor: '#FFF7ED', borderColor: '#FED7AA' }]}>
              <Zap size={16} color="#F97316" />
              <Text style={[styles.macroVal, { color: '#F97316' }]}>{Number(displayMeal.total_carbs_g).toFixed(1)}g</Text>
              <Text style={styles.macroLbl}>Carbs</Text>
            </View>
            <View style={[styles.macroPill, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
              <Droplets size={16} color="#D97706" />
              <Text style={[styles.macroVal, { color: '#D97706' }]}>{Number(displayMeal.total_fat_g).toFixed(1)}g</Text>
              <Text style={styles.macroLbl}>Fat</Text>
            </View>
            {typeof displayMeal.total_fiber_g === 'number' ? (
              <View style={[styles.macroPill, { backgroundColor: '#F0FDFA', borderColor: '#99F6E4' }]}>
                <Text style={[styles.macroVal, { color: '#0F766E' }]}>{displayMeal.total_fiber_g.toFixed(1)}g</Text>
                <Text style={styles.macroLbl}>Fiber</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.adjustBlock}>
            <PortionSlider
              multiplier={displayMeal.portion_multiplier || 1}
              mode={isBarcode ? 'servings' : 'plate'}
              isPro={isPro}
              onPressLock={handleLockedPress}
              onChangeMultiplier={(multiplier) => onUpdateSliders?.(displayMeal.id, multiplier, displayMeal.estimated_oil_g || 0)}
            />
            {!isBarcode ? (
              <OilSlider
                currentOilGrams={displayMeal.estimated_oil_g || 0}
                isPro={isPro}
                onPressLock={handleLockedPress}
                onChangeOil={(oilGrams) => onUpdateSliders?.(displayMeal.id, displayMeal.portion_multiplier || 1, oilGrams)}
              />
            ) : null}
          </View>

          {/* Glucose & Energy */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>After this meal</Text>
            <View style={styles.metricsRow}>
              <View style={[styles.metricCard, { borderColor: (GLUCOSE_COLOR[displayMeal.glucose_impact_score] || '#10B981') + '44' }]}>
                <Text style={styles.metricLabel}>Blood Sugar Impact</Text>
                <Text style={[styles.metricValue, { color: GLUCOSE_COLOR[displayMeal.glucose_impact_score] || '#10B981' }]}>
                  {displayMeal.glucose_impact_score}
                </Text>
              </View>
              <View style={[styles.metricCard, { borderColor: (CRASH_COLOR[displayMeal.energy_crash_risk] || '#10B981') + '44' }]}>
                <Text style={styles.metricLabel}>Energy Crash Risk</Text>
                <Text style={[styles.metricValue, { color: CRASH_COLOR[displayMeal.energy_crash_risk] || '#10B981' }]}>
                  {displayMeal.energy_crash_risk?.replace('_', ' ')}
                </Text>
              </View>
            </View>
          </View>

          {/* Food Items */}
          {((displayMeal.items && displayMeal.items.length > 0) || onUpdateItems) && (
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Food Breakdown</Text>
                {onUpdateItems && !addingItem ? (
                  <TouchableOpacity style={styles.addItemBtn} onPress={startAddItem} activeOpacity={0.8}>
                    <Plus size={14} color="#4F46E5" />
                    <Text style={styles.addItemBtnText}>Add item</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {onUpdateItems ? (
                <Text style={styles.editHintText}>Tap any food item to fix its name, weight, or calories.</Text>
              ) : null}
              {(displayMeal.items || []).map((item, i) => (
                <View key={item.id || String(i)}>
                  <TouchableOpacity
                    style={styles.itemRow}
                    disabled={!onUpdateItems}
                    onPress={() => (editingIndex === i ? cancelItemEdit() : startEditItem(i, item))}
                    activeOpacity={0.75}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      <Text style={styles.itemMeta}>{item.weight_g}g · P:{item.protein_g}g C:{item.carbs_g}g F:{item.fat_g}g</Text>
                      {typeof item.fiber_g === 'number' ? (
                        <Text style={styles.itemFiber}>Fiber {item.fiber_g.toFixed(1)}g</Text>
                      ) : null}
                    </View>
                    <View style={styles.itemRight}>
                      <Text style={styles.itemCals}>{item.calories} kcal</Text>
                      {onUpdateItems ? <Pencil size={13} color="#94A3B8" style={{ marginLeft: 6 }} /> : null}
                    </View>
                  </TouchableOpacity>

                  {editingIndex === i && onUpdateItems ? (
                    <View style={styles.editorCard}>
                      <Text style={styles.editorLabel}>Food name</Text>
                      <TextInput
                        style={styles.editorInput}
                        value={draftName}
                        onChangeText={setDraftName}
                        placeholder="e.g. Grilled Chicken"
                        placeholderTextColor="#94A3B8"
                        maxLength={80}
                      />
                      <View style={styles.editorGrid}>
                        <View style={styles.editorCol}>
                          <Text style={styles.editorLabel}>Calories</Text>
                          <TextInput style={styles.editorInput} value={draftCals} onChangeText={setDraftCals} keyboardType="number-pad" maxLength={5} />
                        </View>
                        <View style={styles.editorCol}>
                          <Text style={styles.editorLabel}>Weight (g)</Text>
                          <TextInput style={styles.editorInput} value={draftWeight} onChangeText={setDraftWeight} keyboardType="number-pad" maxLength={5} />
                        </View>
                      </View>
                      <View style={styles.editorGrid}>
                        <View style={styles.editorCol}>
                          <Text style={styles.editorLabel}>Protein (g)</Text>
                          <TextInput style={styles.editorInput} value={draftProtein} onChangeText={setDraftProtein} keyboardType="decimal-pad" maxLength={5} />
                        </View>
                        <View style={styles.editorCol}>
                          <Text style={styles.editorLabel}>Carbs (g)</Text>
                          <TextInput style={styles.editorInput} value={draftCarbs} onChangeText={setDraftCarbs} keyboardType="decimal-pad" maxLength={5} />
                        </View>
                        <View style={styles.editorCol}>
                          <Text style={styles.editorLabel}>Fat (g)</Text>
                          <TextInput style={styles.editorInput} value={draftFat} onChangeText={setDraftFat} keyboardType="decimal-pad" maxLength={5} />
                        </View>
                      </View>
                      <View style={styles.editorActions}>
                        <TouchableOpacity style={styles.editorRemoveBtn} onPress={removeEditingItem} activeOpacity={0.8}>
                          <Text style={styles.editorRemoveText}>Remove</Text>
                        </TouchableOpacity>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <TouchableOpacity style={styles.editorCancelBtn} onPress={cancelItemEdit} activeOpacity={0.8}>
                            <Text style={styles.editorCancelText}>Cancel</Text>
                          </TouchableOpacity>
                          <TouchableOpacity style={styles.editorSaveBtn} onPress={saveItemEdit} activeOpacity={0.85}>
                            <Check size={14} color="#FFFFFF" />
                            <Text style={styles.editorSaveText}>Save</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  ) : null}
                </View>
              ))}

              {addingItem && onUpdateItems ? (
                <View style={styles.editorCard}>
                  <Text style={styles.editorTitle}>Add missing food item</Text>
                  <Text style={styles.editorLabel}>Food name</Text>
                  <TextInput
                    style={styles.editorInput}
                    value={draftName}
                    onChangeText={setDraftName}
                    placeholder="e.g. Side Salad, Boiled Egg"
                    placeholderTextColor="#94A3B8"
                    maxLength={80}
                    autoFocus
                  />
                  <View style={styles.editorGrid}>
                    <View style={styles.editorCol}>
                      <Text style={styles.editorLabel}>Calories</Text>
                      <TextInput style={styles.editorInput} value={draftCals} onChangeText={setDraftCals} placeholder="120" placeholderTextColor="#94A3B8" keyboardType="number-pad" maxLength={5} />
                    </View>
                    <View style={styles.editorCol}>
                      <Text style={styles.editorLabel}>Weight (g)</Text>
                      <TextInput style={styles.editorInput} value={draftWeight} onChangeText={setDraftWeight} keyboardType="number-pad" maxLength={5} />
                    </View>
                  </View>
                  <View style={styles.editorGrid}>
                    <View style={styles.editorCol}>
                      <Text style={styles.editorLabel}>Protein (g)</Text>
                      <TextInput style={styles.editorInput} value={draftProtein} onChangeText={setDraftProtein} keyboardType="decimal-pad" maxLength={5} />
                    </View>
                    <View style={styles.editorCol}>
                      <Text style={styles.editorLabel}>Carbs (g)</Text>
                      <TextInput style={styles.editorInput} value={draftCarbs} onChangeText={setDraftCarbs} keyboardType="decimal-pad" maxLength={5} />
                    </View>
                    <View style={styles.editorCol}>
                      <Text style={styles.editorLabel}>Fat (g)</Text>
                      <TextInput style={styles.editorInput} value={draftFat} onChangeText={setDraftFat} keyboardType="decimal-pad" maxLength={5} />
                    </View>
                  </View>
                  <View style={[styles.editorActions, { justifyContent: 'flex-end' }]}>
                    <TouchableOpacity style={styles.editorCancelBtn} onPress={cancelItemEdit} activeOpacity={0.8}>
                      <Text style={styles.editorCancelText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.editorSaveBtn} onPress={saveItemEdit} activeOpacity={0.85}>
                      <Check size={14} color="#FFFFFF" />
                      <Text style={styles.editorSaveText}>Add</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}
            </View>
          )}

          {displayMeal.ai_tip ? (
            <View style={styles.aiTipCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <Sparkles size={15} color="#166534" />
                <Text style={[styles.aiTipTitle, { marginBottom: 0 }]}>AI Nutrition Insight</Text>
              </View>
              <Text style={styles.aiTipText}>{displayMeal.ai_tip}</Text>
            </View>
          ) : null}
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#0F172A',
  },
  closeBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#1E293B',
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: {
    flex: 1, textAlign: 'center',
    fontSize: 16, fontWeight: '800', color: '#FFFFFF', marginHorizontal: 10,
  },
  content: { paddingBottom: 60, backgroundColor: '#F8FAFC' },
  foodPhoto: { width: '100%', aspectRatio: 4 / 3, backgroundColor: '#0F172A' },
  noPhotoPlaceholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF2FF' },
  noPhotoLabel: { marginTop: 8, fontSize: 15, fontWeight: '700', color: '#4F46E5' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 4 },
  badge: { backgroundColor: '#EEF2FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: '#C7D2FE' },
  badgeText: { fontSize: 12, fontWeight: '800', color: '#4F46E5' },
  metaTime: { fontSize: 13, color: '#64748B', fontWeight: '600' },
  userNoteCard: {
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: '#EEF2FF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  userNoteTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4F46E5',
    marginBottom: 4,
  },
  userNoteText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    fontStyle: 'italic',
    lineHeight: 18,
  },
  calsCard: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: 20, marginTop: 14,
    backgroundColor: '#FFF7ED', borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: '#FED7AA',
  },
  calsNumber: { fontSize: 26, fontWeight: '900', color: '#F97316' },
  calsLabel: { fontSize: 12, color: '#9A3412', fontWeight: '600', marginTop: 2 },
  macrosRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginHorizontal: 20, marginTop: 12 },
  adjustBlock: { marginHorizontal: 20, marginTop: 14, gap: 8 },
  macroPill: { width: '47%', flexGrow: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 14, borderWidth: 1, gap: 4 },
  macroVal: { fontSize: 17, fontWeight: '900' },
  macroLbl: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  oilRow: {
    marginHorizontal: 20, marginTop: 10,
    backgroundColor: '#F0FDF4', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1, borderColor: '#BBF7D0',
  },
  oilText: { fontSize: 13, fontWeight: '700', color: '#166534' },
  section: { marginHorizontal: 20, marginTop: 20 },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A', marginBottom: 10 },
  metricsRow: { flexDirection: 'row', gap: 10 },
  metricCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1.5, alignItems: 'center' },
  metricLabel: { fontSize: 11, color: '#64748B', fontWeight: '600', textAlign: 'center', marginBottom: 6 },
  metricValue: { fontSize: 15, fontWeight: '900', textAlign: 'center' },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: '#F1F5F9' },
  itemName: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  itemMeta: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  itemFiber: { fontSize: 13, color: '#5EEAD4', fontWeight: '700', marginTop: 4 },
  itemCals: { fontSize: 14, fontWeight: '800', color: '#F97316' },
  itemRight: { flexDirection: 'row', alignItems: 'center' },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  editHintText: { fontSize: 12, color: '#64748B', marginBottom: 8 },
  addItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  addItemBtnText: { fontSize: 12, fontWeight: '700', color: '#4F46E5' },
  editorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginVertical: 8,
    borderWidth: 1.5,
    borderColor: '#C7D2FE',
  },
  editorTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginBottom: 8 },
  editorLabel: { fontSize: 11, fontWeight: '700', color: '#64748B', marginBottom: 4 },
  editorInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 8,
  },
  editorGrid: { flexDirection: 'row', gap: 8 },
  editorCol: { flex: 1 },
  editorActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    gap: 8,
  },
  editorRemoveBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
  },
  editorRemoveText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },
  editorCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  editorCancelText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  editorSaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#4F46E5',
  },
  editorSaveText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  aiTipCard: { marginHorizontal: 20, marginTop: 20, backgroundColor: '#F0FDF4', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#BBF7D0' },
  aiTipTitle: { fontSize: 13, fontWeight: '800', color: '#166534', marginBottom: 6 },
  aiTipText: { fontSize: 14, color: '#15803D', lineHeight: 20 },
});
