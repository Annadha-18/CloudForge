import axios from "axios";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export const api = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("cf_access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let pendingQueue: Array<() => void> = [];

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry && !originalRequest.url.includes("/auth/")) {
      if (isRefreshing) {
        await new Promise<void>((resolve) => pendingQueue.push(resolve));
      } else {
        isRefreshing = true;
        originalRequest._retry = true;
        try {
          const refreshToken = localStorage.getItem("cf_refresh_token");
          if (!refreshToken) throw new Error("No refresh token");
          const { data } = await axios.post(`${API_BASE_URL}/api/v1/auth/refresh`, { refresh_token: refreshToken });
          localStorage.setItem("cf_access_token", data.access_token);
          pendingQueue.forEach((resolve) => resolve());
          pendingQueue = [];
        } catch {
          localStorage.removeItem("cf_access_token");
          localStorage.removeItem("cf_refresh_token");
          window.location.href = "/login";
          return Promise.reject(error);
        } finally {
          isRefreshing = false;
        }
      }
      return api(originalRequest);
    }
    return Promise.reject(error);
  }
);
