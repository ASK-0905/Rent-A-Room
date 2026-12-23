import { SlidersHorizontal, RotateCcw } from 'lucide-react';

export default function FilterPanel({ filters, onChange, onReset, hasCoordinates }) {
  const handleField = (name, value) => {
    onChange({ ...filters, [name]: value });
  };

  return (
    <aside className="filter-panel">
      <div className="filter-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <SlidersHorizontal size={18} color="var(--primary-orange)" />
          <h2 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Filter &amp; Sort</h2>
        </div>
        <button
          type="button"
          className="btn btn-ghost"
          style={{ padding: '0.3rem 0.6rem', fontSize: '0.82rem' }}
          onClick={onReset}
        >
          <RotateCcw size={14} />
          Reset
        </button>
      </div>

      <div className="filter-grid">
        <div className="form-group">
          <label className="form-label" htmlFor="filter-sort">Sort By</label>
          <select
            id="filter-sort"
            className="form-input no-icon"
            value={filters.sort_by}
            onChange={(e) => handleField('sort_by', e.target.value)}
          >
            <option value="recently_added">Recently Added</option>
            <option value="nearest" disabled={!hasCoordinates}>
              Nearest First {!hasCoordinates ? '(Enable Location)' : ''}
            </option>
            <option value="lowest_rent">Lowest Rent</option>
            <option value="highest_rent">Highest Rent</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="filter-min-rent">Min Rent (&#8377;)</label>
          <input
            id="filter-min-rent"
            type="number"
            min="0"
            className="form-input no-icon"
            placeholder="e.g., 4000"
            value={filters.min_rent}
            onChange={(e) => handleField('min_rent', e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="filter-max-rent">Max Rent (&#8377;)</label>
          <input
            id="filter-max-rent"
            type="number"
            min="0"
            className="form-input no-icon"
            placeholder="e.g., 20000"
            value={filters.max_rent}
            onChange={(e) => handleField('max_rent', e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="filter-type">Room Type</label>
          <select
            id="filter-type"
            className="form-input no-icon"
            value={filters.room_type}
            onChange={(e) => handleField('room_type', e.target.value)}
          >
            <option value="">All Types</option>
            <option value="Single">Single</option>
            <option value="Shared">Shared</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="filter-furnished">Furnished Status</label>
          <select
            id="filter-furnished"
            className="form-input no-icon"
            value={filters.furnished}
            onChange={(e) => handleField('furnished', e.target.value)}
          >
            <option value="">Any Furnishing</option>
            <option value="Furnished">Furnished</option>
            <option value="Semi-Furnished">Semi-Furnished</option>
            <option value="Unfurnished">Unfurnished</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="filter-negotiable">Negotiable</label>
          <select
            id="filter-negotiable"
            className="form-input no-icon"
            value={filters.negotiable}
            onChange={(e) => handleField('negotiable', e.target.value)}
          >
            <option value="">Any</option>
            <option value="true">Negotiable Only</option>
            <option value="false">Fixed Rent Only</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="filter-water">Water Supply</label>
          <select
            id="filter-water"
            className="form-input no-icon"
            value={filters.water_supply}
            onChange={(e) => handleField('water_supply', e.target.value)}
          >
            <option value="">Any Quality</option>
            <option value="Best">Best</option>
            <option value="Good">Good</option>
            <option value="Bad">Bad</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="filter-electricity">Electricity</label>
          <select
            id="filter-electricity"
            className="form-input no-icon"
            value={filters.electricity}
            onChange={(e) => handleField('electricity', e.target.value)}
          >
            <option value="">Any Quality</option>
            <option value="Best">Best</option>
            <option value="Good">Good</option>
            <option value="Bad">Bad</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="filter-parking">Parking</label>
          <select
            id="filter-parking"
            className="form-input no-icon"
            value={filters.parking}
            onChange={(e) => handleField('parking', e.target.value)}
          >
            <option value="">Any</option>
            <option value="true">Parking Available</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="filter-bathroom">Attached Bathroom</label>
          <select
            id="filter-bathroom"
            className="form-input no-icon"
            value={filters.attached_bathroom}
            onChange={(e) => handleField('attached_bathroom', e.target.value)}
          >
            <option value="">Any</option>
            <option value="true">Attached Only</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="filter-radius">Distance (km)</label>
          <select
            id="filter-radius"
            className="form-input no-icon"
            value={filters.radius}
            onChange={(e) => handleField('radius', e.target.value)}
            disabled={!hasCoordinates}
          >
            <option value="">Any Distance</option>
            <option value="2">Within 2 km</option>
            <option value="5">Within 5 km</option>
            <option value="10">Within 10 km</option>
            <option value="25">Within 25 km</option>
          </select>
        </div>
      </div>
    </aside>
  );
}
