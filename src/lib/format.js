export const VEHICLES = { bike: "Bike", car: "Car", scooty: "Scooty", auto_van: "Auto / Van" };
export const MAX_SEATS = { bike: 1, car: 4, scooty: 1, auto_van: 8 };

export function formatSeatAvailability(available, total) {
  const count = total ?? available;
  const quantity = total == null ? available : `${available} of ${total}`;
  return `${quantity} ${count === 1 ? "seat" : "seats"} available`;
}

export const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export const fmtWhen = (ts) =>
  new Date(ts).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
  });

export const fmtTime = (ts) =>
  new Date(ts).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });

export const dayLabel = (ts) => {
  const key = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const k = key(ts);
  if (k === key(new Date())) return "Today";
  if (k === key(Date.now() + 864e5)) return "Tomorrow";
  return new Date(ts).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });
};

export const ago = (ts) => {
  const m = Math.floor((Date.now() - new Date(ts).getTime()) / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "Yesterday" : `${d} days ago`;
};
