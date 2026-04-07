import axios from 'axios';

// Token storage key shared across the app
export const TOKEN_KEY = 'tthc_token';

const apiClient = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach JWT token from localStorage to every request
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  console.log(`[API] >> ${config.method?.toUpperCase()} ${config.url}`, token ? '(with token)' : '(no token)');
  return config;
});

// On 401 Unauthorized, clear token and redirect to login
apiClient.interceptors.response.use(
  (response) => {
    console.log(`[API] << ${response.status} ${response.config.url}`);
    return response;
  },
  (error) => {
    console.error(`[API] << ERROR ${error.response?.status ?? 'NETWORK'} ${error.config?.url}`, error.response?.data);
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default apiClient;
