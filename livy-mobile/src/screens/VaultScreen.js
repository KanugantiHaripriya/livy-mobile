
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Image,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Platform,
  Alert,
  KeyboardAvoidingView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useFocusEffect } from '@react-navigation/native';
import api from '../services/api';
import { COLORS, RADIUS } from '../constants/theme';
import LivyTopNav from '../components/LivyTopNav';

const DOC_CATEGORIES = ['Identity', 'Academic', 'Financial', 'Medical', 'Personal', 'Other'];
const FILTER_TABS = ['All', ...DOC_CATEGORIES];

export default function VaultScreen() {
  const [documents, setDocuments] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Upload Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [category, setCategory] = useState('Identity');
  const [description, setDescription] = useState('');
  const [pickedFile, setPickedFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  // In-App Preview & Download Action State
  const [previewDoc, setPreviewDoc] = useState(null);
  const [busyDocId, setBusyDocId] = useState(null);

  const todayHeaderLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });

  const getMimeFromFilename = (filename) => {
    if (!filename) return 'application/octet-stream';
    const ext = filename.split('.').pop()?.toLowerCase();
    const map = {
      pdf: 'application/pdf',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      heic: 'image/heic',
      heif: 'image/heif',
      gif: 'image/gif',
      bmp: 'image/bmp',
      svg: 'image/svg+xml',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ppt: 'application/vnd.ms-powerpoint',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      txt: 'text/plain',
      csv: 'text/csv'
    };
    return ext && map[ext] ? map[ext] : 'application/octet-stream';
  };

  const isImageDoc = (doc) => {
    const mime = (doc?.mime_type || '').toLowerCase();
    const name = (doc?.original_filename || '').toLowerCase();
    return mime.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|heic|heif|bmp|svg)$/i.test(name);
  };

  const getCategoryStyle = (cat) => {
    switch (cat) {
      case 'Identity':
        return { bg: COLORS.secondary, text: COLORS.primary, icon: 'card-outline' };
      case 'Financial':
      case 'Finance':
        return { bg: COLORS.sageSoft, text: COLORS.sage, icon: 'cash-outline' };
      case 'Medical':
        return { bg: COLORS.roseSoft, text: COLORS.dangerText, icon: 'medkit-outline' };
      case 'Academic':
      case 'Education':
        return { bg: COLORS.amberSoft, text: COLORS.amberText, icon: 'school-outline' };
      case 'Work':
        return { bg: '#EAE6F8', text: '#6C48B5', icon: 'briefcase-outline' };
      default:
        return { bg: COLORS.secondary, text: COLORS.primary, icon: 'folder-outline' };
    }
  };

  const fetchDocuments = async () => {
    try {
      const res = await api.get('/documents');
      setDocuments(res.data.documents || []);
    } catch (err) {
      console.log('Fetch documents error:', err.response?.data || err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchDocuments();
    }, [])
  );

  // Resolves the locally stored file URI from SQLite
  const getLocalDocumentUri = async (doc) => {
    if (doc.local_uri) {
      const info = await FileSystem.getInfoAsync(doc.local_uri);
      if (info.exists) {
        return doc.local_uri;
      }
    }
    throw new Error(
      'File not found on this device. If you recently restored a backup, ensure document files were included.'
    );
  };

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true
      });
      if (!result.canceled && result.assets?.length > 0) {
        const asset = result.assets[0];
        const rawName = asset.name || 'document.pdf';
        const rawMime = asset.mimeType || getMimeFromFilename(rawName);
        setPickedFile({
          ...asset,
          name: rawName,
          mimeType: rawMime
        });
        if (!docTitle.trim()) {
          setDocTitle(rawName.replace(/\.[^/.]+$/, ''));
        }
      }
    } catch (err) {
      Alert.alert('Picker Error', 'Could not open file picker.');
    }
  };

  const handleUpload = async () => {
    if (!pickedFile) {
      Alert.alert('Select a File', 'Please choose a PDF, image, or document first.');
      return;
    }

    const cleanTitle = (docTitle.trim() || pickedFile.name || 'Untitled Document').trim();
    const fileName = pickedFile.name || 'document.pdf';
    const fileMime = pickedFile.mimeType || getMimeFromFilename(fileName);

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('title', cleanTitle);
      formData.append('category', category || 'Personal');
      if (description && description.trim()) {
        formData.append('description', description.trim());
      }
      formData.append('file', {
        uri: pickedFile.uri,
        name: fileName,
        type: fileMime
      });

      await api.post('/documents', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      setDocTitle('');
      setDescription('');
      setPickedFile(null);
      setModalVisible(false);
      Alert.alert('Stored Safely ♡', 'Your document has been added to your private vault.');
      fetchDocuments();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Could not upload document.';
      Alert.alert('Upload Failed', msg);
    } finally {
      setUploading(false);
    }
  };

  const handleViewDocument = async (doc) => {
    try {
      setBusyDocId(doc.id);
      const localUri = await getLocalDocumentUri(doc);

      if (isImageDoc(doc)) {
        setPreviewDoc({ ...doc, localUri });
      } else {
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(localUri, {
            mimeType: doc.mime_type || 'application/pdf',
            dialogTitle: `Open "${doc.title}"`
          });
        } else {
          Alert.alert('Saved Offline', `Stored at: ${doc.original_filename}`);
        }
      }
    } catch (err) {
      Alert.alert('Could Not Open Document', err.message);
    } finally {
      setBusyDocId(null);
    }
  };

  const handleShareToWhatsApp = async (doc) => {
    try {
      setBusyDocId(doc.id);
      const localUri = await getLocalDocumentUri(doc);
      const canShare = await Sharing.isAvailableAsync();

      if (canShare) {
        await Sharing.shareAsync(localUri, {
          mimeType: doc.mime_type || 'application/octet-stream',
          dialogTitle: `Share "${doc.title}"`
        });
      } else {
        Alert.alert('Sharing Unavailable', 'Sharing is not supported on this device.');
      }
    } catch (err) {
      Alert.alert('Share Failed', err.message);
    } finally {
      setBusyDocId(null);
    }
  };

  const handleDelete = (id, title) => {
    Alert.alert('Delete Document', `Permanently remove "${title}" from your vault?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/documents/${id}`);
            fetchDocuments();
          } catch (err) {
            Alert.alert('Error', err.response?.data?.message || 'Could not delete document.');
          }
        }
      }
    ]);
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const filteredDocuments = documents.filter((doc) => {
    const matchesCat = selectedCategory === 'All' || doc.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (doc.title || '').toLowerCase().includes(q) ||
      (doc.category || '').toLowerCase().includes(q) ||
      (doc.description || '').toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const getTabCount = (tab) => {
    if (tab === 'All') return documents.length;
    return documents.filter((d) => d.category === tab).length;
  };

  return (
    <View style={styles.container}>
      {/* Unified Livy Top Navigation */}
      <LivyTopNav activeRoute="Vault" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchDocuments();
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Top Label Header Wrapper (Matching Tasks, Diary, Events, Money & Cycle) */}
        <View style={styles.headerWrapper}>
          <View style={styles.headerTopRow}>
            <View style={styles.focusTag}>
              <Ionicons name="heart" size={11} color={COLORS.primary} />
              <Text style={styles.focusTagText}>SAFE KEEPSAKES</Text>
            </View>
            <View style={styles.todayBadge}>
              <Ionicons name="calendar-outline" size={12} color={COLORS.textSecondary} />
              <Text style={styles.todayBadgeText}>{todayHeaderLabel}</Text>
            </View>
          </View>

          <Text style={styles.pageTitle}>
            Private Vault<Text style={styles.dot}> </Text>🔐
          </Text>
          <Text style={styles.pageSub}>
            {documents.length} {documents.length === 1 ? 'document' : 'documents'} stored safely ♡
          </Text>
        </View>

        {/* Soft Lavender Overview Card */}
        <View style={styles.highlightCard}>
          <View style={styles.highlightTop}>
            <View style={styles.highlightLabelRow}>
              <Ionicons name="shield-checkmark" size={14} color={COLORS.primary} />
              <Text style={styles.highlightOverline}>ENCRYPTED KEEPSAKES</Text>
            </View>
            <TouchableOpacity onPress={() => setModalVisible(true)} style={styles.uploadChipBtn}>
              <Text style={styles.uploadChipText}>+ Add File</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.highlightText}>
            Keep IDs, bills & medical records handy—view or share in one tap ♡
          </Text>
        </View>

        {/* Search Input */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={17} color={COLORS.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search saved documents..."
            placeholderTextColor="#A7A0B5"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={17} color="#B3A9C4" />
            </TouchableOpacity>
          )}
        </View>

        {/* Category Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTER_TABS.map((tab) => {
            const isActive = selectedCategory === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => setSelectedCategory(tab)}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                  {tab}
                </Text>
                <View style={[styles.countChip, isActive && styles.countChipActive]}>
                  <Text style={[styles.countChipText, isActive && styles.countChipTextActive]}>
                    {getTabCount(tab)}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 40 }} />
        ) : filteredDocuments.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="folder-open-outline" size={26} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>
              {searchQuery
                ? 'No matching files found'
                : selectedCategory === 'All'
                ? 'Your vault is empty ♡'
                : `No ${selectedCategory.toLowerCase()} files yet`}
            </Text>
            <Text style={styles.emptyDesc}>
              {searchQuery
                ? 'Try a different keyword or clear your search filter.'
                : 'Tap the + button below to store your first PDF or image document.'}
            </Text>
          </View>
        ) : (
          filteredDocuments.map((doc) => {
            const isBusy = busyDocId === doc.id;
            const sizeText = formatFileSize(doc.file_size);
            const catStyle = getCategoryStyle(doc.category);
            const isImg = isImageDoc(doc);

            return (
              <View key={doc.id} style={styles.docCard}>
                <TouchableOpacity
                  style={styles.docTopRow}
                  onPress={() => handleViewDocument(doc)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.docIcon, { backgroundColor: catStyle.bg }]}>
                    <Ionicons
                      name={isImg ? 'image-outline' : 'document-text-outline'}
                      size={21}
                      color={catStyle.text}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <View style={styles.titleRow}>
                      <Text style={styles.docTitle} numberOfLines={1}>
                        {doc.title}
                      </Text>
                      <View style={styles.fileTypeBadge}>
                        <Text style={styles.fileTypeText}>{isImg ? 'IMG' : 'DOC'}</Text>
                      </View>
                    </View>

                    <View style={styles.docMetaRow}>
                      <View style={[styles.categoryTag, { backgroundColor: catStyle.bg }]}>
                        <Text style={[styles.categoryTagText, { color: catStyle.text }]}>
                          {doc.category}
                        </Text>
                      </View>
                      <Text style={styles.docMeta}>
                        {sizeText ? `${sizeText} • ` : ''}
                        {String(doc.created_at || '').slice(0, 10)}
                      </Text>
                    </View>

                    {doc.description ? (
                      <Text style={styles.docNotes} numberOfLines={1}>
                        {doc.description}
                      </Text>
                    ) : null}
                  </View>
                </TouchableOpacity>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.viewBtn}
                    onPress={() => handleViewDocument(doc)}
                    disabled={isBusy}
                    activeOpacity={0.8}
                  >
                    {isBusy ? (
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    ) : (
                      <>
                        <Ionicons name="eye-outline" size={16} color={COLORS.primary} />
                        <Text style={styles.viewBtnText}>View</Text>
                      </>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.whatsappBtn}
                    onPress={() => handleShareToWhatsApp(doc)}
                    disabled={isBusy}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="share-social-outline" size={16} color="#1B7A43" />
                    <Text style={styles.whatsappBtnText}>Share</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDelete(doc.id, doc.title)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="trash-outline" size={16} color={COLORS.dangerText} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={26} color="#FFF" />
      </TouchableOpacity>

      {/* In-App Image Document Viewer Modal */}
      <Modal visible={Boolean(previewDoc)} animationType="fade" transparent>
        <View style={styles.previewOverlay}>
          <View style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <Text style={styles.previewTitle} numberOfLines={1}>
                {previewDoc?.title || 'Document Preview'}
              </Text>
              <TouchableOpacity onPress={() => setPreviewDoc(null)}>
                <Ionicons name="close-circle" size={28} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {previewDoc?.localUri ? (
              <Image
                source={{ uri: previewDoc.localUri }}
                style={styles.previewImage}
                resizeMode="contain"
              />
            ) : null}

            <TouchableOpacity
              style={[styles.whatsappBtn, { height: 46, justifyContent: 'center', marginTop: 12 }]}
              onPress={() => {
                const target = previewDoc;
                setPreviewDoc(null);
                if (target) handleShareToWhatsApp(target);
              }}
            >
              <Ionicons name="share-social-outline" size={18} color="#1B7A43" />
              <Text style={[styles.whatsappBtnText, { fontSize: 14 }]}>Share</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Upload Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <ScrollView contentContainerStyle={styles.modalScrollWrap}>
            <View style={styles.modalSheet}>
              <View style={styles.sheetHandle} />

              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Upload to Vault ♡</Text>
                <TouchableOpacity
                  onPress={() => {
                    setModalVisible(false);
                    setPickedFile(null);
                    setDocTitle('');
                    setDescription('');
                  }}
                >
                  <Ionicons name="close" size={24} color={COLORS.textSecondary} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.filePickerBox} onPress={handlePickDocument}>
                <Ionicons
                  name={pickedFile ? 'checkmark-circle' : 'cloud-upload-outline'}
                  size={28}
                  color={COLORS.primary}
                />
                <Text style={styles.filePickerTitle}>
                  {pickedFile ? pickedFile.name : 'Tap to Choose File (PDF, Image, Word, Docs)'}
                </Text>
                <Text style={styles.filePickerSub}>Max 15 MB • Stored privately</Text>
              </TouchableOpacity>

              <Text style={styles.label}>Document Label</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Passport Copy"
                placeholderTextColor="#A7A0B5"
                value={docTitle}
                onChangeText={setDocTitle}
              />

              <Text style={styles.label}>Category</Text>
              <View style={styles.pillGroup}>
                {DOC_CATEGORIES.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.selectPill, category === cat && styles.selectPillActive]}
                    onPress={() => setCategory(cat)}
                  >
                    <Text style={[styles.selectText, category === cat && styles.selectTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Note (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Valid until 2032"
                placeholderTextColor="#A7A0B5"
                value={description}
                onChangeText={setDescription}
              />

              <TouchableOpacity style={styles.saveBtn} onPress={handleUpload} disabled={uploading}>
                {uploading ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.saveBtnText}>Save to Vault</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 18, paddingBottom: 96 },

  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 10,
    elevation: 5
  },

  headerWrapper: { marginBottom: 16 },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8
  },
  focusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full
  },
  focusTagText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: COLORS.primary
  },
  todayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  todayBadgeText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary
  },
  pageTitle: {
    fontSize: 25,
    fontWeight: '700',
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Georgia-BoldItalic' : 'serif',
    color: '#4A235A',
    letterSpacing: 0.4
  },
  dot: { color: COLORS.primary },
  pageSub: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },

  highlightCard: {
    backgroundColor: COLORS.secondary,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E5DCF7'
  },
  highlightTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6
  },
  highlightLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  highlightOverline: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.primary
  },
  uploadChipBtn: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full
  },
  uploadChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.primary
  },
  highlightText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    lineHeight: 18
  },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.full,
    paddingHorizontal: 14,
    height: 42,
    marginBottom: 12,
    gap: 8
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: COLORS.textPrimary
  },

  filterRow: { flexDirection: 'row', gap: 8, paddingBottom: 14 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  filterPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary
  },
  filterText: { fontSize: 12.5, fontWeight: '600', color: COLORS.textSecondary },
  filterTextActive: { color: '#FFF' },
  countChip: {
    backgroundColor: COLORS.background,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: RADIUS.full
  },
  countChipActive: {
    backgroundColor: 'rgba(255,255,255,0.22)'
  },
  countChipText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  countChipTextActive: { color: '#FFF' },

  docCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  docTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12
  },
  docIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  docTitle: { fontSize: 14.5, fontWeight: '700', color: COLORS.textPrimary, flex: 1 },
  fileTypeBadge: {
    backgroundColor: COLORS.background,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  fileTypeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: COLORS.textSecondary
  },
  docMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 5
  },
  categoryTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.sm
  },
  categoryTagText: {
    fontSize: 10.5,
    fontWeight: '700'
  },
  docMeta: { fontSize: 11.5, color: COLORS.textSecondary },
  docNotes: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
    marginTop: 4
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  viewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.secondary,
    paddingVertical: 9,
    borderRadius: RADIUS.sm
  },
  viewBtnText: { fontSize: 12.5, fontWeight: '700', color: COLORS.primary },
  whatsappBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#E5F7EC',
    paddingVertical: 9,
    borderRadius: RADIUS.sm
  },
  whatsappBtnText: { fontSize: 12.5, fontWeight: '700', color: '#1B7A43' },
  deleteBtn: {
    width: 38,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.roseSoft,
    borderRadius: RADIUS.sm
  },

  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 6
  },
  emptyIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
  emptyDesc: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', marginTop: 4 },

  previewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(28, 22, 41, 0.65)',
    justifyContent: 'center',
    padding: 18
  },
  previewCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  previewTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, flex: 1 },
  previewImage: {
    width: '100%',
    height: 360,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.background
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(28, 22, 41, 0.45)',
    justifyContent: 'flex-end'
  },
  modalScrollWrap: {
    flexGrow: 1,
    justifyContent: 'flex-end'
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 22,
    paddingTop: 12,
    paddingBottom: 34
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DDD6EA',
    alignSelf: 'center',
    marginBottom: 12
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
  filePickerBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.primary,
    backgroundColor: COLORS.secondary,
    borderRadius: RADIUS.md,
    padding: 18,
    alignItems: 'center',
    marginBottom: 4
  },
  filePickerTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.primary,
    marginTop: 8,
    textAlign: 'center'
  },
  filePickerSub: { fontSize: 11.5, color: COLORS.textSecondary, marginTop: 3 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary, marginTop: 12, marginBottom: 6 },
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
  pillGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  selectPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  selectPillActive: { backgroundColor: COLORS.secondary, borderColor: COLORS.primary },
  selectText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  selectTextActive: { color: COLORS.primary },
  saveBtn: {
    backgroundColor: COLORS.primary,
    height: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22
  },
  saveBtnText: { color: '#FFF', fontSize: 15, fontWeight: '700' }
});