import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
  ScrollView,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import LivyLogo from '../components/LivyLogo';
import { COLORS, RADIUS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

  export default function LoginScreen({ navigation, route }) {
    const { login } = useAuth();
    const [email, setEmail] = useState(route?.params?.prefillEmail || '');
    const [password, setPassword] = useState('');
    const [showPass, setShowPass] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
      if (route?.params?.prefillEmail) {
        setEmail(route.params.prefillEmail);
      }
    }, [route?.params?.prefillEmail]);

    // Forgot Password Modal State
    const [forgotModalVisible, setForgotModalVisible] = useState(false);
    const [resetEmail, setResetEmail] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showNewPass, setShowNewPass] = useState(false);
    const [showConfirmPass, setShowConfirmPass] = useState(false);
    const [resetSubmitting, setResetSubmitting] = useState(false);
    const [resetError, setResetError] = useState('');

    const handleLogin = async () => {
      setError('');
      if (!email.trim() || !password) {
        setError('Please enter both your email and password.');
        return;
      }

      try {
        setSubmitting(true);
        await login(email.trim(), password);
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to connect to Livy server.');
      } finally {
        setSubmitting(false);
      }
    };

    const openForgotModal = () => {
      setResetEmail(email.trim());
      setNewPassword('');
      setConfirmPassword('');
      setResetError('');
      setShowNewPass(false);
      setShowConfirmPass(false);
      setForgotModalVisible(true);
    };

    const handleResetPassword = async () => {
      setResetError('');
      if (!resetEmail.trim()) {
        setResetError('Please enter your registered email address.');
        return;
      }
      if (!newPassword || newPassword.length < 6) {
        setResetError('New password must be at least 6 characters.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setResetError('Passwords do not match. Please verify both fields.');
        return;
      }

      try {
        setResetSubmitting(true);
        const res = await api.post('/auth/forgot-password', {
          email: resetEmail.trim(),
          new_password: newPassword
        });
        setForgotModalVisible(false);
        setEmail(resetEmail.trim());
        setPassword('');
        Alert.alert(
          'Password Reset ♡',
          res.data?.message || 'Your password has been updated. Please sign in with your new password.'
        );
      } catch (err) {
        setResetError(err.response?.data?.message || 'Could not reset password. Please try again.');
      } finally {
        setResetSubmitting(false);
      }
    };

    return (
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.inner}
        >
          <LivyLogo size={68} showWordmark showTagline />

          <View style={styles.card}>
            <Text style={styles.heading}>Welcome back ♡</Text>
            <Text style={styles.sub}>Sign in to enter your little space.</Text>

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle-outline" size={16} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>Email Address</Text>
            <View style={styles.inputRow}>
              <Ionicons name="mail-outline" size={18} color={COLORS.textSecondary} />
              <TextInput
                style={styles.input}
                placeholder="Enter your email"
                placeholderTextColor="#B0A6A9"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <View style={styles.passwordLabelRow}>
              <Text style={styles.label}>Password</Text>
              <TouchableOpacity onPress={openForgotModal} activeOpacity={0.7}>
                <Text style={styles.forgotLinkText}>Forgot Password?</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.inputRow}>
              <Ionicons name="lock-closed-outline" size={18} color={COLORS.textSecondary} />
              <TextInput
                style={styles.input}
                placeholder="Enter your password"
                placeholderTextColor="#B0A6A9"
                secureTextEntry={!showPass}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity onPress={() => setShowPass(!showPass)}>
                <Ionicons
                  name={showPass ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={COLORS.textSecondary}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.loginBtn}
              onPress={handleLogin}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.loginBtnText}>Sign In</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>New to Livy? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text style={styles.linkText}>Create Account</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>

        {/* Forgot Password Modal */}
        <Modal visible={forgotModalVisible} animationType="slide" transparent>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalOverlay}
          >
            <ScrollView contentContainerStyle={styles.modalScrollWrap} keyboardShouldPersistTaps="handled">
              <View style={styles.modalSheet}>
                <View style={styles.sheetHandle} />

                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Reset Password ♡</Text>
                  <TouchableOpacity
                    onPress={() => setForgotModalVisible(false)}
                    style={styles.closeBtn}
                  >
                    <Ionicons name="close" size={20} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                </View>

                <Text style={styles.modalSub}>
                  Enter your registered email and choose a new password for your little space.
                </Text>

                {resetError ? (
                  <View style={styles.errorBox}>
                    <Ionicons name="alert-circle-outline" size={16} color={COLORS.danger} />
                    <Text style={styles.errorText}>{resetError}</Text>
                  </View>
                ) : null}

                <Text style={styles.label}>Registered Email</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="mail-outline" size={18} color={COLORS.textSecondary} />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter your registered email"
                    placeholderTextColor="#B0A6A9"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={resetEmail}
                    onChangeText={setResetEmail}
                  />
                </View>

                <Text style={styles.label}>New Password</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="lock-closed-outline" size={18} color={COLORS.textSecondary} />
                  <TextInput
                    style={styles.input}
                    placeholder="Minimum 6 characters"
                    placeholderTextColor="#B0A6A9"
                    secureTextEntry={!showNewPass}
                    value={newPassword}
                    onChangeText={setNewPassword}
                  />
                  <TouchableOpacity onPress={() => setShowNewPass(!showNewPass)}>
                    <Ionicons
                      name={showNewPass ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={COLORS.textSecondary}
                    />
                  </TouchableOpacity>
                </View>

                <Text style={styles.label}>Confirm New Password</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="checkmark-circle-outline" size={18} color={COLORS.textSecondary} />
                  <TextInput
                    style={styles.input}
                    placeholder="Re-enter your new password"
                    placeholderTextColor="#B0A6A9"
                    secureTextEntry={!showConfirmPass}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                  />
                  <TouchableOpacity onPress={() => setShowConfirmPass(!showConfirmPass)}>
                    <Ionicons
                      name={showConfirmPass ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={COLORS.textSecondary}
                    />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.loginBtn}
                  onPress={handleResetPassword}
                  disabled={resetSubmitting}
                  activeOpacity={0.85}
                >
                  {resetSubmitting ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <Text style={styles.loginBtnText}>Reset Password</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>
    );
  }

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    inner: { flex: 1, justifyContent: 'center', paddingHorizontal: 22 },
    card: {
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      padding: 22,
      marginTop: 26,
      borderWidth: 1,
      borderColor: COLORS.border
    },
    heading: { fontSize: 22, fontWeight: '700', color: COLORS.textPrimary },
    sub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4, marginBottom: 18 },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: COLORS.dangerSoft,
      padding: 12,
      borderRadius: RADIUS.sm,
      marginBottom: 14
    },
    errorText: { color: COLORS.danger, fontSize: 12, flex: 1, fontWeight: '600' },
    label: {
      fontSize: 12,
      fontWeight: '600',
      color: COLORS.textPrimary,
      marginBottom: 6,
      marginTop: 10
    },
    passwordLabelRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 6
    },
    forgotLinkText: {
      fontSize: 12,
      fontWeight: '700',
      color: COLORS.primary
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: COLORS.background,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: RADIUS.sm,
      paddingHorizontal: 12,
      height: 48,
      gap: 10
    },
    input: { flex: 1, fontSize: 14, color: COLORS.textPrimary },
    loginBtn: {
      backgroundColor: COLORS.primary,
      height: 50,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 22
    },
    loginBtnText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
    footerRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      marginTop: 22
    },
    footerText: { fontSize: 14, color: COLORS.textSecondary },
    linkText: { fontSize: 14, fontWeight: '700', color: COLORS.primary },

    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(28, 22, 41, 0.48)',
      justifyContent: 'flex-end'
    },
    modalScrollWrap: {
      flexGrow: 1,
      justifyContent: 'flex-end'
    },
    modalSheet: {
      backgroundColor: COLORS.surface,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 22,
      paddingTop: 12,
      paddingBottom: 34
    },
    sheetHandle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: '#DDD6EA',
      alignSelf: 'center',
      marginBottom: 14
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4
    },
    modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
    modalSub: {
      fontSize: 12.5,
      color: COLORS.textSecondary,
      marginTop: 2,
      marginBottom: 10
    },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: COLORS.background,
      alignItems: 'center',
      justifyContent: 'center'
    }
  });