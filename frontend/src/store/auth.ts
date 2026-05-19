'use client';
import { create } from 'zustand';
import { User } from '@/types';
import { api } from '@/lib/api';

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithPin: (pin: string) => Promise<void>;
  logout: () => void;
  loadUser: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  token: null,
  loading: true,

  login: async (email, password) => {
    const data = await api.post<{ token: string; user: User }>('/auth/login', { email, password });
    localStorage.setItem('paniko_token', data.token);
    set({ user: data.user, token: data.token, loading: false });
  },

  loginWithPin: async (pinCode) => {
    const data = await api.post<{ token: string; user: User }>('/auth/pin', { pinCode });
    localStorage.setItem('paniko_token', data.token);
    set({ user: data.user, token: data.token, loading: false });
  },

  logout: () => {
    localStorage.removeItem('paniko_token');
    set({ user: null, token: null, loading: false });
  },

  loadUser: async () => {
    const token = localStorage.getItem('paniko_token');
    if (!token) {
      set({ loading: false, user: null, token: null });
      return;
    }
    try {
      const user = await api.get<User>('/auth/me');
      set({ user, token, loading: false });
    } catch {
      localStorage.removeItem('paniko_token');
      set({ user: null, token: null, loading: false });
    }
  },
}));
