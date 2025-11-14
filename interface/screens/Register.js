import React, { useState } from 'react';
import {
  View, Text, TextInput, Image, Pressable, Alert,
  ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, StyleSheet
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { Ionicons } from '@expo/vector-icons';

const PRIMARY = '#9D0707';
const BACKEND_URL = 'http://10.0.2.2:5000/api';

//  เหลือเฉพาะ username, email, password, confirm
const schema = yup.object({
  username: yup.string().trim().min(3, 'username สั้นเกินไป').required('กรุณากรอก username'),
  email: yup.string().email('อีเมลไม่ถูกต้อง').required('กรุณากรอกอีเมล'),
  password: yup.string().min(6, 'อย่างน้อย 6 ตัวอักษร').required('กรุณากรอกรหัสผ่าน'),
  confirm: yup.string().oneOf([yup.ref('password')], 'รหัสผ่านไม่ตรงกัน').required('กรุณายืนยันรหัสผ่าน'),
});

function TextField({ label, icon, name, control, secure=false, keyboardType='default', autoCapitalize='none' }) {
  const [hidden, setHidden] = useState(secure);
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
        <View style={{ marginBottom: 14 }}>
          <Text style={styles.label}>{label}</Text>
          <View style={[styles.inputWrap, error && { borderColor: '#e57373' }]}>
            <Ionicons name={icon} size={18} color="#9a9a9a" style={{ marginHorizontal: 10 }} />
            <TextInput
              style={styles.input}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              autoCapitalize={autoCapitalize}
              keyboardType={keyboardType}
              secureTextEntry={hidden}
            />
            {secure ? (
              <Pressable onPress={() => setHidden(h => !h)} style={{ paddingHorizontal: 10 }}>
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

export default function Register({ navigation }) {
  const { control, handleSubmit, formState:{ isSubmitting } } = useForm({
    resolver: yupResolver(schema),
    defaultValues: { username:'', email:'', password:'', confirm:'' }
  });

  const onSubmit = async (v) => {
    try {
      const res = await fetch(`${BACKEND_URL}/users/register`, {
        method:'POST',
        headers:{ 'Content-Type': 'application/json' },
        body: JSON.stringify({
          //  แมปให้ตรงโมเดล
          user_name: v.username,
          user_email: v.email,
          user_password: v.password
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'สมัครสมาชิกไม่สำเร็จ');

      Alert.alert('สำเร็จ', 'สมัครสมาชิกเรียบร้อย! กรุณาเข้าสู่ระบบ', [
        { text:'OK', onPress: () => navigation.replace('Login') }
      ]);
    } catch (e) {
      Alert.alert('Register failed', e.message);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex:1, backgroundColor:'#fff' }} behavior={Platform.OS==='ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Image source={require('../assets/logo_fb.png')} style={styles.logo} />
        <Text style={styles.title}>Sign up</Text>

        <View style={{ width:'100%', maxWidth:360 }}>
          {/*  ย้าย Username ขึ้นบนสุด */}
          <TextField label="Username"  icon="person-outline"        name="username"  control={control} />
          <TextField label="Email"     icon="mail-outline"          name="email"     control={control} keyboardType="email-address" />
          <TextField label="Password"  icon="lock-closed-outline"   name="password"  control={control} secure />
          <TextField label="Confirm Password" icon="lock-open-outline" name="confirm" control={control} secure />

          <Pressable
            onPress={handleSubmit(onSubmit)}
            disabled={isSubmitting}
            style={[styles.cta, isSubmitting && { opacity:.7 }]}
          >
            {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.ctaText}>Sign up</Text>}
          </Pressable>

          <View style={{ alignItems:'center', marginTop: 16 }}>
            <Text style={{ color:'#777' }}>
              Have an account already?{' '}
              <Text style={{ color: PRIMARY, fontWeight:'700' }} onPress={() => navigation.replace('Login')}>
                Log in
              </Text>
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow:1, paddingHorizontal:24, paddingVertical:28, alignItems:'center' },
  logo: { width: 96, height: 96, resizeMode:'contain', marginBottom: 8 },
  title: { fontSize: 22, fontWeight:'900', color: PRIMARY, marginBottom: 10 },
  label: { color:'#7a7a7a', marginBottom:6, fontWeight:'600' },
  inputWrap: {
    flexDirection:'row', alignItems:'center',
    backgroundColor:'#fff', borderRadius:14, borderWidth:1, borderColor:'#e7e7e7',
    shadowColor:'#000', shadowOpacity:.06, shadowRadius:6, shadowOffset:{ width:0, height:2 }, elevation:2
  },
  input: { flex:1, paddingVertical:12, paddingRight:10, fontSize:16 },
  error: { marginTop:6, color:'#d32f2f' },
  cta: {
    backgroundColor: PRIMARY, borderRadius: 12, paddingVertical: 14, alignItems:'center', marginTop: 10,
    shadowColor: PRIMARY, shadowOpacity:.25, shadowRadius:8, shadowOffset:{ width:0, height:6 }, elevation:3
  },
  ctaText: { color:'#fff', fontWeight:'800', fontSize:16, letterSpacing:.3 }
});
