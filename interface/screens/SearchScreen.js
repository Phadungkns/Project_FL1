import React, { useState } from 'react';
import { View } from 'react-native';
import { Appbar } from 'react-native-paper';
import IngredientInput from '../components/IngredientInput';
import Dashboard from '../components/Dashboard';
import { useAuth } from '../context/AuthContext';
import { searchByIngredients, getRecipeDetail } from '../api/menusClient';

export default function SearchScreen({ navigation }) {
  const [ingredients, setIngredients] = useState([]);  // ['ไก่','คะน้า']
  const { logout } = useAuth();

  const goSearch = () => {
    const q = ingredients.join(',');
    if (!q) return;
    navigation.navigate('Results', { ingredients: q });
  };

  const renderHeader = ({ drawerOpen, setDrawerOpen }) => (
    <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
      <Appbar.Action icon="menu" color="white" onPress={() => setDrawerOpen(!drawerOpen)} />
      <Appbar.Content title="Fridge Lab" titleStyle={{ color: 'white' }} />
    </Appbar.Header>
  );

  return (
    <Dashboard header={renderHeader}>
      <View style={{ padding: 16, gap: 16 }}>ะ
        <IngredientInput
          value={ingredients}
          onChange={setIngredients}
          onSearch={goSearch}
        />
      </View>
    </Dashboard>
  );
}
