import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PLATE = require('../assets/video/onboarding-snap-poster.jpg');

export function FirstOpenDemo({ onContinue }: { onContinue: () => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const photoHeight = Math.round(Math.min(420, Math.max(210, height * 0.42)));

  return (
    <View style={[styles.screen, { paddingBottom: Math.max(insets.bottom, 16) }]}>
      <View style={[styles.photoWrap, { height: photoHeight }]}>
        <Image source={PLATE} style={styles.photo} resizeMode="cover" accessibilityLabel="A plate of food" />
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>Snap a meal. See the calories.</Text>
        <Text style={styles.body}>A few questions set your daily calorie target. Then a 7-day free trial. After that, a photo shows the calories, protein, carbs, and fat.</Text>
      </View>
      <TouchableOpacity style={styles.snapBtn} onPress={onContinue} activeOpacity={0.85} accessibilityLabel="Continue">
        <Text style={styles.snapText}>Continue</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  photoWrap: {
    backgroundColor: '#F8FAFC',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  copy: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  body: {
    fontSize: 16,
    fontWeight: '400',
    color: '#64748B',
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 28,
  },
  snapBtn: {
    marginHorizontal: 20,
    backgroundColor: '#4F46E5',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  snapText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
