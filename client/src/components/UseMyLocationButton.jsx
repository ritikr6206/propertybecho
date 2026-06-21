import React, { useState } from 'react';
import { Crosshair, Loader2 } from 'lucide-react';

const UseMyLocationButton = ({ onLocation, className = '' }) => {
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState('');

  const handleClick = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }

    setDetecting(true);
    setError('');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = parseFloat(pos.coords.latitude.toFixed(6));
        const lng = parseFloat(pos.coords.longitude.toFixed(6));
        setDetecting(false);
        if (onLocation) {
          onLocation({ lat, lng });
        }
      },
      (err) => {
        setDetecting(false);
        switch (err.code) {
          case err.PERMISSION_DENIED:
            setError('Location permission denied. Please allow access in browser settings.');
            break;
          case err.POSITION_UNAVAILABLE:
            setError('Location unavailable. Please try again.');
            break;
          case err.TIMEOUT:
            setError('Location request timed out. Please try again.');
            break;
          default:
            setError('An unknown error occurred.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  return (
    <div className="inline-flex flex-col items-start">
      <button
        type="button"
        onClick={handleClick}
        disabled={detecting}
        className={`
          inline-flex items-center gap-2 px-4 py-2 text-sm font-medium
          text-gray-700 bg-white border border-gray-300 rounded-lg
          hover:bg-gray-50 hover:border-gray-400 hover:text-primary-600
          active:bg-gray-100
          transition-all duration-200
          disabled:opacity-50 disabled:cursor-not-allowed
          focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-1
          ${className}
        `}
      >
        {detecting ? (
          <Loader2 className="h-4 w-4 animate-spin text-primary-600" />
        ) : (
          <Crosshair className="h-4 w-4" />
        )}
        {detecting ? 'Detecting location...' : 'Use My Location'}
      </button>
      {error && (
        <p className="mt-1.5 text-xs text-red-600">{error}</p>
      )}
    </div>
  );
};

export default UseMyLocationButton;
