//components/AddStorageModel.js
import React, { useState, useEffect } from 'react';
import ColorPicker from 'react-native-wheel-color-picker';
import { addCategory_style } from '../style/addCategory_style';
import { Modal, View, Text, TextInput, TouchableOpacity, Alert } from 'react-native';

export default function AddStoragesModal({ visible, onClose, onConfirm, editData, isEdit, existingStorages = [] }) {
    const [name, setName] = useState('');
    const [color, setColor] = useState('#8F00FF');
    const [detail, setDetail] = useState('');
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [tempColor, setTempColor] = useState(color);

    useEffect(() => {
        if (visible && editData) {
            setName(editData.storage_name || '');
            setColor(editData.storage_color || '#8F00FF');
            setTempColor(editData.storage_color || '#8F00FF');
            setDetail(editData.storage_detail || '');
        } else if (visible) {
            setName('');
            setColor('#8F00FF');
            setTempColor('#8F00FF');
            setDetail('');
        }
    }, [visible, editData]);

    const handleConfirm = () => {
        if (name.trim() === '') {
            Alert.alert('แจ้งเตือน', 'กรุณากรอกชื่อ Storage ก่อนบันทึก');
            return;
        }

        const duplicate = existingStorages.some(
            (item) => item.storage_name.toLowerCase() === name.trim().toLowerCase() && (!isEdit || item._id !== editData?._id)
        );

        if (duplicate) {
            Alert.alert('แจ้งเตือน', 'ชื่อ Storage นี้มีอยู่แล้ว');
            return;
        }

        onConfirm({
            storage_name: name,
            storage_color: color,
            storage_detail: detail,       // << ส่งไป backend
        });

        resetState();
    };

    const resetState = () => {
        setName('');
        setColor('#8F00FF');
        setTempColor('#8F00FF');
        setDetail('');
        setShowColorPicker(false);
        onClose();
    };

    const openColorPicker = () => {
        setTempColor(color);
        setShowColorPicker(true);
    };

    const confirmColor = () => {
        setColor(tempColor);
        setShowColorPicker(false);
    };

    const cancelColor = () => {
        setShowColorPicker(false);
    };

    return (
        <>
            <Modal visible={visible} transparent animationType="fade">
                <View style={addCategory_style.overlay}>
                    <View style={addCategory_style.modal}>
                        <Text style={addCategory_style.title}>{isEdit ? 'Edit Storage' : 'New Storage'}</Text>

                        <Text style={addCategory_style.label}>Name</Text>
                        <TextInput
                            placeholder="ชื่อ Storage"
                            value={name}
                            onChangeText={setName}
                            style={addCategory_style.input}
                        />

                        <Text style={addCategory_style.label}>Color</Text>
                        <TouchableOpacity
                            style={[addCategory_style.colorPreview, { backgroundColor: color }]}
                            onPress={openColorPicker}
                        />

                        <Text style={addCategory_style.label}>Detail (optional)</Text>
                        <TextInput
                            placeholder="รายละเอียดที่เก็บ / ชั้น / ตู้ / บันทึกอื่น ๆ"
                            value={detail}
                            onChangeText={setDetail}
                            style={[addCategory_style.input, { height: 90, textAlignVertical: 'top' }]}
                            multiline
                            numberOfLines={4}
                        />
                        <View style={addCategory_style.buttonRow}>
                            <TouchableOpacity style={addCategory_style.cancelBtn} onPress={resetState}>
                                <Text style={addCategory_style.btnText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={addCategory_style.confirmBtn} onPress={handleConfirm}>
                                <Text style={addCategory_style.btnText}>Save</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            <Modal visible={showColorPicker} transparent animationType="fade">
                <View style={addCategory_style.colorPickerOverlay}>
                    <View style={addCategory_style.colorPickerModal}>
                        <Text style={addCategory_style.colorPickerTitle}>Select Color</Text>
                        <ColorPicker
                            color={tempColor}
                            onColorChange={setTempColor}
                            thumbSize={30}
                            sliderSize={20}
                            noSnap={true}
                            row={false}
                            style={{ flex: 1 }}
                        />
                        <View style={addCategory_style.buttonRow}>
                            <TouchableOpacity style={addCategory_style.cancelBtn} onPress={cancelColor}>
                                <Text style={addCategory_style.btnText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={addCategory_style.confirmBtn} onPress={confirmColor}>
                                <Text style={addCategory_style.btnText}>OK</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </>
    );
}
