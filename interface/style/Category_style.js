import { StyleSheet } from "react-native"; 

export const Category_style = StyleSheet.create({
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    marginBottom: 12,
    borderRadius: 12,       // ถ้าต้องการเต็มขอบจริง ๆ ใช้ 0
    width: '100%',
    alignSelf: 'stretch',

    // เงาบาง ๆ (Android/iOS)
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  categoryCircle: {
    width: 20, height: 20, borderRadius: 10, marginRight: 12,
  },
  categoryText: {
    color: '#000', fontWeight: '600', fontSize: 16,
  },
  // Storage
  detailText: {
    marginTop: 2,
    fontSize: 12,
    color: '#6B7280', // เทา
  },
  detailPlaceholder: {
    marginTop: 2,
    fontSize: 12,
    color: '#9CA3AF', // เทาอ่อน สำหรับไม่มีรายละเอียด
  },
});


