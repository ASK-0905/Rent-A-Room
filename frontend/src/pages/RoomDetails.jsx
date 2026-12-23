import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Droplets,
  Zap,
  Wifi,
  Car,
  Bath,
  Utensils,
  Calendar,
  Phone,
  MessageCircle,
  Send,
  Lock,
  Compass,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ImageGallery from '../components/ImageGallery';
import MapView from '../components/MapView';
import useGeolocation from '../hooks/useGeolocation';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { sendEnquiry } from '../services/enquiryService';
import {
  createBookingOrder,
  loadRazorpayScript,
  reportPaymentFailure,
  verifyBookingPayment,
} from '../services/paymentService';
import { getRoomById } from '../services/roomService';

export default function RoomDetails() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { lastEvent } = useNotifications();
  const { coords, requestCurrentLocation } = useGeolocation();

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [enquiryText, setEnquiryText] = useState('');
  const [sendingEnquiry, setSendingEnquiry] = useState(false);
  const [enquiryError, setEnquiryError] = useState('');
  const [enquirySent, setEnquirySent] = useState(false);

  const [paymentPlan, setPaymentPlan] = useState('token');
  const [moveInDate, setMoveInDate] = useState('');
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  useEffect(() => {
    async function loadRoom() {
      setLoading(true);
      setError('');
      try {
        const data = await getRoomById(roomId, coords);
        setRoom(data);
      } catch (err) {
        setError(err.response?.data?.detail || 'Could not load room details.');
      } finally {
        setLoading(false);
      }
    }

    loadRoom();
  }, [roomId, isAuthenticated, coords]);

  useEffect(() => {
    if (
      lastEvent?.type === 'room_availability_updated' &&
      Number(lastEvent.room_id) === Number(roomId)
    ) {
      setRoom((prev) =>
        prev
          ? { ...prev, availability_status: lastEvent.availability_status }
          : prev
      );
    }
  }, [lastEvent, roomId]);

  const handleEnquirySubmit = async (e) => {
    e.preventDefault();
    if (!enquiryText.trim()) return;
    setEnquiryError('');
    setEnquirySent(false);
    setSendingEnquiry(true);
    try {
      await sendEnquiry(roomId, enquiryText.trim());
      setEnquirySent(true);
      setEnquiryText('');
    } catch (err) {
      setEnquiryError(
        err.response?.data?.detail || 'Failed to send enquiry. Please try again.'
      );
    } finally {
      setSendingEnquiry(false);
    }
  };

  const getEstimatedAdvance = () => {
    if (!room) return 0;
    if (paymentPlan === 'full_rent') return Number(room.monthly_rent);
    if (paymentPlan === 'deposit' && Number(room.security_deposit) > 0) {
      return Number(room.security_deposit);
    }
    return Math.max(500, Math.round(Number(room.monthly_rent) * 0.25));
  };

  const handlePayBookingAdvance = async (e) => {
    e.preventDefault();
    setPaymentError('');
    setConfirmedBooking(null);
    setPaying(true);

    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        setPaymentError('Unable to load Razorpay Checkout SDK. Check your internet connection.');
        setPaying(false);
        return;
      }

      const orderData = await createBookingOrder({
        room_id: Number(roomId),
        payment_plan: paymentPlan,
        move_in_date: moveInDate || null,
      });

      const options = {
        key: orderData.razorpay_key_id,
        amount: orderData.amount_paise,
        currency: orderData.currency,
        name: 'Rent A Room (Test Mode)',
        description: `Booking Advance - ${orderData.room_title}`,
        order_id: orderData.razorpay_order_id,
        prefill: {
          name: orderData.prefill_name,
          email: orderData.prefill_email,
          contact: orderData.prefill_contact,
        },
        notes: {
          booking_id: String(orderData.booking_id),
          room_id: String(roomId),
        },
        theme: {
          color: '#F97316',
        },
        handler: async (response) => {
          try {
            const verified = await verifyBookingPayment({
              booking_id: orderData.booking_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setConfirmedBooking(verified);
          } catch (verifyErr) {
            setPaymentError(
              verifyErr.response?.data?.detail ||
                'Payment signature verification failed.'
            );
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: async () => {
            try {
              await reportPaymentFailure({
                booking_id: orderData.booking_id,
                razorpay_order_id: orderData.razorpay_order_id,
                reason: 'Checkout closed by user',
              });
            } catch {
              // Ignore cleanup errors
            }
            setPaymentError('Payment checkout was cancelled.');
            setPaying(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', async (response) => {
        const desc = response?.error?.description || 'Simulated payment failed';
        try {
          await reportPaymentFailure({
            booking_id: orderData.booking_id,
            razorpay_order_id: orderData.razorpay_order_id,
            reason: desc,
          });
        } catch {
          // Ignore cleanup errors
        }
        setPaymentError(desc);
        setPaying(false);
      });
      rzp.open();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setPaymentError(
        typeof detail === 'string'
          ? detail
          : 'Could not initiate Razorpay Test Mode checkout.'
      );
      setPaying(false);
    }
  };

  const rawPhone = room?.owner?.phone_number || '';
  const digitsPhone = rawPhone.replace(/\D/g, '');
  const whatsappNumber = digitsPhone.length === 10 ? `91${digitsPhone}` : digitsPhone;

  return (
    <div>
      <Navbar />

      <main className="dashboard-page">
        <div className="container">
          <button
            type="button"
            className="btn btn-ghost"
            style={{ paddingLeft: 0, marginBottom: '1rem' }}
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={16} />
            Back to Listings
          </button>

          {loading ? (
            <div className="panel-card" style={{ textAlign: 'center', padding: '3rem' }}>
              Loading room details...
            </div>
          ) : error || !room ? (
            <div className="alert alert-error">
              <AlertCircle size={18} />
              <span>{error || 'Room not found.'}</span>
            </div>
          ) : (
            <div className="room-details-grid">
              {/* Left Column: Gallery, Room Info, Facilities, Location */}
              <div style={{ display: 'grid', gap: '1.5rem' }}>
                <ImageGallery images={room.images} title={room.room_title} />

                <section className="panel-card">
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                    <span className={`status-pill status-${room.availability_status}`}>
                      {room.availability_status}
                    </span>
                    <span className="badge badge-dark">{room.room_type} Room</span>
                    <span className={`badge ${room.is_negotiable ? 'badge-orange' : 'badge-ash'}`}>
                      {room.is_negotiable ? 'Negotiable' : 'Non-negotiable'}
                    </span>
                    <span className="badge badge-ash">{room.furnished_status}</span>
                  </div>

                  <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '0.5rem' }}>
                    {room.room_title}
                  </h1>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
                    <MapPin size={16} color="var(--primary-orange)" />
                    <span>
                      {room.locality}, {room.city}, {room.state} &mdash; {room.pincode}
                    </span>
                  </div>

                  <h2 className="feature-title">About This Room</h2>
                  <p style={{ color: 'var(--dark-ash)', whiteSpace: 'pre-line' }}>
                    {room.description}
                  </p>
                </section>

                <section className="panel-card">
                  <h2 className="feature-title" style={{ marginBottom: '1rem' }}>
                    Facilities &amp; Utilities
                  </h2>

                  <div className="facility-chip-grid">
                    <div className="facility-chip">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        <Droplets size={15} color="var(--primary-orange)" />
                        Water Supply
                      </div>
                      <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>{room.water_supply}</div>
                    </div>

                    <div className="facility-chip">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        <Zap size={15} color="var(--primary-orange)" />
                        Electricity
                      </div>
                      <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>{room.electricity}</div>
                    </div>

                    <div className="facility-chip">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        <Bath size={15} color="var(--primary-orange)" />
                        Attached Bathroom
                      </div>
                      <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>
                        {room.attached_bathroom ? 'Yes' : 'No'}
                      </div>
                    </div>

                    <div className="facility-chip">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        <Car size={15} color="var(--primary-orange)" />
                        Parking
                      </div>
                      <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>
                        {room.parking ? 'Available' : 'Not Available'}
                      </div>
                    </div>

                    <div className="facility-chip">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        <Wifi size={15} color="var(--primary-orange)" />
                        Wi-Fi
                      </div>
                      <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>
                        {room.wifi ? 'Included' : 'Not Included'}
                      </div>
                    </div>

                    <div className="facility-chip">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        <Utensils size={15} color="var(--primary-orange)" />
                        Kitchen
                      </div>
                      <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>
                        {room.kitchen_available ? 'Available' : 'Not Available'}
                      </div>
                    </div>
                  </div>

                  {room.other_facilities && (
                    <div style={{ marginTop: '1rem', fontSize: '0.92rem', color: 'var(--dark-ash)' }}>
                      <strong>Other Facilities:</strong> {room.other_facilities}
                    </div>
                  )}
                </section>

                <section className="panel-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <h2 className="feature-title" style={{ marginBottom: 0 }}>
                      Location &amp; Map
                    </h2>
                    {!coords && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => requestCurrentLocation()}
                      >
                        <Compass size={15} />
                        Calculate My Distance
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'grid', gap: '0.45rem', fontSize: '0.94rem', color: 'var(--dark-ash)', marginBottom: '1rem' }}>
                    <div><strong>Complete Address:</strong> {room.address}</div>
                    <div><strong>Locality / City:</strong> {room.locality}, {room.city}</div>
                    <div><strong>State &amp; PIN:</strong> {room.state}, {room.country} &ndash; {room.pincode}</div>
                    {room.latitude !== null && room.longitude !== null && (
                      <div>
                        <strong>Coordinates:</strong> {room.latitude}, {room.longitude}
                      </div>
                    )}
                    {room.distance_km !== null && room.distance_km !== undefined && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--primary-orange)', fontWeight: 700 }}>
                        <Compass size={15} />
                        Approximate Distance: {Number(room.distance_km).toFixed(1)} km from you
                      </div>
                    )}
                  </div>

                  {room.latitude !== null && room.longitude !== null ? (
                    <MapView
                      rooms={[room]}
                      userLocation={coords}
                      height="320px"
                    />
                  ) : (
                    <div
                      style={{
                        padding: '1.5rem',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--background)',
                        border: '1px dashed var(--ash-grey)',
                        textAlign: 'center',
                        color: 'var(--text-secondary)',
                        fontSize: '0.9rem',
                      }}
                    >
                      Exact map coordinates were not provided for this listing.
                    </div>
                  )}
                </section>
              </div>

              {/* Right Column: Rent Summary & Owner Contact */}
              <div style={{ display: 'grid', gap: '1.5rem' }}>
                <section className="panel-card">
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    Monthly Rent
                  </div>
                  <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--primary-orange)', marginBottom: '0.75rem' }}>
                    &#8377;{Number(room.monthly_rent).toLocaleString('en-IN')}
                    <span style={{ fontSize: '0.95rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
                      {' '} / month
                    </span>
                  </div>

                  <div style={{ display: 'grid', gap: '0.6rem', padding: '0.9rem 0', borderTop: '1px solid var(--ash-light)', borderBottom: '1px solid var(--ash-light)', fontSize: '0.92rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Security Deposit</span>
                      <strong>&#8377;{Number(room.security_deposit || 0).toLocaleString('en-IN')}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Rent Terms</span>
                      <strong>{room.is_negotiable ? 'Negotiable' : 'Fixed'}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Available From</span>
                      <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                        <Calendar size={14} color="var(--primary-orange)" />
                        {room.available_from || 'Immediate'}
                      </strong>
                    </div>
                  </div>
                </section>

                <section className="panel-card">
                  <h2 className="feature-title" style={{ marginBottom: '0.75rem' }}>
                    Contact Owner
                  </h2>

                  {!isAuthenticated ? (
                    <div style={{ textAlign: 'center', padding: '0.75rem 0' }}>
                      <div className="feature-icon" style={{ margin: '0 auto 0.75rem' }}>
                        <Lock size={20} />
                      </div>
                      <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                        Owner phone number and email are protected for privacy. Log in to view contact details and send an enquiry.
                      </p>
                      <Link to="/login" className="btn btn-primary btn-full">
                        Login to Contact Owner
                      </Link>
                    </div>
                  ) : (
                    <>
                      <div style={{ display: 'grid', gap: '0.4rem', marginBottom: '1.15rem', fontSize: '0.93rem' }}>
                        <div><strong>Owner:</strong> {room.owner?.full_name}</div>
                        <div><strong>Phone:</strong> {room.owner?.phone_number}</div>
                        <div><strong>Email:</strong> {room.owner?.email}</div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem', marginBottom: '1.25rem' }}>
                        <a
                          href={`tel:${rawPhone}`}
                          className="btn btn-primary"
                        >
                          <Phone size={16} />
                          Call Owner
                        </a>
                        <a
                          href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
                            `Hi ${room.owner?.full_name || ''}, I am interested in your room "${room.room_title}" listed on Rent A Room.`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline"
                        >
                          <MessageCircle size={16} />
                          WhatsApp
                        </a>
                      </div>

                      {enquiryError && (
                        <div className="alert alert-error">
                          <AlertCircle size={18} />
                          <span>{enquiryError}</span>
                        </div>
                      )}

                      {enquirySent && (
                        <div className="alert alert-success">
                          <CheckCircle2 size={18} />
                          <span>Enquiry sent! The owner has been notified in real time.</span>
                        </div>
                      )}

                      {user?.user_id === room.owner_id ? (
                        <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                          This is your own room listing.
                        </p>
                      ) : (
                        <form onSubmit={handleEnquirySubmit}>
                          <div className="form-group">
                            <label className="form-label" htmlFor="room-enquiry">
                              Send Enquiry Message
                            </label>
                            <textarea
                              id="room-enquiry"
                              rows={3}
                              className="form-input no-icon"
                              placeholder="Ask about visit timings, move-in date, or amenities..."
                              value={enquiryText}
                              onChange={(e) => setEnquiryText(e.target.value)}
                              required
                            />
                          </div>
                          <button
                            type="submit"
                            className="btn btn-outline btn-full"
                            disabled={sendingEnquiry || room.availability_status !== 'Available'}
                          >
                            <Send size={15} />
                            {sendingEnquiry ? 'Sending...' : 'Send Enquiry'}
                          </button>
                        </form>
                      )}
                    </>
                  )}
                </section>

                {isAuthenticated &&
                  user?.user_id !== room.owner_id &&
                  room.availability_status === 'Available' && (
                    <section className="panel-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
                        <h2 className="feature-title" style={{ marginBottom: 0 }}>
                          Book This Room
                        </h2>
                        <span className="badge badge-orange">Test Mode</span>
                      </div>
                      <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                        Reserve this room with a simulated Razorpay Test Mode advance payment (no real money is charged).
                      </p>

                      {paymentError && (
                        <div className="alert alert-error">
                          <AlertCircle size={18} />
                          <span>{paymentError}</span>
                        </div>
                      )}

                      {confirmedBooking && (
                        <div className="alert alert-success" style={{ flexDirection: 'column', gap: '0.3rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700 }}>
                            <CheckCircle2 size={18} />
                            Booking Confirmed (#{confirmedBooking.booking_id})
                          </div>
                          <div style={{ fontSize: '0.82rem' }}>
                            Payment ID: {confirmedBooking.payment?.razorpay_payment_id}
                          </div>
                          <div style={{ fontSize: '0.82rem' }}>
                            Amount Paid: &#8377;{Number(confirmedBooking.advance_amount).toLocaleString('en-IN')}
                          </div>
                        </div>
                      )}

                      <form onSubmit={handlePayBookingAdvance}>
                        <div className="form-group">
                          <label className="form-label" htmlFor="payment-plan">
                            Advance Option
                          </label>
                          <select
                            id="payment-plan"
                            className="form-input no-icon"
                            value={paymentPlan}
                            onChange={(e) => setPaymentPlan(e.target.value)}
                          >
                            <option value="token">
                              Booking Token (25% Rent) &mdash; &#8377;
                              {Math.max(500, Math.round(Number(room.monthly_rent) * 0.25)).toLocaleString('en-IN')}
                            </option>
                            <option value="full_rent">
                              1 Month Rent &mdash; &#8377;
                              {Number(room.monthly_rent).toLocaleString('en-IN')}
                            </option>
                            {Number(room.security_deposit) > 0 && (
                              <option value="deposit">
                                Security Deposit &mdash; &#8377;
                                {Number(room.security_deposit).toLocaleString('en-IN')}
                              </option>
                            )}
                          </select>
                        </div>

                        <div className="form-group">
                          <label className="form-label" htmlFor="move-in-date">
                            Preferred Move-in Date (Optional)
                          </label>
                          <input
                            id="move-in-date"
                            type="date"
                            className="form-input no-icon"
                            value={moveInDate}
                            onChange={(e) => setMoveInDate(e.target.value)}
                          />
                        </div>

                        <button
                          type="submit"
                          className="btn btn-primary btn-full"
                          disabled={paying}
                        >
                          <CreditCard size={16} />
                          {paying
                            ? 'Opening Razorpay Checkout...'
                            : `Pay ₹${getEstimatedAdvance().toLocaleString('en-IN')} Advance`}
                        </button>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', marginTop: '0.65rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                          <ShieldCheck size={14} color="var(--primary-orange)" />
                          <span>Secured by Razorpay Signature Verification</span>
                        </div>
                      </form>
                    </section>
                  )}
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
