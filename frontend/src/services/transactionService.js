import api from './api.js';

export async function fetchTransactions(params = {}) {
  const cleanParams = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'all') {
      cleanParams[key] = value;
    }
  });
  const response = await api.get('/transactions', { params: cleanParams });
  return response.data;
}

export async function fetchTransactionById(id) {
  const response = await api.get(`/transactions/${id}`);
  return response.data;
}

export async function createTransaction(payload) {
  const response = await api.post('/transactions', payload);
  return response.data;
}

export async function updateTransaction(id, payload) {
  const response = await api.put(`/transactions/${id}`, payload);
  return response.data;
}

export async function deleteTransaction(id) {
  const response = await api.delete(`/transactions/${id}`);
  return response.data;
}

export async function uploadReceiptPhoto(imageData) {
  const response = await api.post('/transactions/receipt', { imageData });
  return response.data;
}

export async function fetchDashboardSummary() {
  const response = await api.get('/dashboard/summary');
  return response.data;
}

export async function fetchFinancialReports(params = {}) {
  const cleanParams = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'all') {
      cleanParams[key] = value;
    }
  });
  const response = await api.get('/dashboard/reports', { params: cleanParams });
  return response.data;
}
