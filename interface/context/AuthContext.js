// context/AuthContext.js
import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BACKEND_URL = 'http://10.0.2.2:5000/api';
const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export default function AuthProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState(null);
  const [user,  setUser]  = useState(null);

  // โหลดสถานะจาก AsyncStorage ตอนเปิดแอป
  useEffect(() => {
    (async () => {
      const t = await AsyncStorage.getItem('auth_token');
      const u = await AsyncStorage.getItem('auth_user');
      if (t) setToken(t);
      if (u) setUser(JSON.parse(u));
      setReady(true);
    })();
  }, []);

  // login ด้วยอีเมล/พาสเวิร์ด -> เซฟ token + user
  const login = async (email, password) => {
    const res = await fetch(`${BACKEND_URL}/auth/login`, {
      method:'POST',
      headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify({ user_email: email, user_password: password })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.error || 'เข้าสู่ระบบไม่สำเร็จ');

    await AsyncStorage.setItem('auth_token', json.token);
    await AsyncStorage.setItem('auth_user', JSON.stringify(json.user));
    setToken(json.token);
    setUser(json.user);
  };

  const logout = async () => {
    await AsyncStorage.multiRemove(['auth_token','auth_user']);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthCtx.Provider value={{ ready, token, user, login, logout }}>
      {children}
    </AuthCtx.Provider>
  );
}
