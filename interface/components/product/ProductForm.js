//components/product/ProductForm.js
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View, Text, TextInput, Pressable, Modal, FlatList, TouchableOpacity, Keyboard, Alert } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import ProductImagePicker from '../Imagepicker/ProductImagePicker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import ConsumeModal from './ConsumeModal';

const BACKEND_URL = 'http://10.0.2.2:5000/api';

const FALLBACK_UNITS = ['g', 'kg', 'mL', 'L', 'pc'];
const FALLBACK_CATEGORIES = ['ผัก', 'ผลไม้', 'เนื้อสัตว์', 'เครื่องปรุง', 'ของแห้ง'];
const FALLBACK_STORAGES = ['ตู้เย็น', 'ตู้แช่แข็ง', 'อุณหภูมิห้อง'];

// -------- helpers (ใหม่) --------
const parseList = (json, candidates = []) => {
  if (Array.isArray(json)) return json;
  const keys = ['data', ...candidates];
  for (const k of keys) {
    if (Array.isArray(json?.[k])) return json[k];
  }
  return [];
};

// อนุญาตเฉพาะตัวเลขและจุดทศนิยม (ได้แค่ 1 จุด) + รองรับคอมม่าเป็นจุด
const sanitizeDecimal = (t = '') => {
  const normalized = String(t).replace(',', '.');       // 1) เปลี่ยน , => .
  const digitsOnly = normalized.replace(/[^0-9.]/g, ''); // 2) ตัดตัวอักษรอื่นทิ้ง
  // 3) จำกัดให้เหลือจุดทศนิยมเดียว
  const parts = digitsOnly.split('.');
  if (parts.length <= 1) return digitsOnly;
  return parts[0] + '.' + parts.slice(1).join('').replace(/\./g, '');
};

// ---- date helpers ----
const startOfDay = (d = new Date()) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const startOfToday = () => startOfDay(new Date());
const endOfToday = () => {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
};

const toOptions = (arr) =>
  (arr || [])
    .map((x) =>
      typeof x === 'string'
        ? { label: x, value: x }
        : {
          label: x.label ?? x.name ?? x.unit_name ?? x.category_name ?? x.storage_name ?? '',
          value: String(x.value ?? x._id ?? x.id ?? x.unit_id ?? ''),
        }
    )
    .filter((o) => o.label && o.value);

// -------- schema --------
const schema = yup.object({
  name: yup.string().required('กรุณากรอกชื่อ'),
  quantity: yup
    .number()
    .transform((val, orig) => {
      const s = sanitizeDecimal(String(orig ?? ''));
      if (s === '' || s === '.') return NaN;     // ให้กลายเป็น typeError
      return Number(s);
    })
    .typeError('กรอกจำนวนให้ถูกต้อง')
    .moreThan(0, 'กรอกจำนวนให้ถูกต้อง')       // ← มากกว่า 0 เท่านั้น
    .required('กรอกจำนวนให้ถูกต้อง'),

  unit: yup.string().required('กรุณาเลือกหน่วย'),
  boughtAt: yup.date().required('กรุณาเลือกวันที่ซื้อ'),
  expiresAt: yup.date().required('กรุณาเลือกวันหมดอายุ'),
  categoryId: yup.string().required('กรุณาเลือกหมวดหมู่'),
  subcategoryId: yup.string().nullable(),
  storage: yup.string().required('กรุณาเลือกที่เก็บ'),
  notes: yup.string().nullable(),
  pricePerUnit: yup.string().nullable(),
  kcal: yup.number().typeError('ต้องเป็นตัวเลข').nullable(),
  alerts: yup.object({
    afterOpen: yup.object({ enabled: yup.boolean(), days: yup.number().nullable() }),
    beforeExpire: yup.object({ enabled: yup.boolean(), days: yup.number().nullable() }),
    lowStock: yup.object({
      enabled: yup.boolean(),
      qty: yup.number().nullable(),
    }),
  }),
});

const ChipIconBtn = ({ label, onPress }) => (
  <Pressable onPress={onPress} style={{ padding: 10, borderRadius: 12, backgroundColor: '#eee' }}>
    <Text style={{ fontWeight: '600' }}>{label}</Text>
  </Pressable>
);

