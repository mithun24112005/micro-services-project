import axios from 'axios';
import { useAuthStore } from '../store/authStore';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/v1';
export const CHAT_SOCKET_URL = import.meta.env.VITE_CHAT_SOCKET_URL || 'http://localhost:3005';

export const api = axios.create({ baseURL: API_BASE_URL, timeout: 15_000 });
let refreshPromise = null;

api.interceptors.request.use((config) => {
  const { accessToken } = useAuthStore.getState();
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use((response) => response, async (error) => {
  const original = error.config;
  if (error.response?.status !== 401 || original?._retry || original?.url?.includes('/auth/')) throw error;
  const { refreshToken } = useAuthStore.getState();
  if (!refreshToken) throw error;
  original._retry = true;
  refreshPromise ||= axios.post(`${API_BASE_URL}/auth/refresh-token`, { refreshToken })
    .then(({ data }) => {
      useAuthStore.getState().setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken });
      return data.accessToken;
    })
    .catch((refreshError) => {
      useAuthStore.getState().clearSession();
      throw refreshError;
    })
    .finally(() => { refreshPromise = null; });
  const accessToken = await refreshPromise;
  original.headers.Authorization = `Bearer ${accessToken}`;
  return api(original);
});

const unwrap = (response) => response.data;

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then(unwrap),
  login: (payload) => api.post('/auth/login', payload).then(unwrap),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }).then(unwrap),
};

export const postsApi = {
  list: (page = 1, limit = 10) => api.get('/posts/get-all-posts', { params: { page, limit } }).then(unwrap),
  create: (payload) => api.post('/posts/create-post', payload).then(unwrap),
  remove: (postId) => api.delete(`/posts/delete-post/${postId}`).then(unwrap),
};

export const mediaApi = {
  upload: (file, onUploadProgress) => {
    const form = new FormData();
    form.append('file', file);
    return api.post('/media/upload', form, { onUploadProgress }).then(unwrap);
  },
  list: () => api.get('/media/get-all').then(unwrap),
};

export const searchApi = {
  posts: (query) => api.get('/search/search', { params: { query } }).then(unwrap),
};

export const chatApi = {
  conversations: () => api.get('/chat/conversations').then(unwrap),
  users: () => api.get('/chat/users').then(unwrap),
  conversation: (id) => api.get(`/chat/conversations/${id}`).then(unwrap),
  createConversation: (participantId) => api.post('/chat/conversations', { participantId }).then(unwrap),
  messages: (id, params = {}) => api.get(`/chat/conversations/${id}/messages`, { params }).then(unwrap),
  sync: (conversations) => api.post('/chat/sync', { conversations }).then(unwrap),
  searchUsers: (username) => api.get('/chat/users/search', { params: { username } }).then(unwrap),
  presence: (userId) => api.get(`/chat/users/${userId}/presence`).then(unwrap),
};

export const encodeCursor = (conversationId, sequence) => btoa(JSON.stringify({ conversationId, sequence }))
  .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
