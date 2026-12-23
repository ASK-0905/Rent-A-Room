import { MapPin, Droplets, Zap, ArrowRight, Compass } from 'lucide-react';
import { resolveImageUrl } from '../services/roomService';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=80';

export default function RoomCard({ room, onViewDetails }) {
  const {
    room_id,
    room_title,
    monthly_rent,
    locality,
    city,
    room_type,
    is_negotiable,
    water_supply,
    electricity,
    distance_km,
    primary_image,
  } = room;

  const resolvedImg = resolveImageUrl(primary_image) || FALLBACK_IMAGE;

  return (
    <article className="room-card">
      <div className="room-card-media">
        <img
          src={resolvedImg}
          alt={room_title}
          className="room-card-img"
          loading="lazy"
        />
        <div className="room-card-badges">
          <span className="badge badge-dark">{room_type} Room</span>
          <span className={`badge ${is_negotiable ? 'badge-orange' : 'badge-ash'}`}>
            {is_negotiable ? 'Negotiable' : 'Fixed Rent'}
          </span>
        </div>
      </div>

      <div className="room-card-body">
        <div className="room-card-price-row">
          <div className="room-price">
            &#8377;{Number(monthly_rent).toLocaleString('en-IN')}
            <span> / month</span>
          </div>
          {distance_km !== undefined && distance_km !== null && (
            <span className="badge badge-orange">
              <Compass size={12} />
              {Number(distance_km).toFixed(1)} km away
            </span>
          )}
        </div>

        <h3 className="room-card-title">{room_title}</h3>

        <div className="room-card-location">
          <MapPin size={15} color="var(--primary-orange)" />
          <span>
            {locality}
            {city ? `, ${city}` : ''}
          </span>
        </div>

        <div className="room-card-utilities">
          <span className="utility-pill">
            <Droplets size={14} color="var(--primary-orange)" />
            Water: {water_supply || 'Good'}
          </span>
          <span className="utility-pill">
            <Zap size={14} color="var(--primary-orange)" />
            Electricity: {electricity || 'Good'}
          </span>
        </div>

        <div className="room-card-footer">
          <button
            type="button"
            className="btn btn-outline btn-full"
            onClick={() => onViewDetails && onViewDetails(room_id)}
          >
            View Details
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}
