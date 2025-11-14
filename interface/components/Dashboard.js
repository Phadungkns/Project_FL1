// components/DashboardLayout.js
import React, { useState } from 'react';
import { View } from 'react-native';
import { Drawer, FAB } from 'react-native-paper';
import { dashboard_style } from '../style/dashboardst';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';

export default function Dashboard({ header, children, onFabPress }) {
    const [drawerOpen, setDrawerOpen] = useState(false);
    const navigation = useNavigation();
    const { user, logout } = useAuth();  //  ได้ user และฟังก์ชัน logout
    const displayName =
        user?.user_name
        || (user?.user_email ? user.user_email.split('@')[0] : null)
        || 'guest';

    return (
        <View style={dashboard_style.container}>
            {/* รับ header จาก props */}
            {header({ drawerOpen, setDrawerOpen })}

            {/* Drawer Menu */}
            {drawerOpen && (
                <View style={dashboard_style.drawer}>
                    <Drawer.Section title={`account : ${displayName}`}>
                        {/*<Drawer.Item
                            label="หน้าหลัก"
                            icon="home"
                            onPress={() => {
                                setDrawerOpen(false);
                                navigation.navigate('HomePage');
                            }}
                        />*/}
                        <Drawer.Item
                            label="Shopping list"
                            icon="format-list-bulleted"
                            onPress={() => {
                                setDrawerOpen(false);
                                navigation.navigate('ShoppingList');
                            }}
                        />
                        <Drawer.Item
                            label="Products"
                            icon="note"
                            onPress={() => {
                                setDrawerOpen(false);
                                navigation.navigate('Products');
                            }}
                        />
                        <Drawer.Item
                            label="การบริโภค"
                            icon="history"               // หรือ "clipboard-text-clock-outline"
                            onPress={() => {
                                setDrawerOpen(false);
                                navigation.navigate('ConsumptionHistory');
                            }}
                        />
                        <Drawer.Item
                            label="ถังขยะ"
                            icon="trash-can-outline"
                            onPress={() => {
                                setDrawerOpen(false);
                                navigation.navigate('Trash');
                            }}
                        />
                        <Drawer.Item
                            label="แนะนำเมนู"
                            icon="silverware-fork-knife"
                            onPress={() => {
                                setDrawerOpen(false);
                                navigation.navigate('Search');   // ← ไปหน้าแรกของระบบแนะนำเมนู
                            }}
                        />
                        <Drawer.Item
                            label="สถิติการบริโภค"
                            icon="chart-bar"
                            onPress={() => {
                                setDrawerOpen(false);
                                navigation.navigate('StatisTics');
                            }}
                        />
                        <Drawer.Item
                            label="หมวดหมู่"
                            icon="shape"
                            onPress={() => {
                                setDrawerOpen(false);
                                navigation.navigate('Category');
                            }}
                        />
                        <Drawer.Item
                            label="หน่วยปริมาณ"
                            icon="ruler"
                            onPress={() => {
                                setDrawerOpen(false);
                                navigation.navigate('Units');
                            }}
                        />
                        <Drawer.Item
                            label="ที่เก็บ"
                            icon="archive"
                            onPress={() => {
                                setDrawerOpen(false);
                                navigation.navigate('Storages');
                            }}
                        />
                        <Drawer.Item
                            label="ออกจากระบบ"
                            icon="logout"
                            onPress={async () => {
                                setDrawerOpen(false);
                                await logout();            // ลบ token + user ใน Context/AsyncStorage
                                // ถ้าใช้ RootNavigator อยู่แล้ว จะเด้งไป AuthStack ให้อัตโนมัติ
                            }}
                        />
                    </Drawer.Section>
                </View>
            )}

            {/* Main Content */}
            <View
                style={[
                    dashboard_style.mainContent,
                    { backgroundColor: drawerOpen ? 'rgba(0,0,0,0.3)' : 'transparent' }
                ]}
                onTouchStart={() => {
                    if (drawerOpen) setDrawerOpen(false);
                }}
            >
                {children}
            </View>

            {/* FAB 
            <FAB
                style={dashboard_style.fab}
                icon="plus"
                onPress={onFabPress}
                color="white"
            /> */}
        </View>
    );
}
