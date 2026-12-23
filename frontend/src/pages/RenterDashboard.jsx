import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  MapPin,
  List,
  Map,
  ArrowLeftRight,
  User,
  Compass,
  AlertCircle,
  Navigation,
  Search,
  X,
  MessageSquare,
  CreditCard,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import SearchBar from '../components/SearchBar';
import FilterPanel from '../components/FilterPanel';
import RoomCard from '../components/RoomCard';
import MapView from '../components/MapView';
import useGeolocation from '../hooks/useGeolocation';
import { useNotifications } from '../context/NotificationContext';
import { getSentEnquiries } from '../services/enquiryService';
import { getMyBookings } from '../services/paymentService';
import { searchRooms } from '../services/roomService';
import { searchLocations } from '../services/locationService';

const DEFAULT_FILTERS = {
  min_rent: '',
  max_rent: '',
  room_type: '',
  furnished: '',
  negotiable: '',
  water_supply: '',
  electricity: '',
  parking: '',
  attached_bathroom: '',
  radius: '',
  sort_by: 'recently_added',
};

export default function RenterDashboard() {
  const { user } = useAuth();
  const { lastEvent } = useNotifications();
  const navigate = useNavigate();

  const {
    coords,
    setCoords,
    status: geoStatus,
    error: geoError,
    tracking,
    requestCurrentLocation,
    toggleLiveTracking,
  } = useGeolocation();

  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [rooms, setRooms] = useState([]);
  const [sentEnquiries, setSentEnquiries] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('list');

  // SerpAPI location search suggestions
  const [placeSuggestions, setPlaceSuggestions] = useState([]);
  const [selectedPlaceLabel, setSelectedPlaceLabel] = useState('');
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [placeError, setPlaceError] = useState('');

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await searchRooms({
        q: !selectedPlaceLabel ? searchQuery.trim() || undefined : undefined,
        ...filters,
        latitude: coords?.latitude,
        longitude: coords?.longitude,
      });
      setRooms(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not fetch available rooms.');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedPlaceLabel, filters, coords]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  useEffect(() => {
    getSentEnquiries().then(setSentEnquiries).catch(() => {});
    getMyBookings().then(setBookings).catch(() => {});
  }, []);

  useEffect(() => {
    if (lastEvent?.type === 'room_availability_updated') {
      fetchRooms();
    }
    if (lastEvent?.type === 'enquiry_updated') {
      getSentEnquiries().then(setSentEnquiries).catch(() => {});
    }
  }, [lastEvent, fetchRooms]);

  const handleFindNearMe = () => {
    setSelectedPlaceLabel('');
    setPlaceSuggestions([]);
    requestCurrentLocation(() => {
      setFilters((prev) => ({ ...prev, sort_by: 'nearest' }));
    });
  };

  const handleSerpApiLocationSearch = async () => {
    const q = searchQuery.trim();
    if (q.length < 2) return;
    setSearchingPlaces(true);
    setPlaceError('');
    try {
      const suggestions = await searchLocations(q, coords);
      setPlaceSuggestions(suggestions);
      if (suggestions.length === 0) {
        setPlaceError(`No Google Maps locations found for "${q}". Showing database keyword matches.`);
      }
    } catch (err) {
      setPlaceSuggestions([]);
      setPlaceError(
        err.response?.data?.detail ||
          'Google Maps search unavailable right now; searching local database by keyword.'
      );
    } finally {
      setSearchingPlaces(false);
    }
  };

  const handlePickPlace = (place) => {
    setCoords({ latitude: place.latitude, longitude: place.longitude });
    setSelectedPlaceLabel(place.title);
    setPlaceSuggestions([]);
    setPlaceError('');
    setFilters((prev) => ({ ...prev, sort_by: 'nearest' }));
  };

  const handleClearLocation = () => {
    setCoords(null);
    setSelectedPlaceLabel('');
    setPlaceSuggestions([]);
    setPlaceError('');
    setFilters((prev) => ({ ...prev, sort_by: 'recently_added', radius: '' }));
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setFilters(DEFAULT_FILTERS);
    handleClearLocation();
  };

  return (
    <div>
      <Navbar />

      <main className="dashboard-page">
        <div className="container">
          <div className="dashboard-header">
            <div>
              <span className="section-badge">Renter Workspace</span>
              <h1 className="dashboard-title">
                Hello, {user?.full_name?.split(' ')[0]} &mdash; Find Your Next Room
              </h1>
              <p className="dashboard-subtitle">
                Discover available rooms using GPS, SerpAPI Google Maps location search, and interactive maps.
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
            </div>
          </div>

          <div className="panel-card" style={{ marginBottom: '1.25rem' }}>
            <SearchBar
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val);
                if (selectedPlaceLabel) setSelectedPlaceLabel('');
              }}
              onSubmit={() => fetchRooms()}
              showNearMe
              onNearMe={handleFindNearMe}
              buttonLabel="Search Rooms"
              placeholder="Enter city, area, or landmark (e.g., Madhapur, Koramangala)..."
            />

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                marginTop: '1rem',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={searchingPlaces || searchQuery.trim().length < 2}
                  onClick={handleSerpApiLocationSearch}
                >
                  <Search size={15} />
                  {searchingPlaces ? 'Finding Location...' : 'Find Location (Google Maps)'}
                </button>

                <button
                  type="button"
                  className={`btn ${tracking ? 'btn-primary' : 'btn-outline'}`}
                  onClick={toggleLiveTracking}
                >
                  <Navigation size={15} />
                  {tracking ? 'Live GPS On' : 'Live GPS Tracking'}
                </button>

                {coords && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={handleClearLocation}
                  >
                    <X size={15} />
                    Clear Location ({selectedPlaceLabel || `${coords.latitude}, ${coords.longitude}`})
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className={`btn ${viewMode === 'list' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setViewMode('list')}
                >
                  <List size={16} />
                  List View
                </button>
                <button
                  type="button"
                  className={`btn ${viewMode === 'map' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setViewMode('map')}
                >
                  <Map size={16} />
                  Map View
                </button>
              </div>
            </div>

            {(geoStatus || geoError || placeError) && (
              <div
                className={`alert ${geoError ? 'alert-error' : 'alert-info'}`}
                style={{ marginTop: '0.9rem', marginBottom: 0 }}
              >
                <MapPin size={16} />
                <span>{geoError || placeError || geoStatus}</span>
              </div>
            )}

            {placeSuggestions.length > 0 && (
              <div className="location-results-list">
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Select a location to find nearby rooms from our database:
                </div>
                {placeSuggestions.slice(0, 5).map((place, idx) => (
                  <button
                    key={`${place.place_id || idx}-${place.latitude}`}
                    type="button"
                    className="location-result-btn"
                    onClick={() => handlePickPlace(place)}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.93rem' }}>{place.title}</div>
                      {place.address && (
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                          {place.address}
                        </div>
                      )}
                    </div>
                    <span className="badge badge-orange">Use Location</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <FilterPanel
            filters={filters}
            onChange={setFilters}
            onReset={handleResetFilters}
            hasCoordinates={Boolean(coords)}
          />

          {error && (
            <div className="alert alert-error">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {viewMode === 'map' ? (
            <div className="panel-card" style={{ padding: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ fontWeight: 700 }}>
                  Interactive Room Map ({rooms.length} room{rooms.length === 1 ? '' : 's'} matched)
                </div>
                <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Click any orange price marker to preview and open room details.
                </span>
              </div>

              <MapView
                rooms={rooms}
                userLocation={coords}
                onSelectRoom={(id) => navigate(`/rooms/${id}`)}
                height="480px"
              />
            </div>
          ) : loading ? (
            <div className="rooms-grid">
              <div className="skeleton-card" />
              <div className="skeleton-card" />
              <div className="skeleton-card" />
            </div>
          ) : rooms.length === 0 ? (
            <div className="empty-state">
              <div className="feature-icon" style={{ margin: '0 auto 1rem' }}>
                <Compass size={24} />
              </div>
              <h2 className="feature-title">No Matching Available Rooms Found</h2>
              <p className="feature-desc" style={{ maxWidth: '520px', margin: '0.5rem auto 1rem' }}>
                Try widening your rent range, increasing the distance radius, or clearing filters.
              </p>
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleResetFilters}
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="rooms-grid">
              {rooms.map((room) => (
                <RoomCard
                  key={room.room_id}
                  room={room}
                  onViewDetails={(id) => navigate(`/rooms/${id}`)}
                />
              ))}
            </div>
          )}

          <section className="panel-card" style={{ marginTop: '2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <MessageSquare size={20} color="var(--primary-orange)" />
              <h2 className="feature-title" style={{ marginBottom: 0 }}>
                My Sent Enquiries ({sentEnquiries.length})
              </h2>
            </div>

            {sentEnquiries.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                You haven&apos;t sent any room enquiries yet. Open a room card to contact its owner.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: '0.75rem' }}>
                {sentEnquiries.map((enq) => (
                  <div
                    key={enq.enquiry_id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      padding: '0.85rem 1rem',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--ash-grey)',
                      backgroundColor: 'var(--background)',
                    }}
                  >
                    <div>
                      <Link
                        to={`/rooms/${enq.room_id}`}
                        style={{ fontWeight: 700, color: 'var(--text)' }}
                      >
                        {enq.room?.room_title || `Room #${enq.room_id}`}
                      </Link>
                      <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                        &ldquo;{enq.message}&rdquo;
                      </div>
                    </div>
                    <span className="badge badge-orange">{enq.enquiry_status}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="panel-card" style={{ marginTop: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <CreditCard size={20} color="var(--primary-orange)" />
              <h2 className="feature-title" style={{ marginBottom: 0 }}>
                My Booking Advance Payments ({bookings.length})
              </h2>
            </div>

            {bookings.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                No booking advance payments yet. Open a room page to reserve with Razorpay Test Mode.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: '0.75rem' }}>
                {bookings.map((bk) => (
                  <div
                    key={bk.booking_id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      padding: '0.85rem 1rem',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--ash-grey)',
                      backgroundColor: 'var(--background)',
                    }}
                  >
                    <div>
                      <Link
                        to={`/rooms/${bk.room_id}`}
                        style={{ fontWeight: 700, color: 'var(--text)' }}
                      >
                        {bk.room?.room_title || `Room #${bk.room_id}`}
                      </Link>
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                        Advance: &#8377;{Number(bk.advance_amount).toLocaleString('en-IN')}
                        {bk.payment?.razorpay_payment_id
                          ? ` • Payment ID: ${bk.payment.razorpay_payment_id}`
                          : ` • Order ID: ${bk.payment?.razorpay_order_id || '-'}`}
                      </div>
                    </div>
                    <span className="badge badge-orange">
                      {bk.booking_status} ({bk.payment?.payment_status || 'Pending'})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
