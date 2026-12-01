import api from './api.js';

export async function registerUser(payload) {
  const response = await api.post('/auth/register', payload);
  return response.data;
}

export async function loginUser(payload) {
  const response = await api.post('/auth/login', payload);
  return response.data;
}

export async function logoutUser() {
  const response = await api.post('/auth/logout');
  return response.data;
}

export async function getCurrentUser() {
  const response = await api.get('/auth/me');
  return response.data;
}

export async function updateUserProfile(payload) {
  const response = await api.put('/auth/profile', payload);
  return response.data;
}

export async function updateUserPassword(payload) {
  const response = await api.put('/auth/password', payload);
  return response.data;
}
