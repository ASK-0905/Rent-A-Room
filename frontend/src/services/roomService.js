import api from './api';

const BACKEND_ORIGIN =
  import.meta.env.VITE_BACKEND_ORIGIN || 'http://localhost:8000';

export function resolveImageUrl(imagePath) {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  return `${BACKEND_ORIGIN}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
}

export async function getAvailableRooms() {
  const { data } = await api.get('/rooms');
  return data;
}

export async function searchRooms(params = {}) {
  const cleanParams = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) {
      cleanParams[key] = value;
    }
  });
  const { data } = await api.get('/rooms/search', { params: cleanParams });
  return data;
}

export async function getNearbyRooms(params) {
  const { data } = await api.get('/rooms/nearby', { params });
  return data;
}

export async function createRoom(payload) {
  const { data } = await api.post('/rooms', payload);
  return data;
}

export async function getMyListings() {
  const { data } = await api.get('/rooms/my-listings');
  return data;
}

export async function getRoomById(roomId, coords = null) {
  const params =
    coords?.latitude && coords?.longitude
      ? { latitude: coords.latitude, longitude: coords.longitude }
      : undefined;
  const { data } = await api.get(`/rooms/${roomId}`, { params });
  return data;
}

export async function updateRoom(roomId, payload) {
  const { data } = await api.put(`/rooms/${roomId}`, payload);
  return data;
}

export async function updateRoomAvailability(roomId, availabilityStatus) {
  const { data } = await api.patch(`/rooms/${roomId}/availability`, {
    availability_status: availabilityStatus,
  });
  return data;
}

export async function deleteRoom(roomId) {
  const { data } = await api.delete(`/rooms/${roomId}`);
  return data;
}

export async function uploadRoomImages(roomId, files, primaryIndex = null) {
  const formData = new FormData();
  files.forEach((file) => {
    formData.append('files', file);
  });
  if (primaryIndex !== null && primaryIndex !== undefined) {
    formData.append('primary_index', String(primaryIndex));
  }

  const { data } = await api.post(`/rooms/{roomId}/images`.replace('{roomId}', roomId), formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function setPrimaryRoomImage(roomId, imageId) {
  const { data } = await api.patch(`/rooms/${roomId}/images/${imageId}/primary`);
  return data;
}

export async function deleteRoomImage(roomId, imageId) {
  const { data } = await api.delete(`/rooms/${roomId}/images/${imageId}`);
  return data;
}
