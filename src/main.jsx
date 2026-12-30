import { Capacitor } from "@capacitor/core";
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import Offline from "./Offline.jsx";
import { ConfirmProvider } from "./lib/confirm.jsx";
import "./styles.css";
import "./logo-polish.css";
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ConfirmProvider>
      <Offline />
      <App />
    </ConfirmProvider>
  </React.StrictMode>
);

if ("serviceWorker" in navigator && import.meta.env.PROD && !Capacitor.isNativePlatform()) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js"));
}
