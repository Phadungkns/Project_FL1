import { StyleSheet } from "react-native";

export const dashboard_style = StyleSheet.create({
  container: { flex: 1 },

  drawer: {
    position: 'absolute',
    top: 105,
    left: 0,
    width: '60%',
    height: '100%',
    backgroundColor: '#fff',
    elevation: 5,
    zIndex: 10,
    fontWeight: 'bold',
  },

  mainContent: {
    flex: 1,
    // สำคัญ: ให้ลูกยืดเต็มความกว้าง
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    // ถ้าอยากให้มีระยะขอบรวมทั้งแอป ให้ใส่ padding ที่นี่
    // paddingHorizontal: 16,
    // paddingTop: 8,
  },
});