import "./RideRoute.css";

// Spans keep the same route usable in headings and tappable search shortcuts.
export default function RideRoute({ names, from = 0, to = names.length - 1, compact = false }) {
  if (!names.some(Boolean)) return null;
  return (
    <span className={compact ? "ride-path ride-path-small" : "ride-path"}>
      {names.map((name, i) => (
        <span key={i} className="ride-path-stop" data-point={i === from ? "from" : i === to ? "to" : "via"}>
          <span className="ride-path-label">{i === from ? "From" : i === to ? "To" : "Stop"}: </span>
          {name || "Location"}
        </span>
      ))}
    </span>
  );
}
