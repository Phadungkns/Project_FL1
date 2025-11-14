//component/AddUnitModal.js
import React, { useState, useEffect } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity, Alert } from 'react-native';

export default function AddUnitModal({ visible, onClose, onConfirm, editData, isEdit }) {
    const [name, setName] = useState('');

    useEffect(() => {
        if (visible && editData) {
            setName(editData.unit_name || '');
        }
    }, [visible, editData]);

    const handleConfirm = () => {
        if (name.trim() === '') {
            Alert.alert('แจ้งเตือน', 'กรุณากรอกชื่อหน่วย');
            return;
        }
        const payload = { unit_name: name };
        onConfirm(payload);
        resetState();
    };

    const resetState = () => {
        setName('');
        onClose();
    };

    return (
        <Modal visible={visible} transparent animationType="fade">
            <View style={{
                flex: 1,
                backgroundColor: 'rgba(0,0,0,0.5)',
                justifyContent: 'center',
                alignItems: 'center'
            }}>
                <View style={{
                    backgroundColor: 'white',
                    padding: 20,
                    width: '80%',
                    borderRadius: 10
                }}>
                    <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 10 }}>
                        {isEdit ? 'Edit Unit' : 'New Unit'}
                    </Text>

                    <TextInput
                        placeholder="ชื่อหน่วย"
                        value={name}
                        onChangeText={setName}
                        style={{
                            borderWidth: 1,
                            borderColor: '#ccc',
                            borderRadius: 5,
                            padding: 10,
                            marginBottom: 15
                        }}
                    />

                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                        <TouchableOpacity onPress={resetState} style={{ marginRight: 10 }}>
                            <Text style={{ color: 'red' }}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={handleConfirm}>
                            <Text style={{ color: 'green' }}>Save</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

