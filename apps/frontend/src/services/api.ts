import axios from 'axios';
import { getAuthToken, getRefreshToken, saveAuthToken, saveRefreshToken, removeAuthToken, removeRefreshToken } from './auth';

// Using highly stable Cloudflare Tunnel to perfectly bypass router isolation
// Can be overridden by creating a .env file with EXPO_PUBLIC_API_URL
export const BACKEND_URL = process.env.EXPO_PUBLIC_API_URL || 'https://strikes-focusing-trails-entrepreneur.trycloudflare.com';

export const api = axios.create({
  baseURL: BACKEND_URL,
  headers: {
    'Content-Type': 'application/json',
    'Bypass-Tunnel-Reminder': 'true', // Required to bypass localtunnel warning page!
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

// Add a response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = await getRefreshToken();

      if (refreshToken) {
        try {
          const res = await axios.post(`${BACKEND_URL}/auth/refresh`, { refresh_token: refreshToken });

          if (res.data && res.data.access_token) {
            await saveAuthToken(res.data.access_token);

            // Optionally, the backend returned a new refresh token (rolling)
            if (res.data.refresh_token) {
              await saveRefreshToken(res.data.refresh_token);
            }

            // Retry original request with new token
            originalRequest.headers.Authorization = `Bearer ${res.data.access_token}`;
            return axios(originalRequest);
          }
        } catch (refreshError) {
          // If refresh fails, log the user out entirely
          await removeAuthToken();
          await removeRefreshToken();
          // You could optionally dispatch an event here to trigger navigation to Login screen
        }
      }
    }
    return Promise.reject(error);
  }
);
