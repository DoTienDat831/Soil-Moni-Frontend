import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Cpu } from "lucide-react";
import Icon from "../components/Icon";
import QrCodeScanner from "../components/QrCodeScanner";
import { Intro } from "../components/Shared";
import { connectDevice, getConnectedDevices, provisionVirtualDevice } from "../services/devices";
import { useLanguage } from "../i18n/LanguageContext";

function deviceCodeFromQr(value) {
  const raw = value.trim();
  try {
    const url = new URL(raw);
    return url.searchParams.get("deviceCode") || url.searchParams.get("code") || raw;
  } catch {
    return raw;
  }
}

function deviceConnectionState(device, tx) {
  const status = String(device.connectionStatus || device.status || "").toUpperCase();
  if (status === "ACTIVE") return { label: tx("Hoạt động", "Active"), cls: "is-online" };
  if (status === "ERROR") return { label: tx("Lỗi", "Error"), cls: "is-offline" };
  if (["ONLINE", "CONNECTED"].includes(status)) return { label: tx("Trực tuyến", "Online"), cls: "is-online" };
  if (["PENDING", "INACTIVE", "DISCONNECTED", "OFFLINE"].includes(status)) return { label: tx("Chưa kích hoạt", "Inactive"), cls: "is-offline" };
  return { label: tx("Đã kết nối", "Connected"), cls: "is-connected" };
}

