import api from './api';

export async function sendEnquiry(roomId, message) {
  const { data } = await api.post('/enquiries', {
    room_id: Number(roomId),
    message,
  });
  return data;
}

export async function getReceivedEnquiries() {
  const { data } = await api.get('/enquiries/received');
  return data;
}

export async function getSentEnquiries() {
  const { data } = await api.get('/enquiries/sent');
  return data;
}

export async function updateEnquiryStatus(enquiryId, enquiryStatus) {
  const { data } = await api.patch(`/enquiries/${enquiryId}`, {
    enquiry_status: enquiryStatus,
  });
  return data;
}
