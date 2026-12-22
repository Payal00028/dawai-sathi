import { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';
import { config } from '../config';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [household, setHousehold] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apiAvailable, setApiAvailable] = useState(false);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      const savedUser = localStorage.getItem('dawai_user');
      const savedHousehold = localStorage.getItem('dawai_household');
      const savedToken = localStorage.getItem('dawai_token');

      if (savedUser) {
        setUser(JSON.parse(savedUser));
      }
      if (savedHousehold) {
        setHousehold(JSON.parse(savedHousehold));
      }

      if (savedToken) {
        try {
          setApiAvailable(true);
          const me = await authService.me();
          if (mounted && me.user) {
            setUser(me.user);
            if (me.household) setHousehold(me.household);
          }
        } catch (err) {
          if (mounted) setApiAvailable(false);
        }
      } else {
        setApiAvailable(false);
      }

      if (mounted) setLoading(false);
    };
    init();
    return () => {
      mounted = false;
    };
  }, []);

  const login = async (email, password) => {
    setApiAvailable(true);
    try {
      const result = await authService.login(email, password);
      const demoUser = {
        id: result.userId || 'user-' + Date.now(),
        email,
        name: result.name || email.split('@')[0],
        userType: result.userType || 'household',
        householdId: result.householdId || 'household-demo-1',
        token: result.token,
        createdAt: result.createdAt || new Date().toISOString(),
      };
      const demoHousehold = result.household || {
        id: result.householdId || 'household-demo-1',
        name: email.split('@')[0] + '\'s Family',
        ownerUserId: demoUser.id,
        settings: { language: 'en', timezone: 'Asia/Kolkata', elderModeDefault: true },
        createdAt: new Date().toISOString(),
      };

      localStorage.setItem('dawai_token', result.token);
      localStorage.setItem('dawai_user', JSON.stringify(demoUser));
      localStorage.setItem('dawai_household', JSON.stringify(demoHousehold));
      setUser(demoUser);
      setHousehold(demoHousehold);
      setApiAvailable(true);
      return demoUser;
    } catch (err) {
      throw err;
    }
  };

  const register = async (email, password, name, userType = 'household', familyMembers = []) => {
    setApiAvailable(true);
    try {
      const result = await authService.register(email, password, name, userType, familyMembers);
      const demoUser = {
        id: result.userId || 'user-' + Date.now(),
        email,
        name: result.name || name,
        userType: result.userType || userType,
        householdId: result.householdId || 'household-demo-1',
        token: result.token,
        createdAt: result.createdAt || new Date().toISOString(),
      };
      const demoHousehold = result.household || {
        id: result.householdId || 'household-demo-1',
        name: email.split('@')[0] + '\'s Family',
        ownerUserId: demoUser.id,
        settings: { language: 'en', timezone: 'Asia/Kolkata', elderModeDefault: true },
        createdAt: new Date().toISOString(),
      };

      localStorage.setItem('dawai_token', result.token);
      localStorage.setItem('dawai_user', JSON.stringify(demoUser));
      localStorage.setItem('dawai_household', JSON.stringify(demoHousehold));
      setUser(demoUser);
      setHousehold(demoHousehold);
      setApiAvailable(true);
      return { ...demoUser, members: result.members };
    } catch (err) {
      throw err;
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch (err) {
      // ignore API errors during logout
    }
    localStorage.removeItem('dawai_user');
    localStorage.removeItem('dawai_household');
    localStorage.removeItem('dawai_token');
    setUser(null);
    setHousehold(null);
    setApiAvailable(false);
  };

  const updateHousehold = (data) => {
    const updated = { ...household, ...data };
    localStorage.setItem('dawai_household', JSON.stringify(updated));
    setHousehold(updated);
  };

  return (
    <AuthContext.Provider value={{ user, household, loading, apiAvailable, login, register, logout, updateHousehold }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}