import { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';

export const WELCOMCAFE_COORDS = { lat: 17.7120052, lng: 83.3153077 };

interface LatLngLiteral {
  lat: number;
  lng: number;
}

interface PolylineInstance {
  setOptions: (opts: Record<string, unknown>) => void;
  setMap: (map: unknown) => void;
}

interface RoutePolylineProps {
  origin: LatLngLiteral;
  destination: LatLngLiteral;
  onRouteComputed?: (info: { distanceKm: number; durationMinutes: number }) => void;
}

function DeliveryRouteLayer({
  origin,
  destination,
  onRouteComputed,
}: RoutePolylineProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<PolylineInstance[]>([]);

  useEffect(() => {
    if (!routesLib || !map) return;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    const request = {
      origin,
      destination,
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    const RouteClass = (
      routesLib as unknown as {
        Route: {
          computeRoutes: (req: unknown) => Promise<{
            routes?: {
              distanceMeters?: number;
              durationMillis?: number;
              viewport?: unknown;
              createPolylines: () => PolylineInstance[];
            }[];
          }>;
        };
      }
    ).Route;

    RouteClass.computeRoutes(request)
      .then((res) => {
        const route = res.routes?.[0];
        if (!route) return;
        const lines = route.createPolylines();
        lines.forEach((line) => {
          line.setOptions({
            strokeColor: '#124E78',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          line.setMap(map);
        });
        polylinesRef.current = lines;
        if (route.viewport) {
          (map as unknown as { fitBounds: (b: unknown) => void }).fitBounds(
            route.viewport
          );
        }
        if (onRouteComputed && route.distanceMeters) {
          onRouteComputed({
            distanceKm: Number((route.distanceMeters / 1000).toFixed(2)),
            durationMinutes: Math.max(
              5,
              Math.round((route.durationMillis || 600000) / 60000)
            ),
          });
        }
      })
      .catch((err) => {
        const text = String(err || '');
        if (
          text.includes('RESOURCE_EXHAUSTED') ||
          text.includes('OVER_QUERY_LIMIT') ||
          text.includes('OverQuotaMapError') ||
          text.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Routes API computeRoutes fallback:', err);
      });

    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [routesLib, map, origin.lat, origin.lng, destination.lat, destination.lng]);

  return null;
}

interface RestaurantMapProps {
  destination?: { lat: number; lng: number; label?: string } | null;
  partnerLocation?: { lat: number; lng: number; label?: string } | null;
  heightClass?: string;
  onRouteComputed?: (info: { distanceKm: number; durationMinutes: number }) => void;
}

export function RestaurantMap({
  destination,
  partnerLocation,
  heightClass = 'h-80',
  onRouteComputed,
}: RestaurantMapProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(false);

  return (
    <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 bg-slate-100`}>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={WELCOMCAFE_COORDS}
        defaultZoom={15}
        gestureHandling="cooperative"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <AdvancedMarker
          ref={markerRef}
          position={WELCOMCAFE_COORDS}
          onClick={() => setInfoOpen(true)}
          title="WelcomCafe Oceanic Restaurant"
        >
          <Pin background="#0B1D33" borderColor="#C59B38" glyphColor="#C59B38" />
        </AdvancedMarker>

        {infoOpen && marker && (
          <InfoWindow anchor={marker} onCloseClick={() => setInfoOpen(false)}>
            <div className="p-1 max-w-[210px]">
              <p className="font-semibold text-xs text-[#0B1D33]">
                WelcomCafe Oceanic Restaurant
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                WelcomHotel Devee Grand Bay, Beach Road, Visakhapatnam 530002
              </p>
            </div>
          </InfoWindow>
        )}

        {destination && (
          <AdvancedMarker
            position={{ lat: destination.lat, lng: destination.lng }}
            title={destination.label || 'Delivery Location'}
          >
            <Pin background="#124E78" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
          </AdvancedMarker>
        )}

        {partnerLocation && (
          <AdvancedMarker
            position={{ lat: partnerLocation.lat, lng: partnerLocation.lng }}
            title={partnerLocation.label || 'Delivery Partner'}
          >
            <Pin background="#C59B38" borderColor="#0B1D33" glyphColor="#0B1D33" />
          </AdvancedMarker>
        )}

        {destination && (
          <DeliveryRouteLayer
            origin={WELCOMCAFE_COORDS}
            destination={{ lat: destination.lat, lng: destination.lng }}
            onRouteComputed={onRouteComputed}
          />
        )}
      </GoogleMap>
    </div>
  );
}
