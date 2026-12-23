import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const DEFAULT_CENTER = [17.4485, 78.3908];

function createPinIcon(label, variant = 'room') {
  const isUser = variant === 'user';
  const bg = isUser ? '#1F2937' : '#F97316';
  const border = isUser ? '#FB923C' : '#FFFFFF';

  return L.divIcon({
    className: 'custom-map-pin',
    html: `<div style="
      background:${bg};
      color:#FFFFFF;
      border:2px solid ${border};
      border-radius:9999px;
      padding:${isUser ? '6px 10px' : '4px 9px'};
      font-size:12px;
      font-weight:700;
      white-space:nowrap;
      box-shadow:0 4px 12px rgba(15,23,42,0.28);
      transform:translate(-50%, -50%);
    ">${label}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function escapeHtml(text) {
  return String(text || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export default function MapView({
  rooms = [],
  userLocation = null,
  selectedLocation = null,
  pickerMode = false,
  onPickLocation = null,
  onSelectRoom = null,
  height = '420px',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const onPickRef = useRef(onPickLocation);
  const onSelectRoomRef = useRef(onSelectRoom);

  useEffect(() => {
    onPickRef.current = onPickLocation;
  }, [onPickLocation]);

  useEffect(() => {
    onSelectRoomRef.current = onSelectRoom;
  }, [onSelectRoom]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter = selectedLocation?.latitude && selectedLocation?.longitude
      ? [selectedLocation.latitude, selectedLocation.longitude]
      : userLocation?.latitude && userLocation?.longitude
      ? [userLocation.latitude, userLocation.longitude]
      : DEFAULT_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 13,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    if (pickerMode) {
      map.on('click', (e) => {
        if (onPickRef.current) {
          onPickRef.current({
            latitude: Number(e.latlng.lat.toFixed(6)),
            longitude: Number(e.latlng.lng.toFixed(6)),
          });
        }
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [pickerMode]);

  // Sync markers whenever rooms, userLocation, or selectedLocation change
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    const bounds = [];

    if (userLocation?.latitude !== undefined && userLocation?.longitude !== undefined) {
      const latLng = [Number(userLocation.latitude), Number(userLocation.longitude)];
      bounds.push(latLng);
      L.marker(latLng, { icon: createPinIcon('You', 'user') })
        .bindPopup('<strong>Your Current / Search Location</strong>')
        .addTo(layerGroup);
    }

    if (pickerMode && selectedLocation?.latitude && selectedLocation?.longitude) {
      const latLng = [Number(selectedLocation.latitude), Number(selectedLocation.longitude)];
      bounds.push(latLng);
      const marker = L.marker(latLng, {
        icon: createPinIcon('Selected Room Pin', 'room'),
        draggable: true,
      })
        .bindPopup('Drag pin or click map to adjust room coordinates')
        .addTo(layerGroup);

      marker.on('dragend', (event) => {
        const pos = event.target.getLatLng();
        if (onPickRef.current) {
          onPickRef.current({
            latitude: Number(pos.lat.toFixed(6)),
            longitude: Number(pos.lng.toFixed(6)),
          });
        }
      });
    }

    rooms.forEach((room) => {
      if (room.latitude === null || room.latitude === undefined || room.longitude === null || room.longitude === undefined) {
        return;
      }
      const latLng = [Number(room.latitude), Number(room.longitude)];
      bounds.push(latLng);

      const rentLabel = `&#8377;${Number(room.monthly_rent).toLocaleString('en-IN')}`;
      const marker = L.marker(latLng, { icon: createPinIcon(rentLabel, 'room') });

      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '200px';
      popupEl.innerHTML = `
        <div style="font-weight:700;font-size:14px;color:#1F2937;margin-bottom:4px;">
          ${escapeHtml(room.room_title)}
        </div>
        <div style="font-weight:800;color:#F97316;font-size:14px;margin-bottom:4px;">
          ${rentLabel} / month
        </div>
        <div style="font-size:12px;color:#6B7280;margin-bottom:8px;">
          ${escapeHtml(room.locality)}, ${escapeHtml(room.city)}
          ${room.distance_km !== null && room.distance_km !== undefined ? `<br/><strong>${Number(room.distance_km).toFixed(1)} km away</strong>` : ''}
        </div>
      `;

      if (onSelectRoomRef.current) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'View Room Details';
        btn.style.cssText =
          'width:100%;padding:6px 10px;background:#F97316;color:#fff;border:none;border-radius:6px;font-weight:600;cursor:pointer;font-size:12px;';
        btn.onclick = () => onSelectRoomRef.current(room.room_id);
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl).addTo(layerGroup);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 15 });
    }
  }, [rooms, userLocation, selectedLocation, pickerMode]);

  return (
    <div
      ref={containerRef}
      className="leaflet-map-box"
      style={{ height, width: '100%' }}
    />
  );
}
