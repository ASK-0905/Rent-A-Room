import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  assignUserRole,
  fetchCurrentUser,
  loginUser,
  logoutUser,
  signupUser,
  updateUserProfile,
} from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [activeRole, setActiveRole] = useState(() => localStorage.getItem('activeRole') || '');
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('token')));

  const persistAuth = useCallback((authResponse) => {
    localStorage.setItem('token', authResponse.access_token);
    setToken(authResponse.access_token);
    setUser(authResponse.user);
  }, []);

  const clearAuth = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('activeRole');
    setToken(null);
    setUser(null);
    setActiveRole('');
  }, []);

  const refreshUser = useCallback(async () => {
    const storedToken = localStorage.getItem('token');
    if (!storedToken) {
      setUser(null);
      setLoading(false);
      return null;
    }

    try {
      const currentUser = await fetchCurrentUser();
      setUser(currentUser);
      return currentUser;
    } catch {
      clearAuth();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearAuth]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const signup = async (payload) => {
    const data = await signupUser(payload);
    persistAuth(data);
    return data;
  };

  const login = async (payload) => {
    const data = await loginUser(payload);
    persistAuth(data);
    return data;
  };

  const logout = async () => {
    await logoutUser();
    clearAuth();
  };

  const selectRole = async (roleName) => {
    const response = await assignUserRole(roleName);
    localStorage.setItem('activeRole', roleName);
    setActiveRole(roleName);
    setUser((prev) => (prev ? { ...prev, roles: response.roles } : prev));
    return response.roles;
  };

  const saveProfile = async (payload) => {
    const updatedUser = await updateUserProfile(payload);
    setUser(updatedUser);
    return updatedUser;
  };

  const hasRole = useCallback(
    (roleName) => Boolean(user?.roles?.includes(roleName)),
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        activeRole,
        loading,
        isAuthenticated: Boolean(user && token),
        signup,
        login,
        logout,
        refreshUser,
        selectRole,
        saveProfile,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}
