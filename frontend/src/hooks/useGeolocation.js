import { useCallback, useEffect, useRef, useState } from 'react';

export default function useGeolocation() {
  const [coords, setCoords] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [tracking, setTracking] = useState(false);
  const watchIdRef = useRef(null);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setTracking(false);
  }, []);

  useEffect(() => {
    return () => stopTracking();
  }, [stopTracking]);

  const requestCurrentLocation = useCallback((onSuccess) => {
    setError('');
    if (!navigator.geolocation) {
      setError('Browser geolocation is not supported on this device.');
      return;
    }

    setStatus('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextCoords = {
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        };
        setCoords(nextCoords);
        setStatus('Current location detected.');
        if (onSuccess) onSuccess(nextCoords);
      },
      (err) => {
        if (err.code === 1) {
          setError('Location permission denied. You can search or enter a location manually.');
        } else {
          setError('Unable to detect your GPS location. Please search manually.');
        }
        setStatus('');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  const toggleLiveTracking = useCallback(() => {
    if (tracking) {
      stopTracking();
      setStatus('Live location tracking paused.');
      return;
    }

    setError('');
    if (!navigator.geolocation) {
      setError('Browser geolocation is not supported on this device.');
      return;
    }

    setTracking(true);
    setStatus('Live GPS updates enabled...');
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setCoords({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
        setStatus('Live location active.');
      },
      () => {
        setError('Live location tracking was interrupted.');
        stopTracking();
      },
      { enableHighAccuracy: true, maximumAge: 10000 }
    );
  }, [tracking, stopTracking]);

  return {
    coords,
    setCoords,
    status,
    error,
    tracking,
    requestCurrentLocation,
    toggleLiveTracking,
    stopTracking,
  };
}
