//App.js
import React from 'react';
import { Provider as PaperProvider } from 'react-native-paper';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import AuthProvider, { useAuth } from './context/AuthContext';

import ShoppingList from './screens/ShoppingList';
//import HomePage from './screens/HomePage';
import ShoppingHistory from './screens/ShoppingHistory';
import Products from './screens/Products';
import RecommendedMenu from './screens/RecommendedMenu';
import StatisTics from './screens/StatisTics';
import Category from './screens/Category';
import Units from './screens/Units';
import Storages from './screens/Storages';
import ShoppingListDetail from './screens/ShoppingListDetail';
import ProductUpsertScreen from './screens/ProductUpsertScreen';
import SearchScreen from './screens/SearchScreen';
import ResultsScreen from './screens/ResultsScreen';
import RecipeDetailScreen from './screens/RecipeDetailScreen';
import ConsumptionHistory from './screens/ConsumptionHistory';
import Notifications from './screens/Notifications';
import Trash from './screens/Trash';

import Login from './screens/Login';         // (ไฟล์ที่คุณวางไว้)
import Register from './screens/Register';   // (ไฟล์ที่คุณวางไว้)

//import { createDrawerNavigator } from '@react-navigation/drawer'; หากต้องการใช้ Drawer Navigator

//const Drawer = createDrawerNavigator(); หากต้องการใช้ Drawer Navigator

const Stack = createNativeStackNavigator();

function AppStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}
    initialRouteName="Products"    // << เพิ่มบรรทัดน
    >
      {/*<Stack.Screen name="HomePage" component={HomePage} />*/}
      <Stack.Screen name="ShoppingList" component={ShoppingList} />
      <Stack.Screen name="ShoppingHistory" component={ShoppingHistory} />
      <Stack.Screen name="Products" component={Products} />
      <Stack.Screen name="RecommendedMenu" component={RecommendedMenu} />
      <Stack.Screen name="Search" component={SearchScreen} />
      <Stack.Screen name="Results" component={ResultsScreen} />
      <Stack.Screen name="RecipeDetail" component={RecipeDetailScreen} />
      <Stack.Screen name="StatisTics" component={StatisTics} />
      <Stack.Screen name="Category" component={Category} />
      <Stack.Screen name="Units" component={Units} />
      <Stack.Screen name="Storages" component={Storages} />
      <Stack.Screen name="ShoppingListDetail" component={ShoppingListDetail} />
      <Stack.Screen name="ProductUpsert" component={ProductUpsertScreen} />
      <Stack.Screen name="ConsumptionHistory" component={ConsumptionHistory} />
      <Stack.Screen name="Notifications" component={Notifications} />
      <Stack.Screen name="Trash" component={Trash} />
    </Stack.Navigator>
  );
}

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={Login} />
      <Stack.Screen name="Register" component={Register} />
    </Stack.Navigator>
  );
}

// เลือก stack ตาม token
function RootNavigator() {
  const { ready, token } = useAuth();
  if (!ready) return null; // จะทำ Splash ก็ได้
  return token ? <AppStack /> : <AuthStack />;
}

export default function App() {
  return (
    <PaperProvider>
      <AuthProvider>
        <NavigationContainer>
          <RootNavigator />
        </NavigationContainer>
      </AuthProvider>
    </PaperProvider>
  );
}




