import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Platform,
  Alert,
  KeyboardAvoidingView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import api from '../services/api';
import { COLORS, RADIUS } from '../constants/theme';
import LivyTopNav from '../components/LivyTopNav';

const MOOD_TAGS = ['Calm', 'Happy', 'Grateful', 'Peaceful', 'Inspired'];
const CATEGORY_TAGS = ['Personal', 'Everyday moments', 'Dreams', 'Self-Care'];

export default function MomentsScreen() {
  const [memories, setMemories] = useState([]);
  const [activeFilter, setActiveFilter] = useState('All'); // All | Diary | Quote | Favorites
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Add / Edit Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingMemoryId, setEditingMemoryId] = useState(null);
  const [entryType, setEntryType] = useState('Diary'); // 'Diary' | 'Quote'
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [quoteAuthor, setQuoteAuthor] = useState('');
  const [mood, setMood] = useState('Calm');
  const [category, setCategory] = useState('Personal');
  const [saving, setSaving] = useState(false);

  const todayHeaderLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });

  const fetchMemories = async () => {
    try {
      const res = await api.get('/memories');
      setMemories(res.data.memories || []);
    } catch (err) {
      console.log('Fetch memories error:', err.response?.data || err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchMemories();
    }, [])
  );

  const openAddModal = () => {
    setEditingMemoryId(null);
    setEntryType('Diary');
    setTitle('');
    setContent('');
    setQuoteAuthor('');
    setMood('Calm');
    setCategory('Personal');
    setModalVisible(true);
  };

  const openEditModal = (item) => {
    setEditingMemoryId(item.id);
    setEntryType(item.entry_type || 'Diary');
    setTitle(item.title || '');
    setContent(item.content || '');
    setQuoteAuthor(item.quote_author || '');
    setMood(item.mood || 'Calm');
    setCategory(item.category || 'Personal');
    setModalVisible(true);
  };

  const handleSaveMemory = async () => {
    if (!content.trim()) {
      Alert.alert(
        entryType === 'Diary' ? 'Empty Entry' : 'Empty Quote',
        entryType === 'Diary'
          ? 'Please write a few words for your diary entry.'
          : 'Please enter the quotation text.'
      );
      return;
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const cleanTitle = title.trim() || (entryType === 'Diary' ? 'Daily Reflection' : 'Favorite Quote');

    try {
      setSaving(true);
      const payload = {
        title: cleanTitle,
        entry_type: entryType,
        content: content.trim(),
        quote_author: entryType === 'Quote' ? quoteAuthor.trim() || 'Unknown' : null,
        mood,
        memory_date: todayStr,
        category,
        is_favorite: false
      };

      if (editingMemoryId) {
        await api.put(`/memories/${editingMemoryId}`, payload);
      } else {
        await api.post('/memories', payload);
      }

      setModalVisible(false);
      setEditingMemoryId(null);
      setTitle('');
      setContent('');
      setQuoteAuthor('');
      fetchMemories();
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      Alert.alert('Save Failed', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFavorite = async (id) => {
    try {
      await api.patch(`/memories/${id}/favorite`);
      fetchMemories();
    } catch (err) {
      console.log('Favorite toggle error:', err.message);
    }
  };

  const handleDelete = (id) => {
    Alert.alert('Delete Moment', 'Remove this saved memory permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/memories/${id}`);
            fetchMemories();
          } catch (err) {
            Alert.alert('Error', 'Could not delete entry.');
          }
        }
      }
    ]);
  };

  const diaryCount = memories.filter((m) => m.entry_type === 'Diary').length;
  const quoteCount = memories.filter((m) => m.entry_type === 'Quote').length;
  const favCount = memories.filter((m) => Boolean(m.is_favorite)).length;

  const filtered = memories.filter((m) => {
    if (activeFilter === 'Diary') return m.entry_type === 'Diary';
    if (activeFilter === 'Quote') return m.entry_type === 'Quote';
    if (activeFilter === 'Favorites') return Boolean(m.is_favorite);
    return true;
  });

  const getTabCount = (key) => {
    if (key === 'All') return memories.length;
    if (key === 'Diary') return diaryCount;
    if (key === 'Quote') return quoteCount;
    return favCount;
  };

  const latestMemory = memories[0] || null;

  return (
    <View style={styles.container}>
      {/* Unified Livy Top Navigation */}
      <LivyTopNav activeRoute="Moments" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchMemories();
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Top Label Header Wrapper (Matching My Tasks) */}
        <View style={styles.headerWrapper}>
          <View style={styles.headerTopRow}>
            <View style={styles.focusTag}>
              <Ionicons name="heart" size={11} color={COLORS.primary} />
              <Text style={styles.focusTagText}>QUIET REFLECTIONS</Text>
            </View>
            <View style={styles.todayBadge}>
              <Ionicons name="calendar-outline" size={12} color={COLORS.textSecondary} />
              <Text style={styles.todayBadgeText}>{todayHeaderLabel}</Text>
            </View>
          </View>

          <Text style={styles.pageTitle}>
            Diary & Quotes<Text style={styles.dot}> </Text>📖
          </Text>
          <Text style={styles.pageSub}>
            {diaryCount} notes • {quoteCount} quotes saved ♡
          </Text>
        </View>

        {/* Soft Lavender Highlight Card */}
        <View style={styles.highlightCard}>
          <View style={styles.highlightTop}>
            <View style={styles.highlightLabelRow}>
              <Ionicons name="heart" size={13} color={COLORS.primary} />
              <Text style={styles.highlightOverline}>LITTLE KEEPSAKES</Text>
            </View>
            <TouchableOpacity onPress={openAddModal} style={styles.writeChipBtn}>
              <Text style={styles.writeChipText}>+ New Note</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.highlightText} numberOfLines={2}>
            {latestMemory
              ? latestMemory.entry_type === 'Quote'
                ? `"${latestMemory.content}"`
                : `${latestMemory.title} — ${latestMemory.content}`
              : 'Capture a quiet reflection or a line worth keeping ♡'}
          </Text>
        </View>

        {/* Filter Pills with Counters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {[
            { key: 'All', label: 'All' },
            { key: 'Diary', label: 'Diary' },
            { key: 'Quote', label: 'Quotes' },
            { key: 'Favorites', label: 'Loved ♡' }
          ].map((tab) => {
            const isActive = activeFilter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => setActiveFilter(tab.key)}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.filterText, activeFilter === tab.key && styles.filterTextActive]}
                >
                  {tab.label}
                </Text>
                <View style={[styles.countChip, isActive && styles.countChipActive]}>
                  <Text style={[styles.countChipText, isActive && styles.countChipTextActive]}>
                    {getTabCount(tab.key)}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 40 }} />
        ) : filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="book-outline" size={26} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>A quiet page awaits ♡</Text>
            <Text style={styles.emptyDesc}>
              Tap the + button below to capture a personal thought or a quote you love.
            </Text>
          </View>
        ) : (
          filtered.map((item) => {
            const isQuote = item.entry_type === 'Quote';
            return (
              <View
                key={item.id}
                style={[styles.memoryCard, isQuote && styles.quoteCardHighlight]}
              >
                <View style={styles.cardTop}>
                  <View style={styles.typeBadge}>
                    <Ionicons
                      name={isQuote ? 'heart-outline' : 'book-outline'}
                      size={12}
                      color={COLORS.primary}
                    />
                    <Text style={styles.typeBadgeText}>
                      {isQuote ? 'Quotation' : 'Diary'}
                    </Text>
                  </View>

                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      onPress={() => handleToggleFavorite(item.id)}
                      style={styles.actionBtn}
                    >
                      <Ionicons
                        name={item.is_favorite ? 'heart' : 'heart-outline'}
                        size={18}
                        color={item.is_favorite ? COLORS.dangerText : '#B3A9C4'}
                      />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => openEditModal(item)}
                      style={styles.actionBtn}
                    >
                      <Ionicons name="pencil-outline" size={16} color={COLORS.primary} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => handleDelete(item.id)}
                      style={styles.actionBtn}
                    >
                      <Ionicons name="trash-outline" size={16} color="#B3A9C4" />
                    </TouchableOpacity>
                  </View>
                </View>

                {!isQuote && item.title ? (
                  <Text style={styles.diaryTitle}>{item.title}</Text>
                ) : null}

                <Text style={[styles.memoryBody, isQuote && styles.quoteBody]}>
                  {isQuote ? `"${item.content}"` : item.content}
                </Text>

                <View style={styles.cardFooter}>
                  <Text style={styles.footerMeta}>
                    {isQuote && item.quote_author
                      ? `— ${item.quote_author}`
                      : `${String(item.memory_date || '').slice(0, 10)}${item.category ? ` • ${item.category}` : ''}`}
                  </Text>
                  {item.mood ? (
                    <View style={styles.moodChip}>
                      <Text style={styles.moodTagText}>{item.mood}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={openAddModal}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={26} color="#FFF" />
      </TouchableOpacity>

      {/* Add / Edit Diary / Quote Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <ScrollView contentContainerStyle={styles.modalScrollWrap}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {editingMemoryId ? 'Edit Moment ✎' : 'Capture a Moment ♡'}
                </Text>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Ionicons name="close" size={24} color={COLORS.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Diary vs Quote Switch */}
              <View style={styles.switchRow}>
                <TouchableOpacity
                  style={[styles.switchBtn, entryType === 'Diary' && styles.switchBtnActive]}
                  onPress={() => setEntryType('Diary')}
                >
                  <Text style={[styles.switchText, entryType === 'Diary' && styles.switchTextActive]}>
                    📖 Diary Entry
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.switchBtn, entryType === 'Quote' && styles.switchBtnActive]}
                  onPress={() => setEntryType('Quote')}
                >
                  <Text style={[styles.switchText, entryType === 'Quote' && styles.switchTextActive]}>
                    ♡ Quotation
                  </Text>
                </TouchableOpacity>
              </View>

              {entryType === 'Diary' ? (
                <>
                  <Text style={styles.label}>Title (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., A peaceful evening walk"
                    placeholderTextColor="#A7A0B5"
                    value={title}
                    onChangeText={setTitle}
                  />
                </>
              ) : (
                <>
                  <Text style={styles.label}>Author / Source</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., Winston Churchill"
                    placeholderTextColor="#A7A0B5"
                    value={quoteAuthor}
                    onChangeText={setQuoteAuthor}
                  />
                </>
              )}

              <Text style={styles.label}>
                {entryType === 'Diary' ? 'Your Reflection' : 'Quotation Text'}
              </Text>
              <TextInput
                style={styles.textArea}
                placeholder={
                  entryType === 'Diary'
                    ? 'Write freely about your day...'
                    : 'Type the quote you want to remember...'
                }
                placeholderTextColor="#A7A0B5"
                multiline
                value={content}
                onChangeText={setContent}
              />

              <Text style={styles.label}>Category</Text>
              <View style={styles.moodWrap}>
                {CATEGORY_TAGS.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.moodPill, category === cat && styles.moodPillActive]}
                    onPress={() => setCategory(cat)}
                  >
                    <Text style={[styles.moodPillText, category === cat && styles.moodPillTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Mood Vibe</Text>
              <View style={styles.moodWrap}>
                {MOOD_TAGS.map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.moodPill, mood === m && styles.moodPillActive]}
                    onPress={() => setMood(m)}
                  >
                    <Text style={[styles.moodPillText, mood === m && styles.moodPillTextActive]}>
                      {m}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveMemory} disabled={saving}>
                {saving ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.saveBtnText}>
                    {editingMemoryId
                      ? 'Update Moment'
                      : entryType === 'Diary'
                      ? 'Save Diary Entry'
                      : 'Save Quotation'}
                  </Text>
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
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5DCF7'
  },
  highlightTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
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
  writeChipBtn: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full
  },
  writeChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.primary
  },
  highlightText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    lineHeight: 19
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
  filterPillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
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

  memoryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  quoteCardHighlight: {
    backgroundColor: '#F7F3FD',
    borderColor: '#E1D6F5'
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full
  },
  typeBadgeText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionBtn: { padding: 4 },
  diaryTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 6 },
  memoryBody: { fontSize: 13.5, color: COLORS.textPrimary, lineHeight: 20 },
  quoteBody: {
    fontSize: 14.5,
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    color: COLORS.textPrimary,
    lineHeight: 22
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  footerMeta: { fontSize: 11.5, fontWeight: '600', color: COLORS.textSecondary },
  moodChip: {
    backgroundColor: COLORS.background,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  moodTagText: { fontSize: 11, fontWeight: '600', color: COLORS.primary },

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
    paddingBottom: 34
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
  switchRow: { flexDirection: 'row', gap: 10, marginBottom: 6 },
  switchBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center'
  },
  switchBtnActive: { backgroundColor: COLORS.secondary, borderColor: COLORS.primary },
  switchText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  switchTextActive: { color: COLORS.primary },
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
  textArea: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 12,
    minHeight: 96,
    textAlignVertical: 'top',
    fontSize: 14,
    color: COLORS.textPrimary
  },
  moodWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moodPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  moodPillActive: { backgroundColor: COLORS.secondary, borderColor: COLORS.primary },
  moodPillText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  moodPillTextActive: { color: COLORS.primary },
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