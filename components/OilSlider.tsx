import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Lock } from 'lucide-react-native';

interface OilSliderProps {
  currentOilGrams: number;
  onChangeOil: (grams: number) => void;
  isPro?: boolean;
  onPressLock?: () => void;
  compact?: boolean;
}

export const OilSlider: React.FC<OilSliderProps> = ({ currentOilGrams, onChangeOil, isPro = true, onPressLock, compact = false }) => {
  const options = [
    { label: 'None (0g)', compactName: 'None', grams: 0, cals: '0 kcal' },
    { label: 'Light (5g)', compactName: 'Light', grams: 5, cals: '+45 kcal' },
    { label: 'Medium (10g)', compactName: 'Medium', grams: 10, cals: '+90 kcal' },
    { label: 'Heavy (20g)', compactName: 'Heavy', grams: 20, cals: '+180 kcal' },
  ];

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      <View style={[styles.headerRow, compact && styles.headerRowCompact]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={[styles.title, compact && styles.titleCompact]}>
            {compact ? 'Cooking oil' : 'Cooking Oil & Sauces'}
          </Text>
          {!isPro && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <Lock size={11} color="#4F46E5" />
              <Text style={styles.lockBadge}>PRO</Text>
            </View>
          )}
        </View>
        {!compact && (
          <Text style={styles.badge}>{currentOilGrams}g oil ({currentOilGrams * 9} kcal)</Text>
        )}
      </View>

      <View style={styles.buttonRow}>
        {options.map((opt) => {
          const isSelected = currentOilGrams === opt.grams;
          return (
            <TouchableOpacity
              key={opt.grams}
              style={[styles.optionBtn, compact && styles.optionBtnCompact, isSelected && styles.selectedBtn]}
              onPress={() => {
                if (!isPro && onPressLock) {
                  onPressLock();
                } else {
                  onChangeOil(opt.grams);
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.optionLabel, compact && styles.optionLabelCompact, isSelected && styles.selectedLabel]}>
                {compact ? opt.compactName : opt.label}
              </Text>
              {compact && (
                <Text style={[styles.optionDetail, isSelected && styles.selectedDetail]}>{opt.cals}</Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 16,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  containerCompact: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderRadius: 0,
    padding: 0,
    marginVertical: 6,
  },
  headerRowCompact: {
    marginBottom: 4,
  },
  titleCompact: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  optionBtnCompact: {
    paddingVertical: 6,
    paddingHorizontal: 2,
    borderRadius: 8,
  },
  optionLabelCompact: {
    fontSize: 11,
    textAlign: 'center',
  },
  optionDetail: {
    fontSize: 9,
    fontWeight: '600',
    color: '#94A3B8',
    marginTop: 1,
    textAlign: 'center',
  },
  selectedDetail: {
    color: '#E0E7FF',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  lockBadge: {
    fontSize: 10,
    fontWeight: '900',
    color: '#D97706',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D97706',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  optionBtn: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  selectedBtn: {
    backgroundColor: '#4338CA',
    borderColor: '#4338CA',
  },
  optionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  selectedLabel: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
