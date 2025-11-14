import React, { useState } from 'react';
import {
    View, Text, TextInput, Image, Pressable, Alert,
    ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, StyleSheet
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';

const PRIMARY = '#9D0707';
const BACKEND_URL = 'http://10.0.2.2:5000/api';

const schema = yup.object({
    email: yup.string().email('อีเมลไม่ถูกต้อง').required('กรุณากรอกอีเมล'),
    password: yup.string().required('กรุณากรอกรหัสผ่าน'),
});

function TextField({ label, icon, name, control, secure = false, keyboardType = 'default' }) {
    const [hidden, setHidden] = useState(secure);
    return (
        <Controller
            control={control}
            name={name}
            render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
                <View style={{ marginBottom: 16 }}>
                    <Text style={styles.label}>{label}</Text>
                    <View style={[styles.inputWrap, error && { borderColor: '#e57373' }]}>
                        <Ionicons name={icon} size={18} color="#9a9a9a" style={{ marginHorizontal: 10 }} />
                        <TextInput
                            style={styles.input}
                            value={value}
                            onChangeText={onChange}
                            onBlur={onBlur}
                            keyboardType={keyboardType}
                            autoCapitalize="none"
                            secureTextEntry={hidden}
                        />
                        {secure ? (
                            <Pressable onPress={() => setHidden(s => !s)} style={{ paddingHorizontal: 10 }}>
                                <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={18} color="#9a9a9a" />
                            </Pressable>
                        ) : null}
                    </View>
                    {!!error && <Text style={styles.error}>{error.message}</Text>}
                </View>
            )}
        />
    );
}

export default function Login({ navigation }) {
    const { login } = useAuth();
    const { control, handleSubmit, formState: { isSubmitting } } = useForm({
        resolver: yupResolver(schema),
        defaultValues: { email: '', password: '' }
    });

    const onSubmit = async ({ email, password }) => {
        try {
            await login(email, password); // Context จะเก็บ token แล้ว RootNavigator จะสลับไป AppStack ให้เอง
        } catch (e) {
            Alert.alert('Login failed', e.message);
        }
    };

    return (
        <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#fff' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
                <Image source={require('../assets/logo_fb.png')} style={styles.logo} />
                <Text style={styles.title}>LOGIN</Text>

                <View style={{ width: '100%', maxWidth: 360 }}>
                    {/* ภาพต้นฉบับเขียน Username แต่ backend ต้องใช้อีเมล → ใช้ Email เพื่อให้ใช้งานจริงได้ */}
                    <TextField label="Email" icon="mail-outline" name="email" control={control} keyboardType="email-address" />
                    <TextField label="Password" icon="lock-closed-outline" name="password" control={control} secure />

                    <Pressable style={{ alignSelf: 'flex-end', marginTop: 2 }}>
                        <Text style={{ color: PRIMARY, fontSize: 12 }}>forgot Password?</Text>
                    </Pressable>

                    <Pressable
                        onPress={handleSubmit(onSubmit)}
                        disabled={isSubmitting}
                        style={[styles.cta, isSubmitting && { opacity: .7 }]}
                    >
                        {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.ctaText}>login</Text>}
                    </Pressable>

                    <View style={{ alignItems: 'center', marginTop: 18 }}>
                        <Text style={{ color: '#666' }}>
                            Don’t have an account?{' '}
                            <Text style={{ color: PRIMARY, fontWeight: '700' }} onPress={() => navigation.replace('Register')}>
                                Sign up now
                            </Text>
                        </Text>
                    </View>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flexGrow: 1, paddingHorizontal: 24, paddingVertical: 28, alignItems: 'center' },
    logo: { width: 96, height: 96, resizeMode: 'contain', marginBottom: 8 },
    title: { fontSize: 22, fontWeight: '900', color: PRIMARY, marginBottom: 8, letterSpacing: .5 },
    label: { color: '#7a7a7a', marginBottom: 6, fontWeight: '600' },
    inputWrap: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e7e7e7',
        shadowColor: '#000', shadowOpacity: .06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2
    },
    input: { flex: 1, paddingVertical: 12, paddingRight: 10, fontSize: 16 },
    error: { marginTop: 6, color: '#d32f2f' },
    cta: {
        backgroundColor: PRIMARY, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 18,
        shadowColor: PRIMARY, shadowOpacity: .25, shadowRadius: 8, shadowOffset: { width: 0, height: 6 }, elevation: 3
    },
    ctaText: { color: '#fff', fontWeight: '800', fontSize: 16, letterSpacing: .3, textTransform: 'lowercase' }
});
