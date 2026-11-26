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

const EXPENSE_CATEGORIES = ['Food', 'Shopping', 'Bills', 'Travel', 'Self-Care', 'Health', 'Other'];
const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Gift', 'Bonus', 'Other'];
const PAYMENT_METHODS = ['UPI', 'Card', 'Cash', 'Bank'];

export default function MoneyScreen() {
  const currentMonth = new Date().toISOString().slice(0, 7);

  const [summary, setSummary] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [txFilter, setTxFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Add Transaction Modal
  const [txModalVisible, setTxModalVisible] = useState(false);
  const [type, setType] = useState('expense'); // 'expense' | 'income'
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [description, setDescription] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  // Category Budget Modal
  const [budgetModalVisible, setBudgetModalVisible] = useState(false);
  const [budgetCategory, setBudgetCategory] = useState('Food');
  const [budgetAmount, setBudgetAmount] = useState('');

  const monthHeaderLabel = new Date().toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric'
  });

  const formatDateForAPI = (dateObj) => {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const formatDateDisplay = (dateObj) =>
    dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  const fetchMoneyData = async () => {
    try {
      const [sumRes, txRes, bgtRes] = await Promise.all([
        api.get(`/money/summary?month=${currentMonth}`),
        api.get('/money/transactions'),
        api.get('/money/budgets').catch(() => ({ data: { budgets: [] } }))
      ]);

      const sumData = sumRes.data.summary || null;
      setSummary(sumData);
      setTransactions(txRes.data.transactions || []);

      const bgtList = bgtRes.data?.budgets || sumData?.budgets || [];
      setBudgets(bgtList);
    } catch (err) {
      console.log('Money fetch error:', err.response?.data || err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchMoneyData();
    }, [])
  );

  const handleOpenBudgetModal = (initialCategory = 'Food') => {
    setBudgetCategory(initialCategory);
    const existing = budgets.find((b) => b.category === initialCategory);
    setBudgetAmount(existing ? String(existing.monthly_limit) : '');
    setBudgetModalVisible(true);
  };

  const handleSelectBudgetCategory = (cat) => {
    setBudgetCategory(cat);
    const existing = budgets.find((b) => b.category === cat);
    setBudgetAmount(existing ? String(existing.monthly_limit) : '');
  };

  const handleTypeSwitch = (newType) => {
    setType(newType);
    setCategory(newType === 'expense' ? 'Food' : 'Salary');
  };

  const handleAddTransaction = async () => {
    const numericAmount = parseFloat(amount);
    if (!numericAmount || numericAmount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid amount greater than 0.');
      return;
    }
    const cleanTitle = description.trim() || category;
    try {
      setSaving(true);
      await api.post('/money/transactions', {
        title: cleanTitle,
        amount: numericAmount,
        type,
        category,
        payment_method: paymentMethod,
        transaction_date: formatDateForAPI(selectedDate),
        notes: description.trim() || null
      });
      setAmount('');
      setDescription('');
      setSelectedDate(new Date());
      setShowDatePicker(false);
      setTxModalVisible(false);
      fetchMoneyData();
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      Alert.alert('Save Failed', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBudget = async () => {
    const limit = parseFloat(budgetAmount);
    if (!limit || limit <= 0) {
      Alert.alert('Invalid Budget', 'Please enter a positive monthly limit.');
      return;
    }
    try {
      setSaving(true);
      await api.post('/money/budgets', {
        category: budgetCategory,
        monthly_limit: limit
      });
      setBudgetAmount('');
      setBudgetModalVisible(false);
      Alert.alert(
        'Budget Saved ♡',
        `Monthly limit for ${budgetCategory} set to ₹${limit.toLocaleString('en-IN')}.`
      );
      fetchMoneyData();
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      Alert.alert('Save Failed', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTx = (id, label) => {
    Alert.alert('Delete Entry', `Remove "${label}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/money/transactions/${id}`);
            fetchMoneyData();
          } catch (err) {
            Alert.alert('Error', err.response?.data?.message || 'Could not delete transaction.');
          }
        }
      }
    ]);
  };

  const totalIncome = Number(summary?.total_income || 0);
  const totalExpense = Number(summary?.total_expense || 0);
  const balance = Number(summary?.remaining_balance ?? totalIncome - totalExpense);
  const categoryBreakdown = summary?.category_breakdown || [];

  const expenseCount = transactions.filter((t) => t.type === 'expense').length;
  const incomeCount = transactions.filter((t) => t.type === 'income').length;

  const filteredTransactions = transactions.filter((tx) => {
    if (txFilter === 'Expenses') return tx.type === 'expense';
    if (txFilter === 'Income') return tx.type === 'income';
    return true;
  });

  const getTabCount = (tab) => {
    if (tab === 'All') return transactions.length;
    if (tab === 'Expenses') return expenseCount;
    return incomeCount;
  };

  return (
    <View style={styles.container}>
      {/* Unified Livy Top Navigation */}
      <LivyTopNav activeRoute="Money" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchMoneyData();
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Top Label Header Wrapper (Matching Tasks, Diary & Events) */}
        <View style={styles.headerWrapper}>
          <View style={styles.headerTopRow}>
            <View style={styles.focusTag}>
              <Ionicons name="heart" size={11} color={COLORS.primary} />
              <Text style={styles.focusTagText}>MINDFUL WALLET</Text>
            </View>
            <View style={styles.todayBadge}>
              <Ionicons name="calendar-outline" size={12} color={COLORS.textSecondary} />
              <Text style={styles.todayBadgeText}>{monthHeaderLabel}</Text>
            </View>
          </View>

          <Text style={styles.pageTitle}>
            Money Tracker<Text style={styles.dot}> </Text>💰
          </Text>
          <Text style={styles.pageSub}>
            Mindful spending & savings ({currentMonth}) ♡
          </Text>
        </View>

        {/* Balance Overview Card */}
        <View style={styles.balanceCard}>
          <View style={styles.balanceTopRow}>
            <View style={styles.balanceTitleRow}>
              <Ionicons name="heart" size={14} color={COLORS.primary} />
              <Text style={styles.balanceLabel}>Monthly Balance</Text>
            </View>
            <TouchableOpacity
              onPress={() => handleOpenBudgetModal('Food')}
              style={styles.limitChipBtn}
            >
              <Text style={styles.budgetLink}>+ Set Limit</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.balanceValue}>
            {balance < 0 ? '-' : ''}₹{Math.abs(balance).toLocaleString('en-IN')}
          </Text>

          <View style={styles.splitRow}>
            <View style={[styles.miniStat, { backgroundColor: COLORS.sageSoft }]}>
              <Ionicons name="arrow-down-circle" size={18} color={COLORS.sage} />
              <View>
                <Text style={styles.miniLabel}>Income</Text>
                <Text style={[styles.miniValue, { color: COLORS.sage }]}>
                  +₹{totalIncome.toLocaleString('en-IN')}
                </Text>
              </View>
            </View>

            <View style={[styles.miniStat, { backgroundColor: COLORS.roseSoft }]}>
              <Ionicons name="arrow-up-circle" size={18} color={COLORS.dangerText} />
              <View>
                <Text style={styles.miniLabel}>Expenses</Text>
                <Text style={[styles.miniValue, { color: COLORS.dangerText }]}>
                  -₹{totalExpense.toLocaleString('en-IN')}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Category Spending Breakdown & Budgets */}
        {categoryBreakdown.length > 0 && (
          <View style={styles.budgetCard}>
            <View style={styles.budgetCardHeader}>
              <Text style={styles.budgetTitle}>Spending by Category</Text>
              <TouchableOpacity onPress={() => handleOpenBudgetModal('Food')}>
                <Text style={styles.editBudgetLink}>Manage Limits ✎</Text>
              </TouchableOpacity>
            </View>

            {categoryBreakdown.map((item) => {
              const spent = Number(item.spent);
              const budgetObj = budgets.find((b) => b.category === item.category);
              const limit = budgetObj ? Number(budgetObj.monthly_limit) : null;
              const percent = limit ? Math.min(Math.round((spent / limit) * 100), 100) : null;
              const isOver = limit ? spent > limit : false;

              return (
                <TouchableOpacity
                  key={item.category}
                  style={styles.catRow}
                  onPress={() => handleOpenBudgetModal(item.category)}
                  activeOpacity={0.75}
                >
                  <View style={styles.catLeftCol}>
                    <Text style={styles.catName}>{item.category}</Text>
                    {limit ? (
                      <View style={styles.progressContainer}>
                        <View style={styles.progressBarBg}>
                          <View
                            style={[
                              styles.progressBarFill,
                              {
                                width: `${percent}%`,
                                backgroundColor: isOver ? COLORS.dangerText : COLORS.primary
                              }
                            ]}
                          />
                        </View>
                        <Text
                          style={[
                            styles.budgetLimitText,
                            isOver && { color: COLORS.dangerText, fontWeight: '700' }
                          ]}
                        >
                          ₹{spent.toLocaleString('en-IN')} of ₹{limit.toLocaleString('en-IN')} ({percent}%{isOver ? ' • Over' : ''})
                        </Text>
                      </View>
                    ) : (
                      <Text style={styles.noLimitHint}>Tap to set limit</Text>
                    )}
                  </View>

                  <Text
                    style={[
                      styles.catSpent,
                      isOver && { color: COLORS.dangerText }
                    ]}
                  >
                    ₹{spent.toLocaleString('en-IN')}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Filter Pills */}
        <View style={styles.filterRow}>
          {['All', 'Expenses', 'Income'].map((tab) => {
            const isActive = txFilter === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => setTxFilter(tab)}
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

        {/* Transactions List */}
        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 30 }} />
        ) : filteredTransactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="wallet-outline" size={26} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>No transactions here ♡</Text>
            <Text style={styles.emptyDesc}>
              Tap the + button below to log an expense or income.
            </Text>
          </View>
        ) : (
          filteredTransactions.map((tx) => {
            const isIncome = tx.type === 'income';
            return (
              <View key={tx.id} style={styles.txCard}>
                <View
                  style={[
                    styles.txIcon,
                    { backgroundColor: isIncome ? COLORS.sageSoft : COLORS.secondary }
                  ]}
                >
                  <Ionicons
                    name={isIncome ? 'trending-up' : 'bag-handle-outline'}
                    size={18}
                    color={isIncome ? COLORS.sage : COLORS.primary}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.txTitle} numberOfLines={1}>
                    {tx.title}
                  </Text>
                  <Text style={styles.txMeta}>
                    {tx.category} • {tx.payment_method || 'UPI'} • {String(tx.transaction_date).slice(0, 10)}
                  </Text>
                </View>

                <View
                  style={[
                    styles.amountPill,
                    { backgroundColor: isIncome ? COLORS.sageSoft : COLORS.roseSoft }
                  ]}
                >
                  <Text
                    style={[
                      styles.txAmount,
                      { color: isIncome ? COLORS.sage : COLORS.dangerText }
                    ]}
                  >
                    {isIncome ? '+' : '-'}₹{Number(tx.amount).toLocaleString('en-IN')}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => handleDeleteTx(tx.id, tx.title)}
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
        onPress={() => {
          setShowDatePicker(false);
          setTxModalVisible(true);
        }}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={26} color="#FFF" />
      </TouchableOpacity>

      {/* Add Transaction Modal */}
      <Modal visible={txModalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <ScrollView contentContainerStyle={styles.modalScrollWrap}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>New Money Entry ♡</Text>
                <TouchableOpacity onPress={() => setTxModalVisible(false)}>
                  <Ionicons name="close" size={24} color={COLORS.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Type Toggle */}
              <View style={styles.typeToggleRow}>
                <TouchableOpacity
                  style={[styles.typeBtn, type === 'expense' && styles.typeBtnExpense]}
                  onPress={() => handleTypeSwitch('expense')}
                >
                  <Text style={[styles.typeBtnText, type === 'expense' && { color: COLORS.dangerText }]}>
                    Expense
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.typeBtn, type === 'income' && styles.typeBtnIncome]}
                  onPress={() => handleTypeSwitch('income')}
                >
                  <Text style={[styles.typeBtnText, type === 'income' && { color: COLORS.sage }]}>
                    Income
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>Amount (₹)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., 450"
                placeholderTextColor="#A7A0B5"
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Coffee & books"
                placeholderTextColor="#A7A0B5"
                value={description}
                onChangeText={setDescription}
              />

              <Text style={styles.label}>Date</Text>
              <TouchableOpacity
                style={styles.datePickerBtn}
                onPress={() => setShowDatePicker(true)}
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
                  onValueChange={(e, d) => {
                    if (Platform.OS === 'android') setShowDatePicker(false);
                    if (d) setSelectedDate(d);
                  }}
                  onChange={(e, d) => {
                    if (Platform.OS === 'android') setShowDatePicker(false);
                    if (d) setSelectedDate(d);
                  }}
                  onDismiss={() => setShowDatePicker(false)}
                />
              )}

              <Text style={styles.label}>Category</Text>
              <View style={styles.pillGroup}>
                {(type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map((cat) => (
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

              <Text style={styles.label}>Payment Method</Text>
              <View style={styles.pillGroup}>
                {PAYMENT_METHODS.map((pm) => (
                  <TouchableOpacity
                    key={pm}
                    style={[styles.selectPill, paymentMethod === pm && styles.selectPillActive]}
                    onPress={() => setPaymentMethod(pm)}
                  >
                    <Text style={[styles.selectText, paymentMethod === pm && styles.selectTextActive]}>
                      {pm}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity style={styles.saveBtn} onPress={handleAddTransaction} disabled={saving}>
                {saving ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.saveBtnText}>Save Entry</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Category Budget Modal */}
      <Modal visible={budgetModalVisible} animationType="fade" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Set Category Budget ♡</Text>
              <TouchableOpacity onPress={() => setBudgetModalVisible(false)}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Select Category</Text>
            <View style={styles.pillGroup}>
              {EXPENSE_CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.selectPill, budgetCategory === cat && styles.selectPillActive]}
                  onPress={() => handleSelectBudgetCategory(cat)}
                >
                  <Text style={[styles.selectText, budgetCategory === cat && styles.selectTextActive]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>
              Monthly Limit (₹) {budgets.some((b) => b.category === budgetCategory) ? '• Current limit pre-filled' : ''}
            </Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 5000"
              placeholderTextColor="#A7A0B5"
              keyboardType="numeric"
              value={budgetAmount}
              onChangeText={setBudgetAmount}
            />

            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveBudget} disabled={saving}>
              {saving ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.saveBtnText}>Save Budget</Text>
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

  balanceCard: {
    backgroundColor: COLORS.secondary,
    borderRadius: RADIUS.lg,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5DCF7'
  },
  balanceTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  balanceTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  balanceLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  limitChipBtn: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full
  },
  budgetLink: { fontSize: 11.5, fontWeight: '800', color: COLORS.primary },
  balanceValue: { fontSize: 28, fontWeight: '800', color: COLORS.textPrimary, marginVertical: 10 },
  splitRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  miniStat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: RADIUS.md
  },
  miniLabel: { fontSize: 11, color: COLORS.textSecondary },
  miniValue: { fontSize: 13.5, fontWeight: '800', marginTop: 1 },

  budgetCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16
  },
  budgetCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  budgetTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  editBudgetLink: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  catRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  catLeftCol: { flex: 1, paddingRight: 10 },
  catName: { fontSize: 13, color: COLORS.textPrimary, fontWeight: '600' },
  progressContainer: { marginTop: 4 },
  progressBarBg: {
    height: 6,
    backgroundColor: '#EDE8F5',
    borderRadius: 3,
    overflow: 'hidden'
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3
  },
  budgetLimitText: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    marginTop: 3
  },
  noLimitHint: {
    fontSize: 10.5,
    color: '#B3A9C4',
    fontStyle: 'italic',
    marginTop: 1
  },
  catSpent: { fontSize: 13, color: COLORS.textPrimary, fontWeight: '700' },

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

  txCard: {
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
  txIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center'
  },
  txTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  txMeta: { fontSize: 11.5, color: COLORS.textSecondary, marginTop: 2 },
  amountPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.sm
  },
  txAmount: { fontSize: 12.5, fontWeight: '800' },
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
  typeToggleRow: { flexDirection: 'row', gap: 10, marginBottom: 6 },
  typeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center'
  },
  typeBtnExpense: { backgroundColor: COLORS.roseSoft, borderColor: COLORS.dangerText },
  typeBtnIncome: { backgroundColor: COLORS.sageSoft, borderColor: COLORS.sage },
  typeBtnText: { fontSize: 13.5, fontWeight: '700', color: COLORS.textSecondary },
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
  selectDateTag: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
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