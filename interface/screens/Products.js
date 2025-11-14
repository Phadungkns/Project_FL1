// screens/Products.js
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, Alert, RefreshControl, Pressable, ScrollView, Image } from 'react-native';
import { Appbar } from 'react-native-paper';
import { Menu } from 'react-native-paper';
import Dashboard from '../components/Dashboard';
import FloatingAddButton from '../components/FloatingAddButton';
import { useAuth } from '../context/AuthContext';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
const BACKEND_URL = 'http://10.0.2.2:5000/api';

const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
const daysLeftFromToday = (best_before) => {
  if (!best_before) return null;
  const now = new Date();
  const end = new Date(best_before);
  end.setHours(23, 59, 59, 999); // รวมทั้งวันหมดอายุ

  const msPerDay = 1000 * 60 * 60 * 24;
  const raw = (end - now) / msPerDay;

  // ถ้าอนาคต → ceil (รวมทั้งวัน)
  // ถ้าอดีต → floor (ให้เป็นลบทันที)
  return raw >= 0 ? Math.ceil(raw) : Math.floor(raw);
};

//ใช้ค่าที่ได้จาก daysLeftFromToday มาตัดสินใจว่า “พร้อมบริโภค” (d == null หรือ d ≥ 0) และมีของเหลือ
const isConsumableLot = (lot) => {
  const d = daysLeftFromToday(lot?.best_before);
  const rem = Number(lot?.qty_remaining ?? lot?.qty_total ?? 0);
  // ไม่มีวันหมดอายุ (d == null) ถือว่าโอเค, หรือมีวันหมดอายุแต่ยังไม่เลย (>=0)
  return (d == null || d >= 0) && rem > 0;
};
//< 0 ถือว่าหมดอายุ
const isExpired = (best_before) => {
  const d = daysLeftFromToday(best_before);
  return d != null && d < 0;
};

const badgeColorByDays = (d) => {
  if (d == null) return '#9E9E9E';
  if (d < 0) return '#D32F2F';     // expired
  if (d <= 3) return '#D32F2F';
  if (d <= 5) return '#F57C00';
  if (d <= 7) return '#FBC02D';
  return '#9E9E9E';
};

