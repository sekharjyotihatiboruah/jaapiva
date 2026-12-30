// Shared helpers for place pickers and usual-road suggestions.

// Towns first, then points inside a town (for example the places in Dibrugarh) in their own group.
export function PlaceOptions({ places }) {
  const towns = places.filter((p) => !p.parent_id);
  const parents = towns.filter((t) => places.some((p) => p.parent_id === t.id));
  return (
    <>
      {towns.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      {parents.map((g) => (
        <optgroup key={g.id} label={`Places in ${g.name}`}>
          {places.filter((p) => p.parent_id === g.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </optgroup>
      ))}
    </>
  );
}

// corridors: arrays of place ids in road order. Returns the usual stops between o and d (in travel order),
// or null when no known road covers both. A point inside a town counts as that town.
export function usualStops(corridors, places, o, d) {
  const parentOf = (id) => places.find((p) => p.id === id)?.parent_id ?? null;
  const resolve = (c, id) => {
    let i = c.indexOf(id);
    if (i >= 0) return { i, via: null };
    const par = parentOf(id);
    i = par ? c.indexOf(par) : -1;
    return i >= 0 ? { i, via: par } : null;
  };
  for (const c of corridors) {
    const a = resolve(c, o), b = resolve(c, d);
    if (!a || !b || a.i === b.i) continue;
    const between = a.i < b.i ? c.slice(a.i + 1, b.i) : c.slice(b.i + 1, a.i).reverse();
    return [...(a.via ? [a.via] : []), ...between, ...(b.via ? [b.via] : [])];
  }
  return null;
}
