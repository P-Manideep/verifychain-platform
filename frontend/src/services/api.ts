import axios from 'axios';
import { BlockRecord, BlockchainInfo, DocumentRecord, User, VerifyResult } from '../types';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const currentPath = window.location.pathname;
      const isAuthEndpoint = String(error.config?.url || '').includes('/auth/login');
      if (!isAuthEndpoint && currentPath !== '/login' && currentPath !== '/register') {
        localStorage.removeItem('token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data: { username: string; email: string; password: string }) =>
    api.post<User>('/auth/register', data),

  login: (username: string, password: string) => {
    const formData = new URLSearchParams();
    formData.append('username', username);
    formData.append('password', password);
    return api.post<{ access_token: string; token_type: string }>('/auth/login', formData, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
  },

  getMe: () => api.get<User>('/auth/me'),
};

export const documentAPI = {
  notarize: (payload: {
    filename: string;
    file_hash: string;
    file_size: number;
    notes?: string;
  }) => api.post<DocumentRecord>('/documents/notarize', payload),

  upload: (file: File, notes?: string) => {
    const formData = new FormData();
    formData.append('file', file);
    if (notes) formData.append('notes', notes);
    return api.post<DocumentRecord>('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  verifyByHash: (fileHash: string) =>
    api.get<VerifyResult>(`/documents/verify-hash/${encodeURIComponent(fileHash.trim())}`),

  verifyFile: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post<VerifyResult>('/documents/verify', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  getMyDocuments: () => api.get<DocumentRecord[]>('/documents/my-documents'),

  revoke: (id: number, reason: string) =>
    api.post<DocumentRecord>(`/documents/${id}/revoke`, { reason }),
};

export const blockchainAPI = {
  getInfo: () => api.get<BlockchainInfo>('/blockchain/info'),

  getBlocks: (limit = 30, offset = 0, q?: string) =>
    api.get<BlockRecord[]>('/blockchain/blocks', {
      params: { limit, offset, ...(q ? { q } : {}) },
    }),

  getBlock: (index: number) => api.get<BlockRecord>(`/blockchain/block/${index}`),

  validate: () =>
    api.get<{ is_valid: boolean; message: string; total_blocks: number }>('/blockchain/validate'),
};

export default api;