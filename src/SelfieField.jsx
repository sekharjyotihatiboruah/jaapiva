import { useEffect, useRef, useState } from "react";
import { Icon } from "./lib/ui.jsx";

function stopTracks(stream) {
  stream?.getTracks().forEach((track) => track.stop());
}

function cameraMessage(error) {
  if (error.name === "NotAllowedError" || error.name === "SecurityError") {
    return "Allow camera access in your app or browser settings, then try again.";
  }
  if (error.name === "NotFoundError" || error.name === "OverconstrainedError") {
    return "We couldn't find a camera. Open Jaapiva on a device with a camera.";
  }
  return "Couldn't start the camera. Close other apps using it, then try again.";
}

export default function SelfieField({ file, onFile, onCameraChange, disabled }) {
  const [stage, setStage] = useState("idle");
  const [draft, setDraft] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const video = useRef(null);
  const stream = useRef(null);
  const operation = useRef(0);
  const shownFile = stage === "preview" ? draft : file;

  useEffect(() => () => {
    operation.current += 1;
    stopTracks(stream.current);
  }, []);

  useEffect(() => {
    const url = shownFile && URL.createObjectURL(shownFile);
    setPreview(url);
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [shownFile]);

  useEffect(() => {
    if (stage !== "live") return;
    function pauseInBackground() {
      if (!document.hidden) return;
      operation.current += 1;
      stopCamera();
      setStage("error");
      setError("Camera paused. Tap Try again to reopen it.");
    }
    document.addEventListener("visibilitychange", pauseInBackground);
    return () => document.removeEventListener("visibilitychange", pauseInBackground);
  }, [stage]);

  function stopCamera() {
    stopTracks(stream.current);
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }

  async function openCamera() {
    const request = ++operation.current;
    stopCamera();
    onCameraChange(true);
    setDraft(null);
    setError("");
    setStage("opening");

    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera access needs the Jaapiva app or a supported browser on a secure connection.");
      setStage("error");
      return;
    }

    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user", width: { ideal: 1080 }, height: { ideal: 1080 } },
      });
      if (request !== operation.current) {
        stopTracks(nextStream);
        return;
      }
      stream.current = nextStream;
      video.current.srcObject = nextStream;
      await video.current.play();
      if (request === operation.current) setStage("live");
    } catch (err) {
      if (request !== operation.current) return;
      stopCamera();
      setError(cameraMessage(err));
      setStage("error");
    }
  }

  async function takePhoto() {
    const currentVideo = video.current;
    if (stage !== "live" || !stream.current || !currentVideo.videoWidth || !currentVideo.videoHeight) return;
    const request = ++operation.current;
    setStage("capturing");

    try {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1600 / Math.max(currentVideo.videoWidth, currentVideo.videoHeight));
      canvas.width = Math.round(currentVideo.videoWidth * scale);
      canvas.height = Math.round(currentVideo.videoHeight * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Camera preview unavailable");
      context.drawImage(currentVideo, 0, 0, canvas.width, canvas.height);
      stopCamera();

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (request !== operation.current) return;
      if (!blob) throw new Error("JPEG encoding failed");
      setDraft(new File([blob], "selfie.jpg", { type: "image/jpeg" }));
      setStage("preview");
    } catch {
      if (request !== operation.current) return;
      stopCamera();
      setError("Couldn't capture your selfie. Please try again.");
      setStage("error");
    }
  }

  function closeCamera() {
    operation.current += 1;
    stopCamera();
    setDraft(null);
    setError("");
    setStage("idle");
    onCameraChange(false);
  }

  return (
    <div className="selfie-field">
      <div className="selfie-field-heading">
        <span className="selfie-camera-icon"><Icon name="camera" size={21} /></span>
        <div>
          <span className="lbl">Selfie <b aria-label="required">*</b></span>
          <p className="hint">Face the camera in good light. Keep your face clearly visible.</p>
        </div>
        {stage === "idle" && preview && <img className="selfie-thumb" src={preview} alt="Selected selfie" />}
      </div>

      <div className="selfie-viewfinder" hidden={stage !== "opening" && stage !== "live"}>
        <video ref={video} aria-label="Front camera preview" autoPlay playsInline muted />
        {stage === "opening" && <p role="status">Opening camera…</p>}
      </div>
      {stage === "capturing" && <p className="hint" role="status">Preparing your selfie…</p>}
      {stage === "preview" && preview && (
        <div className="selfie-viewfinder"><img src={preview} alt="Captured selfie preview" /></div>
      )}
      {error && <p className="msg err" role="alert">{error}</p>}

      <div className="selfie-actions">
        {stage === "idle" ? (
          <button className="outline" type="button" onClick={openCamera} disabled={disabled}>
            {file ? "Retake selfie" : "Open front camera"}
          </button>
        ) : (
          <>
            {stage === "preview" ? (
              <>
                <button className="outline" type="button" onClick={openCamera}>Retake</button>
                <button className="primary" type="button" onClick={() => { onFile(draft); closeCamera(); }}>Use selfie</button>
              </>
            ) : (
              <>
                <button className="outline" type="button" onClick={closeCamera}>Cancel</button>
                {stage === "live" && <button className="primary" type="button" onClick={takePhoto}>Take photo</button>}
                {stage === "error" && <button className="primary" type="button" onClick={openCamera}>Try again</button>}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
