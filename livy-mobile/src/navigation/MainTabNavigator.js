import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { COLORS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import HomeScreen from '../screens/HomeScreen';
import TasksScreen from '../screens/TasksScreen';
import EventsScreen from '../screens/EventsScreen';
import MoneyScreen from '../screens/MoneyScreen';
import CycleScreen from '../screens/CycleScreen';
import MomentsScreen from '../screens/MomentsScreen';
import VaultScreen from '../screens/VaultScreen';
import ProfileScreen from '../screens/ProfileScreen';

const Stack = createNativeStackNavigator();

export default function MainTabNavigator() {
  const { user } = useAuth();
  const isFemale = user?.gender?.toLowerCase() === 'female';

  return (
    <Stack.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        contentStyle: { backgroundColor: COLORS.background }
      }}
    >
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="Tasks" component={TasksScreen} />
      <Stack.Screen name="Events" component={EventsScreen} />
      <Stack.Screen name="Money" component={MoneyScreen} />
      {isFemale && <Stack.Screen name="Cycle" component={CycleScreen} />}
      <Stack.Screen name="Moments" component={MomentsScreen} />
      <Stack.Screen name="Vault" component={VaultScreen} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
    </Stack.Navigator>
  );
}
