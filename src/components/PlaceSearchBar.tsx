import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  MapPin,
  X,
  Loader2,
  Navigation,
  Building2,
  Plane,
  Train,
  ShoppingBag,
  Hospital,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  Compass
} from 'lucide-react';
import { PlaceResult } from '../types.ts';

interface PlaceSearchBarProps {
  onSelectPlace: (place: PlaceResult, action?: 'view' | 'destination' | 'origin') => void;
  userLocation?: { lat: number; lng: number };
  placeholder?: string;
  className?: string;
  showQuickPills?: boolean;
}

// Quick destination shortcuts
const QUICK_DESTINATIONS = [
  { label: 'Airport', query: 'Chennai Airport', icon: '✈️' },
  { label: 'Tidel Park', query: 'Tidel Park', icon: '🏢' },
  { label: 'Marina Beach', query: 'Marina Beach', icon: '🌊' },
  { label: 'Central Station', query: 'Central Station', icon: '🚆' },
  { label: 'Phoenix Mall', query: 'Phoenix Marketcity', icon: '🛍️' },
  { label: 'Kathipara', query: 'Kathipara', icon: '🛣️' }
];

export const PlaceSearchBar: React.FC<PlaceSearchBarProps> = ({
  onSelectPlace,
  userLocation,
  placeholder = 'Search place, landmark, road or area (e.g. Marina Beach, Airport, Tidel Park)...',
  className = '',
  showQuickPills = true
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimerRef = useRef<any>(null);

  // Approximate distance in km
  const getDistanceKm = (targetLat: number, targetLng: number) => {
    if (!userLocation) return null;
    const R = 6371; // Earth radius in km
    const dLat = ((targetLat - userLocation.lat) * Math.PI) / 180;
    const dLon = ((targetLng - userLocation.lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((userLocation.lat * Math.PI) / 180) *
        Math.cos((targetLat * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c * 10) / 10;
  };

  const fetchPlaces = async (searchQuery: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/places/search?q=${encodeURIComponent(searchQuery)}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.places)) {
        setResults(data.places);
      } else {
        setResults([]);
      }
    } catch (err) {
      console.error('Error fetching places:', err);
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Debounced search when query changes
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (!isOpen) return;

    debounceTimerRef.current = setTimeout(() => {
      fetchPlaces(query);
    }, 220);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [query, isOpen]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleFocus = () => {
    setIsOpen(true);
    if (results.length === 0) {
      fetchPlaces(query);
    }
  };

  const handleClear = () => {
    setQuery('');
    setResults([]);
    setSelectedIndex(-1);
    fetchPlaces('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < results.length) {
        handleSelect(results[selectedIndex]);
      } else if (results.length > 0) {
        handleSelect(results[0]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.blur();
    }
  };

  const handleSelect = (place: PlaceResult, action: 'view' | 'destination' | 'origin' = 'view') => {
    setQuery(place.name);
    setIsOpen(false);
    onSelectPlace(place, action);
  };

  const handlePillClick = (presetQuery: string) => {
    setQuery(presetQuery);
    setIsOpen(true);
    fetchPlaces(presetQuery);
    inputRef.current?.focus();
  };

  const getCategoryIcon = (category: PlaceResult['category']) => {
    switch (category) {
      case 'Tech Park':
        return <Building2 className="w-4 h-4 text-cyan-600 shrink-0" />;
      case 'Transit Hub':
        return <Train className="w-4 h-4 text-indigo-600 shrink-0" />;
      case 'Commercial':
        return <ShoppingBag className="w-4 h-4 text-amber-600 shrink-0" />;
      case 'Hospital':
        return <Hospital className="w-4 h-4 text-red-600 shrink-0" />;
      case 'Intersection':
        return <Navigation className="w-4 h-4 text-blue-600 shrink-0" />;
      case 'Landmark':
      default:
        return <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />;
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Search Bar Input Container */}
      <div className="relative flex items-center bg-white/95 backdrop-blur-md rounded-2xl shadow-md border border-slate-200/90 hover:border-cyan-400 focus-within:border-cyan-500 focus-within:ring-2 focus-within:ring-cyan-500/20 transition-all">
        <div className="pl-3.5 pr-2 py-2 flex items-center justify-center text-slate-400">
          <Search className="w-4 h-4 text-cyan-600" />
        </div>

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full py-2.5 pr-9 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
        />

        {isLoading ? (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center text-cyan-600">
            <Loader2 className="w-4 h-4 animate-spin" />
          </div>
        ) : query ? (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
            title="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : null}
      </div>

      {/* Quick Search Preset Pills */}
      {showQuickPills && !isOpen && (
        <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-1 scrollbar-none text-[11px]">
          <span className="text-slate-500 font-semibold px-1 shrink-0 flex items-center gap-1">
            <Compass className="w-3 h-3 text-cyan-600" />
            <span>Popular:</span>
          </span>
          {QUICK_DESTINATIONS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => handlePillClick(p.query)}
              className="px-2.5 py-1 rounded-lg bg-white/90 hover:bg-cyan-50 text-slate-700 hover:text-cyan-800 border border-slate-200/80 hover:border-cyan-300 font-medium transition-all shrink-0 flex items-center gap-1 cursor-pointer shadow-2xs"
            >
              <span>{p.icon}</span>
              <span>{p.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Autocomplete Results Dropdown */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-white/98 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50 animate-fadeIn divide-y divide-slate-100">
          {/* Header info */}
          <div className="px-3.5 py-2 bg-slate-50/80 flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>
              {query ? `Search results for "${query}"` : 'Recommended Destinations & Hubs'}
            </span>
            <span>{results.length} found</span>
          </div>

          {/* Quick pills inside dropdown */}
          <div className="px-3 py-1.5 bg-slate-50/40 flex items-center gap-1.5 overflow-x-auto text-[11px] border-b border-slate-100">
            <span className="text-slate-400 font-medium shrink-0">Quick jump:</span>
            {QUICK_DESTINATIONS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => handlePillClick(p.query)}
                className="px-2 py-0.5 rounded-md bg-white text-slate-600 hover:text-cyan-700 hover:bg-cyan-50 border border-slate-200 text-[10px] font-medium transition-colors shrink-0 cursor-pointer"
              >
                {p.icon} {p.label}
              </button>
            ))}
          </div>

          {/* List items */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-50">
            {isLoading && results.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
                <Loader2 className="w-5 h-5 animate-spin text-cyan-600" />
                <span>Searching destinations and checking road safety...</span>
              </div>
            ) : results.length === 0 ? (
              <div className="py-8 px-4 text-center text-slate-500 text-xs">
                <p className="font-semibold text-slate-700">No places found matching "{query}"</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Try searching for a major landmark, tech park, metro station, or road name.
                </p>
              </div>
            ) : (
              results.map((place, idx) => {
                const isSelected = idx === selectedIndex;
                const dist = getDistanceKm(place.lat, place.lng);
                return (
                  <div
                    key={place.id || idx}
                    className={`p-3 transition-colors cursor-pointer group ${
                      isSelected ? 'bg-cyan-50/80' : 'hover:bg-slate-50'
                    }`}
                    onClick={() => handleSelect(place, 'view')}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="p-1.5 rounded-lg bg-slate-100 group-hover:bg-cyan-100 transition-colors mt-0.5">
                          {getCategoryIcon(place.category)}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-cyan-900 truncate">
                              {place.name}
                            </h4>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                              {place.category}
                            </span>
                            {dist !== null && (
                              <span className="text-[10px] text-slate-500 font-mono">
                                • {dist} km away
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                            {place.display_name}
                          </p>

                          {/* Nearby Road Hazard & Waterlogging Status */}
                          <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                            {place.submerged_hazards_count > 0 ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200">
                                <AlertTriangle className="w-3 h-3 text-red-600" />
                                <span>{place.submerged_hazards_count} Submerged Craters Nearby</span>
                              </span>
                            ) : place.nearby_hazards_count > 0 ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                <span>{place.nearby_hazards_count} Potholes within 1.5km</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                                <span>Safe Corridor (0 Hazards within 1.5km)</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Quick Route Actions */}
                      <div className="flex items-center gap-1 shrink-0 pt-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelect(place, 'destination');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-[11px] flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                          title="Calculate safe route to this destination"
                        >
                          <span>Route</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer keyboard hint */}
          <div className="px-3.5 py-1.5 bg-slate-50 flex items-center justify-between text-[10px] text-slate-400">
            <span>Use ↑ ↓ arrows to navigate • Enter to select • Esc to close</span>
            <span className="text-cyan-700 font-medium">Click "Route" for safe navigation</span>
          </div>
        </div>
      )}
    </div>
  );
};
