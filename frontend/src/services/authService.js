import api from './api';

export async function signupUser(payload) {
  const { data } = await api.post('/auth/signup', payload);
  return data;
}

export async function loginUser(payload) {
  const { data } = await api.post('/auth/login', payload);
  return data;
}

export async function fetchCurrentUser() {
  const { data } = await api.get('/auth/me');
  return data;
}

export async function logoutUser() {
  try {
    const { data } = await api.post('/auth/logout');
    return data;
  } catch {
    return { message: 'Logged out.' };
  }
}

export async function fetchUserProfile() {
  const { data } = await api.get('/users/profile');
  return data;
}

export async function updateUserProfile(payload) {
  const { data } = await api.put('/users/profile', payload);
  return data;
}

export async function fetchUserRoles() {
  const { data } = await api.get('/users/roles');
  return data;
}

export async function assignUserRole(roleName) {
  const { data } = await api.post('/users/roles', { role_name: roleName });
  return data;
}
