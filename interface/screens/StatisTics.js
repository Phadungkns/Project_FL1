// screens/StatisTicsScreen.js
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl, Pressable } from 'react-native';
import { Appbar } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import Dashboard from '../components/Dashboard';
import { useAuth } from '../context/AuthContext';
import { BarChart, PieChart } from 'react-native-gifted-charts';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const BACKEND_URL = 'http://10.0.2.2:5000/api';

// ---------- THEME PER DIM ----------
const THEMES = {
  product: { primary: '#4C9AFF', segBg: '#EAF4FF', header: ['#EAF4FF', '#FFFFFF'] },
  category: { primary: '#6E39FF', segBg: '#F1EEFF', header: ['#F1EEFF', '#FFFFFF'] },
  storage: { primary: '#00BFA6', segBg: '#E7FFF9', header: ['#E7FFF9', '#FFFFFF'] },
  unit: { primary: '#FF8A00', segBg: '#FFF3E5', header: ['#FFF3E5', '#FFFFFF'] },
};

// ————— helpers —————
const safeLen = (x) => (Array.isArray(x) ? x.length : 0);
const placeholderBar = [{ value: 0, label: '' }];

// 1.2k / 2.3M / 1,234
const formatInt = (n) => {
  const v = Number(n || 0);
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (v >= 1_000) return (v / 1_000).toFixed(1).replace(/\.0$/, '') + 'k';
  return v.toLocaleString();
};

// make y-axis nice steps (1–2–5)
const makeYAxis = (maxVal) => {
  const sections = 5;
  if (!maxVal || maxVal <= 0) {
    return { max: 1, labels: ['0', '0.2', '0.4', '0.6', '0.8', '1'] };
  }
  const niceStep = (v) => {
    const pow = Math.pow(10, Math.floor(Math.log10(v)));
    const d = v / pow;
    const m = d <= 1 ? 1 : d <= 2 ? 2 : d <= 5 ? 5 : 10;
    return m * pow;
  };
  const step = niceStep(maxVal / sections);
  const max = step * sections;
  const labels = Array.from({ length: sections + 1 }, (_, i) => formatInt(i * step));
  return { max, labels };
};

