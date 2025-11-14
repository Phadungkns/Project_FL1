// screens/ProductsUpsertScreen.js
// screens/ProductsUpsertScreen.js
import React from 'react';
import { Alert } from 'react-native';
import ProductForm from '../components/product/ProductForm';
import { useAuth } from '../context/AuthContext';
import Dashboard from '../components/Dashboard';
import { Appbar } from 'react-native-paper';

const BACKEND_URL = 'http://10.0.2.2:5000/api';
const isMongoId = (s) => typeof s === 'string' && /^[0-9a-fA-F]{24}$/.test(s);
const toISO = (d) => (d instanceof Date ? d : new Date(d))?.toISOString();

const getJsonSafe = async (res, tag = '') => {
  const t = await res.text();
  try { return JSON.parse(t); } catch { console.log('RAW', tag, t); return { __raw: t }; }
};

export default function ProductUpsertScreen({ navigation, route }) {
  const { token, user } = useAuth();
  const mode = route?.params?.mode || 'create';
  const productId = route?.params?.productId;
  const lotId = route?.params?.lotId;
  const [productPublicId, setProductPublicId] = React.useState(route?.params?.productPublicId || null);
  const [pickedProduct, setPickedProduct] = React.useState(null);
  const [lotMetaFromChild, setLotMetaFromChild] = React.useState(null);

  const baseDefaults = {
    name: '',
    quantity: 0,
    unit: '',
    boughtAt: new Date(),
    expiresAt: null,
    categoryId: '',
    storage: '',
    notes: '',
    pricePerUnit: '',
    kcal: null,
    alerts: {
      afterOpen: { enabled: false, days: null },
      beforeExpire: { enabled: false, days: 3 },
      lowStock: { enabled: false, qty: null },
    },
  };

  const [initialValues, setInitialValues] = React.useState(baseDefaults);
  const [loading, setLoading] = React.useState(mode === 'edit');

  // โหลดข้อมูลเดิมเมื่อ edit
  React.useEffect(() => {
    if (mode !== 'edit' || !token || !productId || !lotId) return;
    (async () => {
      try {
        // lot
        const lotRes = await fetch(`${BACKEND_URL}/inventory/${lotId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const lot = await getJsonSafe(lotRes, 'lot');
        if (!lotRes.ok) throw new Error(lot?.error || `HTTP ${lotRes.status}`);

        // product
        const prodRes = await fetch(`${BACKEND_URL}/products/${productId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const prod = await getJsonSafe(prodRes, 'product');
        if (!prodRes.ok) throw new Error(prod?.error || `HTTP ${prodRes.status}`);

        const mapped = {
          ...baseDefaults,
          name: prod?.product_name || '',
          quantity: Number(lot?.qty_total ?? 0),
          unit: String(
            lot?.unit_ref?._id ||
            prod?.default_unit_ref?._id ||
            ''
          ),
          boughtAt: lot?.purchase_date ? new Date(lot.purchase_date) : new Date(),
          expiresAt: lot?.best_before ? new Date(lot.best_before) : null,
          categoryId: String(prod?.category_ref?._id || ''),
          storage: String(lot?.storage_ref?._id || ''),
          notes: lot?.comment || '',
          pricePerUnit: lot?.price != null ? String(lot.price) : '',
          alerts: {
            afterOpen: {
              enabled: !!lot?.after_opening_notify_enabled,
              days: lot?.after_opening_notice_days ?? null,
            },
            beforeExpire: {
              enabled: !!lot?.expiry_notify_enabled,
              days: lot?.expiry_notice_days_before ?? null,
            },
            lowStock: {
              enabled: !!lot?.low_stock_notify_enabled,
              qty: lot?.low_stock_threshold ?? null,
              unit: String(lot?.low_stock_unit_id || ''),
            },
          },
        };

        setInitialValues(mapped);
      } catch (e) {
        Alert.alert('โหลดข้อมูลไม่สำเร็จ', e.message);
        setProductPublicId(route?.params?.productPublicId || null);
        navigation.goBack();
      } finally {
        setLoading(false);
      }
    })();
  }, [mode, token, productId, lotId]);

  const submit = async (vals) => {
    try {
      if (!token) throw new Error('กรุณาเข้าสู่ระบบอีกครั้ง');
      if (!vals.expiresAt) {
        Alert.alert('ข้อมูลไม่ครบ', 'กรุณาเลือกวันหมดอายุ (Expiry Date)');
        return;
      }

      const toNum = (x) => (x === '' || x == null ? undefined : Number(x));

      // ---------- EDIT ----------
      if (mode === 'edit') {
        const used = !!lotMetaFromChild?.used; // true ถ้ามีการบริโภคแล้ว
        const updateLot = async () => {
          const lotPayload = {
            best_before: toISO(vals.expiresAt),
            purchase_date: vals.boughtAt ? toISO(vals.boughtAt) : null,
            ...(used ? {} : { qty_total: Number(vals.quantity || 0) }), // อย่าส่งถ้าถูกล็อก
            comment: vals.notes || '',
            price: toNum(vals.pricePerUnit),
            ...(vals.unit ? { unit_id: String(vals.unit) } : {}),
            ...(vals.storage ? { storage_id: String(vals.storage) } : {}),

            expiry_notify_enabled: !!vals?.alerts?.beforeExpire?.enabled,
            ...(vals?.alerts?.beforeExpire?.enabled
              ? { expiry_notice_days_before: toNum(vals?.alerts?.beforeExpire?.days) }
              : {}),

            after_opening_notify_enabled: !!vals?.alerts?.afterOpen?.enabled,
            ...(vals?.alerts?.afterOpen?.enabled
              ? { after_opening_notice_days: toNum(vals?.alerts?.afterOpen?.days) }
              : {}),

            low_stock_notify_enabled: !!vals?.alerts?.lowStock?.enabled,
            ...(vals?.alerts?.lowStock?.enabled
              ? {
                low_stock_type: 'qty',
                low_stock_threshold: toNum(vals?.alerts?.lowStock?.qty),
                ...(vals?.alerts?.lowStock?.unit
                  ? { low_stock_unit_id: String(vals.alerts.lowStock.unit) }
                  : {}),
              }
              : {}),
          };

          // เพิ่ม query preserve_consumed=1 เพื่อให้ฝั่ง server คำนวณ remaining ใหม่แบบ “รักษาปริมาณที่ถูกใช้ไป”
          const resL = await fetch(`${BACKEND_URL}/inventory/${lotId}?preserve_consumed=1`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(lotPayload),
          });

          const jl = await getJsonSafe(resL, 'PUT lot');
          if (resL.status === 409 && jl?.error === 'QTY_LOCKED_AFTER_CONSUMPTION') {
            throw new Error('ลอตนี้ถูกบริโภคแล้ว จึงไม่สามารถแก้ไขปริมาณรวมได้');
          }
          if (!resL.ok) throw new Error(jl?.error || `HTTP ${resL.status}`);
        };

        // 1) อัปเดต product
        const productPayload = {
          product_name: vals.name,
          ...(isMongoId(vals.categoryId) ? { category_id: vals.categoryId } : { category_id: null }),
          ...(isMongoId(vals.unit) ? { default_unit_id: vals.unit } : {}),
        };

        const qs = new URLSearchParams();
        if (lotId) qs.set('excludeLotId', lotId);

        const resP = await fetch(`${BACKEND_URL}/products/${productId}?${qs.toString()}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(productPayload),
        });

        if (resP.status === 409) {
          const jp = await getJsonSafe(resP, 'PUT product 409');
          if (jp?.error === 'CASCADING_CATEGORY_CHANGE') {
            return Alert.alert(
              'ยืนยันที่จะเปลี่ยนหมวดหมู่หรือไม่?',
              `การเปลี่ยนหมวดหมู่สินค้าจะมีผลกับทุกล็อต ของสินค้านี้ ${jp?.lotsAffected ?? 0}`,
              [
                { text: 'ยกเลิก', style: 'cancel' },
                {
                  text: 'ยืนยัน',
                  style: 'destructive',
                  onPress: () => {
                    (async () => {
                      qs.set('confirmCascade', '1');
                      const retry = await fetch(`${BACKEND_URL}/products/${productId}?${qs.toString()}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                        body: JSON.stringify(productPayload),
                      });
                      const jr = await getJsonSafe(retry, 'PUT product confirm');
                      if (!retry.ok) return Alert.alert('ผิดพลาด', jr?.error || `HTTP ${retry.status}`);
                      try {
                        await updateLot();
                        Alert.alert('สำเร็จ', 'อัปเดตข้อมูลแล้ว', [{ text: 'OK', onPress: () => navigation.goBack() }]);
                      } catch (e) {
                        Alert.alert('ผิดพลาด', e.message);
                      }
                    })();
                  },
                },
              ]
            );
          }
        } else {
          const jp = await getJsonSafe(resP, 'PUT product');
          if (!resP.ok) throw new Error(jp?.error || `HTTP ${resP.status}`);
        }

        // 2) อัปเดต lot ต่อ
        await updateLot();
        Alert.alert('สำเร็จ', 'อัปเดตข้อมูลแล้ว', [{ text: 'OK', onPress: () => navigation.goBack() }]);
        return;
      }


      // ---------- CREATE ----------
      const nameClean = String(vals.name || '').replace(/\s+/g, ' ').trim();

      const headersJson = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

      const createLotForProduct = async (productIdentifier /* product_id หรือ _id */) => {
        const lot_id = `L${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const lotPayload = {
          lot_id,
          product_id: productIdentifier,
          best_before: toISO(vals.expiresAt),
          purchase_date: vals.boughtAt ? toISO(vals.boughtAt) : null,
          qty_total: Number(vals.quantity || 0),
          comment: vals.notes || '',
          price: toNum(vals.pricePerUnit) ?? 0,
          ...(vals.unit ? { unit_id: String(vals.unit) } : {}),
          ...(vals.storage ? { storage_id: String(vals.storage) } : {}),
          expiry_notify_enabled: !!vals?.alerts?.beforeExpire?.enabled,
          ...(vals?.alerts?.beforeExpire?.enabled
            ? { expiry_notice_days_before: toNum(vals?.alerts?.beforeExpire?.days) }
            : {}),
          after_opening_notify_enabled: !!vals?.alerts?.afterOpen?.enabled,
          ...(vals?.alerts?.afterOpen?.enabled
            ? { after_opening_notice_days: toNum(vals?.alerts?.afterOpen?.days) }
            : {}),
          low_stock_notify_enabled: !!vals?.alerts?.lowStock?.enabled,
          ...(vals?.alerts?.lowStock?.enabled
            ? {
              low_stock_type: 'qty',
              low_stock_threshold: toNum(vals?.alerts?.lowStock?.qty),
              ...(vals?.alerts?.lowStock?.unit
                ? { low_stock_unit_id: String(vals.alerts.lowStock.unit) }
                : {}),
            }
            : {}),
        };

        const resLot = await fetch(`${BACKEND_URL}/inventory`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(lotPayload),
        });
        const lotJson = await getJsonSafe(resLot, 'POST lot');
        if (!resLot.ok) throw new Error(lotJson?.error || `HTTP ${resLot.status}`);

        Alert.alert('สำเร็จ', 'บันทึกล็อตใหม่แล้ว', [{ text: 'OK', onPress: () => navigation.goBack() }]);
      };

      // NOTE: ฟังก์ชันนี้อย่าไปประกาศซ้อนชื่อเดิมข้างในอีก
      const createProductAndLot = async ({ forceNew = false } = {}) => {
        const productPayload = {
          user_id: user?.id,
          product_name: nameClean,
          ...(isMongoId(vals.categoryId) ? { category_id: vals.categoryId } : {}),
          ...(isMongoId(vals.unit) ? { default_unit_id: vals.unit } : {}),
        };

        const baseUrl = `${BACKEND_URL}/products`;
        const url = forceNew ? baseUrl : `${baseUrl}?reuseIfNameExists=1`;

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(productPayload),
        });

        const json = await getJsonSafe(res, 'POST product');
        if (!res.ok) throw new Error(json?.error || `Create product failed (HTTP ${res.status})`);

        const productPublicIdFromApi = json?.product_id; // human id

        //  สำคัญ: ถ้า backend รีใช้ product เดิม และเรามี category/unit ที่ผู้ใช้เลือก
        // ให้ update ตัว product ให้ตรงก่อน (กันไปลง No category)
        if (json?.id && (isMongoId(vals.categoryId) || isMongoId(vals.unit))) {
          await fetch(`${BACKEND_URL}/products/${json.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({
              product_name: nameClean,
              ...(isMongoId(vals.categoryId) ? { category_id: vals.categoryId } : {}),
              ...(isMongoId(vals.unit) ? { default_unit_id: vals.unit } : {}),
            }),
          });
        }

        await createLotForProduct(productPublicIdFromApi);
      };

      // 1) ถ้าเลือกจาก suggestion แล้ว → สร้างล็อตให้สินค้าที่เลือกเลย
      // 1) ถ้าเป็นสินค้าเดิม (pickedProduct จากอัปโหลดรูป/จาก Suggestion)
      //    ให้ UPDATE สินค้าให้สอดคล้องกับค่าที่ผู้ใช้เลือกก่อน แล้วค่อยสร้าง lot
      if (pickedProduct?.product_id) {
        // มี _id กลับมาทั้งจาก Suggest และ ensureProductId()
        if (pickedProduct?._id && (isMongoId(vals.categoryId) || isMongoId(vals.unit) || nameClean)) {
          const productPayload = {
            product_name: nameClean,
            ...(isMongoId(vals.categoryId) ? { category_id: vals.categoryId } : {}),
            ...(isMongoId(vals.unit) ? { default_unit_id: vals.unit } : {}),
          };
          await fetch(`${BACKEND_URL}/products/${pickedProduct._id}`, {
            method: 'PUT',
            headers: headersJson,
            body: JSON.stringify(productPayload),
          });
        }
        await createLotForProduct(pickedProduct.product_id);
        return;
      }

      // 2) ยิง suggest เพื่อตรวจชื่อซ้ำ
      const resChk = await fetch(
        `${BACKEND_URL}/products/suggest?name=${encodeURIComponent(nameClean)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const js = await getJsonSafe(resChk, 'suggest');
      const items = Array.isArray(js?.data) ? js.data : [];

      const sameName = it => it.product_name?.trim().toLowerCase() === nameClean.toLowerCase();
      const sameCat = it => String(it.category?.id || '') === String(vals.categoryId || '');

      //const dupSameCat = items.find(it => sameName(it) && sameCat(it));     // ซ้ำ + หมวดเดียวกัน
      //const dupDiffCat = items.find(it => sameName(it) && !sameCat(it));     // ซ้ำ + คนละหมวด
      const dupAny = items.find(it => sameName(it));

      if (dupAny) {
        // เจอชื่อซ้ำ → ไม่อนุญาตให้สร้างใหม่ → ชวนเพิ่มเป็นล็อตของตัวเดิม
        return Alert.alert(
          'พบสินค้าชื่อเดียวกัน',
          'ต้องการเพิ่มเป็นล็อตของสินค้าเดิมแทนหรือไม่?',
          [
            { text: 'ยกเลิก', style: 'cancel' },
            {
              text: 'เพิ่มเป็นล็อต',
              onPress: () => {
                (async () => {
                  try { await createLotForProduct(dupAny.product_id); }
                  catch (e) { Alert.alert('ผิดพลาด', e.message); }
                })();
              },
            },
          ]
        );
      }
      // 3) ถ้าชื่อซ้ำแต่คนละหมวด → บังคับสร้างสินค้าใหม่จริง ๆ (ไม่ reuse)
      await createProductAndLot({ forceNew: false });


    } catch (e) {
      Alert.alert('ผิดพลาด', e.message);
    }
  };

  if (loading) return null; // หรือใส่ spinner

  const renderHeader = ({ drawerOpen, setDrawerOpen }) => (
    <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
      <Appbar.Action icon="menu" color="white" onPress={() => setDrawerOpen(!drawerOpen)} />
      <Appbar.Content title="Products" titleStyle={{ color: 'white', fontWeight: '800' }} />
      <Appbar.Action icon="dots-vertical" color="white" />
    </Appbar.Header>
  );

  return (
    <Dashboard header={renderHeader}>

      <ProductForm
        defaultValues={initialValues}
        mode={mode}
        onSubmit={submit}
        onCancel={() => navigation.goBack()}
        token={token}
        productPublicId={productPublicId}
        lotId={lotId}
        onConsumedDone={() => navigation.goBack()}
        onMeta={(m) => setLotMetaFromChild(m)}
        onPickProduct={(p) => {
          // ถ้า p เป็น null/undefined ให้เคลียร์สถานะ
          if (!p) {
            setProductPublicId(null);
            setPickedProduct(null);
            return;
          }
          // p = {_id, product_id, ...} จาก /products/suggest
          setProductPublicId(p?.product_id ?? null);
          setPickedProduct(p ?? null);
        }}
        onGoTrash={() => navigation.navigate('Trash')}
      />
    </Dashboard>
  );
}