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

const PRIORITIES = ['High', 'Medium', 'Low'];
const CATEGORIES = ['Personal', 'Work', 'Self-Care', 'Finance', 'Errands'];

export default function TasksScreen() {
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Add / Edit Task Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Personal');
  const [priority, setPriority] = useState('Medium');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);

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

  const formatCardDate = (dateStr) => {
    if (!dateStr) return null;
    const raw = String(dateStr).slice(0, 10);
    const todayStr = formatDateForAPI(new Date());
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = formatDateForAPI(tomorrow);

    if (raw === todayStr) return 'Today';
    if (raw === tomorrowStr) return 'Tomorrow';

    const parsed = new Date(`${raw}T00:00:00`);
    if (isNaN(parsed.getTime())) return raw;
    return parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  const todayHeaderLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });

  const fetchTasks = async () => {
    try {
      const res = await api.get('/tasks');
      setTasks(res.data.tasks || []);
    } catch (err) {
      console.log('Fetch tasks error:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchTasks();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchTasks();
  };

  const openAddTaskModal = () => {
    setEditingTaskId(null);
    setDescription('');
    setCategory('Personal');
    setPriority('Medium');
    setSelectedDate(new Date());
    setShowDatePicker(false);
    setModalVisible(true);
  };

  const openEditTaskModal = (task) => {
    setEditingTaskId(task.id);
    setDescription(task.title || '');
    setCategory(task.category || 'Personal');
    setPriority(task.priority || 'Medium');
    setShowDatePicker(false);
    if (task.due_date) {
      const d = new Date(`${String(task.due_date).slice(0, 10)}T00:00:00`);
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

  const handleSaveTask = async () => {
    if (!description.trim()) {
      Alert.alert('Description Required', 'Please write what you need to do.');
      return;
    }
    try {
      setSaving(true);
      const payload = {
        title: description.trim(),
        category,
        priority,
        due_date: formatDateForAPI(selectedDate)
      };

      if (editingTaskId) {
        await api.put(`/tasks/${editingTaskId}`, payload);
      } else {
        await api.post('/tasks', payload);
      }

      setModalVisible(false);
      setEditingTaskId(null);
      setDescription('');
      fetchTasks();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Could not save task.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (id) => {
    try {
      await api.patch(`/tasks/${id}/toggle`);
      fetchTasks();
    } catch (err) {
      console.log('Toggle error:', err.message);
    }
  };

  const handleDelete = (id, taskDesc) => {
    Alert.alert('Delete Task', `Remove "${taskDesc}" from your list?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/tasks/${id}`);
            fetchTasks();
          } catch (err) {
            Alert.alert('Error', 'Could not delete task.');
          }
        }
      }
    ]);
  };

  const completedTasks = tasks.filter((t) => Boolean(t.is_completed || t.completed));
  const pendingTasks = tasks.filter((t) => !Boolean(t.is_completed || t.completed));
  const completedCount = completedTasks.length;
  const pendingCount = pendingTasks.length;
  const progressPercent = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const handleClearCompleted = () => {
    if (completedTasks.length === 0) return;
    const count = completedTasks.length;
    Alert.alert(
      'Clear Completed Tasks',
      `Remove all ${count} completed ${count === 1 ? 'task' : 'tasks'} permanently? Pending tasks will not be affected.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            try {
              await Promise.all(completedTasks.map((t) => api.delete(`/tasks/${t.id}`)));
              fetchTasks();
            } catch (err) {
              Alert.alert('Error', 'Could not clear completed tasks.');
            }
          }
        }
      ]
    );
  };

  const getPriorityStyle = (p) => {
    if (p === 'High') {
      return { bg: COLORS.roseSoft, text: COLORS.dangerText, accent: COLORS.dangerText };
    }
    if (p === 'Medium') {
      return { bg: COLORS.amberSoft, text: COLORS.amberText, accent: COLORS.amberText };
    }
    return { bg: COLORS.sageSoft, text: COLORS.sage, accent: COLORS.sage };
  };

  const getTabCount = (tab) => {
    if (tab === 'All') return tasks.length;
    if (tab === 'Pending') return pendingCount;
    return completedCount;
  };

  const renderTaskCard = (task) => {
    const isDone = Boolean(task.is_completed || task.completed);
    const pStyle = getPriorityStyle(task.priority);
    const friendlyDate = formatCardDate(task.due_date);

    return (
      <View
        key={task.id}
        style={[
          styles.taskCard,
          isDone && styles.taskCardDone
        ]}
      >
        {/* Left Priority Accent Strip */}
        <View
          style={[
            styles.priorityStrip,
            { backgroundColor: isDone ? '#D5CEE3' : pStyle.accent }
          ]}
        />

        {/* Circular Toggle Checkbox */}
        <TouchableOpacity
          style={styles.checkboxHitArea}
          onPress={() => handleToggle(task.id)}
          activeOpacity={0.7}
        >
          <View
            style={[
              styles.circleCheck,
              isDone && styles.circleCheckActive
            ]}
          >
            {isDone ? (
              <Ionicons name="checkmark" size={14} color="#FFF" />
            ) : null}
          </View>
        </TouchableOpacity>

        {/* Task Content & Metadata */}
        <TouchableOpacity
          style={styles.taskBody}
          onPress={() => handleToggle(task.id)}
          activeOpacity={0.75}
        >
          <Text
            style={[
              styles.taskTitle,
              isDone && styles.taskTitleDone
            ]}
          >
            {task.title}
          </Text>

          <View style={styles.metaRow}>
            <View style={styles.categoryChip}>
              <Text style={styles.categoryChipText}>{task.category}</Text>
            </View>

            <View style={[styles.priorityPill, { backgroundColor: pStyle.bg }]}>
              <Text style={[styles.priorityText, { color: pStyle.text }]}>
                {task.priority}
              </Text>
            </View>

            {friendlyDate ? (
              <View style={styles.dateChip}>
                <Ionicons
                  name="calendar-clear-outline"
                  size={11}
                  color={COLORS.textSecondary}
                />
                <Text style={styles.dateChipText}>{friendlyDate}</Text>
              </View>
            ) : null}
          </View>
        </TouchableOpacity>

        {/* Action Buttons */}
        <View style={styles.actionGroup}>
          <TouchableOpacity
            onPress={() => openEditTaskModal(task)}
            style={styles.iconBtn}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          >
            <Ionicons name="pencil-outline" size={16} color={COLORS.primary} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleDelete(task.id, task.title)}
            style={styles.iconBtn}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          >
            <Ionicons name="trash-outline" size={16} color="#B3A9C4" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderCompletedHeader = (title = 'Completed') => {
    if (completedTasks.length === 0) return null;
    return (
      <View style={styles.completedHeaderRow}>
        <View style={styles.completedHeaderLeft}>
          <Text style={styles.completedSectionTitle}>{title}</Text>
          <View style={styles.completedCountBadge}>
            <Text style={styles.completedCountBadgeText}>{completedTasks.length}</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.clearAllBtn}
          onPress={handleClearCompleted}
          activeOpacity={0.8}
        >
          <Ionicons name="trash-outline" size={13} color={COLORS.dangerText} />
          <Text style={styles.clearAllBtnText}>Clear All</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Unified Livy Top Navigation */}
      <LivyTopNav activeRoute="Tasks" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
      >
        {/* Updated Editorial Header */}
        <View style={styles.headerWrapper}>
          <View style={styles.headerTopRow}>
            <View style={styles.focusTag}>
              <Ionicons name="heart" size={11} color={COLORS.primary} />
              <Text style={styles.focusTagText}>DAILY FOCUS</Text>
            </View>
            <View style={styles.todayBadge}>
              <Ionicons name="calendar-outline" size={12} color={COLORS.textSecondary} />
              <Text style={styles.todayBadgeText}>{todayHeaderLabel}</Text>
            </View>
          </View>

          <Text style={styles.pageTitle}>
            My Tasks<Text style={styles.dot}> </Text>📌
          </Text>
          <Text style={styles.pageSub}>
            {pendingCount === 0 && tasks.length > 0
              ? 'Everything wrapped up with love ♡'
              : `${pendingCount} to go • ${completedCount} done ♡`}
          </Text>
        </View>

        {/* Elevated Progress Banner */}
        <View style={styles.progressCard}>
          <View style={styles.progressTop}>
            <View style={styles.progressTitleRow}>
              <Ionicons name="heart" size={15} color={COLORS.primary} />
              <Text style={styles.progressLabel}>Daily Momentum</Text>
            </View>
            <View style={styles.percentBadge}>
              <Text style={styles.progressPercent}>{progressPercent}%</Text>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
          </View>
        </View>

        {/* Filter Pills with Counters */}
        <View style={styles.filterRow}>
          {['All', 'Pending', 'Done'].map((tab) => {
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

        {/* Tasks List */}
        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 40 }} />
        ) : filter === 'Pending' ? (
          pendingTasks.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="heart-outline" size={28} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>
                {completedTasks.length > 0 ? 'All pending tasks completed! ♡' : 'Your list is clear ♡'}
              </Text>
              <Text style={styles.emptyDesc}>
                {completedTasks.length > 0
                  ? 'All tasks checked off! Check the Done tab or tap the + button below to add more.'
                  : 'Tap the + button below to plan something gentle for today.'}
              </Text>
            </View>
          ) : (
            pendingTasks.map(renderTaskCard)
          )
        ) : filter === 'Done' ? (
          completedTasks.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="heart-outline" size={28} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>No completed tasks yet</Text>
              <Text style={styles.emptyDesc}>
                Check off a task to see your progress stack up here.
              </Text>
            </View>
          ) : (
            <>
              {renderCompletedHeader('Completed Tasks')}
              {completedTasks.map(renderTaskCard)}
            </>
          )
        ) : tasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="heart-outline" size={28} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>Your list is clear ♡</Text>
            <Text style={styles.emptyDesc}>
              Tap the + button below to plan something gentle for today.
            </Text>
          </View>
        ) : (
          <>
            {pendingTasks.map(renderTaskCard)}
            {completedTasks.length > 0 ? (
              <>
                {renderCompletedHeader('Completed')}
                {completedTasks.map(renderTaskCard)}
              </>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Thumb-Friendly Floating Add Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={openAddTaskModal}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={26} color="#FFF" />
      </TouchableOpacity>

      {/* Add / Edit Task Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingTaskId ? 'Edit Task ✎' : 'Add a New Task ♡'}
              </Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={styles.input}
              placeholder="Write what you need to do..."
              placeholderTextColor="#A7A0B5"
              value={description}
              onChangeText={setDescription}
            />

            <Text style={styles.label}>Due Date</Text>
            <TouchableOpacity
              style={styles.datePickerBtn}
              onPress={() => setShowDatePicker((prev) => !prev)}
              activeOpacity={0.8}
            >
              <View style={styles.dateLeft}>
                <Ionicons name="calendar-outline" size={19} color={COLORS.primary} />
                <Text style={styles.dateBtnText}>{formatDateDisplay(selectedDate)}</Text>
              </View>
              <Text style={styles.selectDateTag}>
                {showDatePicker ? 'Done' : 'Change'}
              </Text>
            </TouchableOpacity>

            {showDatePicker && (
              <DateTimePicker
                value={selectedDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'calendar'}
                onValueChange={(event, date) => {
                  if (Platform.OS === 'android') setShowDatePicker(false);
                  if (date) setSelectedDate(date);
                }}
                onDismiss={() => setShowDatePicker(false)}
              />
            )}

            <Text style={styles.label}>Priority</Text>
            <View style={styles.pillGroup}>
              {PRIORITIES.map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[styles.selectPill, priority === p && styles.selectPillActive]}
                  onPress={() => setPriority(p)}
                >
                  <Text style={[styles.selectText, priority === p && styles.selectTextActive]}>
                    {p}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Category</Text>
            <View style={styles.pillGroup}>
              {CATEGORIES.map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[styles.selectPill, category === c && styles.selectPillActive]}
                  onPress={() => setCategory(c)}
                >
                  <Text style={[styles.selectText, category === c && styles.selectTextActive]}>
                    {c}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSaveTask}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.saveBtnText}>
                  {editingTaskId ? 'Update Task' : 'Save Task'}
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

  headerWrapper: {
    marginBottom: 16
  },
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
  pageSub: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    marginTop: 4,
    fontWeight: '500'
  },

  progressCard: {
    backgroundColor: COLORS.secondary,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#E5DCF7'
  },
  progressTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  progressTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  progressLabel: { fontSize: 13.5, fontWeight: '700', color: COLORS.textPrimary },
  percentBadge: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.full
  },
  progressPercent: { fontSize: 12, fontWeight: '800', color: COLORS.primary },
  progressTrack: {
    height: 9,
    borderRadius: 5,
    backgroundColor: '#DDD2F3',
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 5
  },

  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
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

  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    paddingRight: 12,
    paddingLeft: 0,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    shadowColor: '#231934',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1
  },
  taskCardDone: {
    opacity: 0.72,
    backgroundColor: '#FAF8FD'
  },
  priorityStrip: {
    width: 4,
    alignSelf: 'stretch',
    marginRight: 10
  },
  checkboxHitArea: {
    paddingVertical: 4,
    paddingRight: 10
  },
  circleCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#C4BDD2',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface
  },
  circleCheckActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary
  },
  taskBody: {
    flex: 1,
    paddingRight: 6
  },
  taskTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    lineHeight: 20
  },
  taskTitleDone: {
    textDecorationLine: 'line-through',
    color: '#9C94AC'
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 7
  },
  categoryChip: {
    backgroundColor: COLORS.background,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  categoryChipText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textSecondary
  },
  priorityPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm
  },
  priorityText: {
    fontSize: 10.5,
    fontWeight: '700'
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 4
  },
  dateChipText: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textSecondary
  },
  actionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  iconBtn: {
    padding: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.background
  },

  completedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 10,
    paddingHorizontal: 2
  },
  completedHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  completedSectionTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: COLORS.textSecondary,
    textTransform: 'uppercase'
  },
  completedCountBadge: {
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: RADIUS.full
  },
  completedCountBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary
  },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.roseSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: '#F7D4DD'
  },
  clearAllBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.dangerText
  },

  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 34,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 8
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
  emptyDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 19
  },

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
    marginBottom: 6
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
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
    marginTop: 14,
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
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  selectPillActive: { backgroundColor: COLORS.secondary, borderColor: COLORS.primary },
  selectText: { fontSize: 12.5, fontWeight: '600', color: COLORS.textSecondary },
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