// การ์ด
const Card = ({ children, style }) => (
  <View style={[{ backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', elevation: 1 }, style]}>
    {children}
  </View>
);

// ปุ่มสลับมิติ
const Segmented = ({ options, value, onChange, activeColor, bgColor }) => (
  <View style={{ flexDirection: 'row', backgroundColor: bgColor, borderRadius: 999, padding: 4 }}>
    {options.map((op) => {
      const active = op.value === value;
      return (
        <Pressable
          key={op.value}
          onPress={() => onChange(op.value)}
          style={{
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: 999,
            backgroundColor: active ? activeColor : 'transparent',
            marginHorizontal: 2,
          }}
        >
          <Text style={{ fontWeight: '700', color: active ? '#fff' : activeColor }}>{op.label}</Text>
        </Pressable>
      );
    })}
  </View>
);

// ไทล์สรุป
const StatTile = ({ icon, label, value, gradient = ['#EEF2FF', '#FFFFFF'], onPress }) => (
  <Pressable disabled={!onPress} onPress={onPress} style={{ flex: 1 }}>
    <LinearGradient
      colors={gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        flex: 1,
        borderRadius: 16,
        padding: 14,
        gap: 6,
        minHeight: 92,
        justifyContent: 'space-between',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <MaterialCommunityIcons name={icon} size={22} color="#6E39FF" />
        <Text style={{ color: '#6E39FF', fontWeight: '700' }}>{label}</Text>
      </View>
      <Text style={{ fontSize: 28, fontWeight: '900', color: '#1A1A1A' }}>{value}</Text>
    </LinearGradient>
  </Pressable>
);

export default function StatisTicsScreen() {
  const { token } = useAuth();

  // raw data
  const [refreshing, setRefreshing] = useState(false);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [storages, setStorages] = useState([]);
  const [units, setUnits] = useState([]);
  const [lots, setLots] = useState([]);
  const [archKPI, setArchKPI] = useState({ lots: 0, qty_wasted: 0, value_wasted: 0 });
  const [archReasons, setArchReasons] = useState([]);

  // UI
  const [dim, setDim] = useState('category');
  const theme = THEMES[dim] || THEMES.category;

  const fetchAll = useCallback(async () => {
    if (!token) return;
    const h = { headers: { Authorization: `Bearer ${token}` } };
    try {
      const [rP, rC, rS, rU, rL, rArch] = await Promise.all([
        fetch(`${BACKEND_URL}/products`, h),
        fetch(`${BACKEND_URL}/categories`, h),
        fetch(`${BACKEND_URL}/storages`, h),
        fetch(`${BACKEND_URL}/units`, h),
        fetch(`${BACKEND_URL}/inventory`, h),
        fetch(`${BACKEND_URL}/archives/stats/overview?status=trashed&excludeReasons=manual`, h),
      ]);

      const toJson = async (r, fallback) => (r?.ok ? r.json() : fallback);
      const [jP, jC, jS, jU, jL, jArch] = await Promise.all([
        toJson(rP, { data: [] }),
        toJson(rC, { data: [] }),
        toJson(rS, { data: [] }),
        toJson(rU, { data: [] }),
        toJson(rL, { data: [] }),
        toJson(rArch, { kpi: { lots: 0, qty_wasted: 0, value_wasted: 0 }, reasons: [] }),
      ]);

      const pick = (js) =>
        Array.isArray(js) ? js :
          Array.isArray(js?.data) ? js.data :
            Array.isArray(js?.items) ? js.items :
              Array.isArray(js?.docs) ? js.docs :
                Array.isArray(js?.results) ? js.results :
                  Array.isArray(js?.data?.items) ? js.data.items :
                    Array.isArray(js?.data?.docs) ? js.data.docs : [];

      setProducts(pick(jP));
      setCategories(pick(jC));
      setStorages(pick(jS));
      setUnits(pick(jU));
      setLots(pick(jL));
      setArchKPI(jArch?.kpi ?? { lots: 0, qty_wasted: 0, value_wasted: 0 });
      setArchReasons(Array.isArray(jArch?.reasons) ? jArch.reasons : []);
    } catch {
      setProducts([]); setCategories([]); setStorages([]); setUnits([]); setLots([]);
      setArchKPI({ lots: 0, qty_wasted: 0, value_wasted: 0 });
      setArchReasons([]);
    }
  }, [token]);

  useEffect(() => { fetchAll(); }, [fetchAll]);
  const onRefresh = async () => { setRefreshing(true); await fetchAll(); setRefreshing(false); };

  // ——— จำนวน “ล็อต” ต่อมิติ ———
  const barsByDim = useMemo(() => {
    const map = new Map();
    for (const lot of lots || []) {
      let key = '';
      if (dim === 'product') key = lot?.product_ref?.product_name || lot?.product_ref?.name || '—';
      if (dim === 'category') key = lot?.product_ref?.category_ref?.category_name || lot?.product_ref?.category_ref?.name || 'No category';
      if (dim === 'storage') key = lot?.storage_ref?.storage_name || lot?.storage_ref?.name || '—';
      if (dim === 'unit') key = lot?.unit_ref?.unit_name || lot?.unit_ref?.name || '—';
      key = String(key);
      map.set(key, (map.get(key) || 0) + 1);
    }
    const arr = Array.from(map.entries()).map(([label, value]) => ({ label, value }));
    arr.sort((a, b) => b.value - a.value);
    return arr;
  }, [lots, dim]);

  // Dynamic scale + top labels + show all
  const rawBars = barsByDim.length ? barsByDim : placeholderBar;
  const maxVal = Math.max(...rawBars.map(d => Number(d.value || 0)), 0);
  const yAxis = makeYAxis(maxVal);

  const [showAllBars, setShowAllBars] = useState(false);
  const displayBars = showAllBars ? rawBars : rawBars.slice(0, 8);
  const useHorizontal = displayBars.length >= 8;

  const PIE_COLORS = ['#FF4D6D', '#FF8A00', '#4C9AFF', '#00BFA6', '#6E39FF'];

  const reasonPie = useMemo(() => {
    const labelMap = { expired: 'Expired', consumed: 'Consumed' }; // 🔥 ตัด manual/อื่น ๆ ออก
    const rows = (archReasons || [])
      .filter(r => r?._id === 'expired' || r?._id === 'consumed')
      .map(r => ({ label: labelMap[r._id] || String(r._id || '—'), raw: Number(r.lots || 0) })); // 🔥 ใช้ lots
    const total = rows.reduce((s, it) => s + it.raw, 0) || 0;
    const data = rows
      .sort((a, b) => b.raw - a.raw)
      .map((it, idx) => {
        const pct = total ? Math.round((it.raw / total) * 100) : 0;
        return {
          value: it.raw,
          color: PIE_COLORS[idx % PIE_COLORS.length],
          text: `${pct}%`,
          label: it.label,
          pct,
          raw: it.raw,
        };
      });
    return { data, total };
  }, [archReasons]);

  // Totals
  const totals = useMemo(() => ({
    product: safeLen(products),
    category: safeLen(categories),
    storage: safeLen(storages),
    unit: safeLen(units),
  }), [products, categories, storages, units]);

  // Header
  const renderHeader = ({ drawerOpen, setDrawerOpen }) => (
    <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
      <Appbar.Action icon="menu" color="white" onPress={() => setDrawerOpen(!drawerOpen)} />
      <Appbar.Content title="Statistics" titleStyle={{ color: 'white', fontWeight: '800' }} />
    </Appbar.Header>
  );

  return (
    <Dashboard header={renderHeader}>
      <ScrollView
        contentContainerStyle={{ padding: 14, gap: 14, paddingBottom: 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Waste KPI */}
        <Card>
          <LinearGradient colors={['#EAF4FF', '#FFFFFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ padding: 12 }}>
            <Text style={{ fontWeight: '800', fontSize: 16, color: '#222' }}>Waste Overview</Text>
          </LinearGradient>
          <View style={{ padding: 12 }}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <StatTile icon="delete-outline" label="Lots trashed" value={`${formatInt(archKPI.lots ?? 0)} ล็อต`} gradient={['#EEF2FF', '#FFFFFF']} />
  
            </View>
            <View style={{ height: 12 }} />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <StatTile icon="cash-multiple" label="Value wasted" value={`${formatInt(Math.round(archKPI.value_wasted ?? 0))} บาท`} gradient={['#FFF5F0', '#FFFFFF']} />
              <View style={{ flex: 1 }} />
            </View>
          </View>
        </Card>

        {/* Reason pie */}
        <Card>
          <LinearGradient colors={['#F1EEFF', '#FFFFFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ padding: 12 }}>
            <Text style={{ fontWeight: '800', fontSize: 16, color: '#222' }}>
              สาเหตุการทิ้ง (สัดส่วนตามจำนวนล็อต)
            </Text>
          </LinearGradient>
          <View style={{ padding: 12, alignItems: 'center' }}>
            {reasonPie.data.length ? (
              <>
                <PieChart
                  data={reasonPie.data}
                  donut
                  showText
                  textColor="#111"
                  textSize={12}
                  radius={110}
                  innerRadius={55}
                  style={{ alignSelf: 'center' }}
                  centerLabelComponent={() => (
                    <View style={{ alignItems: 'center' }}>
                      <Text style={{ fontWeight: '800', fontSize: 18 }}>
                        {reasonPie.total > 0 ? '100%' : '0%'}
                      </Text>
                    </View>
                  )}
                  isAnimated
                />

                {/* เลเจนด์: แสดงค่า + % */}
                <View style={{ marginTop: 14, width: '100%', maxWidth: 420, alignSelf: 'center', gap: 8 }}>
                  {reasonPie.data.map((s, i) => (
                    <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: s.color }} />
                      <Text style={{ flex: 1, color: '#222' }} numberOfLines={1}>{s.label}</Text>
                      <Text style={{ color: '#555', fontWeight: '700' }}>
                        {formatInt(s.raw)} ({s.pct}%)
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            ) : (
              <Text style={{ textAlign: 'center', marginTop: 8, color: '#777' }}>ยังไม่มีข้อมูล</Text>
            )}
          </View>
        </Card>

        {/* Totals */}
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <StatTile icon="basket-outline" label="Products" value={totals.product} gradient={['#EEF2FF', '#FFFFFF']} onPress={() => setDim('product')} />
          <StatTile icon="shape-outline" label="Categories" value={totals.category} gradient={['#F5F0FF', '#FFFFFF']} onPress={() => setDim('category')} />
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <StatTile icon="archive-outline" label="Storages" value={totals.storage} gradient={['#EAF7FF', '#FFFFFF']} onPress={() => setDim('storage')} />
          <StatTile icon="scale-balance" label="Units" value={totals.unit} gradient={['#EFFFF6', '#FFFFFF']} onPress={() => setDim('unit')} />
        </View>

        {/* Bar chart */}
        <Card>
          <LinearGradient colors={theme.header} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ padding: 12, paddingBottom: 8 }}>
            <Text style={{ fontWeight: '800', fontSize: 16, color: '#222', marginBottom: 10 }}>จำนวนล็อตตามมิติ</Text>
            <Segmented
              options={[
                { value: 'product', label: 'Product' },
                { value: 'category', label: 'Category' },
                { value: 'storage', label: 'Storage' },
                { value: 'unit', label: 'Unit' },
              ]}
              value={dim}
              onChange={setDim}
              activeColor={theme.primary}
              bgColor={theme.segBg}
            />
          </LinearGradient>

          <View style={{ padding: 12 }}>
            {rawBars.length > 0 ? (
              <>
                {rawBars.length > 8 && (
                  <View style={{ alignItems: 'flex-end', marginBottom: 6 }}>
                    <Pressable
                      onPress={() => setShowAllBars(!showAllBars)}
                      style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#F3F4F6' }}
                    >
                      <Text style={{ fontWeight: '700', color: '#333' }}>
                        {showAllBars ? 'แสดง Top 8' : 'ดูทั้งหมด'}
                      </Text>
                    </Pressable>
                  </View>
                )}

                <BarChart
                  data={displayBars}
                  horizontal={useHorizontal}
                  barWidth={useHorizontal ? 18 : 22}
                  spacing={useHorizontal ? 12 : 22}
                  barBorderRadius={6}
                  frontColor={theme.primary}
                  isAnimated

                  maxValue={yAxis.max}
                  noOfSections={5}
                  yAxisLabelTexts={yAxis.labels}
                  yAxisTextStyle={{ color: '#666', fontSize: 11 }}
                  showYAxisIndices

                  showValuesAsTopLabel
                  topLabelComponent={(item) => (
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#111' }}>{formatInt(item.value)}</Text>
                  )}
                  xAxisLabelTextStyle={{ color: '#333', fontSize: 11 }}
                />
              </>
            ) : (
              <Text style={{ textAlign: 'center', marginTop: 8, color: '#777' }}>ยังไม่มีข้อมูล</Text>
            )}
          </View>
        </Card>
      </ScrollView>
    </Dashboard>
  );
}