export default function Products({ navigation }) {
  const { token } = useAuth();

  const [lots, setLots] = useState([]);
  const [categories, setCategories] = useState([]);
  const [storages, setStorages] = useState([]);
  const [units, setUnits] = useState([]);

  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState({}); // key = catId|'NO_CATEGORY' -> true/false
  const [view, setView] = useState('all'); // 'all' | 'consumable' | 'expired'
  // ตัวกรองวันคงเหลือ และสถานะเมนู
  const [filterDays, setFilterDays] = useState(null); // null | 7 | 5 | 3
  const [filterMenuVisible, setFilterMenuVisible] = useState(false);

  const goCreate = () => navigation.navigate('ProductUpsert', { mode: 'create' });
  const goHistory = () => navigation.navigate('ShoppingHistory');
  const goCart = () => navigation.navigate('ShoppingList');

  // ---------- fetch meta ----------
  const fetchMeta = useCallback(async () => {
    if (!token) return;
    const h = { headers: { Authorization: `Bearer ${token}` } };
    try {
      const [catRes, stoRes, unitRes] = await Promise.all([
        fetch(`${BACKEND_URL}/categories`, h),
        fetch(`${BACKEND_URL}/storages`, h),
        fetch(`${BACKEND_URL}/units`, h),
      ]);
      const [catJson, stoJson, unitJson] = await Promise.all([
        catRes.json().catch(() => ({})),
        stoRes.json().catch(() => ({})),
        unitRes.json().catch(() => ({})),
      ]);

      const cats = (Array.isArray(catJson?.data) ? catJson.data : catJson)?.map(c => ({
        id: c._id || c.id,
        name: c.category_name || c.name,
        color: c.category_color || '#BDBDBD',
      })).filter(x => x.id && x.name) || [];

      const stos = (Array.isArray(stoJson?.data) ? stoJson.data : stoJson)?.map(s => ({
        id: s._id || s.id,
        name: s.storage_name || s.name,
      })).filter(x => x.id && x.name) || [];

      const uns = (Array.isArray(unitJson?.data) ? unitJson.data : unitJson)?.map(u => ({
        id: u._id || u.id,
        symbol: u.unit_symbol || u.symbol || u.unit_name || u.name || '',
      })).filter(x => x.id) || [];

      setCategories(cats);
      setStorages(stos);
      setUnits(uns);
    } catch (e) {
      console.warn('META_LOAD_FAIL', e);
    }
  }, [token]);

  // --- unread notifications badge ---
  const [unread, setUnread] = useState(0);

  const fetchUnread = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${BACKEND_URL}/notifications/count`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const js = await res.json().catch(() => ({}));
      setUnread(Number(js?.unread || 0));
    } catch (e) {
      // เงียบไว้ก็ได้
    }
  }, [token]);


  // ---------- fetch lots ----------
  const fetchLots = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${BACKEND_URL}/inventory`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) { Alert.alert('หมดเซสชัน', 'กรุณาเข้าสู่ระบบใหม่'); return; }
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
      const arr = Array.isArray(json?.data) ? json.data : json;
      setLots(arr);
      // กางหมวดที่มีรายการ อย่างน้อยครั้งแรก
      setExpanded(prev => {
        if (Object.keys(prev).length) return prev;
        const out = {};
        for (const lot of arr) {
          const cat = lot.product_ref?.category_ref;
          const key = cat?._id || cat?.id || 'NO_CATEGORY';
          out[key] = true;
        }
        return out;
      });
    } catch (e) {
      Alert.alert('โหลดรายการไม่สำเร็จ', e.message);
    }
  }, [token]);

  useEffect(() => { fetchMeta(); }, [fetchMeta]);
  useEffect(() => { fetchLots(); }, [fetchLots]);
  useFocusEffect(useCallback(() => { fetchLots(); fetchUnread(); }, [fetchLots, fetchUnread]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchMeta(), fetchLots(), fetchUnread()]);
    setRefreshing(false);
  }, [fetchMeta, fetchLots, fetchUnread]);

  // ใช้คีย์สินค้าให้สอดคล้องทั้งตอนนับและตอนเช็ค
  const getProductKey = (p) => {
    const key =
      p?._id ||
      p?.id ||
      p?.product_id ||
      (p?.product_name ? p.product_name.trim().toLowerCase() : '');
    return key ? String(key) : '';
  };

  // ---------- maps ----------
  const storageNameById = useMemo(() => {
    const m = new Map(); for (const s of storages) m.set(String(s.id), s.name); return m;
  }, [storages]);

  const unitById = useMemo(() => {
    const m = new Map(); for (const u of units) m.set(String(u.id), u.symbol || ''); return m;
  }, [units]);

  const categoryDict = useMemo(() => {
    const m = new Map(); for (const c of categories) m.set(String(c.id), c); return m;
  }, [categories]);

  //  นับจำนวนของที่หมดอายุ
  const countExpired = useMemo(
    () => lots.filter(l => isExpired(l.best_before)).length,
    [lots]
  );

  //  นับจำนวนของที่บริโภค
  const countConsumable = useMemo(
    () => lots.filter(isConsumableLot).length,
    [lots]
  );

  const filteredLots = useMemo(() => {
    let base;
    if (view === 'expired') {
      base = lots.filter(l => isExpired(l.best_before));
    } else if (view === 'consumable') {
      //  โชว์เฉพาะ: ยังไม่หมดอายุ (หรือไม่มีวันหมดอายุ) และคงเหลือ > 0
      base = lots.filter(isConsumableLot);
    } else {
      base = lots; // 'all'
    }

    // ตัวกรองวันคงเหลือใช้เฉพาะแท็บ "ทั้งหมด"
    if (view === 'all' && filterDays != null) {
      base = base.filter(l => {
        const d = daysLeftFromToday(l.best_before);
        return d != null && d <= filterDays; // รวมของที่หมดอายุด้วยตามเดิม
      });
    }
    return base;
  }, [view, lots, filterDays]);

  // นับจำนวนล็อตทั้งหมดของแต่ละสินค้า (ใช้ lots ทั้งหมด)
  const lotsCountByProductId = useMemo(() => {
    const m = new Map();
    for (const l of lots) {
      const pid = getProductKey(l.product_ref);
      if (!pid) continue;
      m.set(pid, (m.get(pid) || 0) + 1);
    }
    return m;
  }, [lots]);

  //----------

  // สร้างลำดับ (1-based) ให้แต่ละล็อตภายใต้สินค้าเดียวกัน
  // จัดเรียงตามวันหมดอายุเร็ว→ช้า, ถ้าเท่ากันใช้ createdAt ใหม่อยู่ก่อน (ตาม .sort ใน backend)
  const lotOrdinalByLotId = useMemo(() => {
    const byProduct = new Map(); // pid -> [lots...]
    const out = new Map();       // lot_id -> ordinal (1-based)
    for (const l of lots) {
      const pid = getProductKey(l.product_ref);
      if (!pid) continue;
      if (!byProduct.has(pid)) byProduct.set(pid, []);
      byProduct.get(pid).push(l);
    }
    for (const [pid, arr] of byProduct) {
      arr.sort((a, b) => {
        const aa = a.best_before ? new Date(a.best_before).getTime() : Infinity;
        const bb = b.best_before ? new Date(b.best_before).getTime() : Infinity;
        if (aa !== bb) return aa - bb;
        const ca = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const cb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return cb - ca; // createdAt desc
      });
      arr.forEach((lot, i) => out.set(lot.lot_id, i + 1));
    }
    return out;
  }, [lots]);

  const hasMultipleLots = (p) => {
    const pid = getProductKey(p);
    return pid && (lotsCountByProductId.get(pid) || 0) > 1;
  };
  //----------

  // ---------- group -> sections ----------
  const sections = useMemo(() => {
    const group = new Map(); // key = catId|'NO_CATEGORY' -> {title,color,items:[]}
    for (const lot of filteredLots) {
      const p = lot.product_ref || {};
      const cat = p.category_ref || null;

      const catId = cat?._id || cat?.id || 'NO_CATEGORY';
      const catName = cat?.category_name || cat?.name || 'No category';
      const catColor = cat?.category_color || (catId === 'NO_CATEGORY' ? '#CFCFCF' : '#9E9E9E');

      const g = group.get(catId) || { key: String(catId), title: catName, color: catColor, items: [] };
      g.items.push(lot);
      group.set(catId, g);
    }

    // เรียงลำดับ: No category -> ตามชื่อไทย/อังกฤษ
    const arr = Array.from(group.values());
    arr.sort((a, b) => {
      if (a.title === 'No category') return -1;
      if (b.title === 'No category') return 1;
      return a.title.localeCompare(b.title, 'th');
    });
    return arr;
  }, [filteredLots]);

  // ไปหน้าแก้ไข พร้อมส่ง id
  const goEdit = (lot, p) => {
    navigation.navigate('ProductUpsert', {
      mode: 'edit',
      productId: p?._id || p?.id,          // Mongo ObjectId ของ product
      productPublicId: p?.product_id || null, // <-- human id ของ product (ถ้ามีใน populate)
      lotId: lot?.lot_id,                   // ใช้ lot_id (human id) ให้ตรง backend
    });
  };
  //
  // เพิ่มฟังก์ชันใหม่ แทน deleteLot
  const moveToTrash = async (lot) => {
    try {
      const res = await fetch(`${BACKEND_URL}/inventory/${lot.lot_id}/trash`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
      Alert.alert('ย้ายไปถังขยะแล้ว', undefined);
      fetchLots(); // refresh
    } catch (e) {
      Alert.alert('ไม่สำเร็จ', e.message);
    }
  };

  const onLongPressItem = (lot, p) => {
    Alert.alert(
      `${p?.product_name || 'ย้ายไปถังขยะ'} — ล็อต ${lot.lot_no ?? '?'}`,
      'ต้องการย้ายล็อตนี้ไปถังขยะหรือไม่?',
      [
        { text: 'ยกเลิก', style: 'cancel' },
        // ถ้าต้องการให้เลือกเหตุผล “หมดอายุ” ด้วย ให้ใส่ปุ่มเพิ่มแบบนี้:
        { text: 'ย้ายไปถังขยะ', style: 'destructive', onPress: () => moveToTrash(lot) },
      ],
      { cancelable: true }
    );
  };

  //qty_remaining < qty_total)
  const formatQty = (lot) => {
    const unitSym = lot?.unit_ref?.unit_name || '';
    const total = Number(lot?.qty_total ?? 0);

    // ถ้ายังไม่มี qty_remaining ให้ถือว่าเท่ากับทั้งหมด (ยังไม่เริ่มใช้)
    const rem = Number(lot?.qty_remaining ?? total);

    const started = Number.isFinite(rem) && Number.isFinite(total) && rem < total;
    if (started) {
      return `${rem}/${total}${unitSym ? ` ${unitSym}` : ''}`;
    }
    // ยังไม่เริ่มบริโภค → แสดงตัวเดียว
    return `${total}${unitSym ? ` ${unitSym}` : ''}`;
  };


  // ---------- styles ----------
  const styles = {
    screen: { backgroundColor: '#F4F5F7', flex: 1 },
    headerTabWrap: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6, backgroundColor: '#F4F5F7' },
    tabRow: { flexDirection: 'row', alignItems: 'center' },
    tabText: { fontSize: 17, fontWeight: '800', color: '#222', paddingBottom: 6, borderBottomWidth: 3, borderBottomColor: '#C4161C', alignSelf: 'flex-start' },

    sectionHeader: (bg, isNoCat = false) => ({
      alignSelf: 'stretch',
      width: '100%',
      marginTop: 10,
      //marginHorizontal: 12,
      backgroundColor: bg,
      borderRadius: 10,
      paddingVertical: 10, paddingHorizontal: 12,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      ...(isNoCat ? {} : { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 }),
    }),
    sectionTitle: (isNoCat = false) => ({
      color: isNoCat ? '#222' : '#fff',
      fontWeight: '800',
    }),
    sectionRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    countBadge: (isNoCat = false) => ({
      minWidth: 24, paddingHorizontal: 8, paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: isNoCat ? '#E0E0E0' : 'rgba(255,255,255,0.2)',
      marginRight: 8, // ← แทน gap
    }),
    countText: (isNoCat = false) => ({
      color: isNoCat ? '#222' : '#fff',
      fontWeight: '800'
    }),
    chevron: (isNoCat = false) => ({ color: isNoCat ? '#222' : '#fff', fontSize: 16 }),

    card: {
      alignSelf: 'stretch',
      width: '100%',
      marginTop: 8,
      //marginHorizontal: 12, 
      borderRadius: 14, backgroundColor: '#fff',
      paddingHorizontal: 12, paddingVertical: 10,
      flexDirection: 'row', alignItems: 'center',
      shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2
    },
    thumbBox: {
      width: 46, height: 46, borderRadius: 10, backgroundColor: '#F1F1F1',
      marginRight: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
      flexShrink: 0, // ← กันโดนบีบ
    },
    name: { fontSize: 15, fontWeight: '800', color: '#222' },
    meta: { fontSize: 12, color: '#666', marginTop: 2 },
    textCol: { flex: 1, minWidth: 140, maxWidth: '100%', paddingRight: 8 }, // ← เพิ่ม

    rightBox: { marginLeft: 'auto', alignItems: 'flex-end', minWidth: 72, flexShrink: 0 },
    qty: { fontWeight: '800', color: '#222' },
    badge: (bg) => ({
      marginTop: 6,
      backgroundColor: bg,
      paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8
    }),
    badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
    listPad: { height: 16 },

    tabBadge: {
      position: 'absolute',
      top: -8,          // ดันขึ้นเหนือข้อความ
      right: -18,       // ชิดขวาของข้อความ
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: '#9D0707',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
      borderWidth: 2,
      borderColor: '#F4F5F7'
    },
    tabBadgeText: { color: '#e2e2e2ff', fontSize: 10, fontWeight: '900' },
  };

  const TabButton = ({ label, active, onPress, count }) => (
    <Pressable onPress={onPress} style={{ paddingTop: 2 }}>
      <View style={{ position: 'relative', alignSelf: 'flex-start' }}>
        <Text
          style={[
            styles.tabText,
            { borderBottomWidth: active ? 3 : 0, color: active ? '#222' : '#888' }
          ]}
        >
          {label}
        </Text>

        {Number(count) > 0 && (
          <View style={styles.tabBadge}>
            <Text style={styles.tabBadgeText}>
              {count > 99 ? '99+' : count}
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );

  const MetaRow = ({ icon, children, color = '#666' }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
      <MaterialCommunityIcons name={icon} size={14} color={color} />
      <Text style={[styles.meta, { marginTop: 0 }]} numberOfLines={1}>{children}</Text>
    </View>
  );

  const renderHeader = ({ drawerOpen, setDrawerOpen }) => (
    <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
      <Appbar.Action icon="menu" color="white" onPress={() => setDrawerOpen(!drawerOpen)} />
      <Appbar.Content title="Products" titleStyle={{ color: 'white', fontWeight: '800' }} />

      {/* กระดิ่ง + badge */}
      <View>
        <Appbar.Action
          icon="bell-outline"
          color="white"
          onPress={() => navigation.navigate('Notifications')}
        />
        {unread > 0 && (
          <View
            style={{
              position: 'absolute', right: 6, top: 4,
              minWidth: 16, height: 16, borderRadius: 8,
              backgroundColor: '#FFD54F',
              alignItems: 'center', justifyContent: 'center',
              paddingHorizontal: 4
            }}
          >
            <Text style={{ color: '#9D0707', fontSize: 10, fontWeight: '900' }}>
              {unread > 99 ? '99+' : unread}
            </Text>
          </View>
        )}
      </View>
    </Appbar.Header>
  );

  // ---------- UI ----------
  return (
    <Dashboard header={renderHeader}>
      <ScrollView
        style={styles.screen}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{
          paddingBottom: 90,
          paddingHorizontal: 16,
          alignItems: 'stretch'
        }} // ← เพิ่ม alignItems + padding
      >
        {/* แท็บ "ทั้งหมด" แบบขีดเส้นใต้ */}
        <View style={styles.headerTabWrap}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 24 }}>
            <TabButton
              label="ทั้งหมด"
              active={view === 'all'}
              onPress={() => setView('all')}
            />
            <TabButton
              label="พร้อมบริโภค"
              active={view === 'consumable'}
              onPress={() => setView('consumable')}
              count={countConsumable}
            />
            <TabButton
              label="หมดอายุ"
              active={view === 'expired'}
              onPress={() => setView('expired')}
              count={countExpired}
            />
          </View>
        </View>

        {/* แถวเครื่องมือมุมขวาเหนือ No category */}
        {view === 'all' && (
          <View style={{ paddingHorizontal: 16, marginTop: 4, flexDirection: 'row', justifyContent: 'flex-end' }}>
            <Menu
              visible={filterMenuVisible}
              onDismiss={() => setFilterMenuVisible(false)}
              anchor={
                <Pressable
                  onPress={() => setFilterMenuVisible(true)}
                  style={{
                    flexDirection: 'row', alignItems: 'center',
                    backgroundColor: '#FFFFFF', borderRadius: 999,
                    paddingHorizontal: 10, paddingVertical: 6,
                    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4,
                    shadowOffset: { width: 0, height: 2 }, elevation: 2
                  }}
                >
                  <MaterialCommunityIcons name="filter-variant" size={18} color="#333" />
                  <Text style={{ marginLeft: 6, fontWeight: '700', color: '#333' }}>
                    {filterDays ? `หมดอายุอีก ${filterDays} วัน` : 'ตัวกรอง'}
                  </Text>
                  {filterDays != null && (
                    <Pressable onPress={() => setFilterDays(null)}>
                      <MaterialCommunityIcons name="close-circle" size={16} color="#666" style={{ marginLeft: 6 }} />
                    </Pressable>
                  )}
                </Pressable>
              }
              contentStyle={{ borderRadius: 12 }}
            >
              <Menu.Item
                title="หมดอายุอีก 7 วัน"
                onPress={() => { setFilterDays(7); setFilterMenuVisible(false); }}
                leadingIcon={() => <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#FBC02D', marginRight: 6 }} />}
              />
              <Menu.Item
                title="หมดอายุอีก 5 วัน"
                onPress={() => { setFilterDays(5); setFilterMenuVisible(false); }}
                leadingIcon={() => <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#F57C00', marginRight: 6 }} />}
              />
              <Menu.Item
                title="หมดอายุอีก 3 วัน"
                onPress={() => { setFilterDays(3); setFilterMenuVisible(false); }}
                leadingIcon={() => <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#D32F2F', marginRight: 6 }} />}
              />
              <Menu.Item title="ล้างตัวกรอง" onPress={() => { setFilterDays(null); setFilterMenuVisible(false); }} leadingIcon="close" />
            </Menu>
          </View>
        )}


        {/* No category bar (ถ้ามี/หรืออยากให้โชว์เสมอ) */}
        {(() => {
          const noCat =
            sections.find(s => s.key === 'NO_CATEGORY') ||
            { key: 'NO_CATEGORY', title: 'No category', color: '#CFCFCF', items: [] };

          const isOpen = !!expanded[noCat.key];
          const toggle = () => setExpanded(prev => ({ ...prev, [noCat.key]: !isOpen }));
          const count = noCat.items.length;

          if (count === 0) return null;

          return (
            <View key="NO_CATEGORY">
              {/* หัวกลุ่ม: ใช้ toggle เท่านั้น ไม่อ้างถึง idx/lot/p */}
              <Pressable onPress={toggle} style={styles.sectionHeader(noCat.color, true)}>
                <Text style={styles.sectionTitle(true)}>{noCat.title}</Text>
                <View style={styles.sectionRight}>
                  <View style={styles.countBadge(true)}>
                    <Text style={styles.countText(true)}>{count}</Text>
                  </View>
                  <Text style={styles.chevron(true)}>{isOpen ? '▾' : '▸'}</Text>
                </View>
              </Pressable>

              {/* รายการ: ผูก onPress/onLongPress ที่นี่ โดยมี lot, idx จริง */}
              {isOpen && noCat.items.map((lot, idx) => {
                const p = lot.product_ref || {};
                const storage = lot.storage_ref?.storage_name || '—';
                const unitSym = lot.unit_ref?.unit_name || '';

                // คำนวณให้ครบทั้ง 3 ตัวแปร
                const qtyRem = Number(lot.qty_remaining ?? lot.qty_total ?? 0);
                const qtyTotal = Number(lot.qty_total ?? 0);
                const qtyUsed = Math.max(0, qtyTotal - qtyRem);

                const days = daysLeftFromToday(lot.best_before);
                // No category ไม่ต้องอ้าง section ใด ๆ
                const catId = p.category_ref?._id || p.category_ref?.id;
                const catName = noCat.title; // หรือ 'No category'
                const showLotId = hasMultipleLots(p);
                const lotNo = lotOrdinalByLotId.get(lot.lot_id);
                const totalLotsForProduct = lotsCountByProductId.get(getProductKey(p)) || 0;

                return (
                  <Pressable
                    key={`nc-${idx}`}
                    style={styles.card}
                    onPress={() => goEdit(lot, p)}
                    onLongPress={() => onLongPressItem(lot, p)}
                  >
                    <View style={styles.thumbBox}>
                      {p.cover_image ? (
                        <Image source={{ uri: p.cover_image }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                      ) : (
                        <MaterialCommunityIcons name="image-outline" size={40} color="#b40808ff" />
                      )}
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{p.product_name || '-'}</Text>
                      <Text style={styles.meta}>No category</Text>
                      <Text style={styles.meta}>{storage}</Text>
                      {showLotId && (
                        <Text style={styles.meta} numberOfLines={1}>
                          ล็อต {(lot.lot_no ?? lotOrdinalByLotId.get(lot.lot_id)) ?? '?'}
                        </Text>
                      )}
                    </View>

                    <View style={styles.rightBox}>
                      <Text style={styles.qty}>{formatQty(lot)}</Text>
                      <View style={styles.badge(badgeColorByDays(days))}>
                        <Text style={styles.badgeText}>
                          {days != null ? `${clamp(days, -999, 999)} วัน` : '—'}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          );
        })()}

        {/* หมวดจริง */}
        {sections.filter(s => s.key !== 'NO_CATEGORY').map(section => {
          const isOpen = !!expanded[section.key];
          const toggle = () => setExpanded(prev => ({ ...prev, [section.key]: !isOpen }));
          const count = section.items.length;
          const isNoCat = false;

          return (
            <View key={section.key}>
              {/* หัวกลุ่ม: toggle เท่านั้น */}
              <Pressable onPress={toggle} style={styles.sectionHeader(section.color, isNoCat)}>
                <Text style={styles.sectionTitle(isNoCat)}>{section.title}</Text>
                <View style={styles.sectionRight}>
                  <View style={styles.countBadge(isNoCat)}>
                    <Text style={styles.countText(isNoCat)}>{count}</Text>
                  </View>
                  <Text style={styles.chevron(isNoCat)}>{isOpen ? '▾' : '▸'}</Text>
                </View>
              </Pressable>

              {/* รายการในหมวด: มี lot, idx จริง ผูก onPress/onLongPress ที่นี่ */}
              {isOpen && section.items.map((lot, idx) => {
                const p = lot.product_ref || {};
                const storage = lot.storage_ref?.storage_name || '—';
                const unitSym = lot.unit_ref?.unit_name || '';
                const qtyRem = Number(lot.qty_remaining ?? lot.qty_total ?? 0);
                const qtyTotal = Number(lot.qty_total ?? 0);
                const qtyUsed = Math.max(0, qtyTotal - qtyRem);
                const days = daysLeftFromToday(lot.best_before);
                const catId = p.category_ref?._id || p.category_ref?.id;
                const catName = categoryDict.get(String(catId))?.name || section.title;
                const showLotId = hasMultipleLots(p); ////////
                const lotNo = (lot.lot_no ?? lotOrdinalByLotId.get(lot.lot_id)); ///////
                const totalLotsForProduct = lotsCountByProductId.get(getProductKey(p)) || 0;

                return (
                  <Pressable
                    key={`${section.key}-${idx}`}
                    style={styles.card}
                    onPress={() => goEdit(lot, p)}
                    onLongPress={() => onLongPressItem(lot, p)}
                  >
                    <View style={styles.thumbBox}>
                      {p.cover_image ? (
                        <Image source={{ uri: p.cover_image }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                      ) : (
                        <MaterialCommunityIcons name="image-outline" size={40} color="#b40808ff" />
                      )}
                    </View>

                    <View style={styles.textCol}>
                      <Text style={styles.name} numberOfLines={1}>{p.product_name || '-'}</Text>

                      <MetaRow icon="map-marker" color="#b40808ff">{storage}</MetaRow>

                      {showLotId && (
                        <MetaRow icon="barcode" color="#b40808ff">
                          ล็อต {(lot.lot_no ?? lotOrdinalByLotId.get(lot.lot_id)) ?? '?'}
                        </MetaRow>
                      )}
                    </View>

                    <View style={styles.rightBox}>
                      <Text style={styles.qty}>{formatQty(lot)}</Text>
                      <View style={styles.badge(badgeColorByDays(days))}>
                        <Text style={styles.badgeText}>
                          {days != null ? `${clamp(days, -999, 999)} วัน` : '—'}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          );
        })}


        <View style={styles.listPad} />
      </ScrollView>

      <FloatingAddButton onPress={goCreate} />
    </Dashboard>
  );
}
