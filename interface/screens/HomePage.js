// screens/HomePage.js
import React, { useState } from 'react';
import { Text } from 'react-native';
import { Appbar } from 'react-native-paper';
import Dashboard from '../components/Dashboard';
import FloatingAddButton from '../components/FloatingAddButton';
import AddListModal from '../components/AddListModal'; // 👈 import modal ที่สร้างใหม่
import { useAuth } from '../context/AuthContext';

export default function HomePage() {
    const [modalVisible, setModalVisible] = useState(false);
    const { logout } = useAuth();

    const renderHeader = ({ drawerOpen, setDrawerOpen }) => (
        <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
            <Appbar.Action icon="menu" color="white" onPress={() => setDrawerOpen(!drawerOpen)} />
            <Appbar.Content title="HomePage" titleStyle={{ color: 'white' }} />
            <Appbar.Action icon="dots-vertical" color="white" />
        </Appbar.Header>
    );

    const handleConfirm = (data) => {
        console.log('ข้อมูลที่ได้รับ:', data); //ต้องใช้
        // TODO: บันทึกข้อมูลลง state หรือฐานข้อมูล 
        
    };

    return (
        <>
            <Dashboard header={renderHeader}>
                <Text style={{ color: '#aaa', padding: 20 }}>ยังไม่มีรายการ</Text>
                <FloatingAddButton onPress={() => setModalVisible(true)} />
            </Dashboard>

            {/* Modal แสดงฟอร์ม */}
            <AddListModal
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
                onConfirm={handleConfirm}
            />
        </>
    );
}
