import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { COLORS } from '../constants/theme';

export default function LivyLogo({
  size = 76,
  showWordmark = true,
  showTagline = false,
  containerStyle,
  iconWrapStyle
}) {
  return (
    <View style={[styles.container, containerStyle]}>
      <View
        style={[
          styles.iconWrap,
          { width: size, height: size, borderRadius: size * 0.3 },
          iconWrapStyle
        ]}
      >
        <Svg width={size * 0.72} height={size * 0.72} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="lotusMain" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#D98A96" />
              <Stop offset="100%" stopColor="#B76E79" />
            </LinearGradient>
            <LinearGradient id="lotusSide" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#F2CDD3" />
              <Stop offset="100%" stopColor="#D6929D" />
            </LinearGradient>
          </Defs>

          {/* Outer Left & Right Petals */}
          <Path
            d="M50 76 C22 72, 12 48, 22 32 C34 40, 44 56, 50 76 Z"
            fill="url(#lotusSide)"
            opacity="0.85"
          />
          <Path
            d="M50 76 C78 72, 88 48, 78 32 C66 40, 56 56, 50 76 Z"
            fill="url(#lotusSide)"
            opacity="0.85"
          />

          {/* Inner Left & Right Petals */}
          <Path
            d="M50 76 C28 66, 26 38, 36 22 C44 36, 48 54, 50 76 Z"
            fill="#E5A9B3"
          />
          <Path
            d="M50 76 C72 66, 74 38, 64 22 C56 36, 52 54, 50 76 Z"
            fill="#E5A9B3"
          />

          {/* Center Crown Petal */}
          <Path
            d="M50 76 C36 56, 38 30, 50 14 C62 30, 64 56, 50 76 Z"
            fill="url(#lotusMain)"
          />

          {/* Serene Water Ripples */}
          <Path
            d="M26 83 Q50 88 74 83"
            stroke="#9E95B8"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d="M36 90 Q50 93 64 90"
            stroke="#7FA08A"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />

          {/* Delicate Sparkle */}
          <Circle cx="50" cy="8" r="2.6" fill="#D49A5A" />
        </Svg>
      </View>

      {showWordmark && <Text style={styles.wordmark}>Livy</Text>}
      {showTagline && <Text style={styles.tagline}>Your Life, Your Little Space.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center'
  },
  iconWrap: {
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EED6DA'
  },
  wordmark: {
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: 1.2,
    marginTop: 12
  },
  tagline: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
    letterSpacing: 0.4
  }
});