const Checkbox = ({ checked, onChange }) => (
  <Pressable
    onPress={() => onChange(!checked)}
    style={{
      width: 22,
      height: 22,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: '#333',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 8,
      backgroundColor: checked ? '#333' : 'transparent',
    }}
    accessibilityRole="checkbox"
    accessibilityState={{ checked }}
  >
    {checked ? <Text style={{ color: 'white' }}>✓</Text> : null}
  </Pressable>
);

function Select({ value, options, onChange, placeholder = 'เลือก...', style, disabled = false }) {
  const [open, setOpen] = useState(false);
  const openPicker = () => { if (!disabled) setOpen(true); };

  const currentLabel = useMemo(() => {
    if (!value) return null;
    const found = options?.find((it) => (typeof it === 'string' ? it : it.value) === value);
    return typeof found === 'string' ? found : found?.label;
  }, [value, options]);

  return (
    <>
      <Pressable
        onPress={openPicker}
        style={[
          styles.input,
          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', opacity: disabled ? 0.5 : 1 },
          style
        ]}
        pointerEvents={disabled ? 'none' : 'auto'}
      >
        <Text style={{ color: value ? '#111' : '#999' }}>
          {options.find(o => (typeof o === 'string' ? o : o.value) === value)?.label || placeholder}
        </Text>
        <Text>▾</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setOpen(false)}>
          <View style={styles.modalSheet}>
            <FlatList
              data={options}
              keyExtractor={(it) => (typeof it === 'string' ? it : String(it.value))}
              renderItem={({ item }) => {
                const label = typeof item === 'string' ? item : item.label;
                const val = typeof item === 'string' ? item : item.value;
                return (
                  <TouchableOpacity onPress={() => { onChange(val); setOpen(false); }} style={styles.modalItem}>
                    <Text style={{ fontSize: 16 }}>{label}</Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

function DateField({ value, onChange, minDate, maxDate }) {
  const [show, setShow] = useState(false);
  const display = value
    ? new Date(value).toLocaleDateString('th-TH', { weekday: 'short', day: '2-digit', month: 'long', year: 'numeric' })
    : '';
  return (
    <View>
      <Pressable onPress={() => setShow(true)}>
        <TextInput editable={false} value={display} style={styles.input} placeholder="เลือกวันที่" />
      </Pressable>
      {show && (
        <DateTimePicker
          value={value ? new Date(value) : new Date()}
          mode="date"
          display="default"
          minimumDate={minDate}
          maximumDate={maxDate}
          onChange={(_, d) => {
            setShow(false);
            if (d) onChange(d);
          }}
        />
      )}
    </View>
  );
}

// parse JSON ปลอดภัย ใช้ใน ensureProductId()
const getJsonSafe = async (res, tag = '') => {
  const t = await res.text();
  try { return JSON.parse(t); } catch { console.log('RAW', tag, t); return {}; }
};

export default function ProductForm({ defaultValues, mode, onSubmit, onCancel, productPublicId, onPickProduct, lotId, onConsumedDone, onMeta, onGoTrash }) {
  const { token } = useAuth();

  const {
    control,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
    reset,
    getValues,
  } = useForm({
    defaultValues: {
      ...defaultValues,
      quantity: defaultValues?.quantity ?? 1,   // ← ถ้าไม่มี ให้เริ่มที่ 1
    },
    resolver: yupResolver(schema),
    mode: 'onBlur',
  });


  const [consumeOpen, setConsumeOpen] = useState(false);
  const [lotMeta, setLotMeta] = useState({ remaining: 0, unitLabel: '' });

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!token || mode !== 'edit' || !lotId) return;
      try {
        const res = await fetch(`${BACKEND_URL}/inventory/${lotId}`, { headers: { Authorization: `Bearer ${token}` } });
        const js = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(js?.error || 'load lot failed');
        if (!alive) return;
        const total = Number(js?.qty_total ?? 0);
        const remain = Number(js?.qty_remaining ?? total);
        const unitLabel = js?.unit_ref?.unit_name || js?.unit_ref?.name || '';
        const unitId = js?.unit_ref?._id || js?.unit_ref?.id || null;
        const meta = { remaining: remain, total, unitLabel, unitId, used: remain < total };
        setLotMeta(meta);
        if (typeof onMeta === 'function') onMeta(meta);
      } catch (e) { /* เงียบไปก่อน */ }
    })();
    return () => { alive = false; };
  }, [token, mode, lotId]);

  // ---- NEW: suggestions state ----
  const [suggestions, setSuggestions] = useState([]);
  const nameValue = watch('name');
  const [suppressSuggest, setSuppressSuggest] = useState(false);
  const lastPickedNameRef = useRef(null);
  const [nameFocused, setNameFocused] = useState(false);
  const [lockedFromSuggestion, setLockedFromSuggestion] = useState(false);

  // ---- NEW: fetch suggestions with debounce ----
  useEffect(() => {
    if (!token) return;
    if (!nameFocused) { setSuggestions([]); return; }  // ไม่โฟกัส = ไม่แสดง/ไม่ยิง
    const q = (nameValue || '').trim();
    if (suppressSuggest) { setSuggestions([]); return; }
    if (q.length < 1) { setSuggestions([]); return; }
    // ถ้าชื่อยังเท่าเดิมกับที่เพิ่งเลือกไว้ ก็ไม่ต้องแนะนำ
    if (lastPickedNameRef.current && q.toLowerCase() === lastPickedNameRef.current) {
      setSuggestions([]);
      return;
    }

    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/products/suggest?name=${encodeURIComponent(q)}`, {
          headers: { Authorization: `Bearer ${token}` }, signal: ctrl.signal
        });
        const js = await res.json().catch(() => ({}));
        setSuggestions(Array.isArray(js?.data) ? js.data : []);
      } catch (e) {
        if (e?.name !== 'AbortError') console.warn('SUGGEST_FAIL', e);
      }
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [token, nameValue, suppressSuggest, nameFocused]);

  // ---- NEW: when user picks a suggestion ----
  const pickSuggestion = (s) => {
    if (s?.product_name) setValue('name', s.product_name, { shouldValidate: true });
    if (s?.category?.id) setValue('categoryId', s.category.id, { shouldValidate: true });
    if (s?.default_unit?.id) setValue('unit', s.default_unit.id, { shouldValidate: true });

    onPickProduct?.({ _id: s?._id, product_id: s?.product_id, categoryId: s?.category?.id || null, unitId: s?.default_unit?.id || null });

    lastPickedNameRef.current = (s?.product_name || '').trim().toLowerCase();
    setLockedFromSuggestion(Boolean(s?.category?.id || s?.default_unit?.id));
    Keyboard.dismiss();
    setNameFocused(false);
    setSuppressSuggest(true);
    setSuggestions([]);
  };

  // options เป็น {label, value} เสมอ
  const [units, setUnits] = useState(toOptions(FALLBACK_UNITS));        // ใช้กับ field "Unit" ปกติ (value = _id)
  const [lowStockUnits, setLowStockUnits] = useState(toOptions(FALLBACK_UNITS)); // ใช้กับ lowStock.unit (value = unit_id)
  const [categories, setCategories] = useState(toOptions(FALLBACK_CATEGORIES));
  const [storages, setStorages] = useState(toOptions(FALLBACK_STORAGES));

  const beforeEnabled = watch('alerts.beforeExpire.enabled');
  const afterEnabled = watch('alerts.afterOpen.enabled');
  const lowEnabled = watch('alerts.lowStock.enabled');

  useEffect(() => {
    if (beforeEnabled) {
      const v = watch('alerts.beforeExpire.days');
      if (v == null || v === '') setValue('alerts.beforeExpire.days', 3, { shouldValidate: true });
    }
  }, [beforeEnabled]);

  useEffect(() => {
    if (afterEnabled) {
      const v = watch('alerts.afterOpen.days');
      if (v == null || v === '') setValue('alerts.afterOpen.days', 0, { shouldValidate: true });
    }
  }, [afterEnabled]);

  useEffect(() => {
    if (lowEnabled) {
      const q = watch('alerts.lowStock.qty');
      if (q == null || q === '') setValue('alerts.lowStock.qty', 1, { shouldValidate: true });
    }
  }, [lowEnabled]);

  // reset ฟอร์มเมื่อค่า defaultValues เปลี่ยน (เช่น เปิดโหมดแก้ไข)
  useEffect(() => {
    reset({
      ...defaultValues,
      quantity: defaultValues?.quantity ?? 1,   // ← คงค่าเริ่มต้นเป็น 1
    });
  }, [reset, defaultValues]);


  // โหลด dropdown เมื่อ token พร้อม + ป้องกัน memory leak
  useEffect(() => {
    if (!token) return;

    let alive = true;
    const ctrl = new AbortController();

    (async () => {
      try {
        const h = { headers: { Authorization: `Bearer ${token}` }, signal: ctrl.signal };

        const [unitsRes, categoriesRes, storagesRes] = await Promise.all([
          fetch(`${BACKEND_URL}/units`, h),
          fetch(`${BACKEND_URL}/categories`, h),
          fetch(`${BACKEND_URL}/storages`, h),
        ]);

        const [unitsJson, categoriesJson, storagesJson] = await Promise.all([
          unitsRes.ok ? unitsRes.json() : null,
          categoriesRes.ok ? categoriesRes.json() : null,
          storagesRes.ok ? storagesRes.json() : null,
        ]);

        // ตอน map หน่วยจาก backend
        const unitRows = (unitsJson ? parseList(unitsJson, ['units']) : []);
        const unitsByOid = unitRows
          .map(u => ({ label: u.unit_name || u.name, value: String(u._id || u.id || u.unit_id || '') }))
          .filter(x => x.label && x.value);
        const unitsByHuman = unitRows
          .map(u => ({ label: u.unit_name || u.name, value: String(u.unit_id || '') }))
          .filter(x => x.label && x.value);

        const categoryList = (categoriesJson ? parseList(categoriesJson, ['categories']) : [])
          .map((c) => ({ label: c.category_name || c.name, value: String(c._id || c.id || '') }))
          .filter((x) => x.label && x.value);

        const storageList = (storagesJson ? parseList(storagesJson, ['storages']) : [])
          .map((s) => ({ label: s.storage_name || s.name, value: String(s._id || s.id || '') }))
          .filter((x) => x.label && x.value);

        if (!alive) return;

        setUnits(unitsByOid.length ? unitsByOid : toOptions(FALLBACK_UNITS));
        setLowStockUnits(unitsByHuman.length ? unitsByHuman : toOptions(FALLBACK_UNITS));
        setCategories(categoryList.length ? categoryList : toOptions(FALLBACK_CATEGORIES));
        setStorages(storageList.length ? storageList : toOptions(FALLBACK_STORAGES));
      } catch (err) {
        if (err?.name === 'AbortError') return;
        console.error('Failed to load dropdown data', err);
        setUnits(toOptions(FALLBACK_UNITS));
        setCategories(toOptions(FALLBACK_CATEGORIES));
        setStorages(toOptions(FALLBACK_STORAGES));
      }
    })();

    return () => {
      alive = false;
      ctrl.abort();
    };
  }, [token]);

  const Section = ({ title, children, containerStyle, cardStyle }) => (
    <View style={[{ marginBottom: 18 }, containerStyle]}>
      <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 8 }}>{title}</Text>
      <View
        style={[
          {
            backgroundColor: '#fff', borderRadius: 16, padding: 12, gap: 12, elevation: 1,
            position: 'relative', overflow: 'visible' /* ให้ลูกยื่นได้ */
          },
          cardStyle
        ]}
      >
        {children}
      </View>
    </View>
  );

  const Field = ({ label, error, children }) => (
    <View>
      <Text style={{ fontSize: 13, marginBottom: 6, color: '#444' }}>{label}</Text>
      {children}
      {!!error && <Text style={{ color: 'crimson', marginTop: 4 }}>{error}</Text>}
    </View>
  );

  const qty = watch('quantity');
  const inc = () => {
    if (mode === 'edit' && lotMeta?.used) return;
    setValue('quantity', Number(qty || 0) + 1, { shouldValidate: true });
  };
  const dec = () => {
    if (mode === 'edit' && lotMeta?.used) return;
    setValue('quantity', Math.max(0, Number(qty || 0) - 1), { shouldValidate: true });
  };

  ///////////
  const ensureProductId = React.useCallback(async () => {
    // ถ้ามีอยู่แล้วก็ใช้เลย
    if (productPublicId) return productPublicId;
    if (!token) throw new Error('กรุณาเข้าสู่ระบบอีกครั้ง');

    const { name, categoryId, unit } = getValues();
    const nameClean = String(name || '').replace(/\s+/g, ' ').trim();
    if (!nameClean) throw new Error('กรุณากรอกชื่อสินค้าก่อนอัปโหลดรูป');

    const isMongoId = (s) => typeof s === 'string' && /^[0-9a-fA-F]{24}$/.test(s);

    const payload = {
      product_name: nameClean,
      ...(isMongoId(categoryId) ? { category_id: String(categoryId) } : {}),
      ...((mode !== 'edit' && isMongoId(unit)) ? { default_unit_id: String(unit) } : {}),
    };

    const res = await fetch(`${BACKEND_URL}/products?reuseIfNameExists=1`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    const jp = await getJsonSafe(res, 'ensure product for images');
    if (!res.ok) throw new Error(jp?.error || `Create product failed (HTTP ${res.status})`);

    // แจ้งให้ parent (ProductUpsertScreen) ตั้งค่า productPublicId
    onPickProduct?.({ _id: jp?.id, product_id: jp?.product_id });

    return jp?.product_id;
  }, [productPublicId, token, getValues, onPickProduct]);

  // Focus จำนวน
  const [qtyFocused, setQtyFocused] = useState(false);

  // --- dates lock ---
  const boughtAtVal = watch('boughtAt'); // ใช้คำนวณ min ของวันหมดอายุ
  const minExpiryDate = useMemo(() => {
    const today0 = startOfToday();
    const bought0 = boughtAtVal ? startOfDay(boughtAtVal) : null;
    // อย่าน้อยกว่าวันนี้ และอย่าน้อยกว่าวันที่ซื้อ
    return bought0 && bought0 > today0 ? bought0 : today0;
  }, [boughtAtVal]);

  //////////
  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      keyboardShouldPersistTaps="handled"
      onScrollBeginDrag={() => { setNameFocused(false); setSuppressSuggest(true); setSuggestions([]); }}
    >
      {/* Food */}
      <Section
        title="เพิ่มสินค้า"
        containerStyle={{ zIndex: suggestions.length ? 2000 : 0, position: 'relative' }}
        cardStyle={{ overflow: 'visible' }}
      >
        <View style={styles.container}>
          <View style={styles.formContainer}>
            <Field label="ซื่อสืนค้า" error={errors?.name?.message}>
              <Controller
                name="name"
                control={control}
                render={({ field: { value, onChange, onBlur } }) => (
                  <View style={{ position: 'relative', zIndex: suggestions.length ? 2000 : 0 }}>
                    <TextInput
                      value={value}
                      onChangeText={(t) => {
                        setSuppressSuggest(false);
                        onChange(t);
                        if (lockedFromSuggestion && t.trim().toLowerCase() !== (lastPickedNameRef.current || '')) {
                          setLockedFromSuggestion(false);
                          onPickProduct?.(null); // เคลียร์ productPublicId ด้านบนให้ด้วย
                        }
                      }}
                      onFocus={() => setNameFocused(true)}
                      onBlur={() => { setNameFocused(false); setSuppressSuggest(true); setSuggestions([]); onBlur(); }}
                      placeholder="เช่น ไข่"
                      style={styles.input}
                      autoCapitalize="none"
                    />
                    {/* NEW: Suggestion dropdown */}
                    {!!suggestions.length && (
                      <View style={styles.suggestBox}>
                        {suggestions.map((s) => (
                          <Pressable key={s._id} style={styles.suggestItem} onPress={() => pickSuggestion(s)}>
                            <Text numberOfLines={1} style={{ fontWeight: '700' }}>{s.product_name}</Text>
                            <Text numberOfLines={1} style={{ color: '#666', fontSize: 12 }}>
                              {(s.category?.name || '—') + ' · ' + (s.default_unit?.name || '—')}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    )}
                  </View>
                )}
              />
            </Field>


            {/* Quantity */}
            <View style={styles.quantityContainer}>
              <Field label="ปริมาณ" error={errors?.quantity?.message}>
                <View style={styles.quantityRow}>
                  <Pressable onPress={dec} style={styles.plusMinus}>
                    <Text style={styles.pmText}>-</Text>
                  </Pressable>

                  <Controller
                    name="quantity"
                    control={control}
                    render={({ field: { value, onChange, onBlur } }) => {
                      const used = mode === 'edit' ? Boolean(lotMeta?.used) : false;
                      const total = Number(value ?? 0);
                      const remaining = mode === 'edit' ? Number(lotMeta?.remaining ?? 0) : total;


                      // ตัวอินพุตเก็บ "total" จริงเสมอ
                      return (
                        <View style={{ flex: 1, position: 'relative' }}>
                          <TextInput
                            value={String(value ?? '')}
                            keyboardType="decimal-pad"
                            inputMode="decimal"
                            autoCapitalize="none"
                            autoCorrect={false}
                            style={[styles.input, { flex: 1, paddingRight: 64, opacity: used ? 0.6 : 1 }]}
                            onFocus={() => { if (!used) setQtyFocused(true); }}
                            onBlur={() => { setQtyFocused(false); onBlur(); }}
                            onChangeText={(t) => { if (!used) onChange(sanitizeDecimal(t)); }}
                            editable={!used}
                          />
                          {/* แสดง remaining/total เป็น Overlay เมื่อโหมดแก้ไขและไม่ได้โฟกัส */}
                          {mode === 'edit' && !qtyFocused && (
                            <Text style={styles.qtyOverlay}>
                              {`${remaining}/${total}`}
                            </Text>
                          )}
                        </View>
                      );
                    }}
                  />

                  <Pressable onPress={inc} style={styles.plusMinus}>
                    <Text style={styles.pmText}>+</Text>
                  </Pressable>
                </View>
              </Field>


              {/* Unit */}
              <View style={{ marginTop: 8 }}>
                <Field label="หน่วยที่บันทึก" error={errors?.unit?.message}>
                  <Controller
                    name="unit"
                    control={control}
                    render={({ field: { value, onChange } }) => (
                      <Select
                        value={value}
                        options={units}
                        onChange={onChange}
                        placeholder="เลือกหน่วย"
                        disabled={mode === 'edit' && !!lotMeta?.used}
                      />
                    )}
                  />
                </Field>
              </View>

            </View>
          </View>

          <View style={styles.imageContainer}>
            <ProductImagePicker
              token={token}
              productPublicId={productPublicId}
              ensureProductId={ensureProductId}   // <-- เพิ่ม
              onUploaded={() => { /* ถ้าจะรีเฟรชก็ทำที่นี่ */ }}
            />
          </View>
        </View>
      </Section>

      {/* Date */}
      <Section title="Date">
        <Field label="วันที่ซื้อสินค้า" error={errors?.boughtAt?.message}>
          <Controller
            name="boughtAt"
            control={control}
            render={({ field: { value, onChange } }) => (
              <DateField
                value={value}
                onChange={onChange}
                maxDate={endOfToday()}   // ซื้อย้อนหลังได้ แต่ห้ามเกินวันนี้
              />
            )}
          />
        </Field>
        <Field label="วันหมดอายุสินค้า" error={errors?.expiresAt?.message}>
          <Controller
            name="expiresAt"
            control={control}
            render={({ field: { value, onChange } }) => (
              <DateField
                value={value}
                onChange={onChange}
                minDate={minExpiryDate}  // อย่างน้อย = วันนี้ หรือ วันที่ซื้อ (ถ้าซื้อวันนี้/อนาคต)
              />
            )}
          />
        </Field>
      </Section>

      {/* Classification */}
      <Section title="Classification">
        <Field label="หมวดหมู่" error={errors?.categoryId?.message}>
          <Controller
            name="categoryId"
            control={control}
            render={({ field: { value, onChange } }) => (
              <Select
                value={value}
                onChange={onChange}
                options={categories}
                placeholder="เลือกหมวดหมู่"
                disabled={lockedFromSuggestion}   // <— ตรงนี้สำคัญ
              />
            )}
          />
        </Field>

        <Field label="ที่เก็บ" error={errors?.storage?.message}>
          <Controller name="storage" control={control} render={({ field: { value, onChange } }) => <Select value={value} options={storages} onChange={onChange} placeholder="เลือกที่เก็บ" />} />
        </Field>
      </Section>

      {/* Details */}
      <Section title="Details">

        <Field label="รายละเอียดเพิ่มเติมสินค้า">
          <Controller
            name="notes"
            control={control}
            render={({ field: { value, onChange } }) => (
              <TextInput value={value} onChangeText={onChange} placeholder="พิมพ์รายละเอียด" style={[styles.input, { height: 80 }]} multiline />
            )}
          />
        </Field>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Field label="ราคาสินค้า">
              <Controller
                name="pricePerUnit"
                control={control}
                render={({ field: { value, onChange } }) => (
                  <TextInput value={String(value ?? '')} onChangeText={onChange} keyboardType="numeric" style={styles.input} placeholder="เช่น 280" />
                )}
              />
            </Field>
          </View>
        </View>
      </Section>

      {/* Notification */}
      <Section title="การแจ้งเตือน">
        {/* <View style={styles.notifyRow}>
          <Controller name="alerts.afterOpen.enabled" control={control} render={({ field: { value, onChange } }) => <Checkbox checked={!!value} onChange={onChange} />} />
          <Text style={styles.notifyLabel}>หลังเริ่มบริโภค</Text>
          {watch('alerts.afterOpen.enabled') && (
            <>
              <Controller
                name="alerts.afterOpen.days"
                control={control}
                render={({ field: { value, onChange } }) => (
                  <TextInput
                    style={[styles.input, styles.notifyInput]}
                    value={String(value ?? '')}
                    onChangeText={onChange}
                    keyboardType="numeric"
                    placeholder="วัน"
                  />
                )}
              />
              <Text style={{ marginLeft: 6 }}>วัน</Text>
            </>
          )}
        </View>*/}

        <View style={styles.notifyRow}>
          <Controller name="alerts.beforeExpire.enabled" control={control} render={({ field: { value, onChange } }) => <Checkbox checked={!!value} onChange={onChange} />} />
          <Text style={styles.notifyLabel}>ก่อนหมดอายุ</Text>
          {watch('alerts.beforeExpire.enabled') && (
            <>
              <Controller
                name="alerts.beforeExpire.days"
                control={control}
                render={({ field: { value, onChange } }) => (
                  <TextInput
                    style={[styles.input, styles.notifyInput]}
                    value={String(value ?? '')}
                    onChangeText={onChange}
                    keyboardType="numeric"
                    placeholder="วัน"
                  />
                )}
              />
              <Text style={{ marginLeft: 6 }}>วัน</Text>
            </>
          )}
        </View>

        <View style={styles.notifyRow}>
          <Controller name="alerts.lowStock.enabled" control={control} render={({ field: { value, onChange } }) => <Checkbox checked={!!value} onChange={onChange} />} />
          <Text style={styles.notifyLabel}>ปรับสต็อกน้อยกว่า</Text>
          {watch('alerts.lowStock.enabled') && (
            <Controller
              name="alerts.lowStock.qty"
              control={control}
              render={({ field: { value, onChange } }) => (
                <TextInput
                  style={[styles.input, styles.notifyInput]}
                  value={String(value ?? '')}
                  onChangeText={onChange}
                  keyboardType="decimal-pad"
                  placeholder="จำนวน"
                />
              )}
            />
          )}
        </View>
      </Section>

      <View style={{ alignItems: 'center', marginTop: 8, marginBottom: 24 }}>
        <View style={{ flexDirection: 'row', gap: 40 }}>
          <Pressable onPress={onCancel} style={styles.actionBtn}>
            <MaterialCommunityIcons name="close-circle-outline" size={28} color="#9D0707" />
            <Text style={styles.actionText}>Cancel</Text>
          </Pressable>


          {mode === 'edit' && (
            <Pressable onPress={() => setConsumeOpen(true)} style={styles.actionBtn}>
              <MaterialCommunityIcons name="food-fork-drink" size={28} color="#9D0707" />
              <Text style={styles.actionText}>Consume</Text>
            </Pressable>
          )}

          <Pressable onPress={handleSubmit(onSubmit)} style={styles.actionBtn}>
            <MaterialCommunityIcons name="content-save-outline" size={28} color="#9D0707" />
            <Text style={styles.actionText}>{mode === 'edit' ? 'Save' : 'Record'}</Text>
          </Pressable>
        </View>
      </View>

      {mode === 'edit' && (
        <ConsumeModal
          visible={consumeOpen}
          onClose={() => setConsumeOpen(false)}
          unitLabel={lotMeta.unitLabel}
          totalQty={Number(getValues('quantity') || 0)}
          remainingQty={lotMeta.remaining}
          onConfirm={async (qty, note, usedAt) => {
            try {
              const body = {
                lot_id: lotId,
                qty: Number(qty),
                note: note || '',
                used_at: usedAt?.toISOString?.() || new Date().toISOString(),
              };

              const res = await fetch(`${BACKEND_URL}/consumptions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify(body)
              });
              const js = await res.json().catch(() => ({}));
              if (!res.ok) throw new Error(js?.error || `HTTP ${res.status}`);

              // refresh ค่าคงเหลือใหม่
              const lres = await fetch(`${BACKEND_URL}/inventory/${lotId}`, {
                headers: { Authorization: `Bearer ${token}` }
              });
              const lot = await lres.json().catch(() => ({}));
              if (lres.ok) {
                setLotMeta(m => ({ ...m, remaining: Number(lot?.qty_remaining ?? 0) }));
              }

              // --- แจ้งเตือนถ้าย้ายลงถังขยะอัตโนมัติ ---
              const autoTrashed =
                !!js.autoTrashed ||
                (js?.lot?.is_trashed === true && js?.lot?.trashed_reason === 'consumed') ||
                Number(js?.lot?.qty_remaining) === 0;

              if (autoTrashed) {
                Alert.alert(
                  'บริโภคหมด',
                  `ลอต ${lot?.lot_no ?? lotId} ถูกย้ายไปที่ถังขยะแล้ว`,
                  [
                    { text: 'ดูถังขยะ', onPress: () => onGoTrash?.() },
                    { text: 'ตกลง' }
                  ]
                );
              } else {
                const unit = lot?.unit_ref?.unit_name || '';
                Alert.alert('บันทึกแล้ว', `คงเหลือ ${js?.lot?.qty_remaining ?? '-'} ${unit}`);
              }

              setConsumeOpen(false);
              onConsumedDone?.(); // กลับหน้าก่อนหน้า (ถ้าต้องการ)
            } catch (e) {
              // แจ้งเตือนถ้าพลาด
              console.warn('CONSUME_FAIL', e);
              Alert.alert('ผิดพลาด', e?.message || 'ไม่สามารถบันทึกการบริโภคได้');
            }
          }}
        />
      )}
    </ScrollView>
  );
}

