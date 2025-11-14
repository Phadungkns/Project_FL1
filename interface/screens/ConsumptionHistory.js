// screens/ConsumptionHistoryScreen.js
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, Pressable, Image, Alert } from 'react-native';
import { Appbar } from 'react-native-paper';
import Dashboard from '../components/Dashboard';
import { useAuth } from '../context/AuthContext';

const BACKEND_URL = 'http://10.0.2.2:5000/api';

const fmtDate = (d) => new Date(d).toLocaleDateString('th-TH', { day: '2-digit', month: 'short', year: 'numeric' });
const fmtTime = (d) => new Date(d).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

export default function ConsumptionHistory() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // ---- lots สำหรับคำนวณ "ล็อตที่ N"
  const load = useCallback(async (p = 1, append = false) => {
    if (!token) return;
    const res = await fetch(`${BACKEND_URL}/consumptions/history?page=${p}&limit=30`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const js = await res.json().catch(() => ({}));
    if (!res.ok) { Alert.alert('โหลดไม่สำเร็จ', js?.error || ''); return; }
    setHasMore(p < (js?.pagination?.pages || 1));
    setPage(p);
    setRows(prev => append ? [...prev, ...js.data] : js.data);
  }, [token]);

  useEffect(() => { load(1, false); }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load(1, false);
    setRefreshing(false);
  }, [load]);

  const grouped = useMemo(() => {
    const m = new Map();
    for (const r of rows) {
      const key = fmtDate(r.used_at);
      if (!m.has(key)) m.set(key, []);
      m.get(key).push(r);
    }
    return Array.from(m.entries()).map(([date, items]) => ({ date, items }));
  }, [rows]);


  // ---------- Alert: โชว์ note เฉพาะใน alert และไม่แสดงส่วนการแจ้งเตือน ----------
  const openDetail = (row) => {
    const lotNo = row?.lot?.lot_no ?? row?.lot_no_snap ?? null;
    const lotLine = lotNo ? `ล็อต ${lotNo}` : 'ล็อต -';

    const noteText = (row.note ?? '').trim();
    const msg = [
      lotLine,
      `ใช้เมื่อ: ${fmtDate(row.used_at)} ${fmtTime(row.used_at)}`,
      `จำนวนที่ใช้: ${row.quantity_used} ${row.unit_name || ''}`,
      `คงเหลือหลังตัด: ${row.qty_remaining_after} ${row.unit_name || ''}`,
      noteText ? `โน้ต: ${noteText}` : null
    ].filter(Boolean).join('\n');

    Alert.alert(
      row?.product?.name || row.product_name_snap || 'รายละเอียด',
      msg,
      [
        { text: 'ปิด' },
        {
          text: 'กู้คืน',
          style: 'destructive',
          onPress: () => restoreConsumption(row)
        }
      ],
      { cancelable: true }
    );
  };

  const restoreConsumption = useCallback(async (row) => {
    if (!token) return;
    const id = row?.consumption_id;
    if (!id) return;

    try {
      const res = await fetch(`${BACKEND_URL}/consumptions/${encodeURIComponent(id)}/restore`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const js = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 409 && js?.error === 'LOT_NO_SPACE_TO_RESTORE') {
          Alert.alert('กู้คืนไม่สำเร็จ',
            js?.message || 'ไม่สามารถกู้คืนรายการนี้ได้');
        } else {
          Alert.alert('กู้คืนไม่สำเร็จ', js?.error || `HTTP ${res.status}`);
        }
        return;
      }

      // เอารายการที่กู้คืนแล้วออกจากลิสต์ทันที
      setRows(prev => prev.filter(x => x.consumption_id !== id));


      Alert.alert('สำเร็จ', 'กู้คืนรายการแล้ว');
    } catch (e) {
      Alert.alert('ผิดพลาด', e.message);
    }
  }, [token]);

  const deleteConsumption = useCallback(async (row) => {
    if (!token) return;
    const id = row?.consumption_id; // ใช้ human id ได้เลย (backend รองรับ)
    if (!id) return;

    try {
      const res = await fetch(`${BACKEND_URL}/consumptions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const js = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(js?.error || `HTTP ${res.status}`);

      // เอารายการออกจากลิสต์ทันที
      setRows(prev => prev.filter(x => x.consumption_id !== id));

      // ไม่ต้องเรียก loadLots() เพราะสต็อกไม่เปลี่ยน
      Alert.alert('สำเร็จ', 'ลบประวัติแล้ว (ไม่สามารถกู้คืนสต็อกได้)');
    } catch (e) {
      Alert.alert('ลบไม่สำเร็จ', e.message);
    }
  }, [token]);


  const styles = {
    header: { backgroundColor: '#9D0707' },
    hTitle: { color: '#fff', fontWeight: '800' },
    sectionDate: { fontWeight: '800', marginTop: 12, marginBottom: 6, paddingHorizontal: 16, color: '#222' },
    card: {
      marginHorizontal: 16, marginBottom: 8,
      backgroundColor: '#fff', borderRadius: 14, padding: 10,
      flexDirection: 'row', alignItems: 'center',
      elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }
    },
    thumb: { width: 46, height: 46, borderRadius: 10, marginRight: 12, backgroundColor: '#F1F1F1' },
    name: { fontWeight: '800', fontSize: 15, color: '#222' },
    meta: { color: '#666', fontSize: 12, marginTop: 2 },
    right: { marginLeft: 'auto', alignItems: 'flex-end', minWidth: 90 }
  };

  const renderHeader = ({ drawerOpen, setDrawerOpen }) => (
    <Appbar.Header style={styles.header}>
      <Appbar.Action icon="menu" color="white" onPress={() => setDrawerOpen(!drawerOpen)} />
      <Appbar.Content title="การบริโภค" titleStyle={styles.hTitle} />
    </Appbar.Header>
  );

  return (
    <Dashboard header={renderHeader}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        onMomentumScrollEnd={async (e) => {
          const el = e.nativeEvent;
          const nearBottom = el.contentOffset.y + el.layoutMeasurement.height + 100 >= el.contentSize.height;
          if (nearBottom && hasMore) await load(page + 1, true);
        }}
      >
        {grouped.map(sec => (
          <View key={sec.date}>
            <Text style={styles.sectionDate}>{sec.date}</Text>
            {sec.items.map((r, idx) => {
              // หา "ล็อตที่ N"
              const lotNo = r?.lot?.lot_no ?? r?.lot_no_snap ?? null;
              const lotLabel = lotNo ? `ล็อต ${lotNo}` : 'ล็อต -';

              return (
                <Pressable
                  key={r.consumption_id || idx}
                  style={styles.card}
                  onPress={() => openDetail(r)}
                  onLongPress={() => {
                    Alert.alert(
                      'ลบประวัติการบริโภค',
                      'การลบจะลบประวัติถาวร และไม่สามารถกู้คืนสต็อกจากรายการนี้ได้ ต้องการลบหรือไม่?',
                      [
                        { text: 'ยกเลิก', style: 'cancel' },
                        { text: 'ลบ', style: 'destructive', onPress: () => deleteConsumption(r) }
                      ]
                    );
                  }}
                >
                  <View style={styles.thumb}>
                    {(r?.product?.cover_image || r?.product_cover_image_snap)
                      ? <Image source={{ uri: r.product?.cover_image || r.product_cover_image_snap }} style={{ width: '100%', height: '100%', borderRadius: 10 }} />
                      : <Text style={{ textAlign: 'center', marginTop: 12, color: '#bbb' }}>img</Text>
                    }
                  </View>

                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.name} numberOfLines={1}>{r?.product?.name || r?.product_name_snap || '-'}</Text>
                    <Text style={styles.meta} numberOfLines={1}>{lotLabel}</Text>
                    {/* ไม่แสดง note ในลิสต์ */}
                    <Text style={styles.meta} numberOfLines={1}>{fmtTime(r.used_at)}</Text>
                  </View>

                  <View style={styles.right}>
                    <Text style={{ fontWeight: '800', color: '#222' }}>
                      −{r.quantity_used} {r.unit_name || ''}
                    </Text>
                    <Text style={{ color: '#666', marginTop: 2, fontSize: 12 }}>
                      คงเหลือ {r.qty_remaining_after} {r.unit_name || ''}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
        <View style={{ height: 24 }} />
      </ScrollView>
    </Dashboard>
  );
}
