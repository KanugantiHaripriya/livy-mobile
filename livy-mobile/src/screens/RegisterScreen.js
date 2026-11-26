import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  ActivityIndicator
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import LivyLogo from '../components/LivyLogo';
import { COLORS, RADIUS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';

export default function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successInfo, setSuccessInfo] = useState(null);
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const goToLogin = (registeredEmail) => {
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
    }
    navigation.navigate('Login', {
      prefillEmail: registeredEmail,
      accountCreated: true
    });
  };

  const handleRegister = async () => {
    setError('');
    setSuccessInfo(null);

    if (!fullName.trim() || !email.trim() || !password) {
      setError('Please fill in all fields.');
      return;
    }
    if (!gender) {
      setError('Please select your gender (Female or Male).');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPass) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setSubmitting(true);
      const registeredEmail = email.trim();
      await register(fullName.trim(), registeredEmail, password, gender);
      setSuccessInfo({
        name: fullName.trim(),
        email: registeredEmail
      });
      redirectTimerRef.current = setTimeout(() => {
        goToLogin(registeredEmail);
      }, 1800);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <LivyLogo size={60} showWordmark />

        <View style={styles.card}>
          <Text style={styles.heading}>Create your space ✨</Text>
          <Text style={styles.sub}>Private, calm, and built just for you.</Text>

          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={16} color={COLORS.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {successInfo ? (
            <View style={styles.successBox}>
              <View style={styles.successHeader}>
                <Ionicons name="checkmark-circle" size={20} color="#4A235A" />
                <Text style={styles.successTitle}>Account Created ♡</Text>
              </View>
              <Text style={styles.successText}>
                Welcome, {successInfo.name}! Redirecting you to Sign In...
              </Text>
              <TouchableOpacity
                style={styles.successBtn}
                onPress={() => goToLogin(successInfo.email)}
                activeOpacity={0.85}
              >
                <Text style={styles.successBtnText}>Continue to Sign In</Text>
                <Ionicons name="arrow-forward" size={15} color="#FFF" />
              </TouchableOpacity>
            </View>
          ) : null}

          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Haripriya Kanuganti"
            placeholderTextColor="#B0A6A9"
            value={fullName}
            onChangeText={setFullName}
            editable={!submitting && !successInfo}
          />

          <Text style={styles.label}>Gender</Text>
          <View style={styles.genderRow}>
            <TouchableOpacity
              style={[
                styles.genderPill,
                gender === 'Female' && styles.genderPillActive
              ]}
              onPress={() => setGender('Female')}
              activeOpacity={0.8}
              disabled={submitting || Boolean(successInfo)}
            >
              <Text style={styles.genderEmoji}>🌷</Text>
              <Text
                style={[
                  styles.genderText,
                  gender === 'Female' && styles.genderTextActive
                ]}
              >
                Female
              </Text>
              {gender === 'Female' && (
                <Ionicons name="checkmark-circle" size={16} color="#7B3F98" style={{ marginLeft: 6 }} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.genderPill,
                gender === 'Male' && styles.genderPillActive
              ]}
              onPress={() => setGender('Male')}
              activeOpacity={0.8}
              disabled={submitting || Boolean(successInfo)}
            >
              <Text style={styles.genderEmoji}>🌿</Text>
              <Text
                style={[
                  styles.genderText,
                  gender === 'Male' && styles.genderTextActive
                ]}
              >
                Male
              </Text>
              {gender === 'Male' && (
                <Ionicons name="checkmark-circle" size={16} color="#7B3F98" style={{ marginLeft: 6 }} />
              )}
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Email Address</Text>
          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor="#B0A6A9"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            editable={!submitting && !successInfo}
          />

          <Text style={styles.label}>Password</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={styles.passwordInput}
              placeholder="At least 6 characters"
              placeholderTextColor="#B0A6A9"
              secureTextEntry={!showPass}
              value={password}
              onChangeText={setPassword}
              editable={!submitting && !successInfo}
            />
            <TouchableOpacity
              onPress={() => setShowPass(!showPass)}
              activeOpacity={0.7}
              style={styles.eyeBtn}
              accessibilityLabel={showPass ? 'Hide password' : 'Show password'}
            >
              <Ionicons
                name={showPass ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={COLORS.textSecondary}
              />
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Confirm Password</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Re-enter password"
              placeholderTextColor="#B0A6A9"
              secureTextEntry={!showConfirmPass}
              value={confirmPass}
              onChangeText={setConfirmPass}
              editable={!submitting && !successInfo}
            />
            <TouchableOpacity
              onPress={() => setShowConfirmPass(!showConfirmPass)}
              activeOpacity={0.7}
              style={styles.eyeBtn}
              accessibilityLabel={showConfirmPass ? 'Hide confirm password' : 'Show confirm password'}
            >
              <Ionicons
                name={showConfirmPass ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={COLORS.textSecondary}
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.btn}
            onPress={handleRegister}
            disabled={submitting || Boolean(successInfo)}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.btnText}>Create Account</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Login')}>
            <Text style={styles.linkText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  inner: { flexGrow: 1, justifyContent: 'center', padding: 22 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 22,
    marginTop: 20,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  heading: { fontSize: 22, fontWeight: '700', color: COLORS.textPrimary },
  sub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4, marginBottom: 14 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    padding: 12,
    borderRadius: RADIUS.sm,
    marginBottom: 10
  },
  errorText: { color: COLORS.danger, fontSize: 12, flex: 1, fontWeight: '600' },
  successBox: {
    backgroundColor: '#F3E9FA',
    borderWidth: 1.5,
    borderColor: '#7B3F98',
    padding: 14,
    borderRadius: RADIUS.md,
    marginBottom: 12
  },
  successHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4
  },
  successTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#4A235A'
  },
  successText: {
    fontSize: 12.5,
    color: '#4A235A',
    marginBottom: 10
  },
  successBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#7B3F98',
    paddingVertical: 10,
    borderRadius: RADIUS.sm
  },
  successBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700'
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 6,
    marginTop: 10
  },
  genderRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
    marginBottom: 4
  },
  genderPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.border
  },
  genderPillActive: {
    backgroundColor: '#F3E9FA',
    borderColor: '#7B3F98'
  },
  genderEmoji: {
    fontSize: 16,
    marginRight: 6
  },
  genderText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary
  },
  genderTextActive: {
    color: '#4A235A',
    fontWeight: '700'
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    color: COLORS.textPrimary
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    height: 46
  },
  passwordInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    height: '100%',
    padding: 0
  },
  eyeBtn: {
    paddingLeft: 10,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center'
  },
  btn: {
    backgroundColor: COLORS.primary,
    height: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22
  },
  btnText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
  footerText: { fontSize: 14, color: COLORS.textSecondary },
  linkText: { fontSize: 14, fontWeight: '700', color: COLORS.primary }
});
