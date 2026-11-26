import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { RADIUS } from '../constants/theme';
import LivyLogo from './LivyLogo';

// Refined Royal Plum & Warm Ivory Nav Accent Palette
const NAV_PALETTE = {
  bg: '#FCF9FE',
  plumDeep: '#4A235A',
  plumPrimary: '#7B3F98',
  lavenderSoft: '#F3E9FA',
  lavenderBorder: '#DEC8EE',
  chipSurface: '#FFFFFF',
  chipBorder: '#EAE0F2',
  textMuted: '#7A6885'
};

const MODULES = [
  { label: 'Home', emoji: '🏡', route: 'Home' },
  { label: 'Tasks', emoji: '📌', route: 'Tasks' },
  { label: 'Important Days', emoji: '🎁', route: 'Events' },
  { label: 'Money', emoji: '💰', route: 'Money' },
  { label: 'Cycle', emoji: '🌷', route: 'Cycle' },
  { label: 'Diary', emoji: '📖', route: 'Moments' },
  { label: 'Vault', emoji: '🔐', route: 'Vault' }
];

export default function LivyTopNav({ activeRoute = 'Home' }) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const isFemale = user?.gender?.toLowerCase() === 'female';

  const visibleModules = MODULES.filter((mod) => {
    if (mod.route === 'Cycle' && !isFemale) {
      return false;
    }
    return true;
  });

  const firstName = user?.full_name?.split(' ')[0] || 'Priya';
  const startingLetter = firstName.charAt(0).toUpperCase();

  const handleBrandPress = () => {
    if (activeRoute !== 'Home') {
      navigation.navigate('Home');
    }
  };

  const handleNav = (route) => {
    if (activeRoute !== route) {
      navigation.navigate(route);
    }
  };

  return (
    <View style={[styles.navContainer, { paddingTop: Math.max(insets.top, 10) }]}>
      {/* 1. Top Brand Row */}
      <View style={styles.topRow}>
        {/* Brand Left: Custom Livy Logo + Editorial Serif Lockup */}
        <TouchableOpacity
          style={styles.brandLeft}
          onPress={handleBrandPress}
          activeOpacity={0.75}
        >
          <LivyLogo
            size={40}
            showWordmark={false}
            showTagline={false}
            iconWrapStyle={styles.logoBadge}
          />

          <View style={styles.brandTextWrap}>
            <View style={styles.titleRow}>
              <Text style={styles.brandTitle}>Livy</Text>
              <Text style={styles.brandSparkle}>✦</Text>
              <View style={styles.brandPill}>
                <Text style={styles.brandPillText}>SPACE</Text>
              </View>
            </View>
            <Text style={styles.brandTagline} numberOfLines={1}>
              Your Life, Your Little Space
            </Text>
          </View>
        </TouchableOpacity>

        {/* Monogram Profile Avatar Right */}
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={[
              styles.avatarOuterRing,
              activeRoute === 'Profile' && styles.avatarOuterRingActive
            ]}
            onPress={() => handleNav('Profile')}
            activeOpacity={0.8}
            accessibilityLabel="My Space & Settings"
          >
            <View style={styles.avatarInnerDisc}>
              <Text style={styles.avatarLetter}>{startingLetter}</Text>
            </View>
            <View style={styles.avatarSparkleBadge}>
              <Text style={styles.avatarSparkleText}>✦</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* 2. Horizontal Scrollable Module Chips Bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScroll}
      >
        {visibleModules.map((mod) => {
          const isActive = activeRoute === mod.route;
          return (
            <TouchableOpacity
              key={mod.route}
              style={[styles.chip, isActive && styles.chipActive]}
              onPress={() => handleNav(mod.route)}
              activeOpacity={0.8}
            >
              <Text style={[styles.chipEmoji, isActive && styles.chipEmojiActive]}>
                {mod.emoji}
              </Text>
              <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                {mod.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  navContainer: {
    backgroundColor: NAV_PALETTE.bg,
    borderBottomWidth: 1,
    borderBottomColor: NAV_PALETTE.chipBorder
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 10
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
    paddingRight: 8
  },
  logoBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: NAV_PALETTE.lavenderSoft,
    borderWidth: 1.5,
    borderColor: NAV_PALETTE.lavenderBorder,
    shadowColor: NAV_PALETTE.plumPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 5,
    elevation: 3
  },
  brandTextWrap: {
    justifyContent: 'center'
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '700',
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Georgia-BoldItalic' : 'serif',
    color: NAV_PALETTE.plumDeep,
    letterSpacing: 0.6,
    lineHeight: 29
  },
  brandSparkle: {
    fontSize: 12,
    color: NAV_PALETTE.plumPrimary,
    marginTop: -2
  },
  brandPill: {
    backgroundColor: NAV_PALETTE.lavenderSoft,
    borderWidth: 1,
    borderColor: NAV_PALETTE.lavenderBorder,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    marginLeft: 2
  },
  brandPillText: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: NAV_PALETTE.plumPrimary
  },
  brandTagline: {
    fontSize: 10.5,
    fontWeight: '500',
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Georgia-Italic' : 'serif',
    color: NAV_PALETTE.textMuted,
    letterSpacing: 0.3,
    marginTop: 1
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },

  /* Designer Double-Ring Monogram Avatar */
  avatarOuterRing: {
    width: 40,
    height: 40,
    borderRadius: 20,
    padding: 2.5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: NAV_PALETTE.plumPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: NAV_PALETTE.plumPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3
  },
  avatarOuterRingActive: {
    borderWidth: 2,
    borderColor: NAV_PALETTE.plumDeep
  },
  avatarInnerDisc: {
    width: '100%',
    height: '100%',
    borderRadius: 17,
    backgroundColor: NAV_PALETTE.lavenderSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarLetter: {
    fontSize: 16,
    fontWeight: '800',
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Georgia-BoldItalic' : 'serif',
    color: NAV_PALETTE.plumDeep
  },
  avatarSparkleBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: NAV_PALETTE.plumPrimary,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarSparkleText: {
    fontSize: 7.5,
    color: '#FFFFFF',
    fontWeight: '800',
    lineHeight: 9
  },

  /* Module Chips */
  chipsScroll: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: NAV_PALETTE.chipSurface,
    borderWidth: 1,
    borderColor: NAV_PALETTE.chipBorder,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: RADIUS.full
  },
  chipActive: {
    backgroundColor: NAV_PALETTE.plumPrimary,
    borderColor: NAV_PALETTE.plumPrimary,
    shadowColor: NAV_PALETTE.plumPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2
  },
  chipEmoji: {
    fontSize: 13
  },
  chipEmojiActive: {
    fontSize: 13
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: NAV_PALETTE.textMuted
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700'
  }
});