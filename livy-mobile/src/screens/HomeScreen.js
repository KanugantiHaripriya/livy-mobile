
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  useWindowDimensions,
  Platform
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import LivyTopNav from '../components/LivyTopNav';

export default function HomeScreen({ navigation }) {
  const { user } = useAuth();
  const { width } = useWindowDimensions();

  const [overview, setOverview] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const PADDING = 18;
  const GAP = 12;
  const cardWidth = (width - PADDING * 2 - GAP) / 2;

  // FETCH HOME OVERVIEW
  const fetchOverview = async () => {
    try {
      const res = await api.get('/home/overview');
      setOverview(res.data.overview);
    } catch (err) {
      console.log('Home overview error:', err.message);
    } finally {
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchOverview();
    }, [])
  );

  // PULL TO REFRESH
  const onRefresh = () => {
    setRefreshing(true);
    fetchOverview();
  };

  // COMPLETE / UNCOMPLETE TASK
  const handleToggleTask = async (taskId) => {
    try {
      await api.patch(`/tasks/${taskId}/toggle`);
      fetchOverview();
    } catch (err) {
      console.log('Toggle task error:', err.message);
    }
  };

  // GREETING
  const getGreeting = () => {
    const hour = new Date().getHours();

    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';

    return 'Good evening';
  };

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });

  const firstName = user?.full_name?.split(' ')[0] || 'Priya';
  const isFemale = user?.gender?.toLowerCase() === 'female';

  // TASK PROGRESS
  const tasksCompleted = overview?.tasks_completed || 0;
  const tasksTotal = overview?.tasks_total || 0;

  const progressPercent =
    tasksTotal > 0
      ? Math.round((tasksCompleted / tasksTotal) * 100)
      : 0;

  // QUICK ACCESS MODULES
  const QUICK_ACTIONS = [
    {
      label: 'Important Days',
      emoji: '🎁',
      route: 'Events',
      color: '#CE819F',
      bg: '#FBEAF0'
    },
    {
      label: 'Money',
      emoji: '💰',
      route: 'Money',
      color: '#C49755',
      bg: '#FBF1DF'
    },
    
    {
      label: 'Diary',
      emoji: '📖',
      route: 'Moments',
      color: '#8D72C4',
      bg: '#F0EAFE'
    },
    {
      label: 'Vault',
      emoji: '🔐',
      route: 'Vault',
      color: '#719B82',
      bg: '#EAF4ED'
    }
  ];

  // OVERVIEW CARDS
  const METRIC_CARDS = [
    {
      icon: 'wallet-outline',
      value: `₹${(overview?.monthly_expense || 0).toLocaleString('en-IN')}`,
      label: 'Monthly expenses',
      caption: 'Your spending',
      bg: '#F0EAFE',
      color: '#8D72C4',
      route: 'Money'
    },
    {
      icon: 'checkmark-circle-outline',
      value: `${tasksCompleted}/${tasksTotal}`,
      label: 'Tasks completed',
      caption: `${progressPercent}% completed`,
      bg: '#EAF4ED',
      color: '#719B82',
      route: 'Tasks'
    },
    {
      icon: 'gift-outline',
      value: `${overview?.upcoming_events_count || 0}`,
      label: 'Special days',
      caption: 'Moments to celebrate',
      bg: '#FBEAF0',
      color: '#CE819F',
      route: 'Events'
    },
    {
      icon: 'heart-outline',
      value: `${overview?.memories_count || 0}`,
      label: 'Memories',
      caption: 'Little happy moments',
      bg: '#FBF1DF',
      color: '#C49755',
      route: 'Moments'
    }
  ];

  // TASK PRIORITY COLORS
  const getPriorityStyle = (priority) => {
    if (priority === 'High') {
      return {
        bg: '#FBE8ED',
        color: '#C76F89'
      };
    }

    if (priority === 'Medium') {
      return {
        bg: '#FBF1DF',
        color: '#B58B48'
      };
    }

    return {
      bg: '#EAF4ED',
      color: '#719B82'
    };
  };

  return (
    <View style={styles.container}>

      {/* TOP NAVIGATION */}
      <LivyTopNav activeRoute="Home" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#9278C9"
          />
        }
      >

        {/* GREETING SECTION */}
        <View style={styles.greetingCard}>

          {/* FLOWER DECORATIONS */}
          <View style={styles.flowerDecor}>
            <Text style={styles.flowerOne}>🌸</Text>
            <Text style={styles.flowerTwo}>🌷</Text>
            <Text style={styles.flowerThree}>✿</Text>
          </View>

          <View style={styles.greetingContent}>
            <View style={styles.dateRow}>
              <Ionicons
                name="calendar-outline"
                size={13}
                color="#8067B5"
              />

              <Text style={styles.dateText}>
                {todayFormatted}
              </Text>
            </View>

            <Text style={styles.greetingTitle}>
              {getGreeting()},
            </Text>

            <Text style={styles.nameText}>
              {firstName} ♡
            </Text>

            <Text style={styles.greetingSubtitle}>
              Make today a little more beautiful.
              {'\n'}
              Take a breath and enjoy your little moments.
            </Text>
          </View>

          {/* DAILY PROGRESS */}
          <View style={styles.progressSection}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressTitle}>
                Your daily progress
              </Text>

              <Text style={styles.progressValue}>
                {progressPercent}%
              </Text>
            </View>

            <View style={styles.progressBackground}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${progressPercent}%` }
                ]}
              />
            </View>

            <Text style={styles.progressCaption}>
              {tasksCompleted} of {tasksTotal} little things completed
            </Text>
          </View>

        </View>

        {/* QUICK ACCESS */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Quick access
            </Text>

            <Text style={styles.sectionSubtitle}>
              Everything you need, in one place
            </Text>
          </View>
        </View>

        <View style={styles.quickActions}>
          {QUICK_ACTIONS.map((item) => (
            <TouchableOpacity
              key={item.label}
              style={styles.quickAction}
              onPress={() => navigation.navigate(item.route)}
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.quickIcon,
                  { backgroundColor: item.bg }
                ]}
              >
                <Text style={styles.quickEmoji}>
                  {item.emoji}
                </Text>
              </View>

              <Text
                style={styles.quickLabel}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* OVERVIEW */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Your little overview
            </Text>

            <Text style={styles.sectionSubtitle}>
              A glance at your everyday life
            </Text>
          </View>
        </View>

        <View style={styles.metricsGrid}>
          {METRIC_CARDS.map((card) => (
            <TouchableOpacity
              key={card.label}
              style={[
                styles.metricCard,
                { width: cardWidth }
              ]}
              onPress={() => navigation.navigate(card.route)}
              activeOpacity={0.8}
            >
              <View style={styles.metricTop}>
                <View
                  style={[
                    styles.metricIcon,
                    { backgroundColor: card.bg }
                  ]}
                >
                  <Ionicons
                    name={card.icon}
                    size={21}
                    color={card.color}
                  />
                </View>
              </View>

              <Text
                style={styles.metricValue}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {card.value}
              </Text>

              <Text style={styles.metricLabel}>
                {card.label}
              </Text>

              <Text
                style={[
                  styles.metricCaption,
                  { color: card.color }
                ]}
              >
                {card.caption}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* TODAY'S TASKS */}
        <View style={styles.todoCard}>
          <View style={styles.todoHeader}>
            <View>
              <Text style={styles.todoTitle}>
                Today's little tasks ♡
              </Text>

              <Text style={styles.todoSubtitle}>
                One step at a time
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => navigation.navigate('Tasks')}
              activeOpacity={0.7}
            >
              <Text style={styles.viewAll}>
                View all →
              </Text>
            </TouchableOpacity>
          </View>

          {overview?.today_tasks?.length > 0 ? (
            overview.today_tasks.map((task, index) => {
              const priority = getPriorityStyle(task.priority);

              const isLast =
                index === overview.today_tasks.length - 1;

              return (
                <TouchableOpacity
                  key={task.id}
                  style={[
                    styles.taskRow,
                    !isLast && styles.taskDivider
                  ]}
                  onPress={() => handleToggleTask(task.id)}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.checkbox,
                      Boolean(task.is_completed) && styles.checkboxDone
                    ]}
                  >
                    {Boolean(task.is_completed) ? (
                      <Ionicons
                        name="checkmark"
                        size={14}
                        color="#FFFFFF"
                      />
                    ) : null}
                  </View>

                  <Text
                    numberOfLines={1}
                    style={[
                      styles.taskText,
                      task.is_completed && styles.completedTask
                    ]}
                  >
                    {task.title}
                  </Text>

                  <View
                    style={[
                      styles.priorityBadge,
                      { backgroundColor: priority.bg }
                    ]}
                  >
                    <Text
                      style={[
                        styles.priorityText,
                        { color: priority.color }
                      ]}
                    >
                      {task.priority || 'Medium'}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            <TouchableOpacity
              style={styles.emptyTasks}
              onPress={() => navigation.navigate('Tasks')}
              activeOpacity={0.8}
            >
              <View style={styles.emptyIcon}>
                <Ionicons
                  name="leaf-outline"
                  size={24}
                  color="#9278C9"
                />
              </View>

              <Text style={styles.emptyTitle}>
                Nothing planned yet!
              </Text>

              <Text style={styles.emptySubtitle}>
                Add a little task and make your day productive.
              </Text>

              <Text style={styles.emptyAction}>
                + Create a task
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* BOTTOM MESSAGE */}
        <View style={styles.bottomMessage}>
          <Ionicons
            name="heart"
            size={13}
            color="#C48BA6"
          />

          <Text style={styles.bottomMessageText}>
            A little progress is still progress.
          </Text>
        </View>

      </ScrollView>
    </View>
  );
}

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#FAF9FC'
  },

  scroll: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 35
  },

  // GREETING
  greetingCard: {
    backgroundColor: '#EEE7FA',
    borderRadius: 23,
    paddingHorizontal: 17,
    paddingVertical: 12,
    marginBottom: 25,
    borderWidth: 1,
    borderColor: '#E3D8F4',
    overflow: 'hidden'
  },

  greetingContent: {
    width: '82%',
    zIndex: 1
  },

  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 9
  },

  dateText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#8067B5',
    letterSpacing: 0.5
  },

  greetingTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: '#514467',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif'
  },

  nameText: {
    fontSize: 27,
    fontWeight: '700',
    color: '#7259A5',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    marginTop: 2
  },

  greetingSubtitle: {
    fontSize: 11,
    lineHeight: 17,
    color: '#766B87',
    marginTop: 7
  },

  // FLOWER DECORATIONS
  flowerDecor: {
    position: 'absolute',
    right: 10,
    top: 12,
    width: 75,
    height: 72,
    zIndex: 2
  },

  flowerOne: {
    position: 'absolute',
    right: 8,
    top: 0,
    fontSize: 25
  },

  flowerTwo: {
    position: 'absolute',
    left: 3,
    top: 27,
    fontSize: 20
  },

  flowerThree: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    fontSize: 19,
    color: '#D8A8C8'
  },

  // DAILY PROGRESS
  progressSection: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#DCCFF0'
  },

  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 9
  },

  progressTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#675B7C'
  },

  progressValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#8067B5'
  },

  progressBackground: {
    height: 7,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden'
  },

  progressFill: {
    height: '100%',
    backgroundColor: '#957AC8',
    borderRadius: 10
  },

  progressCaption: {
    fontSize: 10,
    color: '#827692',
    marginTop: 8
  },

  // SECTION HEADERS
  sectionHeader: {
    marginBottom: 13,
    marginTop: 1
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#40364E'
  },

  sectionSubtitle: {
    fontSize: 11,
    color: '#9991A6',
    marginTop: 3
  },

  // QUICK ACCESS
  quickActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    gap: 10,
    marginBottom: 27
  },

  quickAction: {
    width: '22.5%',
    minHeight: 91,
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    paddingVertical: 11,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EEEAF3'
  },

  quickIcon: {
    width: 43,
    height: 43,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7
  },

  quickEmoji: {
    fontSize: 24,
    textAlign: 'center'
  },

  quickLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#554B65',
    textAlign: 'center'
  },

  // OVERVIEW CARDS
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 27
  },

  metricCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 19,
    padding: 15,
    borderWidth: 1,
    borderColor: '#EEEAF3',
    minHeight: 145,
    justifyContent: 'space-between',
    shadowColor: '#6B5A85',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 5,
    elevation: 1
  },

  metricTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12
  },

  metricIcon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center'
  },

  metricValue: {
    fontSize: 21,
    fontWeight: '800',
    color: '#40364E'
  },

  metricLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#625970',
    marginTop: 4
  },

  metricCaption: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 6
  },

  // TO-DO CARD
  todoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 17,
    borderWidth: 1,
    borderColor: '#EEEAF3',
    shadowColor: '#6B5A85',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 5,
    elevation: 1
  },

  todoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13
  },

  todoTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#40364E'
  },

  todoSubtitle: {
    fontSize: 10.5,
    color: '#A19AAA',
    marginTop: 4
  },

  viewAll: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#9278C9'
  },

  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    gap: 10
  },

  taskDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1EEF5'
  },

  checkbox: {
    width: 21,
    height: 21,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#C9C0D6',
    justifyContent: 'center',
    alignItems: 'center'
  },

  checkboxDone: {
    backgroundColor: '#9278C9',
    borderColor: '#9278C9'
  },

  taskText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
    color: '#51475F'
  },

  completedTask: {
    textDecorationLine: 'line-through',
    color: '#AAA3B4'
  },

  priorityBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20
  },

  priorityText: {
    fontSize: 9,
    fontWeight: '700'
  },

  // EMPTY TASKS
  emptyTasks: {
    alignItems: 'center',
    paddingVertical: 22,
    paddingHorizontal: 12,
    backgroundColor: '#FAF9FC',
    borderRadius: 16
  },

  emptyIcon: {
    width: 45,
    height: 45,
    borderRadius: 23,
    backgroundColor: '#EEE7FA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10
  },

  emptyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#51475F'
  },

  emptySubtitle: {
    fontSize: 11,
    color: '#9991A6',
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 17
  },

  emptyAction: {
    fontSize: 11,
    fontWeight: '800',
    color: '#9278C9',
    marginTop: 12
  },

  // FOOTER
  bottomMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 23
  },

  bottomMessageText: {
    fontSize: 10.5,
    color: '#A69BAC',
    fontStyle: 'italic'
  }

});
