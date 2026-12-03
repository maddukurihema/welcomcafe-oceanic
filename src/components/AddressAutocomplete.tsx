import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapPin, Search } from 'lucide-react';

interface AddressAutocompleteProps {
  value: string;
  onChangeText: (text: string) => void;
  onSelectLocation: (place: {
    formattedAddress: string;
    lat: number;
    lng: number;
  }) => void;
}

interface PlaceSuggestionItem {
  placePrediction?: {
    text: { text: string };
    toPlace: () => {
      fetchFields: (opts: { fields: string[] }) => Promise<void>;
      formattedAddress?: string;
      location?: { lat: () => number; lng: () => number };
    };
  };
}

function isMapsQuotaError(err: unknown): boolean {
  const text = String(err || '');
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('OverQuotaMapError') ||
    text.includes('429')
  );
}

export function AddressAutocomplete({
  value,
  onChangeText,
  onSelectLocation,
}: AddressAutocompleteProps) {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<unknown>(null);
  const [suggestions, setSuggestions] = useState<PlaceSuggestionItem[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!placesLib || !value.trim() || value.trim().length < 3) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib as unknown as {
      AutocompleteSessionToken: new () => unknown;
      AutocompleteSuggestion: {
        fetchAutocompleteSuggestions: (req: unknown) => Promise<{
          suggestions?: PlaceSuggestionItem[];
        }>;
      };
    };

    if (!sessionTokenRef.current) {
      sessionTokenRef.current = new AutocompleteSessionToken();
    }

    const timer = setTimeout(() => {
      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: value,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ['in'],
        locationBias: {
          center: { lat: 17.7120052, lng: 83.3153077 },
          radius: 25000,
        },
      })
        .then((res) => {
          if (!cancelled) {
            setSuggestions(res.suggestions || []);
            setOpen(true);
          }
        })
        .catch((err) => {
          if (isMapsQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          if (!cancelled) setSuggestions([]);
        });
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [placesLib, value]);

  const handleSelect = async (suggestion: PlaceSuggestionItem) => {
    if (!placesLib || !suggestion.placePrediction) return;
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['formattedAddress', 'location', 'displayName'],
      });

      const loc = place.location;
      const addr =
        place.formattedAddress || suggestion.placePrediction.text.text;
      if (loc) {
        onSelectLocation({
          formattedAddress: addr,
          lat: loc.lat(),
          lng: loc.lng(),
        });
      } else {
        onChangeText(addr);
      }
      sessionTokenRef.current = null;
      setSuggestions([]);
      setOpen(false);
    } catch (err) {
      if (isMapsQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      console.error('Failed to resolve selected place:', err);
    }
  };

  return (
    <div className="relative">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChangeText(e.target.value)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder="Search street or landmark in Visakhapatnam..."
          className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#124E78]"
        />
      </div>

      {open && suggestions.length > 0 && (
        <ul className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
          {suggestions.map((s, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => handleSelect(s)}
                className="w-full text-left px-3.5 py-2.5 text-sm hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-[#124E78] shrink-0 mt-0.5" />
                <span className="text-slate-700">
                  {s.placePrediction?.text.text}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
