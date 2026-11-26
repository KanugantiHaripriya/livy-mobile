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
import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect } from '@react-navigation/native';
import api from '../services/api';
import { COLORS, RADIUS } from '../constants/theme';
import LivyTopNav from '../components/LivyTopNav';

const EVENT_CATEGORIES = ['Birthday', 'Anniversary', 'Milestone', 'Holiday', 'Other'];

export default function EventsScreen() {
  const [events, setEvents] = useState([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Add / Edit Event Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingEventId, setEditingEventId] = useState(null);
  const [title, setTitle] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [category, setCategory] = useState('Birthday');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const todayHeaderLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });

  const formatDateForAPI = (dateObj) => {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatDateDisplay = (dateObj) => {
    return dateObj.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const fetchEvents = async () => {
    try {
      const res = await api.get('/events');
      setEvents(res.data.events || []);
    } catch (err) {
      console.log('Fetch events error:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchEvents();
    }, [])
  );

  const openAddModal = () => {
    setEditingEventId(null);
    setTitle('');
    setSelectedDate(new Date());
    setCategory('Birthday');
    setNotes('');
    setShowDatePicker(false);
    setModalVisible(true);
  };

  const openEditModal = (ev) => {
    setEditingEventId(ev.id);
    setTitle(ev.title || '');
    setCategory(ev.category || 'Birthday');
    setNotes(ev.notes || '');
    setShowDatePicker(false);
    if (ev.event_date) {
      const d = new Date(`${String(ev.event_date).slice(0, 10)}T00:00:00`);
      setSelectedDate(isNaN(d.getTime()) ? new Date() : d);
    } else {
      setSelectedDate(new Date());
    }
    setModalVisible(true);
  };

  const handleDateChange = (event, pickedDate) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (pickedDate) {
      setSelectedDate(pickedDate);
    }
  };

  const handleSaveEvent = async () => {
    if (!title.trim()) {
      Alert.alert('Missing Details', 'Please enter a name or occasion for this special day.');
      return;
    }
    try {
      setSaving(true);
      const payload = {
        title: title.trim(),
        event_date: formatDateForAPI(selectedDate),
        category,
        notes: notes.trim() || null
      };

      if (editingEventId) {
        await api.put(`/events/${editingEventId}`, payload);
      } else {
        await api.post('/events', payload);
      }

      setModalVisible(false);
      setEditingEventId(null);
      setTitle('');
      setNotes('');
      fetchEvents();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Could not save event.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id, evTitle) => {
    Alert.alert('Remove Date', `Delete "${evTitle}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/events/${id}`);
            fetchEvents();
          } catch (err) {
            Alert.alert('Error', 'Could not delete event.');
          }
        }
      }
    ]);
  };

  const getDaysDiff = (dateStr) => {
    const clean = String(dateStr).slice(0, 10);
    const target = new Date(`${clean}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((target - today) / (1000 * 60 * 60 * 24));
  };

  const getDaysAway = (dateStr) => {
    const diff = getDaysDiff(dateStr);
    if (diff === 0) return 'Today ♥';
    if (diff === 1) return 'Tomorrow';
    if (diff > 1) return `In ${diff} days`;
    return `${Math.abs(diff)}d ago`;
  };

  const getCategoryBadge = (cat) => {
    if (cat === 'Birthday') return { bg: COLORS.roseSoft, text: COLORS.dangerText, emoji: '🎂' };
    if (cat === 'Anniversary') return { bg: COLORS.secondary, text: COLORS.primary, emoji: '💐' };
    if (cat === 'Milestone') return { bg: COLORS.amberSoft, text: COLORS.amberText, emoji: '♡' };
    return { bg: COLORS.sageSoft, text: COLORS.sage, emoji: '🎁' };
  };

  const upcomingEvents = events
    .filter((ev) => getDaysDiff(ev.event_date) >= 0)
    .sort((a, b) => getDaysDiff(a.event_date) - getDaysDiff(b.event_date));

  const nextEvent = upcomingEvents[0] || null;

  const filteredEvents = events.filter((ev) => {
    const diff = getDaysDiff(ev.event_date);
    if (filter === 'Upcoming') return diff >= 0;
    if (filter === 'Past') return diff < 0;
    return true;
  });

  const getTabCount = (tab) => {
    if (tab === 'All') return events.length;
    if (tab === 'Upcoming') return upcomingEvents.length;
    return events.length - upcomingEvents.length;
  };

  return (
    <View style={styles.container}>
      {/* Unified Livy Top Navigation */}
      <LivyTopNav activeRoute="Events" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchEvents();
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Top Label Header Wrapper (Matching My Tasks & Diary) */}
        <View style={styles.headerWrapper}>
          <View style={styles.headerTopRow}>
            <View style={styles.focusTag}>
              <Ionicons name="heart" size={11} color={COLORS.primary} />
              <Text style={styles.focusTagText}>CHERISHED DATES</Text>
            </View>
            <View style={styles.todayBadge}>
              <Ionicons name="calendar-outline" size={12} color={COLORS.textSecondary} />
              <Text style={styles.todayBadgeText}>{todayHeaderLabel}</Text>
            </View>
          </View>

          <Text style={styles.pageTitle}>
            Special Days<Text style={styles.dot}> </Text>🎁
          </Text>
          <Text style={styles.pageSub}>
            {upcomingEvents.length} upcoming • {events.length} moments saved ♡
          </Text>
        </View>

        {/* Soft Lavender Highlight Banner */}
        <View style={styles.highlightCard}>
          <View style={styles.highlightTop}>
            <View style={styles.highlightTitleRow}>
              <Ionicons name="heart" size={14} color={COLORS.primary} />
              <Text style={styles.highlightLabel}>Next Celebration</Text>
            </View>
            {nextEvent ? (
              <View style={styles.countdownPill}>
                <Text style={styles.countdownPillText}>
                  {getDaysAway(nextEvent.event_date)}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.highlightMain}>
            {nextEvent
              ? `${nextEvent.title} (${String(nextEvent.event_date).slice(0, 10)})`
              : 'No upcoming dates yet — add someone special ♡'}
          </Text>
        </View>

        {/* Filter Pills */}
        <View style={styles.filterRow}>
          {['All', 'Upcoming', 'Past'].map((tab) => {
            const isActive = filter === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => setFilter(tab)}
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
        </View>

        {/* Events List */}
        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 40 }} />
        ) : filteredEvents.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="heart-outline" size={26} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>No special days here ♡</Text>
            <Text style={styles.emptyDesc}>
              Tap the + button below to save birthdays, anniversaries, or milestones.
            </Text>
          </View>
        ) : (
          filteredEvents.map((ev) => {
            const badge = getCategoryBadge(ev.category);
            return (
              <View key={ev.id} style={styles.eventCard}>
                <View style={[styles.iconBox, { backgroundColor: badge.bg }]}>
                  <Text style={styles.iconEmoji}>{badge.emoji}</Text>
                </View>

                <View style={styles.eventBody}>
                  <Text style={styles.eventTitle}>{ev.title}</Text>
                  <Text style={styles.eventMeta}>
                    {ev.category} • {String(ev.event_date).slice(0, 10)}
                  </Text>
                  {ev.notes ? (
                    <Text style={styles.eventNotes} numberOfLines={1}>
                      {ev.notes}
                    </Text>
                  ) : null}
                </View>

                <View style={[styles.daysPill, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.daysPillText, { color: badge.text }]}>
                    {getDaysAway(ev.event_date)}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => openEditModal(ev)}
                  style={styles.iconBtn}
                >
                  <Ionicons name="pencil-outline" size={16} color={COLORS.primary} />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleDelete(ev.id, ev.title)}
                  style={styles.iconBtn}
                >
                  <Ionicons name="trash-outline" size={16} color="#B3A9C4" />
                </TouchableOpacity>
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

      {/* Add / Edit Event Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingEventId ? 'Edit Special Day ✎' : 'Add a Special Day ♡'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Occasion / Person</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Mom's Birthday"
              placeholderTextColor="#A7A0B5"
              value={title}
              onChangeText={setTitle}
            />

            <Text style={styles.label}>Date</Text>
            <TouchableOpacity
              style={styles.datePickerBtn}
              onPress={() => setShowDatePicker(true)}
              activeOpacity={0.8}
            >
              <View style={styles.dateLeft}>
                <Ionicons name="calendar-outline" size={19} color={COLORS.primary} />
                <Text style={styles.dateBtnText}>{formatDateDisplay(selectedDate)}</Text>
              </View>
              <Text style={styles.selectDateTag}>Select Date</Text>
            </TouchableOpacity>

            {showDatePicker && (
              <DateTimePicker
                value={selectedDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'calendar'}
                onValueChange={handleDateChange}
                onChange={handleDateChange}
                onDismiss={() => setShowDatePicker(false)}
              />
            )}

            <Text style={styles.label}>Category</Text>
            <View style={styles.pillGroup}>
              {EVENT_CATEGORIES.map((cat) => (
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

            <Text style={styles.label}>Gift Idea or Note (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Order lavender cake"
              placeholderTextColor="#A7A0B5"
              value={notes}
              onChangeText={setNotes}
            />

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSaveEvent}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.saveBtnText}>
                  {editingEventId ? 'Update Special Day' : 'Save Special Day'}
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
    marginBottom: 6
  },
  highlightTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  highlightLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  countdownPill: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.full
  },
  countdownPillText: { fontSize: 11.5, fontWeight: '800', color: COLORS.primary },
  highlightMain: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary
  },

  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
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

  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 13,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 9
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center'
  },
  iconEmoji: { fontSize: 17 },
  eventBody: { flex: 1 },
  eventTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  eventMeta: { fontSize: 11.5, color: COLORS.textSecondary, marginTop: 2 },
  eventNotes: { fontSize: 11, color: COLORS.primary, marginTop: 3, fontStyle: 'italic' },
  daysPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: RADIUS.sm },
  daysPillText: { fontSize: 11, fontWeight: '700' },
  iconBtn: { padding: 4 },

  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 10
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
    marginBottom: 10
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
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
  datePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    height: 46
  },
  dateLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  dateBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary
  },
  selectDateTag: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary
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