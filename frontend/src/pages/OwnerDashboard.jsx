import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Clock,
  PauseCircle,
  PlusCircle,
  MessageSquare,
  ArrowLeftRight,
  User,
  Pencil,
  Trash2,
  MapPin,
  AlertCircle,
  Phone,
  Mail,
  CreditCard,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import {
  getReceivedEnquiries,
  updateEnquiryStatus,
} from '../services/enquiryService';
import { getReceivedBookings } from '../services/paymentService';
import {
  deleteRoom,
  getMyListings,
  resolveImageUrl,
  updateRoomAvailability,
} from '../services/roomService';

const FALLBACK_ROOM_IMAGE =
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80';

export default function OwnerDashboard() {
  const { user } = useAuth();
  const { lastEvent } = useNotifications();
  const location = useLocation();
  const [listings, setListings] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(location.state?.toast || '');
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const loadOwnerData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [roomsData, enquiriesData, bookingsData] = await Promise.all([
        getMyListings(),
        getReceivedEnquiries(),
        getReceivedBookings(),
      ]);
      setListings(roomsData);
      setEnquiries(enquiriesData);
      setBookings(bookingsData);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load your owner dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOwnerData();
  }, [loadOwnerData]);

  // Live refresh enquiries/bookings when WebSocket notifications arrive
  useEffect(() => {
    if (lastEvent?.type === 'new_enquiry') {
      getReceivedEnquiries().then(setEnquiries).catch(() => {});
    }
    if (lastEvent?.type === 'booking_confirmed') {
      getReceivedBookings().then(setBookings).catch(() => {});
    }
  }, [lastEvent]);

  const stats = useMemo(() => {
    const available = listings.filter((r) => r.availability_status === 'Available').length;
    const rented = listings.filter((r) => r.availability_status === 'Rented').length;
    const inactive = listings.filter((r) => r.availability_status === 'Inactive').length;
    return {
      total: listings.length,
      available,
      rented,
      inactive,
    };
  }, [listings]);

  const handleStatusChange = async (roomId, nextStatus) => {
    setBusyId(roomId);
    setError('');
    try {
      const updated = await updateRoomAvailability(roomId, nextStatus);
      setListings((prev) =>
        prev.map((item) => (item.room_id === roomId ? updated : item))
      );
      setToast(`Listing marked as ${nextStatus}.`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not update availability.');
    } finally {
      setBusyId(null);
    }
  };

  const handleEnquiryStatus = async (enquiryId, nextStatus) => {
    setError('');
    try {
      const updated = await updateEnquiryStatus(enquiryId, nextStatus);
      setEnquiries((prev) =>
        prev.map((item) => (item.enquiry_id === enquiryId ? updated : item))
      );
      setToast(`Enquiry marked as ${nextStatus}.`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not update enquiry status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.room_id);
    setError('');
    try {
      await deleteRoom(deleteTarget.room_id);
      setListings((prev) =>
        prev.filter((item) => item.room_id !== deleteTarget.room_id)
      );
      setToast(`Deleted "${deleteTarget.room_title}".`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not delete room listing.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <Navbar />

      <main className="dashboard-page">
        <div className="container">
          <div className="dashboard-header">
            <div>
              <span className="section-badge">Owner Workspace</span>
              <h1 className="dashboard-title">
                Owner Dashboard &mdash; {user?.full_name}
              </h1>
              <p className="dashboard-subtitle">
                Manage your rental room listings, photographs, availability, and live renter enquiries.
              </p>
            </div>

            <div className="dashboard-actions">
              <Link to="/role-selection" className="btn btn-outline">
                <ArrowLeftRight size={16} />
                Switch Role
              </Link>
              <Link to="/profile" className="btn btn-outline">
                <User size={16} />
                My Profile
              </Link>
              <Link to="/owner/add-room" className="btn btn-primary">
                <PlusCircle size={17} />
                Add New Room
              </Link>
            </div>
          </div>

          {toast && (
            <div className="alert alert-success">
              <CheckCircle2 size={18} />
              <span>{toast}</span>
            </div>
          )}

          {error && (
            <div className="alert alert-error">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <div className="stats-grid">
            <div className="stat-card">
              <div>
                <div className="stat-label">Total Rooms Listed</div>
                <div className="stat-value">{stats.total}</div>
              </div>
              <div className="stat-icon">
                <Building2 size={22} />
              </div>
            </div>

            <div className="stat-card">
              <div>
                <div className="stat-label">Available Rooms</div>
                <div className="stat-value">{stats.available}</div>
              </div>
              <div className="stat-icon">
                <CheckCircle2 size={22} />
              </div>
            </div>

            <div className="stat-card">
              <div>
                <div className="stat-label">Rented Rooms</div>
                <div className="stat-value">{stats.rented}</div>
              </div>
              <div className="stat-icon">
                <Clock size={22} />
              </div>
            </div>

            <div className="stat-card">
              <div>
                <div className="stat-label">Inactive Listings</div>
                <div className="stat-value">{stats.inactive}</div>
              </div>
              <div className="stat-icon">
                <PauseCircle size={22} />
              </div>
            </div>
          </div>

          <section className="panel-card" style={{ marginBottom: '1.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
              <div>
                <h2 className="feature-title" style={{ marginBottom: 0 }}>My Room Listings</h2>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                  Edit details, switch availability, or manage photos for your properties.
                </p>
              </div>
              <Link to="/owner/add-room" className="btn btn-outline">
                <PlusCircle size={16} />
                Add Room
              </Link>
            </div>

            {loading ? (
              <p style={{ color: 'var(--text-secondary)', padding: '1.5rem 0' }}>
                Loading your room listings...
              </p>
            ) : listings.length === 0 ? (
              <div className="empty-state">
                <h3 className="feature-title">No Rooms Listed Yet</h3>
                <p className="feature-desc" style={{ marginBottom: '1.15rem' }}>
                  Publish your first rental room with photos, utilities, and rent information.
                </p>
                <Link to="/owner/add-room" className="btn btn-primary">
                  <PlusCircle size={17} />
                  Add Your First Room
                </Link>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '1rem' }}>
                {listings.map((room) => (
                  <div key={room.room_id} className="owner-listing-row">
                    <img
                      src={resolveImageUrl(room.primary_image) || FALLBACK_ROOM_IMAGE}
                      alt={room.room_title}
                      className="owner-listing-thumb"
                    />

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
                        <span className={`status-pill status-${room.availability_status}`}>
                          {room.availability_status}
                        </span>
                        <span className="badge badge-ash">{room.room_type} Room</span>
                        <span style={{ fontWeight: 800, color: 'var(--primary-orange)' }}>
                          &#8377;{Number(room.monthly_rent).toLocaleString('en-IN')} / month
                        </span>
                      </div>

                      <h3 style={{ fontSize: '1.08rem', fontWeight: 700, marginBottom: '0.25rem' }}>
                        {room.room_title}
                      </h3>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                        <MapPin size={14} color="var(--primary-orange)" />
                        <span>
                          {room.locality}, {room.city} ({room.images?.length || 0} photos)
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                      {room.availability_status !== 'Available' && (
                        <button
                          type="button"
                          className="btn btn-outline"
                          disabled={busyId === room.room_id}
                          onClick={() => handleStatusChange(room.room_id, 'Available')}
                        >
                          Mark Available
                        </button>
                      )}

                      {room.availability_status !== 'Rented' && (
                        <button
                          type="button"
                          className="btn btn-outline"
                          disabled={busyId === room.room_id}
                          onClick={() => handleStatusChange(room.room_id, 'Rented')}
                        >
                          Mark Rented
                        </button>
                      )}

                      <Link
                        to={`/owner/edit-room/${room.room_id}`}
                        className="btn btn-outline"
                      >
                        <Pencil size={15} />
                        Edit
                      </Link>

                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ color: 'var(--danger)' }}
                        disabled={busyId === room.room_id}
                        onClick={() => setDeleteTarget(room)}
                      >
                        <Trash2 size={15} />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="panel-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
              <MessageSquare size={20} color="var(--primary-orange)" />
              <h2 className="feature-title" style={{ marginBottom: 0 }}>
                Renter Enquiries ({enquiries.length})
              </h2>
            </div>
            <p className="feature-desc" style={{ marginBottom: '1rem' }}>
              Live incoming messages from interested renters.
            </p>

            {enquiries.length === 0 ? (
              <div className="empty-state" style={{ padding: '1.5rem 1rem' }}>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                  No enquiries received yet.
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '0.9rem' }}>
                {enquiries.map((enq) => (
                  <div
                    key={enq.enquiry_id}
                    style={{
                      border: '1px solid var(--ash-grey)',
                      borderRadius: 'var(--radius-md)',
                      padding: '1rem 1.25rem',
                      backgroundColor: 'var(--background)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <div>
                        <strong>{enq.renter?.full_name || 'Renter'}</strong>{' '}
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                          enquired about <strong>{enq.room?.room_title}</strong>
                        </span>
                      </div>
                      <span className="badge badge-orange">{enq.enquiry_status}</span>
                    </div>

                    <p style={{ color: 'var(--dark-ash)', marginBottom: '0.75rem', fontSize: '0.94rem' }}>
                      &ldquo;{enq.message}&rdquo;
                    </p>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', gap: '1rem', fontSize: '0.84rem', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                          <Phone size={13} color="var(--primary-orange)" />
                          {enq.renter?.phone_number}
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                          <Mail size={13} color="var(--primary-orange)" />
                          {enq.renter?.email}
                        </span>
                      </div>

                      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                        {['Accepted', 'Replied', 'Closed'].map((statusOption) => (
                          <button
                            key={statusOption}
                            type="button"
                            className={`btn ${
                              enq.enquiry_status === statusOption ? 'btn-primary' : 'btn-outline'
                            }`}
                            style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }}
                            onClick={() => handleEnquiryStatus(enq.enquiry_id, statusOption)}
                          >
                            {statusOption}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="panel-card" style={{ marginTop: '1.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
              <CreditCard size={20} color="var(--primary-orange)" />
              <h2 className="feature-title" style={{ marginBottom: 0 }}>
                Booking Advance Payments ({bookings.length})
              </h2>
            </div>
            <p className="feature-desc" style={{ marginBottom: '1rem' }}>
              Simulated Razorpay Test Mode advance payments received for your rooms.
            </p>

            {bookings.length === 0 ? (
              <div className="empty-state" style={{ padding: '1.5rem 1rem' }}>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                  No booking payments received yet.
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '0.85rem' }}>
                {bookings.map((bk) => (
                  <div
                    key={bk.booking_id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      padding: '0.9rem 1.15rem',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--ash-grey)',
                      backgroundColor: 'var(--background)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700 }}>
                        {bk.renter?.full_name || 'Renter'} &bull;{' '}
                        <span style={{ color: 'var(--primary-orange)' }}>
                          &#8377;{Number(bk.advance_amount).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        {bk.room?.room_title}
                        {bk.move_in_date ? ` • Move-in: ${bk.move_in_date}` : ''}
                        {bk.payment?.razorpay_payment_id
                          ? ` • Payment ID: ${bk.payment.razorpay_payment_id}`
                          : ''}
                      </div>
                    </div>
                    <span className="badge badge-orange">
                      {bk.booking_status} ({bk.payment?.payment_status || 'Created'})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      {deleteTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '0.5rem' }}>
              Delete Room Listing?
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.93rem', marginBottom: '1.5rem' }}>
              Are you sure you want to permanently delete &ldquo;{deleteTarget.room_title}&rdquo;
              and all of its uploaded photographs?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ backgroundColor: 'var(--danger)' }}
                disabled={busyId === deleteTarget.room_id}
                onClick={handleConfirmDelete}
              >
                {busyId === deleteTarget.room_id ? 'Deleting...' : 'Delete Room'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
