import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import LivyLogo from '../components/LivyLogo';
import { COLORS } from '../constants/theme';

export default function SplashScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.petalTop} />
      <View style={styles.petalBottom} />
      <LivyLogo size={96} showWordmark showTagline />
      <ActivityIndicator size="small" color={COLORS.primary} style={{ marginTop: 32 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24
  },
  petalTop: {
    position: 'absolute',
    top: -60,
    right: -60,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: COLORS.secondary,
    opacity: 0.65
  },
  petalBottom: {
    position: 'absolute',
    bottom: -70,
    left: -50,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: COLORS.accentSoft,
    opacity: 0.65
  }
});