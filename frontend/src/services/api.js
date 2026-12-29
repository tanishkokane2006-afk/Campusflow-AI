import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach JWT token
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

// Handle 401 globally (skip redirect on login/register attempts so inline errors show)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    const isAuthAttempt = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (error.response && error.response.status === 401 && !isAuthAttempt) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const extractList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

export const formatApiError = (error, fallback = 'Request failed. Please try again.') => {
  if (!error) return fallback;

  if (!error.response) {
    return `Cannot reach the API server (${API_BASE_URL}). Verify the backend is running, VITE_API_URL is correct, and this site is listed in CORS_ORIGINS.`;
  }

  const data = error.response.data;
  if (data && typeof data === 'object') {
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      const details = data.errors
        .map((e) => (typeof e === 'string' ? e : e.message || e.field))
        .filter(Boolean)
        .join(' · ');
      if (details) {
        return data.message ? `${data.message}: ${details}` : details;
      }
    }
    if (data.message) {
      return data.message;
    }
  }

  if (error.response.status === 404) {
    return `API endpoint not found (HTTP 404 at ${API_BASE_URL}). Ensure VITE_API_URL ends with /api.`;
  }

  return `${fallback} (HTTP ${error.response.status})`;
};

export const authAPI = {
  login: async (credentials) => {
    const response = await api.post('/auth/login', credentials);
    return response.data;
  },
  register: async (userData) => {
    const response = await api.post('/auth/register', userData);
    return response.data;
  },
};

export const userAPI = {
  getProfile: async () => {
    const response = await api.get('/users/profile');
    return response.data;
  },
  updateProfile: async (profileData) => {
    const response = await api.put('/users/profile', profileData);
    return response.data;
  },
  uploadResume: async (file) => {
    const formData = new FormData();
    formData.append('resume', file);
    const response = await api.post('/users/profile/resume', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },
  fetchResumeBlob: async (studentId = null) => {
    const path = studentId ? `/users/${studentId}/resume` : '/users/profile/resume';
    const response = await api.get(path, { responseType: 'blob' });
    return response.data;
  },
  getStudents: async (params = {}) => {
    const response = await api.get('/users/students', { params });
    return response.data;
  },
  verifyStudentCgpa: async (studentId, payload) => {
    const response = await api.patch(`/users/${studentId}/verify-cgpa`, payload);
    return response.data;
  },
};

export const companyAPI = {
  getAll: async (params = {}) => {
    const response = await api.get('/companies', { params });
    return response.data;
  },
  create: async (companyData) => {
    const response = await api.post('/companies', companyData);
    return response.data;
  },
  update: async (id, companyData) => {
    const response = await api.put(`/companies/${id}`, companyData);
    return response.data;
  },
  remove: async (id) => {
    const response = await api.delete(`/companies/${id}`);
    return response.data;
  },
};

export const jobAPI = {
  getAll: async (params = {}) => {
    const response = await api.get('/jobs', { params });
    return response.data;
  },
  getById: async (id) => {
    const response = await api.get(`/jobs/${id}`);
    return response.data;
  },
  create: async (jobData) => {
    const response = await api.post('/jobs', jobData);
    return response.data;
  },
  update: async (id, jobData) => {
    const response = await api.put(`/jobs/${id}`, jobData);
    return response.data;
  },
  updateStatus: async (id, status) => {
    const response = await api.patch(`/jobs/${id}/status`, { status });
    return response.data;
  },
  remove: async (id) => {
    const response = await api.delete(`/jobs/${id}`);
    return response.data;
  },
  getAnalyticsSummary: async () => {
    const response = await api.get('/jobs/analytics/summary');
    return response.data;
  },
};

export const eligibilityAPI = {
  check: async (jobId) => {
    const response = await api.get(`/eligibility/${jobId}`);
    return response.data;
  },
};

export const applicationAPI = {
  apply: async (jobId) => {
    const response = await api.post('/applications', { jobId });
    return response.data;
  },
  getMyApplications: async (params = {}) => {
    const response = await api.get('/applications/my', { params });
    return response.data;
  },
  getJobApplications: async (jobId, params = {}) => {
    const response = await api.get(`/applications/job/${jobId}`, { params });
    return response.data;
  },
  updateStatus: async (applicationId, status) => {
    const response = await api.put(`/applications/${applicationId}/status`, { status });
    return response.data;
  },
};

export const aiAPI = {
  generateInterviewQuestions: async (payload) => {
    const response = await api.post('/ai/interview-questions', payload);
    return response.data;
  },
};

export default api;
