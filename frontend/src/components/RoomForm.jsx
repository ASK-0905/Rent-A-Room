import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Upload,
  Trash2,
  Star,
  Crosshair,
  AlertCircle,
  User,
  Save,
  Search,
} from 'lucide-react';
import MapView from './MapView';
import { useAuth } from '../context/AuthContext';
import { searchLocations } from '../services/locationService';
import { resolveImageUrl } from '../services/roomService';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

const DEFAULT_VALUES = {
  room_title: '',
  description: '',
  room_type: 'Single',
  monthly_rent: '',
  security_deposit: '0',
  is_negotiable: false,
  available_from: '',
  availability_status: 'Available',

  water_supply: 'Good',
  electricity: 'Good',
  furnished_status: 'Furnished',
  attached_bathroom: false,
  parking: false,
  wifi: false,
  kitchen_available: false,
  other_facilities: '',

  country: 'India',
  state: '',
  city: '',
  locality: '',
  pincode: '',
  address: '',
  latitude: '',
  longitude: '',
};

export default function RoomForm({
  initialData = null,
  isEdit = false,
  onSubmit,
  onDeleteExistingImage,
  onSetPrimaryExistingImage,
  submitting = false,
  serverError = '',
}) {
  const { user } = useAuth();
  const [formData, setFormData] = useState(DEFAULT_VALUES);
  const [newImages, setNewImages] = useState([]); // { file, previewUrl }
  const [primaryNewIndex, setPrimaryNewIndex] = useState(0);
  const [validationError, setValidationError] = useState('');
  const [geoStatus, setGeoStatus] = useState('');
  const [mapQuery, setMapQuery] = useState('');
  const [mapSuggestions, setMapSuggestions] = useState([]);
  const [searchingMap, setSearchingMap] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData({
        room_title: initialData.room_title || '',
        description: initialData.description || '',
        room_type: initialData.room_type || 'Single',
        monthly_rent: initialData.monthly_rent ?? '',
        security_deposit: initialData.security_deposit ?? '0',
        is_negotiable: Boolean(initialData.is_negotiable),
        available_from: initialData.available_from || '',
        availability_status: initialData.availability_status || 'Available',
        water_supply: initialData.water_supply || 'Good',
        electricity: initialData.electricity || 'Good',
        furnished_status: initialData.furnished_status || 'Furnished',
        attached_bathroom: Boolean(initialData.attached_bathroom),
        parking: Boolean(initialData.parking),
        wifi: Boolean(initialData.wifi),
        kitchen_available: Boolean(initialData.kitchen_available),
        other_facilities: initialData.other_facilities || '',
        country: initialData.country || 'India',
        state: initialData.state || '',
        city: initialData.city || '',
        locality: initialData.locality || '',
        pincode: initialData.pincode || '',
        address: initialData.address || '',
        latitude: initialData.latitude ?? '',
        longitude: initialData.longitude ?? '',
      });
    }
  }, [initialData]);

  useEffect(() => {
    return () => {
      newImages.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [newImages]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleFileSelect = (e) => {
    setValidationError('');
    const chosen = Array.from(e.target.files || []);
    if (!chosen.length) return;

    const validItems = [];
    for (const file of chosen) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setValidationError(`'${file.name}' is not a supported format (JPG, PNG, or WEBP only).`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        setValidationError(`'${file.name}' exceeds the 5 MB size limit.`);
        continue;
      }
      validItems.push({
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (validItems.length) {
      setNewImages((prev) => [...prev, ...validItems]);
    }
    e.target.value = '';
  };

  const removeNewImage = (indexToRemove) => {
    setNewImages((prev) => {
      const target = prev[indexToRemove];
      if (target) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((_, idx) => idx !== indexToRemove);
      if (primaryNewIndex >= next.length) {
        setPrimaryNewIndex(0);
      }
      return next;
    });
  };

  const handleUseCurrentLocation = () => {
    setGeoStatus('');
    if (!navigator.geolocation) {
      setGeoStatus('Browser geolocation is not supported on this device.');
      return;
    }

    setGeoStatus('Detecting current coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFormData((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setGeoStatus('Coordinates captured from your current location.');
      },
      () => {
        setGeoStatus('Location permission denied. Enter latitude and longitude manually.');
      }
    );
  };

  const handleSearchAddressOnMap = async () => {
    const q = mapQuery.trim() || `${formData.locality} ${formData.city}`.trim();
    if (q.length < 2) {
      setGeoStatus('Enter an area, landmark, or city to search on Google Maps.');
      return;
    }
    setSearchingMap(true);
    setGeoStatus('');
    try {
      const results = await searchLocations(q);
      setMapSuggestions(results);
      if (results.length === 0) {
        setGeoStatus('No matching Google Maps places found. Click directly on the map to drop a pin.');
      }
    } catch (err) {
      setMapSuggestions([]);
      setGeoStatus(
        err.response?.data?.detail ||
          'Google Maps search unavailable. Click directly on the interactive map below to pin your room.'
      );
    } finally {
      setSearchingMap(false);
    }
  };

  const handleSelectMapSuggestion = (place) => {
    setFormData((prev) => ({
      ...prev,
      latitude: place.latitude.toFixed(6),
      longitude: place.longitude.toFixed(6),
      address: prev.address || place.address || place.title,
    }));
    setMapSuggestions([]);
    setGeoStatus(`Pinned "${place.title}" on map. Drag the pin or click the map to fine-tune.`);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError('');

    if (formData.room_title.trim().length < 3) {
      setValidationError('Room title must be at least 3 characters.');
      return;
    }
    if (formData.description.trim().length < 10) {
      setValidationError('Room description must be at least 10 characters.');
      return;
    }
    if (!formData.monthly_rent || Number(formData.monthly_rent) <= 0) {
      setValidationError('Monthly rent must be greater than 0.');
      return;
    }
    if (
      !formData.state.trim() ||
      !formData.city.trim() ||
      !formData.locality.trim() ||
      !formData.pincode.trim() ||
      !formData.address.trim()
    ) {
      setValidationError('Please complete all required location fields.');
      return;
    }

    const payload = {
      room_title: formData.room_title.trim(),
      description: formData.description.trim(),
      room_type: formData.room_type,
      monthly_rent: Number(formData.monthly_rent),
      security_deposit: Number(formData.security_deposit || 0),
      is_negotiable: Boolean(formData.is_negotiable),
      available_from: formData.available_from || null,
      availability_status: formData.availability_status,
      water_supply: formData.water_supply,
      electricity: formData.electricity,
      furnished_status: formData.furnished_status,
      attached_bathroom: Boolean(formData.attached_bathroom),
      parking: Boolean(formData.parking),
      wifi: Boolean(formData.wifi),
      kitchen_available: Boolean(formData.kitchen_available),
      other_facilities: formData.other_facilities.trim() || null,
      country: formData.country.trim() || 'India',
      state: formData.state.trim(),
      city: formData.city.trim(),
      locality: formData.locality.trim(),
      pincode: formData.pincode.trim(),
      address: formData.address.trim(),
      latitude: formData.latitude !== '' ? Number(formData.latitude) : null,
      longitude: formData.longitude !== '' ? Number(formData.longitude) : null,
    };

    onSubmit(
      payload,
      newImages.map((item) => item.file),
      newImages.length > 0 ? primaryNewIndex : null
    );
  };

  const existingImages = initialData?.images || [];

  return (
    <form onSubmit={handleSubmit}>
      {(validationError || serverError) && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{validationError || serverError}</span>
        </div>
      )}

      {/* Section 1: Basic Room Information */}
      <section className="form-section-card">
        <h2 className="form-section-title">1. Basic Room Information</h2>
        <p className="form-section-subtitle">
          Provide clear pricing, room type, and availability details.
        </p>

        <div className="form-group">
          <label className="form-label" htmlFor="room_title">Room Title *</label>
          <input
            id="room_title"
            name="room_title"
            type="text"
            className="form-input no-icon"
            placeholder="e.g., Bright Furnished Single Room Near Hitech City Metro"
            value={formData.room_title}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="description">Room Description *</label>
          <textarea
            id="description"
            name="description"
            rows={4}
            className="form-input no-icon"
            placeholder="Describe room size, ventilation, neighborhood highlights, and house rules..."
            value={formData.description}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-grid-3">
          <div className="form-group">
            <label className="form-label" htmlFor="room_type">Room Type *</label>
            <select
              id="room_type"
              name="room_type"
              className="form-input no-icon"
              value={formData.room_type}
              onChange={handleChange}
            >
              <option value="Single">Single</option>
              <option value="Shared">Shared</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="monthly_rent">Monthly Rent (&#8377;) *</label>
            <input
              id="monthly_rent"
              name="monthly_rent"
              type="number"
              min="1"
              className="form-input no-icon"
              placeholder="e.g., 12000"
              value={formData.monthly_rent}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="security_deposit">Security Deposit (&#8377;)</label>
            <input
              id="security_deposit"
              name="security_deposit"
              type="number"
              min="0"
              className="form-input no-icon"
              placeholder="e.g., 20000"
              value={formData.security_deposit}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="form-grid-3">
          <div className="form-group">
            <label className="form-label" htmlFor="available_from">Available From</label>
            <input
              id="available_from"
              name="available_from"
              type="date"
              className="form-input no-icon"
              value={formData.available_from}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="is_negotiable">Rent Negotiable</label>
            <select
              id="is_negotiable"
              name="is_negotiable"
              className="form-input no-icon"
              value={formData.is_negotiable ? 'yes' : 'no'}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  is_negotiable: e.target.value === 'yes',
                }))
              }
            >
              <option value="no">No (Fixed Rent)</option>
              <option value="yes">Yes (Negotiable)</option>
            </select>
          </div>

          {isEdit && (
            <div className="form-group">
              <label className="form-label" htmlFor="availability_status">Listing Status</label>
              <select
                id="availability_status"
                name="availability_status"
                className="form-input no-icon"
                value={formData.availability_status}
                onChange={handleChange}
              >
                <option value="Available">Available</option>
                <option value="Rented">Rented</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Facilities */}
      <section className="form-section-card">
        <h2 className="form-section-title">2. Facilities &amp; Utilities</h2>
        <p className="form-section-subtitle">
          Help renters compare water supply, electricity reliability, and amenities.
        </p>

        <div className="form-grid-3">
          <div className="form-group">
            <label className="form-label" htmlFor="water_supply">Water Supply *</label>
            <select
              id="water_supply"
              name="water_supply"
              className="form-input no-icon"
              value={formData.water_supply}
              onChange={handleChange}
            >
              <option value="Best">Best</option>
              <option value="Good">Good</option>
              <option value="Bad">Bad</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="electricity">Electricity *</label>
            <select
              id="electricity"
              name="electricity"
              className="form-input no-icon"
              value={formData.electricity}
              onChange={handleChange}
            >
              <option value="Best">Best</option>
              <option value="Good">Good</option>
              <option value="Bad">Bad</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="furnished_status">Furnishing *</label>
            <select
              id="furnished_status"
              name="furnished_status"
              className="form-input no-icon"
              value={formData.furnished_status}
              onChange={handleChange}
            >
              <option value="Furnished">Furnished</option>
              <option value="Semi-Furnished">Semi-Furnished</option>
              <option value="Unfurnished">Unfurnished</option>
            </select>
          </div>
        </div>

        <div className="form-group">
          <span className="form-label">Included Amenities</span>
          <div className="checkbox-grid">
            <label className={`checkbox-card ${formData.attached_bathroom ? 'checked' : ''}`}>
              <input
                type="checkbox"
                name="attached_bathroom"
                checked={formData.attached_bathroom}
                onChange={handleChange}
              />
              Attached Bathroom
            </label>

            <label className={`checkbox-card ${formData.parking ? 'checked' : ''}`}>
              <input
                type="checkbox"
                name="parking"
                checked={formData.parking}
                onChange={handleChange}
              />
              Parking
            </label>

            <label className={`checkbox-card ${formData.wifi ? 'checked' : ''}`}>
              <input
                type="checkbox"
                name="wifi"
                checked={formData.wifi}
                onChange={handleChange}
              />
              Wi-Fi
            </label>

            <label className={`checkbox-card ${formData.kitchen_available ? 'checked' : ''}`}>
              <input
                type="checkbox"
                name="kitchen_available"
                checked={formData.kitchen_available}
                onChange={handleChange}
              />
              Kitchen Available
            </label>
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" htmlFor="other_facilities">Other Facilities</label>
          <input
            id="other_facilities"
            name="other_facilities"
            type="text"
            className="form-input no-icon"
            placeholder="e.g., Washing Machine, Geyser, 24/7 Security, Power Backup"
            value={formData.other_facilities}
            onChange={handleChange}
          />
        </div>
      </section>

      {/* Section 3: Location Details */}
      <section className="form-section-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
          <div>
            <h2 className="form-section-title">3. Location Details</h2>
            <p className="form-section-subtitle" style={{ marginBottom: 0 }}>
              Add your room&apos;s address and coordinates (interactive map &amp; SerpAPI picker will enhance this in Stage 7).
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleUseCurrentLocation}
          >
            <Crosshair size={16} />
            Use Current Coordinates
          </button>
        </div>

        {geoStatus && (
          <div className="alert alert-info" style={{ marginBottom: '1rem' }}>
            <span>{geoStatus}</span>
          </div>
        )}

        <div className="form-grid-3">
          <div className="form-group">
            <label className="form-label" htmlFor="country">Country *</label>
            <input
              id="country"
              name="country"
              type="text"
              className="form-input no-icon"
              value={formData.country}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="state">State *</label>
            <input
              id="state"
              name="state"
              type="text"
              className="form-input no-icon"
              placeholder="e.g., Telangana"
              value={formData.state}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="city">City *</label>
            <input
              id="city"
              name="city"
              type="text"
              className="form-input no-icon"
              placeholder="e.g., Hyderabad"
              value={formData.city}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="locality">Area / Locality *</label>
            <input
              id="locality"
              name="locality"
              type="text"
              className="form-input no-icon"
              placeholder="e.g., Madhapur"
              value={formData.locality}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="pincode">PIN Code *</label>
            <input
              id="pincode"
              name="pincode"
              type="text"
              className="form-input no-icon"
              placeholder="e.g., 500081"
              value={formData.pincode}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="address">Complete Address *</label>
          <input
            id="address"
            name="address"
            type="text"
            className="form-input no-icon"
            placeholder="House/Flat No., Street, Landmark"
            value={formData.address}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-grid-2" style={{ marginBottom: '1.15rem' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="latitude">Latitude</label>
            <input
              id="latitude"
              name="latitude"
              type="number"
              step="any"
              className="form-input no-icon"
              placeholder="e.g., 17.448583"
              value={formData.latitude}
              onChange={handleChange}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="longitude">Longitude</label>
            <input
              id="longitude"
              name="longitude"
              type="number"
              step="any"
              className="form-input no-icon"
              placeholder="e.g., 78.390803"
              value={formData.longitude}
              onChange={handleChange}
            />
          </div>
        </div>

        <div style={{ borderTop: '1px solid var(--ash-light)', paddingTop: '1rem' }}>
          <label className="form-label" htmlFor="map-address-search">
            Search &amp; Pin Location on Interactive Map
          </label>
          <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
            <input
              id="map-address-search"
              type="text"
              className="form-input no-icon"
              style={{ flex: 1, minWidth: '220px' }}
              placeholder="Search landmark, street, or locality via Google Maps..."
              value={mapQuery}
              onChange={(e) => setMapQuery(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-outline"
              disabled={searchingMap}
              onClick={handleSearchAddressOnMap}
            >
              <Search size={15} />
              {searchingMap ? 'Searching...' : 'Search Location'}
            </button>
          </div>

          {mapSuggestions.length > 0 && (
            <div className="location-results-list" style={{ marginBottom: '0.85rem' }}>
              {mapSuggestions.slice(0, 4).map((place, idx) => (
                <button
                  key={`${place.place_id || idx}-${place.latitude}`}
                  type="button"
                  className="location-result-btn"
                  onClick={() => handleSelectMapSuggestion(place)}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{place.title}</div>
                    {place.address && (
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        {place.address}
                      </div>
                    )}
                  </div>
                  <span className="badge badge-orange">Pin Here</span>
                </button>
              ))}
            </div>
          )}

          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '0.6rem' }}>
            Click anywhere on the map (or drag the orange pin) to set exact room coordinates.
          </p>
          <MapView
            pickerMode
            selectedLocation={
              formData.latitude !== '' && formData.longitude !== ''
                ? {
                    latitude: Number(formData.latitude),
                    longitude: Number(formData.longitude),
                  }
                : null
            }
            onPickLocation={(picked) => {
              setFormData((prev) => ({
                ...prev,
                latitude: String(picked.latitude),
                longitude: String(picked.longitude),
              }));
              setGeoStatus(`Pin updated to ${picked.latitude}, ${picked.longitude}`);
            }}
            height="300px"
          />
        </div>
      </section>

      {/* Section 4: Room Images */}
      <section className="form-section-card">
        <h2 className="form-section-title">4. Room Photographs</h2>
        <p className="form-section-subtitle">
          Upload multiple JPG, PNG, or WEBP photos (up to 5 MB each) and select a primary display photo.
        </p>

        {isEdit && existingImages.length > 0 && (
          <div style={{ marginBottom: '1.25rem' }}>
            <div className="form-label">Saved Photographs</div>
            <div className="image-preview-grid">
              {existingImages.map((img) => (
                <div
                  key={img.image_id}
                  className={`image-preview-card ${img.is_primary ? 'primary' : ''}`}
                >
                  <img
                    src={resolveImageUrl(img.image_path)}
                    alt="Saved room"
                    className="image-preview-thumb"
                  />
                  <div className="image-preview-actions">
                    <button
                      type="button"
                      className={`btn ${img.is_primary ? 'btn-primary' : 'btn-outline'}`}
                      style={{ padding: '0.35rem 0.6rem', fontSize: '0.75rem' }}
                      onClick={() =>
                        onSetPrimaryExistingImage && onSetPrimaryExistingImage(img.image_id)
                      }
                    >
                      <Star size={12} />
                      {img.is_primary ? 'Primary' : 'Make Primary'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ padding: '0.35rem 0.55rem', color: 'var(--danger)' }}
                      onClick={() =>
                        onDeleteExistingImage && onDeleteExistingImage(img.image_id)
                      }
                      aria-label="Delete saved image"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <label className="upload-dropzone" style={{ display: 'block' }}>
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            multiple
            onChange={handleFileSelect}
            style={{ display: 'none' }}
          />
          <Upload size={28} color="var(--primary-orange)" style={{ margin: '0 auto 0.5rem' }} />
          <div style={{ fontWeight: 700, color: 'var(--text)' }}>
            Click to select room photographs
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            JPG, JPEG, PNG, WEBP &bull; Max 5 MB per photo
          </div>
        </label>

        {newImages.length > 0 && (
          <div className="image-preview-grid">
            {newImages.map((item, index) => (
              <div
                key={item.previewUrl}
                className={`image-preview-card ${primaryNewIndex === index ? 'primary' : ''}`}
              >
                <img
                  src={item.previewUrl}
                  alt={`Preview ${index + 1}`}
                  className="image-preview-thumb"
                />
                <div className="image-preview-actions">
                  <button
                    type="button"
                    className={`btn ${primaryNewIndex === index ? 'btn-primary' : 'btn-outline'}`}
                    style={{ padding: '0.35rem 0.6rem', fontSize: '0.75rem' }}
                    onClick={() => setPrimaryNewIndex(index)}
                  >
                    <Star size={12} />
                    {primaryNewIndex === index ? 'Primary' : 'Set Primary'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: '0.35rem 0.55rem', color: 'var(--danger)' }}
                    onClick={() => removeNewImage(index)}
                    aria-label="Remove selected image"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 5: Owner Information */}
      <section className="form-section-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
          <div>
            <h2 className="form-section-title">5. Owner Contact Information</h2>
            <p className="form-section-subtitle" style={{ marginBottom: 0 }}>
              Automatically retrieved from your account profile.
            </p>
          </div>
          <Link to="/profile" className="btn btn-outline">
            <User size={15} />
            Update Profile
          </Link>
        </div>

        <div className="form-grid-3">
          <div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Owner Name</div>
            <div style={{ fontWeight: 700 }}>{user?.full_name}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Mobile Number</div>
            <div style={{ fontWeight: 700 }}>{user?.phone_number}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Email Address</div>
            <div style={{ fontWeight: 700 }}>{user?.email}</div>
          </div>
        </div>
      </section>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.85rem' }}>
        <Link to="/owner/dashboard" className="btn btn-outline btn-lg">
          Cancel
        </Link>
        <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
          <Save size={18} />
          {submitting
            ? isEdit
              ? 'Saving Changes...'
              : 'Publishing Room...'
            : isEdit
            ? 'Save Room Changes'
            : 'Publish Room Listing'}
        </button>
      </div>
    </form>
  );
}
