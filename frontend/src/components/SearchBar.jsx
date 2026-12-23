import { MapPin, Search, Crosshair } from 'lucide-react';

export default function SearchBar({
  value,
  onChange,
  onSubmit,
  onNearMe,
  placeholder = 'Enter a city, area, or locality (e.g., Madhapur, Koramangala)...',
  buttonLabel = 'Search Rooms',
  showNearMe = false,
}) {
  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (onSubmit) {
      onSubmit(value);
    }
  };

  return (
    <form className="search-bar" onSubmit={handleFormSubmit}>
      <div className="search-input-wrap">
        <MapPin size={20} color="var(--primary-orange)" />
        <input
          type="text"
          className="search-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label="Search rooms by city, area, or locality"
        />
      </div>

      {showNearMe && onNearMe && (
        <button
          type="button"
          className="btn btn-outline"
          onClick={onNearMe}
        >
          <Crosshair size={16} />
          Near Me
        </button>
      )}

      <button type="submit" className="btn btn-primary">
        <Search size={17} />
        {buttonLabel}
      </button>
    </form>
  );
}
