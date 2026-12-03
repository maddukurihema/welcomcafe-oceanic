export const RESTAURANT_COORDS = {
  lat: 17.7120052,
  lng: 83.3153077,
};

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function calculateDeliveryQuote(params: {
  lat?: number | null;
  lng?: number | null;
  subtotalInr: number;
  baseFeeInr: number;
  freeAboveInr: number;
}) {
  let distanceKm = 3.2; // Default city-center Visakhapatnam estimate when coordinates aren't pinned yet
  if (typeof params.lat === 'number' && typeof params.lng === 'number') {
    const straightLine = haversineDistanceKm(
      RESTAURANT_COORDS.lat,
      RESTAURANT_COORDS.lng,
      params.lat,
      params.lng
    );
    // Typical coastal road network multiplier
    distanceKm = Math.max(0.5, Number((straightLine * 1.25).toFixed(2)));
  }

  const estimatedMinutes = Math.round(15 + distanceKm * 3.5);
  let deliveryFeeInr = params.baseFeeInr;
  if (distanceKm > 4) {
    deliveryFeeInr += Math.ceil(distanceKm - 4) * 12;
  }
  if (params.subtotalInr >= params.freeAboveInr && distanceKm <= 10) {
    deliveryFeeInr = 0;
  }

  return {
    distanceKm,
    estimatedMinutes,
    deliveryFeeInr,
    withinServiceArea: distanceKm <= 25,
  };
}
