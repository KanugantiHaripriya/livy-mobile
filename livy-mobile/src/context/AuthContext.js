import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);

  useEffect(() => {
    bootstrapSession();
  }, []);

  const bootstrapSession = async () => {
    try {
      const [savedToken, savedUser, onboardFlag] = await Promise.all([
        AsyncStorage.getItem('livy_token'),
        AsyncStorage.getItem('livy_user'),
        AsyncStorage.getItem('livy_onboarded')
      ]);

      if (onboardFlag === 'true') setHasSeenOnboarding(true);
      if (savedToken && savedUser) {
        setToken(savedToken);
        const parsed = JSON.parse(savedUser);
        if (parsed && !parsed.gender) {
          parsed.gender = 'Female';
        }
        setUser(parsed);
      }
    } catch (e) {
      console.log('Session restore error:', e);
    } finally {
      // Short serene splash pause
      setTimeout(() => setLoading(false), 1200);
    }
  };

  const completeOnboarding = async () => {
    await AsyncStorage.setItem('livy_onboarded', 'true');
    setHasSeenOnboarding(true);
  };

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token: newToken, user: userData } = res.data;
    await AsyncStorage.setItem('livy_token', newToken);
    await AsyncStorage.setItem('livy_user', JSON.stringify(userData));
    setToken(newToken);
    setUser(userData);
    return userData;
  };

  const register = async (full_name, email, password, gender) => {
    const res = await api.post('/auth/register', { full_name, email, password, gender });
    // Do not store token or set user in state so new accounts are redirected to login
    return res.data;
  };

  const updateLocalUser = async (updatedUser) => {
    await AsyncStorage.setItem('livy_user', JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  const logout = async () => {
    await AsyncStorage.removeItem('livy_token');
    await AsyncStorage.removeItem('livy_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        hasSeenOnboarding,
        completeOnboarding,
        login,
        register,
        updateLocalUser,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);