import React, { useState, useCallback, useEffect } from 'react';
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
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { COLORS, RADIUS } from '../constants/theme';
import LivyTopNav from '../components/LivyTopNav';

const FEELING_OPTIONS = [
  { label: 'Happy', emoji: '😊' },
  { label: 'Sad', emoji: '😔' },
  { label: 'Cramps', emoji: '😣' },
  { label: 'Headache', emoji: '🤕' },
  { label: 'Tired', emoji: '😴' },
  { label: 'Bloating', emoji: '🌸' },
  { label: 'Good energy', emoji: '💗' }
];

const FLOW_LEVELS = ['Light', 'Medium', 'Heavy'];
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function CycleScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();

  useEffect(() => {
    if (user?.gender && user.gender.toLowerCase() !== 'female') {
      navigation.replace('Home');
    }
  }, [user, navigation]);

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [historyFilter, setHistoryFilter] = useState('All');

  // Calendar View Month State
  const [viewDate, setViewDate] = useState(new Date());

  // Multi-select Feelings & Notes State
  const [selectedFeelings, setSelectedFeelings] = useState(['Happy']);
  const [cycleNotes, setCycleNotes] = useState('');
  const [hasTodayCheckin, setHasTodayCheckin] = useState(false);
  const [savingEntry, setSavingEntry] = useState(false);

  // Record Period Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(new Date());
  const [activePicker, setActivePicker] = useState(null); // 'start' | 'end' | null
  const [flow, setFlow] = useState('Medium');
  const [savingLog, setSavingLog] = useState(false);

  const todayHeaderLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });

  const formatDateForAPI = (dateObj) => {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const formatShortDate = (dateStr) => {
    if (!dateStr) return null;
    const clean = String(dateStr).slice(0, 10);
    const d = new Date(`${clean}T00:00:00`);
    if (isNaN(d.getTime())) return clean;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const formatLongDate = (dateStr) => {
    if (!dateStr) return null;
    const clean = String(dateStr).slice(0, 10);
    const d = new Date(`${clean}T00:00:00`);
    if (isNaN(d.getTime())) return clean;
    return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  };

  const parseSymptoms = (raw) => {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [String(raw)];
    } catch {
      return [String(raw)];
    }
  };

  const fetchCycleData = async () => {
    try {
      const res = await api.get('/period/dashboard');
      setDashboard(res.data);

      const todayStr = formatDateForAPI(new Date());
      const todayCheckin = (res.data.recent_checkins || []).find(
        (c) => String(c.checkin_date).slice(0, 10) === todayStr
      );

      if (todayCheckin) {
        setHasTodayCheckin(true);
        const parsed = parseSymptoms(todayCheckin.symptoms);
        if (parsed.length > 0) setSelectedFeelings(parsed);
        setCycleNotes(todayCheckin.notes || '');
      } else {
        setHasTodayCheckin(false);
      }
    } catch (err) {
      console.log('Cycle dashboard error:', err.response?.data || err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchCycleData();
    }, [])
  );

  const toggleFeeling = (label) => {
    setSelectedFeelings((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleSaveTodayEntry = async () => {
    const todayStr = formatDateForAPI(new Date());
    const primaryMood = selectedFeelings[0] || 'Happy';
    const energy = selectedFeelings.includes('Good energy')
      ? 'High'
      : selectedFeelings.includes('Tired')
      ? 'Low'
      : 'Moderate';

    try {
      setSavingEntry(true);
      await api.post('/period/checkin', {
        checkin_date: todayStr,
        symptoms: selectedFeelings,
        mood: primaryMood,
        energy_level: energy,
        notes: cycleNotes.trim() || null
      });
      Alert.alert('Saved ♡', "Today's cycle feelings & notes have been saved.");
      fetchCycleData();
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      Alert.alert('Save Failed', msg);
    } finally {
      setSavingEntry(false);
    }
  };

  const handleRecordPeriod = async () => {
    const startStr = formatDateForAPI(startDate);
    const endStr = formatDateForAPI(endDate);
    try {
      setSavingLog(true);
      await api.post('/period/logs', {
        start_date: startStr,
        end_date: endStr,
        flow_intensity: flow
      });
      setActivePicker(null);
      setModalVisible(false);
      Alert.alert('Recorded 🌷', 'Your period dates have been saved.');
      fetchCycleData();
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      Alert.alert('Save Failed', msg);
    } finally {
      setSavingLog(false);
    }
  };

  const handleDeletePeriodLog = (id, dateLabel) => {
    Alert.alert('Delete Period Record', `Remove period record starting ${dateLabel}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/period/logs/${id}`);
            fetchCycleData();
          } catch (err) {
            Alert.alert('Error', err.response?.data?.message || 'Could not delete period log.');
          }
        }
      }
    ]);
  };

  const handleDeleteCheckin = (id, dateLabel) => {
    Alert.alert('Delete Entry', `Remove mood & notes entry for ${dateLabel}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/period/checkin/${id}`);
            setCycleNotes('');
            setHasTodayCheckin(false);
            fetchCycleData();
          } catch (err) {
            Alert.alert('Error', err.response?.data?.message || 'Could not delete entry.');
          }
        }
      }
    ]);
  };

  // Calendar grid builder for currently viewed month
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthTitle = viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarCells = [];
  for (let i = 0; i < firstDayOfWeek; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) calendarCells.push(d);

  const stats = dashboard?.stats || {};
  const logs = dashboard?.logs || [];
  const checkins = dashboard?.recent_checkins || [];
  const latestLog = logs[0] || null;
  const avgCycle = stats.average_cycle_length || 28;
  const periodDuration = stats.average_period_duration || 5;
  const predictedShort = formatShortDate(stats.next_estimated_period);

  const isPeriodDay = (dayNum) => {
    if (!dayNum) return false;
    const cellDate = new Date(year, month, dayNum);
    cellDate.setHours(0, 0, 0, 0);

    return logs.some((lg) => {
      const s = new Date(`${String(lg.start_date).slice(0, 10)}T00:00:00`);
      const e = lg.end_date
        ? new Date(`${String(lg.end_date).slice(0, 10)}T00:00:00`)
        : new Date(s.getTime() + (periodDuration - 1) * 86400000);
      return cellDate >= s && cellDate <= e;
    });
  };

  const isOvulationDay = (dayNum) => {
    if (!dayNum || !latestLog?.start_date) return false;
    const s = new Date(`${String(latestLog.start_date).slice(0, 10)}T00:00:00`);
    const ovu = new Date(s.getTime() + 13 * 86400000);
    return ovu.getFullYear() === year && ovu.getMonth() === month && ovu.getDate() === dayNum;
  };

  const today = new Date();
  const isTodayCell = (dayNum) =>
    dayNum &&
    today.getFullYear() === year &&
    today.getMonth() === month &&
    today.getDate() === dayNum;

  return (
    <View style={styles.container}>
      {/* Unified Livy Top Navigation */}
      <LivyTopNav activeRoute="Cycle" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchCycleData();
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Top Label Header Wrapper (Matching Tasks, Diary, Events & Money) */}
        <View style={styles.headerWrapper}>
          <View style={styles.headerTopRow}>
            <View style={styles.focusTag}>
              <Ionicons name="heart" size={11} color={COLORS.primary} />
              <Text style={styles.focusTagText}>CYCLE & WELLNESS</Text>
            </View>
            <View style={styles.todayBadge}>
              <Ionicons name="calendar-outline" size={12} color={COLORS.textSecondary} />
              <Text style={styles.todayBadgeText}>{todayHeaderLabel}</Text>
            </View>
          </View>

          <Text style={styles.pageTitle}>
            My Cycle<Text style={styles.dot}> </Text>🌷
          </Text>
          <Text style={styles.pageSub}>
            A gentle space to track your cycle & wellness ♡
          </Text>
        </View>

        {loading && !dashboard ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* Soft Blush Estimated Next Period Card */}
            <View style={styles.estimateCard}>
              <View style={styles.estimateTopRow}>
                <View style={styles.estimateLabelRow}>
                  <Ionicons name="heart" size={13} color="#A95D73" />
                  <Text style={styles.estimateOverline}>ESTIMATED NEXT PERIOD</Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setActivePicker(null);
                    setModalVisible(true);
                  }}
                  style={styles.logChipBtn}
                >
                  <Text style={styles.logChipText}>+ Log Dates</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.estimateDate}>
                {predictedShort || 'Log Cycle'}
              </Text>
              <Text style={styles.estimateCaption}>
                {predictedShort
                  ? `Estimated (${stats.next_estimated_period}) • Based on ${avgCycle}-day cycle`
                  : 'Tap "+ Log Dates" above to calculate your next estimate'}
              </Text>
            </View>

            {/* My Cycle Calendar Card */}
            <View style={styles.card}>
              <View style={styles.calHeader}>
                <Text style={styles.cardHeading}>My Cycle Calendar 🌷</Text>
                <View style={styles.monthSwitch}>
                  <TouchableOpacity
                    onPress={() => setViewDate(new Date(year, month - 1, 1))}
                    style={styles.monthArrow}
                  >
                    <Ionicons name="chevron-back" size={16} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                  <Text style={styles.monthLabel}>{monthTitle}</Text>
                  <TouchableOpacity
                    onPress={() => setViewDate(new Date(year, month + 1, 1))}
                    style={styles.monthArrow}
                  >
                    <Ionicons name="chevron-forward" size={16} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.weekRow}>
                {WEEKDAYS.map((w, i) => (
                  <Text key={i} style={styles.weekText}>
                    {w}
                  </Text>
                ))}
              </View>

              <View style={styles.daysGrid}>
                {calendarCells.map((dayNum, idx) => {
                  const period = isPeriodDay(dayNum);
                  const ovulation = isOvulationDay(dayNum);
                  const todayHighlight = isTodayCell(dayNum);

                  return (
                    <View key={idx} style={styles.dayCellWrap}>
                      {dayNum ? (
                        <View
                          style={[
                            styles.dayCell,
                            period && styles.dayPeriod,
                            ovulation && styles.dayOvulation,
                            todayHighlight && styles.dayToday
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayNumber,
                              period && styles.dayPeriodText,
                              ovulation && styles.dayOvulationText,
                              todayHighlight && styles.dayTodayText
                            ]}
                          >
                            {dayNum}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>

              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#E59BB0' }]} />
                  <Text style={styles.legendText}>Period</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#B5A1DC' }]} />
                  <Text style={styles.legendText}>Est. ovulation</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
                  <Text style={styles.legendText}>Today</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.recordBtn}
                onPress={() => {
                  setActivePicker(null);
                  setModalVisible(true);
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.recordBtnText}>+ Record Period</Text>
              </TouchableOpacity>
            </View>

            {/* My Cycle Information Card */}
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Cycle Overview 🌷</Text>

              <View style={styles.infoRow}>
                <View style={[styles.infoIconBox, { backgroundColor: COLORS.roseSoft }]}>
                  <Text style={{ fontSize: 17 }}>🌷</Text>
                </View>
                <View>
                  <Text style={styles.infoTitle}>Last period started</Text>
                  <Text style={styles.infoSub}>
                    {latestLog?.start_date
                      ? formatLongDate(latestLog.start_date)
                      : 'Not recorded yet'}
                  </Text>
                </View>
              </View>

              <View style={styles.infoRow}>
                <View style={[styles.infoIconBox, { backgroundColor: COLORS.secondary }]}>
                  <Ionicons name="calendar-outline" size={18} color={COLORS.primary} />
                </View>
                <View>
                  <Text style={styles.infoTitle}>Average cycle length</Text>
                  <Text style={styles.infoSub}>{avgCycle} days</Text>
                </View>
              </View>

              <View style={[styles.infoRow, { marginBottom: 0 }]}>
                <View style={[styles.infoIconBox, { backgroundColor: COLORS.sageSoft }]}>
                  <Ionicons name="heart-outline" size={18} color={COLORS.sage} />
                </View>
                <View>
                  <Text style={styles.infoTitle}>Period duration</Text>
                  <Text style={styles.infoSub}>{periodDuration} days</Text>
                </View>
              </View>
            </View>

            {/* How are you feeling today? Card */}
            <View style={styles.card}>
              <View style={styles.checkinHeaderRow}>
                <Text style={styles.cardHeading}>Daily Check-In ♡</Text>
                {hasTodayCheckin && (
                  <View style={styles.prefilledBadge}>
                    <Text style={styles.prefilledBadgeText}>Logged today ✓</Text>
                  </View>
                )}
              </View>
              <Text style={styles.feelingSub}>
                {hasTodayCheckin
                  ? 'Your feelings & notes are pre-filled below. Update anytime.'
                  : 'Select any symptoms or feelings to record today.'}
              </Text>

              <View style={styles.feelingsWrap}>
                {FEELING_OPTIONS.map((item) => {
                  const active = selectedFeelings.includes(item.label);
                  return (
                    <TouchableOpacity
                      key={item.label}
                      style={[styles.feelingPill, active && styles.feelingPillActive]}
                      onPress={() => toggleFeeling(item.label)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.feelingEmoji}>{item.emoji}</Text>
                      <Text style={[styles.feelingText, active && styles.feelingTextActive]}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TextInput
                style={styles.notesInput}
                placeholder="Write your personal cycle notes..."
                placeholderTextColor="#9F98AF"
                multiline
                value={cycleNotes}
                onChangeText={setCycleNotes}
              />

              <TouchableOpacity
                style={styles.recordBtn}
                onPress={handleSaveTodayEntry}
                disabled={savingEntry}
                activeOpacity={0.85}
              >
                {savingEntry ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.recordBtnText}>
                    {hasTodayCheckin ? "Update Today's Entry" : "Save Today's Entry"}
                  </Text>
                )}
              </TouchableOpacity>

              <Text style={styles.disclaimerText}>
                {stats.disclaimer ||
                  'Cycle predictions are estimates. They should not be used as a method of contraception.'}
              </Text>
            </View>

            {/* History Filter Pills */}
            <View style={styles.filterRow}>
              {['All', 'Mood Logs', 'Periods'].map((tab) => {
                const isActive = historyFilter === tab;
                const count =
                  tab === 'All'
                    ? checkins.length + logs.length
                    : tab === 'Mood Logs'
                    ? checkins.length
                    : logs.length;

                return (
                  <TouchableOpacity
                    key={tab}
                    style={[styles.filterPill, isActive && styles.filterPillActive]}
                    onPress={() => setHistoryFilter(tab)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                      {tab}
                    </Text>
                    <View style={[styles.countChip, isActive && styles.countChipActive]}>
                      <Text style={[styles.countChipText, isActive && styles.countChipTextActive]}>
                        {count}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Saved Daily Mood & Notes Entries */}
            {(historyFilter === 'All' || historyFilter === 'Mood Logs') && (
              <View style={styles.card}>
                <Text style={styles.cardHeading}>Saved Mood & Notes</Text>
                {checkins.length === 0 ? (
                  <Text style={styles.emptySavedText}>
                    No saved mood entries yet — tap "Save Today's Entry" above.
                  </Text>
                ) : (
                  checkins.map((entry, idx) => {
                    const dateLabel = formatLongDate(entry.checkin_date);
                    const tags = parseSymptoms(entry.symptoms);
                    const isLast = idx === checkins.length - 1;

                    return (
                      <View
                        key={entry.id}
                        style={[styles.savedEntryRow, !isLast && styles.savedRowDivider]}
                      >
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={styles.savedEntryDate}>{dateLabel}</Text>
                          <View style={styles.savedTagsRow}>
                            {tags.map((t) => (
                              <View key={t} style={styles.miniTag}>
                                <Text style={styles.miniTagText}>{t}</Text>
                              </View>
                            ))}
                          </View>
                          {entry.notes ? (
                            <Text style={styles.savedEntryNote}>"{entry.notes}"</Text>
                          ) : null}
                        </View>

                        <TouchableOpacity
                          onPress={() => handleDeleteCheckin(entry.id, dateLabel)}
                          style={styles.trashBtn}
                        >
                          <Ionicons name="trash-outline" size={16} color={COLORS.dangerText} />
                        </TouchableOpacity>
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {/* Saved Period Records */}
            {(historyFilter === 'All' || historyFilter === 'Periods') && (
              <View style={styles.card}>
                <Text style={styles.cardHeading}>Recorded Period History 🌷</Text>
                {logs.length === 0 ? (
                  <Text style={styles.emptySavedText}>
                    No period dates recorded yet.
                  </Text>
                ) : (
                  logs.map((lg, idx) => {
                    const startLabel = formatShortDate(lg.start_date);
                    const endLabel = lg.end_date ? formatShortDate(lg.end_date) : 'Ongoing';
                    const isLast = idx === logs.length - 1;

                    return (
                      <View
                        key={lg.id}
                        style={[styles.savedEntryRow, !isLast && styles.savedRowDivider]}
                      >
                        <View style={[styles.infoIconBox, { backgroundColor: COLORS.roseSoft }]}>
                          <Text style={{ fontSize: 15 }}>🌸</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.savedEntryDate}>
                            {startLabel} – {endLabel}
                          </Text>
                          <Text style={styles.infoSub}>
                            Flow: {lg.flow_intensity || 'Medium'}
                          </Text>
                        </View>

                        <TouchableOpacity
                          onPress={() => handleDeletePeriodLog(lg.id, startLabel)}
                          style={styles.trashBtn}
                        >
                          <Ionicons name="trash-outline" size={16} color={COLORS.dangerText} />
                        </TouchableOpacity>
                      </View>
                    );
                  })
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => {
          setActivePicker(null);
          setModalVisible(true);
        }}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={26} color="#FFF" />
      </TouchableOpacity>

      {/* Record Period Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Record Period 🌷</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Start Date</Text>
            <TouchableOpacity
              style={styles.datePickerBtn}
              onPress={() => setActivePicker('start')}
            >
              <View style={styles.dateLeft}>
                <Ionicons name="calendar-outline" size={19} color={COLORS.primary} />
                <Text style={styles.dateBtnText}>
                  {startDate.toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                  })}
                </Text>
              </View>
              <Text style={styles.selectDateTag}>Select Date</Text>
            </TouchableOpacity>

            <Text style={styles.label}>End Date</Text>
            <TouchableOpacity
              style={styles.datePickerBtn}
              onPress={() => setActivePicker('end')}
            >
              <View style={styles.dateLeft}>
                <Ionicons name="calendar-outline" size={19} color={COLORS.primary} />
                <Text style={styles.dateBtnText}>
                  {endDate.toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                  })}
                </Text>
              </View>
              <Text style={styles.selectDateTag}>Select Date</Text>
            </TouchableOpacity>

            {activePicker && (
              <DateTimePicker
                value={activePicker === 'start' ? startDate : endDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'calendar'}
                onValueChange={(e, d) => {
                  const target = activePicker;
                  if (Platform.OS === 'android') setActivePicker(null);
                  if (d) {
                    if (target === 'start') setStartDate(d);
                    else setEndDate(d);
                  }
                }}
                onChange={(e, d) => {
                  const target = activePicker;
                  if (Platform.OS === 'android') setActivePicker(null);
                  if (d) {
                    if (target === 'start') setStartDate(d);
                    else setEndDate(d);
                  }
                }}
                onDismiss={() => setActivePicker(null)}
              />
            )}

            <Text style={styles.label}>Flow Intensity</Text>
            <View style={styles.feelingsWrap}>
              {FLOW_LEVELS.map((lvl) => (
                <TouchableOpacity
                  key={lvl}
                  style={[styles.feelingPill, flow === lvl && styles.feelingPillActive]}
                  onPress={() => setFlow(lvl)}
                >
                  <Text style={[styles.feelingText, flow === lvl && styles.feelingTextActive]}>
                    {lvl}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.recordBtn, { marginTop: 20 }]}
              onPress={handleRecordPeriod}
              disabled={savingLog}
            >
              {savingLog ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.recordBtnText}>Save Period Dates</Text>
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

  estimateCard: {
    backgroundColor: '#F9E8EE',
    borderRadius: RADIUS.lg,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F2D6E0'
  },
  estimateTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  estimateLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  estimateOverline: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#A95D73'
  },
  logChipBtn: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full
  },
  logChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#A95D73'
  },
  estimateDate: {
    fontSize: 28,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    color: '#9A4E65',
    marginVertical: 8
  },
  estimateCaption: { fontSize: 11.5, color: '#9D7B86' },

  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16
  },
  calHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14
  },
  cardHeading: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  checkinHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  prefilledBadge: {
    backgroundColor: COLORS.sageSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.full
  },
  prefilledBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.sage
  },
  monthSwitch: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  monthArrow: { padding: 4 },
  monthLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  weekRow: { flexDirection: 'row', marginBottom: 8 },
  weekText: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary
  },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCellWrap: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2
  },
  dayCell: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  dayPeriod: { backgroundColor: '#F7DCE4' },
  dayOvulation: { backgroundColor: '#EAE2FA' },
  dayToday: { borderWidth: 1.5, borderColor: COLORS.primary },
  dayNumber: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary },
  dayPeriodText: { color: '#9A4E65', fontWeight: '800' },
  dayOvulationText: { color: COLORS.primary, fontWeight: '800' },
  dayTodayText: { color: COLORS.primary, fontWeight: '800' },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 14,
    marginBottom: 16
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11, color: COLORS.textSecondary },
  recordBtn: {
    backgroundColor: COLORS.primary,
    height: 46,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center'
  },
  recordBtnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 13
  },
  infoIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center'
  },
  infoTitle: { fontSize: 13.5, fontWeight: '700', color: COLORS.textPrimary },
  infoSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  feelingSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3, marginBottom: 12 },
  feelingsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  feelingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.background,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  feelingPillActive: {
    backgroundColor: COLORS.secondary,
    borderColor: COLORS.primary
  },
  feelingEmoji: { fontSize: 13 },
  feelingText: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary },
  feelingTextActive: { color: COLORS.primary },
  notesInput: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 12,
    minHeight: 72,
    textAlignVertical: 'top',
    fontSize: 13,
    color: COLORS.textPrimary,
    marginBottom: 14
  },
  disclaimerText: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 15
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

  savedEntryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 10
  },
  savedRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  savedEntryDate: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  savedTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6
  },
  miniTag: {
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.full
  },
  miniTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary
  },
  savedEntryNote: {
    fontSize: 12,
    fontStyle: 'italic',
    color: COLORS.textSecondary,
    marginTop: 5
  },
  trashBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.roseSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  emptySavedText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 8
  },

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
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary, marginTop: 12, marginBottom: 6 },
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
  dateLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dateBtnText: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  selectDateTag: { fontSize: 12, fontWeight: '700', color: COLORS.primary }
});