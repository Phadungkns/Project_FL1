//component/AddCategoryModal.js
import React, { useState } from 'react';
import ColorPicker from 'react-native-wheel-color-picker';
import { addCategory_style } from '../style/addCategory_style';
import { Modal, View, Text, TextInput, TouchableOpacity, } from 'react-native';
import { Alert } from 'react-native';

export default function AddCategoryModal({ visible, onClose, onConfirm, editData, isEdit }) {
    const [name, setName] = useState('');
    const [color, setColor] = useState('#8F00FF');
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [tempColor, setTempColor] = useState(color);

    // ดึงค่าจาก editData เมื่อ modal เปิด
    React.useEffect(() => {
        if (visible && editData) {
            setName(editData.category_name || '');  // <- เปลี่ยนจาก editData.name
            setColor(editData.category_color || '#8F00FF'); // <- เปลี่ยนจาก editData.color
            setTempColor(editData.category_color || '#8F00FF');
        }
    }, [visible, editData]);

    const handleConfirm = () => {
        if (name.trim() === '') {
            Alert.alert('แจ้งเตือน', 'กรุณากรอกชื่อหมวดหมู่ก่อนบันทึก');
            return;
        }
        
        // ตรวจสอบชื่อซ้ำ
        {/*const duplicate = categories.some(
            (item) => item.category_name.toLowerCase() === name.trim().toLowerCase() && (!isEdit || item._id !== editData._id)
        );

        if (duplicate) {
            Alert.alert('แจ้งเตือน', 'ชื่อหมวดหมู่นี้มีอยู่แล้ว');
            return;
        }*/}

        // ส่งตรงกับชื่อ field DB
        onConfirm({
            category_name: name,
            category_color: color,
        });

        resetState();
    };


    {/* อาจใช้กับ DB ในอนาคต*/ }
    const handleCancel = () => {
        resetState();
    };
    {/* อาจใช้กับ DB ในอนาคต*/ }

    const resetState = () => {
        setName('');
        setColor('#8F00FF');
        setTempColor('#8F00FF');
        setShowColorPicker(false);
        onClose();
    };

    {/* อาจใช้กับ DB ในอนาคต*/ }
    const openColorPicker = () => {
        setTempColor(color); // ตั้งค่า tempColor จากค่าเดิม
        setShowColorPicker(true);
    };

    const confirmColor = () => {
        setColor(tempColor);
        setShowColorPicker(false);
    };

    const cancelColor = () => {
        setShowColorPicker(false);
    };
    {/* อาจใช้กับ DB ในอนาคต*/ }
    return (
        <>
            {/* Modal ฟอร์มหลัก */}
            <Modal visible={visible} transparent animationType="fade">
                <View style={addCategory_style.overlay}>
                    <View style={addCategory_style.modal}>
                        <Text style={addCategory_style.title}>
                            {isEdit ? 'Edit Category' : 'New Category'}
                        </Text>

                        <Text style={addCategory_style.label}>Name</Text>
                        <TextInput
                            placeholder="ชื่อหมวดหมู่"
                            value={name}
                            onChangeText={setName}
                            style={addCategory_style.input}
                        />

                        <Text style={addCategory_style.label}>Color</Text>
                        <TouchableOpacity
                            style={[addCategory_style.colorPreview, { backgroundColor: color }]}
                            onPress={openColorPicker} //ใช้ฟังก์ชันแทน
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

            {/* Modal Popup สำหรับเลือกสี */}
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
                            <TouchableOpacity
                                style={addCategory_style.cancelBtn}
                                onPress={cancelColor}  //ใช้ฟังก์ชันแทน
                            >
                                <Text style={addCategory_style.btnText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={addCategory_style.confirmBtn}
                                onPress={confirmColor} //ใช้ฟังก์ชันแทน
                            >
                                <Text style={addCategory_style.btnText}>OK</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </>
    );
}

