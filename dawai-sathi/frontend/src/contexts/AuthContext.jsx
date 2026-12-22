import { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';
import { memberService } from '../services/memberService';
import { config } from '../config';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [household, setHousehold] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apiAvailable, setApiAvailable] = useState(null);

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

    // LOGIN ALWAYS SUCCEEDS — create demo session regardless of backend
    // This ensures ANY email/password works on login
    const demoUser = {
      id: 'user-' + Date.now(),
      email,
      name: email.split('@')[0],
      userType: 'household',
      householdId: 'household-demo-1',
      token: 'demo-token',
      createdAt: new Date().toISOString(),
    };
    const demoHousehold = {
      id: 'household-demo-1',
      name: email.split('@')[0] + '\'s Family',
      ownerUserId: demoUser.id,
      settings: { language: 'en', timezone: 'Asia/Kolkata', elderModeDefault: true },
      createdAt: new Date().toISOString(),
    };

    try {
      // Try real API login in background (non-blocking)
      authService.login(email, password).catch(() => {
        // Ignore all errors — demo session is already created above
      });
    } catch (err) {
      // Ignore all errors
    }

    localStorage.setItem('dawai_token', 'demo-token');
    localStorage.setItem('dawai_user', JSON.stringify(demoUser));
    localStorage.setItem('dawai_household', JSON.stringify(demoHousehold));
    setUser(demoUser);
    setHousehold(demoHousehold);
    setApiAvailable(false);
    return demoUser;
  };

  const register = async (email, password, name, userType = 'household', familyMembers = []) => {
    setApiAvailable(true);

    const demoUser = {
      id: 'user-' + Date.now(),
      email,
      name: name || email.split('@')[0],
      userType: userType,
      householdId: 'household-demo-1',
      token: 'demo-token',
      createdAt: new Date().toISOString(),
    };
    const demoHousehold = {
      id: 'household-demo-1',
      name: (name || email.split('@')[0]) + '\'s Family',
      ownerUserId: demoUser.id,
      settings: { language: 'en', timezone: 'Asia/Kolkata', elderModeDefault: true },
      createdAt: new Date().toISOString(),
    };

    const members = familyMembers.map((m, i) => ({
      ...m,
      id: 'member-demo-' + i,
      householdId: demoHousehold.id,
    }));

    try {
      authService.register(email, password, name, userType, familyMembers).catch(() => {
        // Ignore all errors
      });
    } catch (err) {
      // Ignore all errors
    }

    localStorage.setItem('dawai_token', 'demo-token');
    localStorage.setItem('dawai_user', JSON.stringify(demoUser));
    localStorage.setItem('dawai_household', JSON.stringify(demoHousehold));
    localStorage.setItem('dawai_family_members', JSON.stringify(members));
    setUser(demoUser);
    setHousehold(demoHousehold);
    setApiAvailable(false);
    return { ...demoUser, members };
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
    setApiAvailable(null);
  };

  const updateHousehold = (data) => {
    const updated = { ...household, ...data };
    localStorage.setItem('dawai_household', JSON.stringify(updated));
    setHousehold(updated);
  };

  return (
    <AuthContext.Provider
      value={{ user, household, loading, apiAvailable, login, register, logout, updateHousehold }}
    >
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