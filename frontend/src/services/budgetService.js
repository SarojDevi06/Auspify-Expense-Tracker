import api from './api.js';

export async function fetchBudgets(month) {
  const params = month ? { month } : {};
  const response = await api.get('/budgets', { params });
  return response.data;
}

export async function saveBudget(payload) {
  const response = await api.put('/budgets', payload);
  return response.data;
}

export async function deleteBudget(id) {
  const response = await api.delete(`/budgets/${id}`);
  return response.data;
}