export default function SensorMonitoring() {
  const { t, tx } = useLanguage();
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [deviceCode, setDeviceCode] = useState("");
  const [devicePin, setDevicePin] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [scanError, setScanError] = useState("");

  // Virtual device provisioning (ADMIN / MANAGER)
  const [virtualName, setVirtualName] = useState("");
  const [provisioning, setProvisioning] = useState(false);
  const [provisioned, setProvisioned] = useState(null);

  let currentUser = null;
  try {
    currentUser = JSON.parse(sessionStorage.getItem("soilMonitorUser") || "null");
  } catch {
    /* ignore */
  }
  const userRoles = Array.isArray(currentUser?.roles) ? currentUser.roles : [];
  const canProvision = userRoles.includes("ADMIN") || userRoles.includes("MANAGER");

  const [hasLoaded, setHasLoaded] = useState(false);
  const hasLoadedRef = useRef(false);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const txRef = useRef(tx);

  useEffect(() => {
    txRef.current = tx;
  }, [tx]);

  const loadDevices = useCallback(async (forceInitial = false) => {
    const reqId = ++requestIdRef.current;
    const isInitial = forceInitial && !hasLoadedRef.current;
    if (isInitial) setLoading(true);
    else setRefreshing(true);
    setError("");

    try {
      const list = await getConnectedDevices();
      if (!mountedRef.current || reqId !== requestIdRef.current) return;
      setDevices(list);
      hasLoadedRef.current = true;
      setHasLoaded(true);
    } catch (loadError) {
      if (!mountedRef.current || reqId !== requestIdRef.current) return;
      setError(loadError.message || txRef.current("Không thể tải thiết bị.", "Could not load devices."));
    } finally {
      if (mountedRef.current && reqId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void loadDevices(true);
    return () => {
      mountedRef.current = false;
    };
  }, [loadDevices]);

  const acceptQrCode = useCallback((value) => {
    setDeviceCode(deviceCodeFromQr(value));
    setScanning(false);
    setScanError("");
    setNotice("");
  }, []);

  async function handleProvision(event) {
    event.preventDefault();
    setProvisioning(true);
    setError("");
    setNotice("");
    try {
      const created = await provisionVirtualDevice({
        name: virtualName.trim() || "SoilSense Virtual Node",
        model: "SoilSense 7-in-1 (Virtual)",
      });
      setProvisioned(created);
      setVirtualName("");
    } catch (provError) {
      setError(provError.message || tx("Không thể cấp phát thiết bị ảo.", "Could not provision virtual device."));
    } finally {
      setProvisioning(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    const cleanedCode = deviceCode.trim();
    const cleanedPin = devicePin.trim();
    if (!cleanedCode) return;
    setConnecting(true);
    setError("");
    setNotice("");
    try {
      await connectDevice(cleanedCode, cleanedPin);
      setDeviceCode("");
      setDevicePin("");
      setScanning(false);
      setNotice(tx(`Đã kết nối ${cleanedCode}.`, `Connected ${cleanedCode}.`));
      await loadDevices(false);
    } catch (connectError) {
      setError(connectError.message || tx("Không thể kết nối.", "Connection failed."));
    } finally {
      setConnecting(false);
    }
  }

  return (
    <>
      <Intro right={`${devices.length}`} />

      {canProvision && (
        <form className="panel sensor-connect-card" onSubmit={handleProvision} style={{ marginBottom: 14 }}>
          <div className="sensor-page-heading">
            <span className="sensor-connect-icon"><Cpu size={20} /></span>
            <h3>{tx("Cấp phát thiết bị ảo (Không cần phần cứng)", "Provision virtual IoT device")}</h3>
          </div>
          <label className="sensor-device-code-label" htmlFor="virtual-device-name">
            {tx("Tên thiết bị ảo", "Virtual device name")}
          </label>
          <div className="sensor-connect-controls">
            <input
              id="virtual-device-name"
              autoComplete="off"
              value={virtualName}
              onChange={(e) => setVirtualName(e.target.value)}
              placeholder={tx("VD: SoilSense Node #01", "e.g. SoilSense Node #01")}
            />
            <button type="submit" className="login-submit" style={{ marginTop: 0, width: "auto", padding: "0 16px" }} disabled={provisioning}>
              <Plus size={15} /> {provisioning ? tx("Đang tạo...", "Creating...") : tx("Tạo thiết bị ảo", "Create virtual device")}
            </button>
          </div>
          {provisioned && (
            <div
              style={{
                marginTop: 12,
                padding: "12px 14px",
                borderRadius: 10,
                background: "#eef8f0",
                border: "1px solid #c6e3cc",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
              }}
              role="status"
            >
              <div style={{ fontSize: 12, color: "#214431", lineHeight: 1.6 }}>
                <strong>{tx("Đã cấp phát thiết bị:", "Device provisioned:")} {provisioned.name}</strong>
                <div>
                  {tx("Mã thiết bị:", "Device code:")} <code>{provisioned.deviceCode}</code> ·{" "}
                  PIN: <code>{provisioned.pin}</code>
                </div>
              </div>
              <button
                type="button"
                className="device-scan-button"
                onClick={() => {
                  setDeviceCode(provisioned.deviceCode);
                  setDevicePin(provisioned.pin);
                }}
              >
                {tx("Điền vào ô kết nối", "Fill connect form")}
              </button>
            </div>
          )}
        </form>
      )}

      <form className="panel sensor-connect-card" onSubmit={submit} style={{ marginBottom: 14 }}>
        <div className="sensor-page-heading">
          <span className="sensor-connect-icon"><Icon name="radio" size={20} /></span>
          <h3>{tx("Kết nối thiết bị", "Connect device")}</h3>
        </div>
        {scanning && <QrCodeScanner onCode={acceptQrCode} onError={setScanError} />}
        {scanError && <p className="device-dialog-hint" role="status">{scanError}</p>}
        <label className="sensor-device-code-label" htmlFor="sensor-device-code">{tx("Mã thiết bị & PIN", "Device code & PIN")}</label>
        <div className="sensor-connect-controls">
          <input id="sensor-device-code" autoComplete="off" value={deviceCode} onChange={(e) => setDeviceCode(e.target.value)} placeholder="SM-XXXXXXXXXXXX" required />
          <input
            id="sensor-device-pin"
            autoComplete="off"
            value={devicePin}
            onChange={(e) => setDevicePin(e.target.value)}
            placeholder={tx("Mã PIN (6 số)", "PIN (6 digits)")}
            style={{ maxWidth: 150 }}
          />
          <button type="button" className="device-scan-button" onClick={() => { setScanError(""); setScanning((v) => !v); }}>
            <Icon name="radio" size={15} /> {scanning ? tx("Tắt camera", "Stop") : tx("Quét QR", "Scan QR")}
          </button>
        </div>
        {error && <p className="garden-api-error" role="alert">{error}</p>}
        {notice && <p className="sensor-connect-success" role="status"><Icon name="checkCircle" size={15} />{notice}</p>}
        <button className="login-submit sensor-connect-submit" type="submit" disabled={connecting || !deviceCode.trim()}>
          {connecting ? tx("Đang kết nối...", "Connecting...") : tx("Kết nối", "Connect")} <Icon name="arrow" size={15} />
        </button>
      </form>

      <section className="panel connected-devices-panel">
        <div className="connected-devices-heading">
          <h3>{tx("Thiết bị của bạn", "Your devices")} ({devices.length})</h3>
          <button type="button" className="sensor-refresh-button" onClick={() => void loadDevices(false)} disabled={refreshing || loading}>
            <Icon name="refresh" size={15} /> {t("common.refresh")}
          </button>
        </div>
        {loading && !hasLoaded ? (
          <div className="sensor-device-state">{t("common.loading")}</div>
        ) : devices.length === 0 ? (
          <div className="sensor-device-empty">
            <span><Icon name="radio" size={21} /></span>
            <strong>{t("common.noData")}</strong>
          </div>
        ) : (
          <div className="connected-device-list">
            {devices.map((device, index) => {
              const id = device.deviceId || device.id || device.deviceCode || index;
              const state = deviceConnectionState(device, tx);
              return (
                <article className="connected-device-row" key={id}>
                  <span className="connected-device-icon"><Icon name="radio" size={18} /></span>
                  <div className="connected-device-main">
                    <strong>{device.name || device.deviceName || device.model || "Sensor"}</strong>
                    <span>{device.deviceCode || device.code || "—"}</span>
                  </div>
                  <span className={`connected-device-status ${state.cls}`}><i />{state.label}</span>
                  <span className="connected-device-plot">{device.plotName || device.plot?.name || "—"}</span>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
