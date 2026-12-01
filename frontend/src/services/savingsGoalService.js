import api from './api.js';

export async function fetchSavingsGoals() {
  const response = await api.get('/savings-goals');
  return response.data;
}

export async function createSavingsGoal(payload) {
  const response = await api.post('/savings-goals', payload);
  return response.data;
}

export async function updateSavingsGoal(id, payload) {
  const response = await api.put(`/savings-goals/${id}`, payload);
  return response.data;
}

export async function contributeSavingsGoal(id, amount) {
  const response = await api.post(`/savings-goals/${id}/contribute`, {
    amount,
  });
  return response.data;
}

export async function deleteSavingsGoal(id) {
  const response = await api.delete(`/savings-goals/${id}`);
  return response.data;
}
