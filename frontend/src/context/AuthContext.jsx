import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('meditrack_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('meditrack_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data);
        localStorage.setItem('meditrack_user', JSON.stringify(res.data));
      })
      .catch(() => {
        localStorage.removeItem('meditrack_token');
        localStorage.removeItem('meditrack_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('meditrack_token', res.data.access_token);
    localStorage.setItem('meditrack_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const registerPatient = async (payload) => {
    const res = await api.post('/auth/register', payload);
    localStorage.setItem('meditrack_token', res.data.access_token);
    localStorage.setItem('meditrack_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    try {
      if (localStorage.getItem('meditrack_token')) {
        await api.post('/auth/logout');
      }
    } catch {
      // ignore network error on logout
    } finally {
      localStorage.removeItem('meditrack_token');
      localStorage.removeItem('meditrack_user');
      setUser(null);
    }
  };

  const refreshUser = async () => {
    const res = await api.get('/auth/me');
    setUser(res.data);
    localStorage.setItem('meditrack_user', JSON.stringify(res.data));
    return res.data;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, registerPatient, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
