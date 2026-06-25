import axios from 'axios';
import { getAuthToken } from './auth';

// Using the same local IP you used for WebSocket (from websocket.ts)
export const BACKEND_URL = 'http://192.168.1.22:3000';

export const api = axios.create({
  baseURL: BACKEND_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add a request interceptor to attach the JWT token
api.interceptors.request.use(
  async (config) => {
    const token = await getAuthToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);
