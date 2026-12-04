import { useState } from "react";
import { Check, ShoppingCart, Wifi, Droplets, Thermometer, Sprout } from "lucide-react";
import { Intro, PageFooter } from "../components/Shared";
import { purchaseSoilSense } from "../services/devices";
import "../styles/market.css";

export default function Market() {
  const [added, setAdded] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [device, setDevice] = useState(null);
  const [error, setError] = useState("");

  async function buyDevice() {
    if (!window.confirm("Xác nhận mua thiết bị SoilSense IoT? Thiết bị sẽ được thêm vào Sensor Monitoring.")) return;
    setPurchasing(true);
    setError("");
    setAdded(false);
    try {
      setDevice(await purchaseSoilSense());
      setAdded(true);
    } catch (purchaseError) {
      setError(purchaseError.message || "Không thể tạo thiết bị. Vui lòng thử lại.");
    } finally {
      setPurchasing(false);
    }
  }

  return (
    <>
      <Intro title="Thiết bị cho khu vườn của bạn" subtitle="Khám phá thiết bị IoT giúp theo dõi đất và chăm sóc cây trồng." right="Market" />
      {added && device && <div className="market-notice" role="status"><Check size={15} /><span>Đã tạo thiết bị thành công: <strong>{device.deviceCode}</strong> · PIN <strong>{device.pin}</strong> (chỉ hiển thị một lần, hãy lưu lại). Thiết bị đang chưa kích hoạt và đã có trong Sensor Monitoring.</span></div>}
      {error && <div className="market-error" role="alert">{error}</div>}
      <section className="market-product panel" aria-label="Sản phẩm SoilSense IoT">
        <div className="market-product-visual">
          <div className="market-orbit market-orbit-one" />
          <div className="market-orbit market-orbit-two" />
          <div className="market-device"><span className="market-device-light" /><span className="market-device-stem" /><span className="market-device-tip" /></div>
          <span className="market-visual-badge"><Wifi size={14} /> Kết nối không dây</span>
        </div>
        <div className="market-product-info">
          <div className="market-eyebrow"><span>THIẾT BỊ IOT</span><span className="market-stock"><i /> Còn hàng</span></div>
          <h2>SoilSense IoT</h2>
          <p className="market-product-summary">Cảm biến thông minh theo dõi độ ẩm, nhiệt độ và độ dẫn điện của đất theo thời gian thực. Dữ liệu được đồng bộ trực tiếp với bảng điều khiển Soil Monitor.</p>
          <div className="market-specs">

          </div>
          <div className="market-buy-row">
            <div className="market-price"><strong>₫1.490.000</strong><span>Giá tham khảo</span></div>
            <button className="market-add-button" type="button" onClick={buyDevice} disabled={purchasing}><ShoppingCart size={16} />{purchasing ? "Đang tạo thiết bị…" : "Mua"}</button>
          </div>
          <p className="market-demo-note">Thao tác xác nhận sẽ tạo thiết bị trong workspace của bạn. Hiện chưa có thanh toán.</p>
        </div>
      </section>
      <PageFooter />
    </>
  );
}
