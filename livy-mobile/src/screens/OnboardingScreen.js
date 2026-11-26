import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';

const SLIDES = [
  {
    icon: 'sparkles-outline',
    bg: COLORS.secondary,
    tint: COLORS.primary,
    tag: 'YOUR LIFE, ORGANIZED',
    title: 'Everything in one little space.',
    desc: 'Keep your everyday life organized, from money and daily tasks to special moments.'
  },
  {
    icon: 'flower-outline',
    bg: COLORS.sageSoft,
    tint: COLORS.sage,
    tag: 'TAKE CARE OF YOURSELF',
    title: 'A little care, every day.',
    desc: 'Track your cycle gently, remember important days and make quiet time for yourself.'
  },
  {
    icon: 'bookmark-outline',
    bg: COLORS.accentSoft,
    tint: COLORS.accent,
    tag: 'KEEP WHAT MATTERS',
    title: 'Your moments. Your words.',
    desc: 'Save favorite quotations, write personal diary reflections and protect important documents.'
  }
];

export default function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const { completeOnboarding } = useAuth();
  const current = SLIDES[step];

  const handleNext = () => {
    if (step < SLIDES.length - 1) setStep(step + 1);
    else completeOnboarding();
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topRow}>
        <Text style={styles.brandMini}>Livy</Text>
        <TouchableOpacity onPress={completeOnboarding}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.centerContent}>
        <View style={[styles.illustrationCircle, { backgroundColor: current.bg }]}>
          <Ionicons name={current.icon} size={64} color={current.tint} />
        </View>

        <Text style={styles.tag}>{current.tag}</Text>
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.desc}>{current.desc}</Text>
      </View>

      <View style={styles.footer}>
        <View style={styles.dotsRow}>
          {SLIDES.map((_, idx) => (
            <View
              key={idx}
              style={[
                styles.dot,
                idx === step ? styles.dotActive : styles.dotInactive
              ]}
            />
          ))}
        </View>

        <TouchableOpacity style={styles.primaryBtn} onPress={handleNext} activeOpacity={0.85}>
          <Text style={styles.primaryBtnText}>
            {step === SLIDES.length - 1 ? 'Get Started' : 'Next'}
          </Text>
          <Ionicons name="arrow-forward" size={18} color="#FFF" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 26,
    justifyContent: 'space-between'
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16
  },
  brandMini: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.primary
  },
  skipText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary
  },
  centerContent: {
    alignItems: 'center',
    paddingHorizontal: 10
  },
  illustrationCircle: {
    width: 150,
    height: 150,
    borderRadius: 75,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 34
  },
  tag: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: COLORS.primary,
    marginBottom: 10
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 14
  },
  desc: {
    fontSize: 15,
    lineHeight: 23,
    color: COLORS.textSecondary,
    textAlign: 'center'
  },
  footer: {
    paddingBottom: 28,
    gap: 22
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8
  },
  dot: {
    height: 8,
    borderRadius: 4
  },
  dotActive: {
    width: 24,
    backgroundColor: COLORS.primary
  },
  dotInactive: {
    width: 8,
    backgroundColor: '#E2D6D8'
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  primaryBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700'
  }
});