import { useCallback, useEffect, useState } from "react";
import Icon from "../components/Icon";
import QrCodeScanner from "../components/QrCodeScanner";
import { Intro, PageFooter } from "../components/Shared";
import { connectDevice, getConnectedDevices } from "../services/devices";

function deviceCodeFromQr(value) {
  const raw = value.trim();
  try {
    const url = new URL(raw);
    return url.searchParams.get("deviceCode") || url.searchParams.get("code") || raw;
  } catch {
    return raw;
  }
}

function formatLastSeen(value) {
  if (!value) return "No recent signal";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : `Last seen ${date.toLocaleString()}`;
}

function deviceConnectionState(device) {
  const status = String(device.connectionStatus || device.status || "").toUpperCase();
  if (status === "ACTIVE") return "Active";
  if (["PENDING", "INACTIVE", "DISCONNECTED"].includes(status)) return "Not active";
  if (status === "ERROR") return "Error";
  if (["ONLINE", "CONNECTED"].includes(status)) return "Online";
  if (["OFFLINE", "INACTIVE", "DISCONNECTED"].includes(status)) return "Offline";
  if (device.lastSeenAt) return Date.now() - new Date(device.lastSeenAt).getTime() < 5 * 60 * 1000 ? "Online" : "Offline";
  return "Connected";
}

export default function SensorMonitoring() {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [deviceCode, setDeviceCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [scanError, setScanError] = useState("");

  const loadDevices = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    else setRefreshing(true);
    setError("");
    try {
      setDevices(await getConnectedDevices());
    } catch (loadError) {
      setError(loadError.message || "Could not load connected devices.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void loadDevices(true); }, [loadDevices]);

  const acceptQrCode = useCallback((value) => {
    setDeviceCode(deviceCodeFromQr(value));
    setScanning(false);
    setScanError("");
    setNotice("");
  }, []);
  const handleScanError = useCallback((message) => setScanError(message), []);

  async function submit(event) {
    event.preventDefault();
    const cleanedCode = deviceCode.trim();
    if (!cleanedCode) return;
    setConnecting(true);
    setError("");
    setNotice("");
    try {
      await connectDevice(cleanedCode);
      setDeviceCode("");
      setScanning(false);
      setScanError("");
      setNotice(`Device ${cleanedCode} connected to this workspace.`);
      await loadDevices();
    } catch (connectError) {
      setError(connectError.message || "Could not connect this device.");
    } finally {
      setConnecting(false);
    }
  }

  return (
    <>
      <Intro title="Connect your soil sensors." subtitle="Buy a device in Market or connect a registered sensor, then assign active devices to plots in Garden Map." right={`${devices.length} devices`} />

      <section className="sensor-connect-layout">
        <form className="panel sensor-connect-card" onSubmit={submit}>
          <div className="sensor-page-heading">
            <span className="sensor-connect-icon"><Icon name="radio" size={20} /></span>
            <div><span className="garden-eyebrow">DEVICE SETUP</span><h3>Connect a device</h3></div>
          </div>
          <p className="sensor-connect-copy">Enter the device code or scan its QR label. The device must be registered to this workspace.</p>
          {scanning && <QrCodeScanner onCode={acceptQrCode} onError={handleScanError} />}
          {scanError && <p className="device-dialog-hint" role="status">{scanError}</p>}
          <label className="sensor-device-code-label" htmlFor="sensor-device-code">Device code</label>
          <div className="sensor-connect-controls">
            <input id="sensor-device-code" autoComplete="off" value={deviceCode} onChange={(event) => setDeviceCode(event.target.value)} placeholder="e.g. SM-042" required />
            <button type="button" className="device-scan-button" onClick={() => { setScanError(""); setScanning((value) => !value); }}><Icon name="radio" size={15} />{scanning ? "Stop camera" : "Scan QR"}</button>
          </div>
          {error && <p className="garden-api-error" role="alert">{error}</p>}
          {notice && <p className="sensor-connect-success" role="status"><Icon name="checkCircle" size={15} />{notice}</p>}
          <button className="login-submit sensor-connect-submit" type="submit" disabled={connecting || !deviceCode.trim()}>{connecting ? "Connecting…" : "Connect device"}<Icon name="arrow" size={15} /></button>
        </form>

        <section className="panel sensor-connect-help">
          <span className="garden-eyebrow">HOW IT WORKS</span>
          <h3>One device, one plot</h3>
          <p>After connecting a device here, open a garden map and choose it from the selected plot’s device list.</p>
          <div className="sensor-help-step"><b>01</b><span><strong>Connect</strong><small>Use the printed device code or QR label.</small></span></div>
          <div className="sensor-help-step"><b>02</b><span><strong>Assign</strong><small>Select a connected device on a plot.</small></span></div>
          <div className="sensor-help-step"><b>03</b><span><strong>Monitor</strong><small>See device status and incoming readings.</small></span></div>
        </section>
      </section>

      <section className="panel connected-devices-panel">
        <div className="connected-devices-heading">
          <div><span className="garden-eyebrow"><Icon name="radio" size={14} /> YOUR NETWORK</span><h3>Your devices</h3><p>Devices available to activate and assign to plots in your gardens.</p></div>
          <button type="button" className="sensor-refresh-button" onClick={() => loadDevices()} disabled={refreshing || loading}><Icon name="refresh" size={15} />{refreshing ? "Refreshing…" : "Refresh"}</button>
        </div>
        {loading ? <div className="sensor-device-state">Loading connected devices…</div> : devices.length === 0 ? (
          <div className="sensor-device-empty"><span><Icon name="radio" size={21} /></span><strong>No devices yet</strong><p>Buy a device in Market or connect a registered sensor to add it to this workspace.</p></div>
        ) : (
          <div className="connected-device-list">
            {devices.map((device, index) => {
              const id = device.deviceId || device.id || device.deviceCode || index;
              const connectionState = deviceConnectionState(device);
              const statusClass = connectionState === "Active" || connectionState === "Online" ? "is-online" : connectionState === "Error" || connectionState === "Offline" || connectionState === "Not active" ? "is-offline" : "is-connected";
              return <article className="connected-device-row" key={id}>
                <span className="connected-device-icon"><Icon name="radio" size={18} /></span>
                <div className="connected-device-main"><strong>{device.name || device.deviceName || device.model || "Soil sensor"}</strong><span>{device.deviceCode || device.code || "Device code unavailable"} · PIN: {device.pin || "—"} · {formatLastSeen(device.lastSeenAt || device.lastSeen)}</span></div>
                <span className={`connected-device-status ${statusClass}`}><i />{connectionState}</span>
                <span className="connected-device-plot">{device.plotName || device.plot?.name || "Not assigned"}</span>
              </article>;
            })}
          </div>
        )}
      </section>
      <PageFooter />
    </>
  );
}
