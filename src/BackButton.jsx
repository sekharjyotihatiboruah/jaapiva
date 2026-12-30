import "./BackButton.css";

export default function BackButton({ onClick, disabled = false, children = "Back" }) {
  return (
    <button type="button" className="jaapiva-back" onClick={onClick} disabled={disabled}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 12H4m7-7-7 7 7 7" />
      </svg>
      {children}
    </button>
  );
}
