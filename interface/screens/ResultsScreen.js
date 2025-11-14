import React, { useEffect, useState, useCallback } from 'react';
import { View, FlatList, RefreshControl } from 'react-native';
import { Appbar, ActivityIndicator } from 'react-native-paper';
import Dashboard from '../components/Dashboard';
import RecipeCard from '../components/RecipeCard';
import EmptyState from '../components/EmptyState';
//import { searchByIngredients } from '../api/spoonacular';
import { useAuth } from '../context/AuthContext';
import { searchByIngredients } from '../api/menusClient';


export default function ResultsScreen({ route, navigation }) {
  const { ingredients } = route.params || {};
  const { logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [list, setList] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchIt = useCallback(async () => {
    setLoading(true);
    try {
      const data = await searchByIngredients({ ingredients });
      setList(data);
    } catch (e) {
      console.log('search error:', e?.response?.data || e.message);
      setList([]);
    } finally {
      setLoading(false);
    }
  }, [ingredients]);

  useEffect(() => { fetchIt(); }, [fetchIt]);

  const renderHeader = ({ drawerOpen, setDrawerOpen }) => (
    <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
      <Appbar.Action icon="arrow-left" color="white" onPress={() => navigation.goBack()} />
      <Appbar.Content title={`วัตถุดิบ: ${ingredients.split(',').join(', ')}`} titleStyle={{ color: 'white' }} />
    </Appbar.Header>
  );

  return (
    <Dashboard header={renderHeader}>
      {loading ? (
        <View style={{ padding: 24 }}><ActivityIndicator /></View>
      ) : list.length === 0 ? (
        <EmptyState text="ไม่พบเมนูที่ตรงกับวัตถุดิบ" />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(it) => String(it.id)}
          contentContainerStyle={{ padding: 12, gap: 12 }}
          numColumns={2}
          columnWrapperStyle={{ justifyContent: 'space-between' }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchIt().finally(()=>setRefreshing(false)); }} />
          }
          renderItem={({ item }) => (
            <RecipeCard
              item={item}
              onPress={() => navigation.navigate('RecipeDetail', { id: item.id, title: item.title })}
            />
          )}
        />
      )}
    </Dashboard>
  );
}
