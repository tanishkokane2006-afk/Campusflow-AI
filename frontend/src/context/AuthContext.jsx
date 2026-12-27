import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI, userAPI } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }, []);

  const updateUserState = useCallback((nextUser) => {
    setUser((prev) => {
      const resolved = typeof nextUser === 'function' ? nextUser(prev) : nextUser;
      if (resolved) {
        localStorage.setItem('user', JSON.stringify(resolved));
      } else {
        localStorage.removeItem('user');
      }
      return resolved;
    });
  }, []);

  useEffect(() => {
    const initializeAuth = async () => {
      const storedToken = localStorage.getItem('token');
      if (storedToken) {
        try {
          const profileData = await userAPI.getProfile();
          updateUserState(profileData.user);
        } catch {
          logout();
        }
      }
      setLoading(false);
    };

    initializeAuth();
  }, [logout, updateUserState]);

  const login = async (email, password) => {
    const data = await authAPI.login({ email, password });
    if (data.token && data.user) {
      setToken(data.token);
      updateUserState(data.user);
      localStorage.setItem('token', data.token);
    }
    return data;
  };

  const register = async (formData) => {
    return authAPI.register(formData);
  };

  const isStudent = user?.role === 'student';
  const isAdmin = user?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        logout,
        isStudent,
        isAdmin,
        setUser: updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