const styles = {
  container: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  formContainer: { flex: 1, gap: 12 },
  quantityContainer: { flexDirection: 'column' },
  quantityRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flexItem: { flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#fff',
    fontSize: 16,
  },
  plusMinus: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#9D0707',
  },
  pmText: { fontSize: 20, fontWeight: '700', color: 'white', },
  imageContainer: { width: 120, alignItems: 'center', justifyContent: 'center' },
  imageBox: {
    width: 90,
    height: 90,
    borderRadius: 12,
    backgroundColor: '#fafafa',
    borderWidth: 1,
    borderColor: '#eee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', justifyContent: 'center', padding: 16 },
  modalSheet: { backgroundColor: 'white', borderRadius: 16, maxHeight: '60%' },
  modalItem: { paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#f1f1f1' },
  notifyRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 4 },
  notifyLabel: { width: 110 },
  notifyInput: { width: 70, marginLeft: 8, paddingHorizontal: 10, paddingVertical: 8 },
  actionBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 90,
    height: 72,
    borderRadius: 18,
    backgroundColor: '#fff',
    elevation: 1,
  },
  actionIcon: { fontSize: 22, marginBottom: 6 },
  actionText: { fontSize: 12, color: '#444' },

  suggestBox: {
    position: 'absolute',
    top: 48,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 12,
    zIndex: 2000
  },
  qtyOverlay: {
    position: 'absolute',
    right: 12,
    top: 10,
    fontSize: 14,
    color: '#666'
  },
  suggestItem: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f4f4f4' },

  qtyPairRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  qtyReadonly: { flex: 1, opacity: 0.5 }, // กล่องซ้าย (คงเหลือ) อ่านอย่างเดียว
  qtyEditable: { flex: 1 },               // กล่องขวา (ทั้งหมด) แก้ไขได้
  slash: { fontSize: 28, marginHorizontal: 6, color: '#666' },
};
