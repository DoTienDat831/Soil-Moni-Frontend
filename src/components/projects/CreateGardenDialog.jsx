import { useMemo, useState } from "react";
import Icon from "../Icon";
import { useLanguage } from "../../i18n/LanguageContext";

const plants = ["Tomato", "Lettuce", "Carrot", "Herbs", "Pepper", "Beans", "Strawberry", "Other"];
const soils = ["Loamy", "Sandy", "Clay", "Silty", "Peaty", "Chalky", "Potting mix"];

export default function CreateGardenDialog({ form, onChange, onSubmit, onClose, error, saving, onClearError }) {
  const { tx } = useLanguage();
  const [step, setStep] = useState(1);
  const [rows, setRows] = useState(1);
  const [columns, setColumns] = useState(Number(form.slots) || 1);
  const [beds, setBeds] = useState([]);
  const [sharedCrop, setSharedCrop] = useState("");
  const [sharedSoil, setSharedSoil] = useState("");
  const slots = Math.min(20, Math.max(1, Number(form.slots) || 1));
  const rowOptions = useMemo(() => Array.from({ length: slots }, (_, i) => i + 1).filter((n) => slots % n === 0), [slots]);

  function setBed(index, key, value) {
    setBeds((current) => {
      const next = Array.from({ length: slots }, (_, i) => current[i] || { name: `Bed ${String(i + 1).padStart(2, "0")}`, crop: "", soilType: "" });
      next[index] = { ...next[index], [key]: value };
      return next;
    });
  }

  function applyShared(key, value) {
    if (!value.trim()) return;
    setBeds((current) => Array.from({ length: slots }, (_, i) => ({
      name: current[i]?.name || `Bed ${String(i + 1).padStart(2, "0")}`,
      crop: current[i]?.crop || "",
      soilType: current[i]?.soilType || "",
      ...current[i],
      [key]: value.trim(),
    })));
  }

  function submit(event) {
    event.preventDefault();
    onSubmit(event, {
      rows,
      columns,
      beds: Array.from({ length: slots }, (_, i) => ({
        ...(beds[i] || { name: `Bed ${String(i + 1).padStart(2, "0")}`, crop: "", soilType: "" }),
        rowIndex: Math.floor(i / columns),
        columnIndex: i % columns,
      })),
    });
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <form
        className="garden-form garden-setup-form"
        onSubmit={step === 1 ? (event) => { event.preventDefault(); setRows(1); setColumns(slots); setStep(2); } : submit}
      >
        <button className="modal-close" type="button" onClick={onClose} aria-label={tx("Đóng", "Close")}>×</button>
        {step === 1 ? (
          <>
            <h2>{tx("Tạo khu vườn mới", "Create garden")}</h2>
            <label>{tx("Tên vườn", "Garden name")}<input required name="name" placeholder="Greenhouse North" value={form.name} onChange={onChange} /></label>
            <label>{tx("Diện tích (m²)", "Area (m²)")}<input required name="area" type="number" min="0.1" step="0.1" placeholder="120" value={form.area} onChange={onChange} /></label>
            <label>{tx("Số ô đất (1–20)", "Slots (1–20)")}<input required name="slots" type="number" min="1" max="20" step="1" placeholder="8" value={form.slots} onChange={onChange} /></label>
            <label>{tx("Địa chỉ", "Address")}<input required name="address" placeholder={tx("Địa chỉ khu vườn", "Garden address")} value={form.address} onChange={onChange} /></label>
            <button className="login-submit" type="submit">{tx("Tiếp tục", "Next")} <Icon name="arrow" size={16} /></button>
          </>
        ) : (
          <>
            <h2>{tx("Bố trí ô đất", "Arrange beds")} ({slots})</h2>
            <div className="garden-layout-controls">
              <label>{tx("Hàng", "Rows")}<select value={rows} onChange={(e) => { const v = Number(e.target.value); setRows(v); setColumns(slots / v); }}>{rowOptions.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
              <span>×</span>
              <label>{tx("Cột", "Columns")}<select value={columns} onChange={(e) => { const v = Number(e.target.value); setColumns(v); setRows(slots / v); }}>{rowOptions.map((n) => <option key={n} value={slots / n}>{slots / n}</option>)}</select></label>
            </div>
            <div className="garden-bulk-editor">
              <div className="garden-bulk-fields">
                <label>
                  {tx("Cây trồng chung", "Shared crop")}
                  <input list="plant-type-suggestions" value={sharedCrop} onChange={(e) => setSharedCrop(e.target.value)} placeholder="Tomato" />
                  <datalist id="plant-type-suggestions">{plants.map((plant) => <option key={plant} value={plant} />)}</datalist>
                  <button type="button" onClick={() => applyShared("crop", sharedCrop)}>{tx("Áp dụng tất cả", "Apply all")}</button>
                </label>
                <label>
                  {tx("Loại đất chung", "Shared soil")}
                  <input list="soil-type-suggestions" value={sharedSoil} onChange={(e) => setSharedSoil(e.target.value)} placeholder="Loamy" />
                  <datalist id="soil-type-suggestions">{soils.map((soil) => <option key={soil} value={soil} />)}</datalist>
                  <button type="button" onClick={() => applyShared("soilType", sharedSoil)}>{tx("Áp dụng tất cả", "Apply all")}</button>
                </label>
              </div>
            </div>
            <div className="garden-bed-editor-grid" style={{ "--bed-columns": columns }}>
              {Array.from({ length: slots }, (_, i) => {
                const bed = beds[i] || { name: `Bed ${String(i + 1).padStart(2, "0")}`, crop: "", soilType: "" };
                return (
                  <fieldset className="garden-bed-editor" key={i}>
                    <legend>{tx(`Ô ${i + 1}`, `Slot ${i + 1}`)}</legend>
                    <label>{tx("Tên ô", "Bed name")}<input required value={bed.name} onChange={(e) => setBed(i, "name", e.target.value)} /></label>
                    <label>{tx("Cây trồng", "Crop")}<input required list="plant-type-suggestions" value={bed.crop} onChange={(e) => setBed(i, "crop", e.target.value)} /></label>
                    <label>{tx("Loại đất", "Soil")}<input required list="soil-type-suggestions" value={bed.soilType} onChange={(e) => setBed(i, "soilType", e.target.value)} /></label>
                  </fieldset>
                );
              })}
            </div>
            {error && <p className="garden-api-error" role="alert">{error}</p>}
            <div className="garden-setup-actions">
              <button type="button" className="garden-back-button" onClick={() => { onClearError?.(); setStep(1); }}>{tx("Quay lại", "Back")}</button>
              <button className="login-submit" type="submit" disabled={saving}>{saving ? tx("Đang tạo...", "Creating...") : tx("Tạo vườn", "Create garden")}</button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
