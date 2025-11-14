import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, Pressable, Alert } from 'react-native';
import { Appbar } from 'react-native-paper';
import Dashboard from '../components/Dashboard';
import { useAuth } from '../context/AuthContext';

const BACKEND_URL = 'http://10.0.2.2:5000/api';

export default function Notifications({ navigation }) {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const url = `${BACKEND_URL}/notifications?page=1&limit=50`; // จะใส่ &status=unread ก็ได้
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }});
    const js = await res.json().catch(()=>({ data: [] }));
    setRows(Array.isArray(js?.data) ? js.data : []);
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const markRead = async (n) => {
    try {
      await fetch(`${BACKEND_URL}/notifications/${encodeURIComponent(n.notifications_id || n._id)}/read`, {
        method:'POST', headers:{ Authorization:`Bearer ${token}` }
      });
      setRows(prev => prev.map(x => x._id === n._id ? { ...x, not_is_read: true, not_read_at: new Date().toISOString() } : x));
    } catch {}
  };

  const remove = async (n) => {
    try {
      await fetch(`${BACKEND_URL}/notifications/${encodeURIComponent(n.notifications_id || n._id)}`, {
        method:'DELETE', headers:{ Authorization:`Bearer ${token}` }
      });
      setRows(prev => prev.filter(x => x._id !== n._id));
    } catch (e) {
      Alert.alert('ลบไม่สำเร็จ', e.message);
    }
  };

  const markAll = async () => {
    try {
      await fetch(`${BACKEND_URL}/notifications/read-all`, {
        method:'POST', headers:{ Authorization:`Bearer ${token}` }
      });
      setRows(prev => prev.map(x => ({ ...x, not_is_read: true, not_read_at: new Date().toISOString() })));
    } catch {}
  };

  const goToLot = (n) => {
    // ถ้ามี lot_id human ใน lot_ref ต้องดึงก่อน หรือ route ไป Products และให้ค้นหา/ไฮไลต์ก็ได้
    // อย่างง่าย: ไปหน้า Products เฉย ๆ
    navigation.navigate('Products');
  };

  const renderHeader = ({ drawerOpen, setDrawerOpen }) => (
    <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
      <Appbar.Action icon="arrow-left" color="white" onPress={() => navigation.goBack()} />
      <Appbar.Content title="การแจ้งเตือน" titleStyle={{ color: 'white', fontWeight: '800' }} />
      <Appbar.Action icon="check-all" color="white" onPress={markAll} />
    </Appbar.Header>
  );

  return (
    <Dashboard header={renderHeader}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{ padding: 16 }}
      >
        {rows.map((n) => (
          <Pressable
            key={n._id}
            onPress={() => { markRead(n); goToLot(n); }}
            onLongPress={() => {
              Alert.alert('ลบการแจ้งเตือน', 'ต้องการลบรายการนี้หรือไม่?', [
                { text:'ยกเลิก', style:'cancel' },
                { text:'ลบ', style:'destructive', onPress: () => remove(n) }
              ]);
            }}
            style={{
              backgroundColor:'#fff', borderRadius: 14, padding: 12, marginBottom: 8,
              borderWidth: n.not_is_read ? 0 : 2, borderColor: '#aa0505ff'
            }}
          >
            <Text style={{ fontWeight:'800', marginBottom: 4 }}>
              {n.not_title}
            </Text>
            <Text style={{ color:'#555' }}>{n.not_message}</Text>
            <Text style={{ color:'#999', fontSize:12, marginTop: 6 }}>
              {new Date(n.not_created_at || n.createdAt).toLocaleString('th-TH')}
            </Text>
          </Pressable>
        ))}
        {!rows.length && (
          <Text style={{ textAlign:'center', color:'#666', marginTop: 24 }}>
            ไม่มีการแจ้งเตือน
          </Text>
        )}
      </ScrollView>
    </Dashboard>
  );
}
