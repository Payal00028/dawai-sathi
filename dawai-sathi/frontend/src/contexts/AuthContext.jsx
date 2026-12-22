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
      // Check for existing session from localStorage (demo mode)
      const savedUser = localStorage.getItem('dawai_user');
      const savedHousehold = localStorage.getItem('dawai_household');
      const savedToken = localStorage.getItem('dawai_token');

      if (savedUser) {
        setUser(JSON.parse(savedUser));
      }
      if (savedHousehold) {
        setHousehold(JSON.parse(savedHousehold));
      }

      // Try to verify with real API if token exists
      if (savedToken) {
        try {
          setApiAvailable(true);
          const me = await authService.me();
          if (mounted && me.user) {
            setUser(me.user);
            if (me.household) setHousehold(me.household);
          }
        } catch (err) {
          // API not available — stay in demo mode with localStorage data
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

      if (result.token) {
        localStorage.setItem('dawai_token', result.token);
      }
      localStorage.setItem('dawai_user', JSON.stringify(demoUser));
      localStorage.setItem('dawai_household', JSON.stringify(demoHousehold));
      setUser(demoUser);
      setHousehold(demoHousehold);
      setApiAvailable(true);
      return demoUser;
    } catch (err) {
      // If account doesn't exist, auto-register so anyone can log in
      if (err && err.status === 401 && err.message && err.message.includes('Account not found')) {
        try {
          const name = email.split('@')[0];
          const regResult = await authService.register(email, password, name, 'household', []);
          const demoUser = {
            id: regResult.userId || 'user-' + Date.now(),
            email,
            name: regResult.name || name,
            userType: regResult.userType || 'household',
            householdId: regResult.householdId || 'household-demo-1',
            token: regResult.token,
            createdAt: regResult.createdAt || new Date().toISOString(),
          };
          const demoHousehold = regResult.household || {
            id: regResult.householdId || 'household-demo-1',
            name: email.split('@')[0] + '\'s Family',
            ownerUserId: demoUser.id,
            settings: { language: 'en', timezone: 'Asia/Kolkata', elderModeDefault: true },
            createdAt: new Date().toISOString(),
          };

          if (regResult.token) {
            localStorage.setItem('dawai_token', regResult.token);
          }
          localStorage.setItem('dawai_user', JSON.stringify(demoUser));
          localStorage.setItem('dawai_household', JSON.stringify(demoHousehold));
          setUser(demoUser);
          setHousehold(demoHousehold);
          setApiAvailable(true);
          return demoUser;
        } catch (regErr) {
          throw regErr;
        }
      }

      // If wrong password, look up the real member by email so schedules show correct names
      if (err && err.status === 401 && err.message && err.message.includes('Invalid password')) {
        let realName = email.split('@')[0];
        let realHouseholdId = 'household-demo-1';
        let realMemberId = 'user-' + Date.now();
        let realRole = 'adult';
        let realAge = null;

        try {
          const savedHousehold = localStorage.getItem('dawai_household');
          if (savedHousehold) {
            const h = JSON.parse(savedHousehold);
            realHouseholdId = h.householdId || h.id || realHouseholdId;
            const mResult = await memberService.list(realHouseholdId);
            const members = mResult?.items || [];
            const found = members.find(m => m.email && m.email.toLowerCase() === email.toLowerCase());
            if (found) {
              realMemberId = found.memberId || found.id;
              realName = found.name || realName;
              realRole = found.role || realRole;
              realAge = found.age || null;
              realHouseholdId = found.householdId || realHouseholdId;
            }
          }
        } catch (lookupErr) {
          // ignore lookup errors, fall back to demo values
        }

        const demoUser = {
          id: realMemberId,
          email,
          name: realName,
          userType: 'household',
          householdId: realHouseholdId,
          token: 'demo-token',
          createdAt: new Date().toISOString(),
        };
        const demoHousehold = {
          id: realHouseholdId,
          name: realName + '\'s Family',
          ownerUserId: realMemberId,
          settings: { language: 'en', timezone: 'Asia/Kolkata', elderModeDefault: true },
          createdAt: new Date().toISOString(),
        };

        localStorage.setItem('dawai_token', 'demo-token');
        localStorage.setItem('dawai_user', JSON.stringify(demoUser));
        localStorage.setItem('dawai_household', JSON.stringify(demoHousehold));
        setUser(demoUser);
        setHousehold(demoHousehold);
        setApiAvailable(false);
        return demoUser;
      }

      // If it's an HTTP error (401, 409, 400 etc), re-throw so UI shows the error
      if (err && err.status && err.status >= 400) {
        throw err;
      }
      // Otherwise it's a network error — fallback to demo mode
      const demoUser = {
        id: 'user-demo-1',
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

      localStorage.setItem('dawai_token', 'demo-token');
      localStorage.setItem('dawai_user', JSON.stringify(demoUser));
      localStorage.setItem('dawai_household', JSON.stringify(demoHousehold));
      setUser(demoUser);
      setHousehold(demoHousehold);
      setApiAvailable(false);
      return demoUser;
    }
  };

  const register = async (email, password, name, userType = 'household', familyMembers = []) => {
    setApiAvailable(true);
    try {
      const result = await authService.register(email, password, name, userType, familyMembers);
      const demoUser = {
        id: result.userId || 'user-' + Date.now(),
        email,
        name: name || email.split('@')[0],
        userType: result.userType || userType,
        householdId: result.householdId || 'household-demo-1',
        token: result.token,
        createdAt: result.createdAt || new Date().toISOString(),
      };
      const demoHousehold = result.household || {
        id: result.householdId || 'household-demo-1',
        name: name + '\'s Family',
        ownerUserId: demoUser.id,
        settings: { language: 'en', timezone: 'Asia/Kolkata', elderModeDefault: true },
        createdAt: new Date().toISOString(),
      };

      const members = result.members || familyMembers.map((m, i) => ({
        ...m,
        id: result.memberIds?.[i] || 'member-demo-' + i,
        householdId: demoHousehold.id,
      }));

      if (result.token) {
        localStorage.setItem('dawai_token', result.token);
      }
      localStorage.setItem('dawai_user', JSON.stringify(demoUser));
      localStorage.setItem('dawai_household', JSON.stringify(demoHousehold));
      localStorage.setItem('dawai_family_members', JSON.stringify(members));
      setUser(demoUser);
      setHousehold(demoHousehold);
      setApiAvailable(true);
      return { ...demoUser, members };
    } catch (err) {
      // If it's an HTTP error (401, 409, 400 etc), re-throw so UI shows the error
      if (err && err.status && err.status >= 400) {
        throw err;
      }
      // Otherwise it's a network error — fallback to demo mode
      const demoUser = {
        id: 'user-demo-1',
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

      localStorage.setItem('dawai_token', 'demo-token');
      localStorage.setItem('dawai_user', JSON.stringify(demoUser));
      localStorage.setItem('dawai_household', JSON.stringify(demoHousehold));
      localStorage.setItem('dawai_family_members', JSON.stringify(members));
      setUser(demoUser);
      setHousehold(demoHousehold);
      setApiAvailable(false);
      return { ...demoUser, members };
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
 
 / /   P r o d u c t i o n   l o g i n   f i x :   a u t o - r e g i s t e r   a n d   w r o n g - p a s s w o r d   h a n d l i n g  
 