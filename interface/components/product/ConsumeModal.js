import React, { useMemo, useState } from 'react';
import { Modal, View, Text, Pressable, TextInput } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';

export default function ConsumeModal({
  visible,
  onClose,
  onConfirm,                 // (qty, note, usedAt) => Promise<void>
  unitLabel = '',
  totalQty = 0,              // ปริมาณทั้งหมด ณ ตอนนี้ (หรือ qty_remaining ก็ได้)
  remainingQty = 0,          // qty_remaining ปัจจุบัน
}) {
  const [consumeQty, setConsumeQty] = useState(1);
  const [note, setNote] = useState('');
  const [usedAt, setUsedAt] = useState(new Date());
  const [showDate, setShowDate] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const remainAfter = useMemo(() => {
    const r = Number(remainingQty) - Number(consumeQty || 0);
    return r < 0 ? 0 : r;
  }, [remainingQty, consumeQty]);

  const minus = () => setConsumeQty(q => Math.max(0, Number(q || 0) - 1));
  const plus  = () => setConsumeQty(q => Math.min(Number(remainingQty), Number(q || 0) + 1));

  const confirm = async () => {
    const q = Number(consumeQty);
    if (!q || q <= 0) return;
    if (q > Number(remainingQty)) return;
    try {
      setSubmitting(true);
      await onConfirm(q, note.trim(), usedAt);
      setNote('');
      setConsumeQty(1);
      onClose?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={S.backdrop} onPress={onClose}>
        <Pressable style={S.sheet} onPress={() => {}}>
          <Text style={S.title}>consume</Text>

          {/* วันที่บริโภค */}
          <Text style={S.label}>วันที่บริโภค</Text>
          <Pressable onPress={() => setShowDate(true)}>
            <TextInput
              editable={false}
              style={S.input}
              value={usedAt ? new Date(usedAt).toLocaleDateString('th-TH', { day:'2-digit', month:'long', year:'numeric' }) : ''}
              placeholder="เลือกวันที่"
            />
          </Pressable>
          {showDate && (
            <DateTimePicker
              value={usedAt || new Date()}
              mode="date"
              display="default"
              onChange={(_, d) => { setShowDate(false); if (d) setUsedAt(d); }}
            />
          )}

          {/* ปริมาณที่มีอยู่ */}
          <Text style={[S.label, { marginTop: 8 }]}>ปริมาณที่มีอยู่</Text>
          <Text style={S.dimText}>{remainingQty} {unitLabel}</Text>

          {/* ปริมาณคงเหลือ (คำนวณอัตโนมัติ) */}
          <Text style={[S.label, { marginTop: 8 }]}>ปริมาณคงเหลือ (หลังตัด)</Text>
          <Text style={S.dimText}>{remainAfter} {unitLabel}</Text>

          {/* ปริมาณที่บริโภค */}
          <Text style={[S.label, { marginTop: 8 }]}>ปริมาณที่บริโภค</Text>
          <View style={S.qtyRow}>
            <Pressable onPress={minus} style={S.pmBtn}><Text style={S.pmText}>−</Text></Pressable>
            <TextInput
              value={String(consumeQty ?? '')}
              onChangeText={(t) => setConsumeQty(t.replace(',', '.'))}
              keyboardType="decimal-pad"
              style={[S.input, { flex: 1, textAlign: 'center' }]}
            />
            <Pressable onPress={plus} style={S.pmBtn}><Text style={S.pmText}>＋</Text></Pressable>
          </View>
          <Text style={{ marginTop: 4, fontSize: 12, color: '#666' }}>หน่วย: {unitLabel || '-'}</Text>

          {/* note */}
          <Text style={[S.label, { marginTop: 10 }]}>บันทึก</Text>
          <TextInput
            style={[S.input, { height: 80 }]}
            placeholder="เช่น กำลังทำสลัด ใช้ไป 0.5 กก."
            multiline
            value={note}
            onChangeText={setNote}
          />

          {/* actions */}
          <View style={S.actions}>
            <Pressable onPress={onClose} style={[S.btn, { backgroundColor: '#eee' }]} disabled={submitting}>
              <Text style={[S.btnText, { color: '#d32f2f' }]}>cancel</Text>
            </Pressable>
            <Pressable onPress={confirm} style={[S.btn, { backgroundColor: '#d32f2f' }]} disabled={submitting}>
              <Text style={[S.btnText, { color: 'white' }]}>consume</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const S = {
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  sheet:    { width: '100%', maxWidth: 420, backgroundColor: 'white', borderRadius: 16, padding: 16 },
  title:    { fontSize: 18, fontWeight: '800', marginBottom: 6, color: '#222' },
  label:    { fontSize: 13, color: '#333', marginTop: 2 },
  dimText:  { fontSize: 14, color: '#111', fontWeight: '700', marginTop: 4 },
  input:    { borderWidth: 1, borderColor: '#ddd', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#fff', fontSize: 16, marginTop: 4 },
  qtyRow:   { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  pmBtn:    { width: 40, height: 40, borderRadius: 10, backgroundColor: '#f0f0f0', alignItems: 'center', justifyContent: 'center' },
  pmText:   { fontSize: 20, fontWeight: '800' },
  actions:  { marginTop: 14, flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  btn:      { minWidth: 110, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnText:  { fontSize: 15, fontWeight: '800' },
};
