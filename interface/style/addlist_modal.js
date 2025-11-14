//addlist_modal.js
import { StyleSheet } from "react-native";
import { Platform } from 'react-native';

export const addList_Style = StyleSheet.create({

    modalBackground: {
        flex: 1,
        backgroundColor: '#000000aa',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContainer: {
        width: '85%',
        backgroundColor: 'white',
        borderRadius: 10,
        padding: 20,
    },
    title: {
        fontSize: 18,
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: 15,
    },
    label: {
        fontWeight: 'bold',
        marginTop: 10,
    },
    input: {
        borderWidth: 1,
        borderColor: '#ccc',
        borderRadius: 10,
        paddingHorizontal: 10,
        marginTop: 5,
    },
    buttonRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 20,
    },
    cancelButton: {
        backgroundColor: '#999',
        padding: 10,
        borderRadius: 8,
        width: '45%',
        alignItems: 'center',
    },
    confirmButton: {
        backgroundColor: '#9D0707',
        padding: 10,
        borderRadius: 8,
        width: '45%',
        alignItems: 'center',
    },
    buttonText: {
        color: 'white',
        fontWeight: 'bold',
    },
    
    //หน้า AddItemModal
    pickerContainer: {
        borderWidth: 1,
        borderColor: '#ccc',
        borderRadius: 10,
        marginTop: 5,
        height: Platform.OS === 'android' ? 56 : 200, // Android ต้อง fix, iOS auto scroll
        overflow: 'hidden',
        justifyContent: 'center',
    },

    //หน้า AddItemModal Function +- Quantity
    qtyContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 5,
    },
    qtyButton: {
        backgroundColor: '#9D0707',
        paddingHorizontal: 15,
        paddingVertical: 8,
        borderRadius: 8,
    },
    qtyButtonText: {
        color: 'white',
        fontSize: 18,
        fontWeight: 'bold',
    },
    qtyText: {
        marginHorizontal: 20,
        fontSize: 18,
        minWidth: 30,
        textAlign: 'center',
    },




})