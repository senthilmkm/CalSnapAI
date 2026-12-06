import React, { useEffect, useRef } from 'react';
import { Animated, Image, Modal, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const PLATE = require('../assets/video/onboarding-snap-poster.jpg');

interface FirstOpenDemoProps {
  visible: boolean;
  onSnap: () => void;
  onNotNow: () => void;
}

export function FirstOpenDemo({ visible, onSnap, onNotNow }: FirstOpenDemoProps) {
  const reveal = useRef(new Animated.Value(0)).current;
  const { height } = useWindowDimensions();
  const photoHeight = Math.round(Math.min(420, Math.max(210, height * 0.42)));

  useEffect(() => {
    if (!visible) {
      reveal.setValue(0);
      return;
    }
    const animation = Animated.sequence([
      Animated.delay(700),
      Animated.spring(reveal, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 6 }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [reveal, visible]);

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onNotNow}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
        <View style={[styles.photoWrap, { height: photoHeight }]}>
          <Image source={PLATE} style={styles.photo} resizeMode="cover" />
          <Animated.View
            style={[
              styles.calorieCard,
              {
                opacity: reveal,
                transform: [
                  {
                    translateY: reveal.interpolate({
                      inputRange: [0, 1],
                      outputRange: [16, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.kcal}>485</Text>
            <Text style={styles.kcalUnit}>kcal</Text>
            <Text style={styles.macroLine}>
              <Text style={{ color: '#047857' }}>Protein 34g</Text>
              {'   '}
              <Text style={{ color: '#B45309' }}>Carbs 48g</Text>
              {'   '}
              <Text style={{ color: '#6D28D9' }}>Fat 16g</Text>
            </Text>
          </Animated.View>
        </View>
        <View style={styles.copy}>
          <Text style={styles.title}>Snap a meal. See the calories.</Text>
          <Text style={styles.body}>One photo of your plate, and the calories appear.</Text>
        </View>
        <View style={styles.actions}>
          <TouchableOpacity style={styles.snapBtn} onPress={onSnap} activeOpacity={0.85}>
            <Text style={styles.snapText}>Snap your first meal</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.notNowBtn} onPress={onNotNow} activeOpacity={0.7}>
            <Text style={styles.notNowText}>Not now</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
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
  calorieCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  kcal: {
    fontSize: 40,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 44,
  },
  kcalUnit: {
    fontSize: 14,
    fontWeight: '400',
    color: '#64748B',
    marginTop: 2,
  },
  macroLine: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
    textAlign: 'center',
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
  actions: {
    paddingTop: 8,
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
  notNowBtn: {
    marginTop: 14,
    alignItems: 'center',
    paddingVertical: 10,
  },
  notNowText: {
    fontSize: 16,
    fontWeight: '400',
    color: '#64748B',
  },
});
