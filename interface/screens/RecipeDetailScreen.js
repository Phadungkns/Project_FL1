import React, { useEffect, useState } from 'react';
import { View, Image, ScrollView } from 'react-native';
import { Appbar, ActivityIndicator, Text, List, Divider } from 'react-native-paper';
import Dashboard from '../components/Dashboard';
//import { getRecipeDetail } from '../api/spoonacular';
import { useAuth } from '../context/AuthContext';
import { searchByIngredients, getRecipeDetail } from '../api/menusClient';

export default function RecipeDetailScreen({ route, navigation }) {
    const { id, title } = route.params || {};
    const { logout } = useAuth();
    const [loading, setLoading] = useState(true);
    const [recipe, setRecipe] = useState(null);

    useEffect(() => {
        (async () => {
            try {
                setLoading(true);
                const data = await getRecipeDetail(id);
                setRecipe(data);
            } catch (e) {
                console.log('detail error:', e?.response?.data || e.message);
            } finally {
                setLoading(false);
            }
        })();
    }, [id]);

    const renderHeader = ({ drawerOpen, setDrawerOpen }) => (
        <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
            <Appbar.Action icon="arrow-left" color="white" onPress={() => navigation.goBack()} />
            <Appbar.Content title={title || 'รายละเอียดเมนู'} titleStyle={{ color: 'white' }} />
            <Appbar.Action icon="logout" color="white" onPress={logout} />
        </Appbar.Header>
    );

    return (
        <Dashboard header={renderHeader}>
            {loading || !recipe ? (
                <View style={{ padding: 24 }}><ActivityIndicator /></View>
            ) : (
                <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
                    <Image source={{ uri: recipe.image }} style={{ width: '100%', height: 220, borderRadius: 16 }} />
                    <Text variant="titleLarge" style={{ fontWeight: '800' }}>{recipe.title}</Text>
                    <Text>เวลาเตรียม ~ {recipe.readyInMinutes} นาที • {recipe.servings} เสิร์ฟ</Text>

                    <Divider />
                    <Text variant="titleMedium" style={{ fontWeight: '700' }}>วัตถุดิบ</Text>
                    <View style={{ backgroundColor: '#fff', borderRadius: 12, paddingVertical: 4 }}>
                        {(recipe.extendedIngredients || []).map((ing, i) => (
                            <List.Item
                                key={`${ing?.id ?? ing?.name ?? i}-${i}`}
                                title={ing?.original || ''}
                            />
                        ))}
                    </View>

                    <Divider />

                    <Text variant="titleMedium" style={{ fontWeight: '700' }}>วิธีทำ</Text>

                    <View style={{ backgroundColor: '#fff', borderRadius: 12, paddingVertical: 4 }}>
                        {!Array.isArray(recipe.steps) || recipe.steps.length === 0 ? (
                            <List.Item title="ไม่มีขั้นตอนแบบวิเคราะห์จาก API" />
                        ) : (
                            recipe.steps.map((s, idx) => (
                                <List.Item
                                    key={idx}
                                    title={String(s)}   // กันกรณี s ไม่ใช่ string
                                />
                            ))
                        )}
                    </View>
                </ScrollView>
            )}
        </Dashboard>
    );
}
