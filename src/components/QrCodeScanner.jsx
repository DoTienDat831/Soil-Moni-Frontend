import { useEffect, useRef } from "react";

export default function QrCodeScanner({ onCode, onError }) {
  const videoRef = useRef(null);

  useEffect(() => {
    let stream;
    let timer;
    let cancelled = false;
    let detecting = false;

    async function start() {
      if (!("BarcodeDetector" in window)) {
        onError("This browser cannot scan QR codes directly. Enter the device code instead.");
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        onError("Camera access is unavailable. Use HTTPS or enter the device code manually.");
        return;
      }
      try {
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (cancelled) { stream.getTracks().forEach((track) => track.stop()); return; }
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        timer = window.setInterval(async () => {
          if (cancelled || detecting || !videoRef.current || videoRef.current.readyState < 2) return;
          detecting = true;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes[0]?.rawValue) onCode(codes[0].rawValue);
          } catch { /* Continue scanning as new camera frames arrive. */ }
          finally { detecting = false; }
        }, 350);
      } catch {
        onError("Could not open the camera. Check camera permissions or enter the device code manually.");
      }
    }

    start();
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [onCode, onError]);

  return <video className="device-qr-video" ref={videoRef} muted playsInline aria-label="QR code camera" />;
}
