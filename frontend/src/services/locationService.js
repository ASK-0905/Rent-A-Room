import api from './api';

export async function searchLocations(query, coords = null) {
  const params = { q: query };
  if (coords?.latitude !== undefined && coords?.longitude !== undefined) {
    params.latitude = coords.latitude;
    params.longitude = coords.longitude;
  }
  const { data } = await api.get('/locations/search', { params });
  return data;
}

export async function getPlaceDetails({ placeId, dataId, q }) {
  const params = {};
  if (placeId) params.place_id = placeId;
  if (dataId) params.data_id = dataId;
  if (q) params.q = q;
  const { data } = await api.get('/locations/place-details', { params });
  return data;
}

export async function geocodeLocation(query) {
  const { data } = await api.get('/locations/geocode', {
    params: { q: query },
  });
  return data;
}
