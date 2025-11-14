// components/Imagepicker/ProductImagePicker.js
import React, { useEffect, useMemo, useCallback, useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Alert, Modal, Pressable } from 'react-native';;
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';

const BACKEND_URL = 'http://10.0.2.2:5000/api';
const MAX_EXTRAS = 3;

export default function ProductImagePicker({ token, productPublicId, ensureProductId, onUploaded }) {
  const [images, setImages] = useState([]);
  // preview modal
  const [previewUri, setPreviewUri] = useState(null);

  // ⬇️ เก็บ pid ภายในเมื่อเพิ่งสร้างจากปุ่มอัปโหลด
  const [internalPid, setInternalPid] = useState(null);
  const effectivePid = productPublicId || internalPid;

  const h = { headers: { Authorization: `Bearer ${token}` } };

  const load = useCallback(async (pidOverride) => {
    const pid = pidOverride || effectivePid;
    if (!token || !pid) return;
    const res = await fetch(`${BACKEND_URL}/product-images/${pid}`, h);
    const json = await res.json().catch(() => []);
    setImages(Array.isArray(json) ? json : []);
  }, [token, effectivePid]);

  useEffect(() => { load(); }, [load]);

  const primary = useMemo(() => images.find(i => i.image_primary) || null, [images]);
  const extras = useMemo(() => images.filter(i => !i.image_primary), [images]);
  const remainSlots = Math.max(0, MAX_EXTRAS - extras.length);

  const ensurePid = async () => {
    if (effectivePid) return effectivePid;
    if (typeof ensureProductId === 'function') {
      const id = await ensureProductId();  // backend จะสร้าง/รีใช้ product ให้
      setInternalPid(id);                  // ⬅️ cache ไว้ใน component นี้
      return id;
    }
    throw new Error('ยังไม่มี product สำหรับแนบรูป');
  };

  const uploadOne = async (uri, makePrimary = false, pidOverride = null) => {
    const pid = pidOverride || (await ensurePid());
    if (!makePrimary && remainSlots <= 0) {
      return Alert.alert('เต็มแล้ว', 'รูปเพิ่มเติมได้สูงสุด 3 รูป');
    }

    const fd = new FormData();
    fd.append('image', { uri, name: 'photo.jpg', type: 'image/jpeg' });
    fd.append('product_id', pid);
    fd.append('image_id', `IMG-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`);
    fd.append('image_primary', makePrimary ? 'true' : 'false');

    const res = await fetch(`${BACKEND_URL}/product-images/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: fd
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (json?.error === 'MAX_EXTRA_IMAGES') {
        return Alert.alert('เต็มแล้ว', 'รูปเพิ่มเติมได้สูงสุด 3 รูป');
      }
      throw new Error(json?.error || `HTTP ${res.status}`);
    }

    await load(pid);
    onUploaded?.();
  };


  const pickFromLibrary = async () => {
    try {
      const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!granted) return Alert.alert('ต้องการสิทธิ์เข้าถึงรูปภาพ');

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
        allowsMultipleSelection: true,
        selectionLimit: Math.max(1, remainSlots),
      });
      if (result.canceled) return;

      const pid = await ensurePid(); // ← ย้ายมาหลังเลือกภาพแล้ว
      const list = result.assets || [];
      const makeFirstPrimary = !primary && list.length > 0;
      for (let i = 0; i < list.length; i++) {
        await uploadOne(list[i].uri, makeFirstPrimary && i === 0, pid);
      }
    } catch (e) {
      Alert.alert('อัปโหลดรูปไม่ได้', e?.message || String(e));
    }
  };

  const takePhoto = async () => {
    try {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) return Alert.alert('ต้องการสิทธิ์กล้อง');

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85
      });
      if (result.canceled) return;

      const uri = result.assets?.[0]?.uri;
      if (!uri) return;

      const pid = await ensurePid(); // ← ย้ายมาหลังถ่ายเสร็จ
      await uploadOne(uri, !primary, pid);
    } catch (e) {
      Alert.alert('ถ่ายรูปไม่ได้', e?.message || String(e));
    }
  };

  const setPrimary = async (image_id) => {
    try {
      const pid = await ensurePid();
      const res = await fetch(`${BACKEND_URL}/product-images/${pid}/primary/${image_id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return Alert.alert('ผิดพลาด', json?.error || 'ตั้งรูปหลักไม่สำเร็จ');
      await load(pid);
      onUploaded?.();
    } catch (e) {
      Alert.alert('ผิดพลาด', e?.message || String(e));
    }
  };

  const remove = async (image_id) => {
    try {
      const pid = await ensurePid();
      const res = await fetch(`${BACKEND_URL}/product-images/${pid}/${image_id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return Alert.alert('ผิดพลาด', json?.error || 'ลบรูปไม่สำเร็จ');
      await load(pid);
      onUploaded?.();
    } catch (e) {
      Alert.alert('ผิดพลาด', e?.message || String(e));
    }
  };

  //  ไม่มี early-return แล้ว — ปุ่มจะกดได้ตั้งแต่ยังไม่มี productPublicId
  return (
    <View style={{ width: 120 }}>
      {/* รูปหลัก: แตะ = preview, ค้าง = เมนู */}
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => primary && setPreviewUri(primary.image_url)}
        onLongPress={() => {
          if (!primary) return;
          Alert.alert('รูปหลัก', 'ต้องการทำอะไรกับรูปนี้?', [
            { text: 'ลบรูปนี้', style: 'destructive', onPress: () => remove(primary.image_id) },
            { text: 'ยกเลิก', style: 'cancel' },
          ]);
        }}
        style={styles.primaryBox}
      >
        {primary
          ? <Image source={{ uri: primary.image_url }} style={styles.primaryImg} resizeMode="cover" />
          : <Ionicons name="image-outline" size={36} color="#bbb" />
        }
      </TouchableOpacity>

      <View style={styles.buttonRow}>
        <TouchableOpacity onPress={pickFromLibrary} style={[styles.redBtn, { flex: 1 }]}>
          <Ionicons name="image" size={18} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity onPress={takePhoto} style={[styles.redBtn, { flex: 1 }]}>
          <Ionicons name="camera" size={18} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* ถ้ายังไม่มี pid และยังไม่มีรูปเลย แสดง hint สั้น ๆ ใต้ปุ่ม */}
      {!effectivePid && images.length === 0 && (
        <Text style={{ fontSize: 12, color: '#888', marginTop: 6, textAlign: 'center' }}>
          กดปุ่มเพื่อสร้างสินค้าและอัปโหลดรูปแรก
        </Text>
      )}

      {/* แถวรูปเพิ่มเติม (เล็กลง + เรียงแถวเดียว) */}
      <View style={styles.extrasRow}>
        {extras.map(img => (
          <TouchableOpacity
            key={img.image_id}
            activeOpacity={0.85}
            onPress={() => setPreviewUri(img.image_url)}
            onLongPress={() => {
              Alert.alert('ตัวเลือก', 'รูปนี้', [
                { text: 'ตั้งเป็นรูปหลัก', onPress: () => setPrimary(img.image_id) },
                { text: 'ลบรูปนี้', style: 'destructive', onPress: () => remove(img.image_id) },
                { text: 'ยกเลิก', style: 'cancel' },
              ]);
            }}
          >
            <Image source={{ uri: img.image_url }} style={styles.extraImg} />
          </TouchableOpacity>
        ))}
        {Array.from({ length: Math.max(0, MAX_EXTRAS - extras.length) }).map((_, i) => (
          <View
            key={`slot-${i}`}
            style={[styles.extraImg, { backgroundColor: '#fafafa', borderWidth: 1, borderColor: '#eee' }]}
          />
        ))}
      </View>

      {/* Modal Preview รูป */}
      <Modal visible={!!previewUri} transparent animationType="fade" onRequestClose={() => setPreviewUri(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setPreviewUri(null)}>
          <View style={styles.modalContent}>
            <TouchableOpacity style={styles.modalClose} onPress={() => setPreviewUri(null)}>
              <Ionicons name="close" size={22} color="#fff" />
            </TouchableOpacity>
            {previewUri ? (
              <Image source={{ uri: previewUri }} style={styles.modalImg} resizeMode="contain" />
            ) : null}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  primaryBox: {
    width: 90, height: 90, borderRadius: 12,
    backgroundColor: '#fafafa', borderWidth: 1, borderColor: '#eee',
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden', alignSelf: 'center'
  },
  primaryImg: { width: '100%', height: '100%' },
  buttonRow: { flexDirection: 'row', gap: 8, marginTop: 10, alignSelf: 'stretch' },
  redBtn: {
    height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#E53935'
  },
  // แถวเดียว ใต้รูปหลัก
  extrasRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ทำให้เล็กลง (34px) เพื่อให้วางได้ 3 รูปในแถวเดียวกับช่องว่าง
  extraImg: {
    width: 34,
    height: 34,
    borderRadius: 6,
    overflow: 'hidden',
  },
  // Modal preview
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalContent: {
    width: '92%',
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalImg: {
    width: '100%',
    height: 360,
    backgroundColor: 'black',
  },
  modalClose: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 2,
    padding: 6,
  },
});
