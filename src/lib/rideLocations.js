export function rideStopName(ride, id, fallback, side) {
  if (ride && side && id === ride[side + "_place_id"]) {
    return ride[side + "_label"]?.trim() || fallback(id);
  }
  return fallback(id);
}

export function routeStops(ride, ids, fallback) {
  const endpoint = side => {
    const id = ride[side + "_place_id"];
    return { id, name: rideStopName(ride, id, fallback, side) };
  };
  const via = ids.filter(id => id != null && id !== ride.origin_place_id && id !== ride.destination_place_id);
  return [endpoint("origin"), ...via.map(id => ({ id, name: fallback(id) })), endpoint("destination")];
}
