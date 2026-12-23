import api from './api';

const RAZORPAY_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

export function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(true);
      return;
    }

    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function createBookingOrder(payload) {
  const { data } = await api.post('/payments/create-order', payload);
  return data;
}

export async function verifyBookingPayment(payload) {
  const { data } = await api.post('/payments/verify', payload);
  return data;
}

export async function reportPaymentFailure(payload) {
  const { data } = await api.post('/payments/failure', payload);
  return data;
}

export async function getMyBookings() {
  const { data } = await api.get('/payments/my-bookings');
  return data;
}

export async function getReceivedBookings() {
  const { data } = await api.get('/payments/received-bookings');
  return data;
}
