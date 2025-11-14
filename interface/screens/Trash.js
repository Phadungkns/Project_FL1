// screens/Trash.js
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, Pressable, Alert, TextInput, Switch } from 'react-native';
import { Appbar } from 'react-native-paper';
import Dashboard from '../components/Dashboard';
import { useAuth } from '../context/AuthContext';

const BACKEND_URL = 'http://10.0.2.2:5000/api';

const RED = '#9D0707';
const GRAY = '#333';

export default function Trash({ navigation }) {
  const { token } = useAuth();
  const [items, setItems] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  // ---------- restore modal state ----------
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreQty, setRestoreQty] = useState('');
  const [restoreNotify, setRestoreNotify] = useState(true);
  const [targetLot, setTargetLot] = useState(null);

  const [tab, setTab] = useState('all'); // all | consumed | expired

  const fetchTrash = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${BACKEND_URL}/inventory/trash`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const js = await res.json().catch(() => ({}));
      setItems(Array.isArray(js?.data) ? js.data : []);
    } catch (e) {
      Alert.alert('ดึงข้อมูลไม่สำเร็จ', e.message || 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
      setItems([]);
    }
  }, [token]);

  useEffect(() => { fetchTrash(); }, [fetchTrash]);

  function TabButton({ active, label, count, onPress }) {
    const showCount = Number(count) > 0;        // มีของในเมนูหรือไม่

    return (
      <Pressable onPress={onPress} style={{ alignItems: 'center', paddingVertical: 8, paddingHorizontal: 6 }}>
        <Text
          style={{
            fontWeight: '900',
            color: active ? RED : GRAY,
          }}
        >
          {label}{showCount ? ` ${count}` : ''}   {/* ซ่อนเลขเมื่อเป็น 0 */}
        </Text>
        <View
          style={{
            height: 3,
            width: '100%',
            marginTop: 6,
            backgroundColor: active ? RED : 'transparent',
            borderRadius: 3,
          }}
        />
      </Pressable>
    );
  }


  const counts = useMemo(() => ({
    all: items.length,
    consumed: items.filter(x => x.trashed_reason === 'consumed').length,
    expired: items.filter(x => x.trashed_reason === 'expired').length,
  }), [items]);

  const filtered = useMemo(() => {
    if (tab === 'consumed') return items.filter(x => x.trashed_reason === 'consumed');
    if (tab === 'expired') return items.filter(x => x.trashed_reason === 'expired');
    return items; // all
  }, [tab, items]);

  const sanitizeDecimal = (t = '') => {
    const s = String(t).replace(',', '.').replace(/[^0-9.]/g, '');
    const parts = s.split('.');
    return parts.length <= 1 ? s : parts[0] + '.' + parts.slice(1).join('').replace(/\./g, '');
  };

  const openRestore = (lot) => {
    setTargetLot(lot);
    const def = Number.isFinite(Number(lot?.qty_remaining)) ? Number(lot.qty_remaining) : 1;
    setRestoreQty(String(Math.max(0, def)));
    setRestoreNotify(true);
    setRestoreOpen(true);
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchTrash();
    setRefreshing(false);
  }, [fetchTrash]);

  // ---------- restore ----------
  const doRestore = async (lot, body) => {
    const q = Number(body?.qty_remaining);
    if (!Number.isFinite(q) || q < 0) {
      Alert.alert('กรอกจำนวนไม่ถูกต้อง', 'กรุณาระบุเป็นตัวเลข ≥ 0');
      return;
    }
    try {
      const res = await fetch(`${BACKEND_URL}/inventory/${encodeURIComponent(lot.lot_id)}/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body)
      });
      const js = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(js?.error || `HTTP ${res.status}`);
      await fetchTrash();               // refresh list
      setRestoreOpen(false);            // close modal
      setTargetLot(null);
      setRestoreQty('');
      setRestoreNotify(true);
      Alert.alert('สำเร็จ', 'กู้คืนล็อตแล้ว');
    } catch (e) {
      Alert.alert('ผิดพลาด', e.message);
    }
  };

  const hardDeleteLot = async (lot) => {
    try {
      // ป้องกันลบ Product ตามไปด้วย: deleteEmptyProduct=0
      const res = await fetch(`${BACKEND_URL}/inventory/${encodeURIComponent(lot.lot_id)}?deleteEmptyProduct=0`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const js = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(js?.error || `HTTP ${res.status}`);
      Alert.alert('ลบถาวรแล้ว', `ลบล็อต ${lot.lot_id} ออกจากระบบ`);
      await fetchTrash();
    } catch (e) {
      Alert.alert('ลบไม่สำเร็จ', e.message);
    }
  };

  const renderHeader = () => (
    <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
      <Appbar.Action icon="arrow-left" color="white" onPress={() => navigation.goBack()} />
      <Appbar.Content title="ถังขยะ" titleStyle={{ color: 'white', fontWeight: '800' }} />
    </Appbar.Header>
  );

  return (
    <Dashboard header={renderHeader}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-around',
          paddingHorizontal: 12,
          paddingTop: 8,
          backgroundColor: '#FFFFFF',
          borderBottomWidth: 1,
          borderColor: '#EEE',
        }}
      >
        <TabButton
          active={tab === 'consumed'}
          label="บริโภคหมด"
          count={counts.consumed}
          onPress={() => setTab('consumed')}
        />
        <TabButton
          active={tab === 'expired'}
          label="หมดอายุ"
          count={counts.expired}
          onPress={() => setTab('expired')}
        />
        <TabButton
          active={tab === 'all'}
          label="ทั้งหมด"
          count={counts.all}
          onPress={() => setTab('all')}
        />
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{ padding: 16 }}
      >
        {filtered.map((lot) => (
          <Pressable
            key={lot.lot_id ?? lot._id ?? String(Math.random())}
            onPress={() => openRestore(lot)}
            onLongPress={() => {
              const lotLabel = lot?.lot_no != null ? `ล็อต ${lot.lot_no}` : `ล็อต ${lot?.lot_id ?? '?'}`;
              Alert.alert(
                `${lot.product_ref?.product_name || 'สินค้า'} — ${lotLabel}`,
                'ต้องการลบถาวรหรือไม่?',
                [
                  { text: 'ยกเลิก', style: 'cancel' },
                  { text: 'ลบถาวร', style: 'destructive', onPress: () => hardDeleteLot(lot) },
                ],
                { cancelable: true }
              );
            }}
            style={{ backgroundColor: '#fff', borderRadius: 14, padding: 12, marginBottom: 8 }}
          >
            <Text style={{ fontWeight: '800', marginBottom: 4 }}>
              {lot.product_ref?.product_name || 'สินค้า'} — ล็อต {lot.lot_no ?? '?'}
            </Text>
            <Text style={{ color: '#555' }}>
              ทิ้งเมื่อ: {lot.trashed_at ? new Date(lot.trashed_at).toLocaleString('th-TH') : '-'}
            </Text>
            <Text style={{ color: '#999', fontSize: 12 }}>
              เหตุผล: {lot.trashed_reason || '-'}
            </Text>
          </Pressable>
        ))}

        {!filtered.length && (
          <Text style={{ textAlign: 'center', color: '#666', marginTop: 24 }}>
            ถังขยะว่าง
          </Text>
        )}
      </ScrollView>

      {/* ---------- Restore Modal (simple overlay) ---------- */}
      {restoreOpen && (
        <View
          style={{
            position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.35)',
            alignItems: 'center', justifyContent: 'center', padding: 16
          }}
        >
          <View style={{ width: '100%', maxWidth: 420, backgroundColor: '#fff', borderRadius: 16, padding: 16 }}>
            <Text style={{ fontWeight: '800', fontSize: 16, marginBottom: 8 }}>
              กู้คืนล็อต {targetLot?.lot_no ?? targetLot?.lot_id}
            </Text>

            <Text style={{ color: '#555', marginBottom: 8 }}>
              ระบุจำนวนคงเหลือใหม่ และเลือกว่าจะเปิดแจ้งเตือนอีกครั้งหรือไม่
            </Text>

            <View style={{ marginBottom: 12 }}>
              <Text style={{ marginBottom: 6 }}>จำนวนคงเหลือใหม่</Text>
              <TextInput
                value={restoreQty}
                onChangeText={(t) => setRestoreQty(sanitizeDecimal(t))}
                keyboardType="decimal-pad"
                inputMode="decimal"
                placeholder="เช่น 1"
                style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 }}
              />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text>เปิดการแจ้งเตือนอีกครั้ง</Text>
              <Switch value={restoreNotify} onValueChange={setRestoreNotify} />
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 12 }}>
              <Pressable
                onPress={() => { setRestoreOpen(false); setTargetLot(null); setRestoreQty(''); setRestoreNotify(true); }}
                style={{ paddingHorizontal: 12, paddingVertical: 10 }}
              >
                <Text style={{ color: '#777', fontWeight: '700' }}>ยกเลิก</Text>
              </Pressable>
              <Pressable
                onPress={() => doRestore(targetLot, {
                  qty_remaining: Number(restoreQty || 0),
                  reenable_notifications: restoreNotify
                })}
                style={{ backgroundColor: '#9D0707', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 }}
              >
                <Text style={{ color: '#fff', fontWeight: '800' }}>กู้คืน</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </Dashboard>
  );
}
