export function rideStopName(ride, placeId, fallback) {
  if (placeId === ride?.origin_place_id && ride.origin_label) return ride.origin_label;
  if (placeId === ride?.destination_place_id && ride.destination_label) return ride.destination_label;
  return fallback(placeId);
}
