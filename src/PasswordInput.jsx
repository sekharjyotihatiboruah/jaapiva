import { useState } from "react";
import { Icon } from "./lib/ui.jsx";

export default function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  return <span className="password-field">
    <input {...props} type={visible ? "text" : "password"} autoCapitalize="none" spellCheck={false} />
    <button type="button" className="password-toggle" aria-label={visible ? "Hide password" : "Show password"}
      title={visible ? "Hide password" : "Show password"} aria-pressed={visible} onClick={() => setVisible(v => !v)}>
      <Icon name={visible ? "eyeoff" : "eye"} size={21} />
    </button>
  </span>;
}
