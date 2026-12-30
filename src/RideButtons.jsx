import { Icon } from "./lib/ui.jsx";
import "./RideButtons.css";

export function RideDetailsButton({ onClick, children = "View ride details" }) {
  return (
    <button type="button" className="primary cta ride-card-details ride-action" onClick={onClick}>
      {children} <Icon name="chevron" size={16} />
    </button>
  );
}

export function CancelRideButton({ onClick, disabled, children = "Cancel ride" }) {
  return (
    <button type="button" className="outline ride-card-cancel ride-action" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

export function ReportButton({ onClick }) {
  return (
    <button type="button" className="outline ride-card-report ride-action" onClick={onClick}>
      <Icon name="alert" size={17} /> Report a problem
    </button>
  );
}
