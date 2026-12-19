import { api } from './api.js';

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  updateProfile: (payload) => api.patch('/auth/me', payload).then((r) => r.data),
  changePassword: (payload) => api.post('/auth/change-password', payload).then((r) => r.data),
};

export const usersApi = {
  list: () => api.get('/users').then((r) => r.data),
  assignable: () => api.get('/users/assignable').then((r) => r.data),
  updateRole: (id, role) => api.patch(`/users/${id}/role`, { role }).then((r) => r.data),
  updateStatus: (id, isActive) => api.patch(`/users/${id}/status`, { isActive }).then((r) => r.data),
};

export const dashboardApi = {
  summary: (params) => api.get('/dashboard/summary', { params }).then((r) => r.data),
};

export const projectsApi = {
  list: (params) => api.get('/projects', { params }).then((r) => r.data),
  get: (id) => api.get(`/projects/${id}`).then((r) => r.data),
  create: (payload) => api.post('/projects', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/projects/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/projects/${id}`).then((r) => r.data),
  addMember: (id, payload) => api.post(`/projects/${id}/members`, payload).then((r) => r.data),
  removeMember: (id, userId) => api.delete(`/projects/${id}/members/${userId}`).then((r) => r.data),
};

export const deploymentsApi = {
  list: (params) => api.get('/deployments', { params }).then((r) => r.data),
  get: (id) => api.get(`/deployments/${id}`).then((r) => r.data),
  create: (payload) => api.post('/deployments', payload).then((r) => r.data),
  transition: (id, payload) => api.post(`/deployments/${id}/transition`, payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/deployments/${id}`, payload).then((r) => r.data),
  appendLog: (id, payload) => api.post(`/deployments/${id}/logs`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/deployments/${id}`).then((r) => r.data),
};

export const riskApi = {
  portfolio: (params) => api.get('/risk/portfolio', { params }).then((r) => r.data),
  deployment: (id) => api.get(`/risk/deployments/${id}`).then((r) => r.data),
  evaluate: (payload) => api.post('/risk/evaluate', payload).then((r) => r.data),
};

export const environmentsApi = {
  list: (params) => api.get('/environments', { params }).then((r) => r.data),
  compare: (projectId) => api.get('/environments/compare', { params: { projectId } }).then((r) => r.data),
  upsert: (payload) => api.put('/environments', payload).then((r) => r.data),
  remove: (projectId, configId) => api.delete(`/environments/${projectId}/${configId}`).then((r) => r.data),
};

export const incidentsApi = {
  list: (params) => api.get('/incidents', { params }).then((r) => r.data),
  get: (id) => api.get(`/incidents/${id}`).then((r) => r.data),
  create: (payload) => api.post('/incidents', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/incidents/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/incidents/${id}`).then((r) => r.data),
};

export const rollbacksApi = {
  history: (params) => api.get('/rollbacks/history', { params }).then((r) => r.data),
  preview: (projectId, deploymentId) =>
    api.get('/rollbacks/preview', { params: { projectId, deploymentId } }).then((r) => r.data),
  simulate: (payload) => api.post('/rollbacks/simulate', payload).then((r) => r.data),
};

export const auditApi = {
  list: (params) => api.get('/audit-logs', { params }).then((r) => r.data),
};
