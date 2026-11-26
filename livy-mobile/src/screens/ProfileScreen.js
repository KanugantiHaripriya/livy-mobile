import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  ActivityIndicator,
  StyleSheet,
  Platform,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { COLORS, RADIUS } from '../constants/theme';
import LivyTopNav from '../components/LivyTopNav';
import api from '../services/api';
import {
  backupToGoogleDrive,
  restoreFromGoogleDrive,
  getLastBackupTimestamp
} from '../services/googleDriveBackup';

export default function ProfileScreen({ navigation }) {
  const { user, updateLocalUser, logout } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  // Google Drive Encrypted Backup & Restore State
  const [lastBackup, setLastBackup] = useState(null);
  const [backupModalMode, setBackupModalMode] = useState(null); // 'backup' | 'restore' | null
  const [passphrase, setPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);

  const startingLetter = (user?.full_name?.trim()?.charAt(0) || 'L').toUpperCase();
  const isFemale = user?.gender?.toLowerCase() === 'female';

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const ts = await getLastBackupTimestamp(user?.id);
        if (active) setLastBackup(ts);
      })();
      return () => {
        active = false;
      };
    }, [user?.id])
  );

  const formatBackupDate = (iso) => {
    if (!iso) return 'Not backed up yet';
    try {
      return new Date(iso).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return iso;
    }
  };

  const openBackupModal = (mode) => {
    setPassphrase('');
    setShowPassphrase(false);
    setBackupModalMode(mode);
  };

  const handleConfirmBackupAction = async () => {
    if (!user?.id) {
      Alert.alert('Session Error', 'Please sign in again before backing up.');
      return;
    }
    if (passphrase.trim().length < 4) {
      Alert.alert('Passphrase Required', 'Enter a passphrase of at least 4 characters.');
      return;
    }

    try {
      setBackupBusy(true);
      if (backupModalMode === 'backup') {
        const result = await backupToGoogleDrive(user.id, passphrase);
        setLastBackup(result.timestamp);
        setBackupModalMode(null);
        setPassphrase('');
        Alert.alert(
          'Backup Complete ♡',
          `Encrypted & saved to Google Drive:\n• ${result.counts.transactions} transactions\n• ${result.counts.tasks} tasks\n• ${result.counts.memories} diary entries\n• ${result.counts.events} important days\n• ${result.counts.documents} vault documents`
        );
      } else if (backupModalMode === 'restore') {
        const result = await restoreFromGoogleDrive(user.id, passphrase);
        setBackupModalMode(null);
        setPassphrase('');
        Alert.alert(
          'Restore Complete ♡',
          `Restored your personal space:\n• ${result.counts.transactions} transactions\n• ${result.counts.tasks} tasks\n• ${result.counts.memories} diary entries\n• ${result.counts.events} important days\n• ${result.counts.documents} vault documents`
        );
      }
    } catch (err) {
      Alert.alert(
        backupModalMode === 'backup' ? 'Backup Failed' : 'Restore Failed',
        err.message || 'Something went wrong with Google Drive.'
      );
    } finally {
      setBackupBusy(false);
    }
  };

  const openEditNameModal = () => {
    setName(user?.full_name || '');
    setModalVisible(true);
  };

  const handleSaveName = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      Alert.alert('Missing Name', 'Please enter your name.');
      return;
    }
    try {
      setSaving(true);
      const res = await api.put('/auth/profile', { full_name: cleanName });
      if (res.data?.user) {
        await updateLocalUser(res.data.user);
      } else {
        await updateLocalUser({ ...user, full_name: cleanName });
      }
      setModalVisible(false);
      Alert.alert('Success ♡', 'Your name has been updated.');
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Could not update name.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Leave your little space for now?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout }
    ]);
  };

  return (
    <View style={styles.container}>
      {/* Unified Livy Top Navigation */}
      <LivyTopNav activeRoute="Profile" />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarOuterRing}>
            <View style={styles.avatarInnerDisc}>
              <Text style={styles.avatarLetter}>{startingLetter}</Text>
            </View>
            <View style={styles.avatarSparkleBadge}>
              <Text style={styles.avatarSparkleText}>✦</Text>
            </View>
          </View>

          <View style={styles.nameRow}>
            <Text style={styles.userName}>{user?.full_name || 'Livy Member'}</Text>
            <TouchableOpacity
              style={styles.editNameBtn}
              onPress={openEditNameModal}
              activeOpacity={0.75}
              accessibilityLabel="Edit Name"
            >
              <Ionicons name="pencil-outline" size={15} color={COLORS.primary} />
            </TouchableOpacity>
          </View>

          <Text style={styles.userEmail}>{user?.email || 'your.space@livy.app'}</Text>

          {/* Gender Badge */}
          <View style={styles.genderBadge}>
            <Text style={styles.genderBadgeEmoji}>{user?.gender === 'Male' ? '🌿' : '🌷'}</Text>
            <Text style={styles.genderBadgeText}>{user?.gender || 'Female'}</Text>
          </View>

          <TouchableOpacity
            style={styles.editNamePill}
            onPress={openEditNameModal}
            activeOpacity={0.8}
          >
            <Ionicons name="create-outline" size={13} color={COLORS.primary} />
            <Text style={styles.editNamePillText}>Edit Name</Text>
          </TouchableOpacity>
        </View>

        {/* Encrypted Google Drive Backup & Restore Card */}
        <View style={styles.backupCard}>
          <View style={styles.backupHeader}>
            <View style={styles.backupIconWrap}>
              <Ionicons name="cloud-done-outline" size={20} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.backupTitle}>Google Drive Backup</Text>
              <Text style={styles.backupSub}>
                AES-256 encrypted • Last saved: {formatBackupDate(lastBackup)}
              </Text>
            </View>
          </View>

          <View style={styles.backupBtnRow}>
            <TouchableOpacity
              style={styles.backupPrimaryBtn}
              onPress={() => openBackupModal('backup')}
              activeOpacity={0.85}
            >
              <Ionicons name="cloud-upload-outline" size={16} color="#FFF" />
              <Text style={styles.backupPrimaryBtnText}>Back Up Now</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.backupSecondaryBtn}
              onPress={() => openBackupModal('restore')}
              activeOpacity={0.85}
            >
              <Ionicons name="cloud-download-outline" size={16} color={COLORS.primary} />
              <Text style={styles.backupSecondaryBtnText}>Restore</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Account Details Card */}
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={styles.infoLeft}>
              <View style={styles.infoIconWrap}>
                <Ionicons name="person-outline" size={16} color={COLORS.primary} />
              </View>
              <Text style={styles.infoLabel}>Gender</Text>
            </View>
            <View style={styles.infoPill}>
              <Text style={styles.infoPillText}>
                {user?.gender === 'Male' ? '🌿 Male' : '🌷 Female'}
              </Text>
            </View>
          </View>
        </View>

        {/* Quick Navigation Links
        <View style={styles.menuCard}>
          {isFemale && (
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => navigation.navigate('Cycle')}
              activeOpacity={0.75}
            >
              <View style={[styles.menuIcon, { backgroundColor: '#FCEEF3' }]}>
                <Ionicons name="flower-outline" size={19} color="#D9759E" />
              </View>
              <Text style={styles.menuLabel}>Cycle & Wellness Tracker</Text>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Vault')}
            activeOpacity={0.75}
          >
            <View style={[styles.menuIcon, { backgroundColor: COLORS.secondary }]}>
              <Ionicons name="shield-checkmark-outline" size={19} color={COLORS.primary} />
            </View>
            <Text style={styles.menuLabel}>Private Documents Vault</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuRow, { borderBottomWidth: 0 }]}
            onPress={() => navigation.navigate('Events')}
            activeOpacity={0.75}
          >
            <View style={[styles.menuIcon, { backgroundColor: COLORS.roseSoft }]}>
              <Ionicons name="gift-outline" size={19} color={COLORS.dangerText} />
            </View>
            <Text style={styles.menuLabel}>Important Days & Reminders</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View> */}

        {/* Sign Out Button */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={19} color={COLORS.dangerText} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Edit Name Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Your Name ♡</Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSub}>
              How would you like Livy to address you in your personal space?
            </Text>

            <Text style={styles.label}>Your Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Priya Sharma"
              placeholderTextColor="#A7A0B5"
              value={name}
              onChangeText={setName}
              autoFocus
              autoCapitalize="words"
            />

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSaveName}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.saveBtnText}>Save Changes</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Encrypted Backup / Restore Passphrase Modal */}
      <Modal visible={Boolean(backupModalMode)} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {backupModalMode === 'backup'
                  ? 'Encrypt & Back Up ♡'
                  : 'Decrypt & Restore ♡'}
              </Text>
              <TouchableOpacity
                onPress={() => !backupBusy && setBackupModalMode(null)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSub}>
              {backupModalMode === 'backup'
                ? 'Choose a secret passphrase to encrypt all your offline records and vault documents before uploading to your Google Drive.'
                : 'Enter the exact secret passphrase you used when creating your Google Drive backup. This will replace current local records on this device.'}
            </Text>

            <Text style={styles.label}>Secret Encryption Passphrase</Text>
            <View style={styles.passphraseWrap}>
              <TextInput
                style={styles.passphraseInput}
                placeholder="Enter passphrase (min. 4 characters)"
                placeholderTextColor="#A7A0B5"
                value={passphrase}
                onChangeText={setPassphrase}
                secureTextEntry={!showPassphrase}
                autoFocus
                editable={!backupBusy}
              />
              <TouchableOpacity
                onPress={() => setShowPassphrase((prev) => !prev)}
                style={styles.eyeBtn}
                activeOpacity={0.7}
                disabled={backupBusy}
              >
                <Ionicons
                  name={showPassphrase ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={COLORS.textSecondary}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleConfirmBackupAction}
              disabled={backupBusy}
              activeOpacity={0.85}
            >
              {backupBusy ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.saveBtnText}>
                  {backupModalMode === 'backup'
                    ? 'Continue with Google Drive'
                    : 'Download & Restore Backup'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 18, paddingBottom: 36 },
  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16
  },
  avatarOuterRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    padding: 3,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#7B3F98',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#7B3F98',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 4
  },
  avatarInnerDisc: {
    width: '100%',
    height: '100%',
    borderRadius: 34,
    backgroundColor: '#F3E9FA',
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarLetter: {
    fontSize: 32,
    fontWeight: '800',
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Georgia-BoldItalic' : 'serif',
    color: '#4A235A'
  },
  avatarSparkleBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#7B3F98',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarSparkleText: {
    fontSize: 10,
    color: '#FFFFFF',
    fontWeight: '800',
    marginTop: -1
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2
  },
  userName: {
    fontSize: 21,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    color: COLORS.textPrimary
  },
  editNameBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DED4F2'
  },
  userEmail: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  genderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F3E9FA',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: '#DEC8EE',
    marginTop: 8,
    marginBottom: 4
  },
  genderBadgeEmoji: { fontSize: 13 },
  genderBadgeText: { fontSize: 12.5, fontWeight: '700', color: '#4A235A' },
  editNamePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#DFD3F4'
  },
  editNamePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary
  },
  backupCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  backupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14
  },
  backupIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center'
  },
  backupTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  backupSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2
  },
  backupBtnRow: {
    flexDirection: 'row',
    gap: 10
  },
  backupPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 11,
    borderRadius: RADIUS.md
  },
  backupPrimaryBtnText: {
    color: '#FFF',
    fontSize: 13.5,
    fontWeight: '700'
  },
  backupSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.secondary,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#DFD3F4'
  },
  backupSecondaryBtnText: {
    color: COLORS.primary,
    fontSize: 13.5,
    fontWeight: '700'
  },
  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  infoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  infoIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center'
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary
  },
  infoPill: {
    backgroundColor: '#F3E9FA',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: '#DEC8EE'
  },
  infoPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4A235A'
  },
  menuCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 20
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 12
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  menuLabel: { flex: 1, fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.roseSoft,
    paddingVertical: 14,
    borderRadius: RADIUS.md
  },
  logoutText: { fontSize: 14.5, fontWeight: '700', color: COLORS.dangerText },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(28, 22, 41, 0.48)',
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
    marginBottom: 8
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center'
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 12,
    marginBottom: 6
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
  passphraseWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingLeft: 14,
    paddingRight: 6,
    height: 46
  },
  passphraseInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    height: '100%'
  },
  eyeBtn: {
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center'
  },
  passphraseWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingLeft: 14,
    paddingRight: 6,
    height: 46
  },
  passphraseInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    height: '100%'
  },
  eyeBtn: {
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center'
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    height: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20
  },
  saveBtnText: { color: '#FFF', fontSize: 15, fontWeight: '700' }
});

