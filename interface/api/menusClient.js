//api/menusClient.js
import axios from 'axios';
const BASE = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://10.0.2.2:5000/api';

export const http = axios.create({ baseURL: BASE, timeout: 15000 });

// แนบ token ถ้ามี
export function attachAuth(getToken) {
  http.interceptors.request.use(async config => {
    const token = await getToken?.();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });
}

export async function searchByIngredients({ ingredients, number = 24 }) {
  const { data } = await http.get('/menus/search', {
    params: { ingredients, number, sort: 'popularity' },
  });
  return data.results || [];
}

export async function getRecipeDetail(id) {
  const { data } = await http.get(`/menus/detail/${id}`);
  return data;
}
