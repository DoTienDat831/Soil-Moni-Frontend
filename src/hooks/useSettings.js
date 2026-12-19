import { useEffect, useState } from "react";
import { saveUser } from "../services/auth";
import { getCurrentUserProfile, updateCurrentUserProfile } from "../services/users";
import { useLanguage } from "../i18n/LanguageContext";

const PREFS_KEY = "soilMonitorPreferences";
const DEFAULT_PREFS = { push: true, email: true, unit: "°C", frequency: "5 mins" };

function readStoredUser() {
  try {
    return JSON.parse(sessionStorage.getItem("soilMonitorUser") || "null");
  } catch {
    return null;
  }
}

function readPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

export default function useSettings() {
  const { tx } = useLanguage();
  const initialUser = readStoredUser();
  const initialPrefs = readPrefs();

  const [user, setUser] = useState(initialUser);
  const [push, setPushState] = useState(initialPrefs.push);
  const [email, setEmailState] = useState(initialPrefs.email);
  const [unit, setUnitState] = useState(initialPrefs.unit);
  const [frequency, setFrequencyState] = useState(initialPrefs.frequency);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(initialUser?.fullName || initialUser?.username || "");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getCurrentUserProfile()
      .then((profile) => {
        if (!active || !profile) return;
        setUser(profile);
        saveUser(profile);
        setName((prev) => (editing ? prev : (profile.fullName || profile.username || "")));
      })
      .catch(() => {
        /* keep sessionStorage user on transient error */
      });
    return () => { active = false; };
  }, [editing]);

  function updatePref(patch) {
    try {
      const next = { ...readPrefs(), ...patch };
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      /* ignore storage errors */
    }
  }

  function setPush(val) { setPushState(val); updatePref({ push: val }); }
  function setEmail(val) { setEmailState(val); updatePref({ email: val }); }
  function setUnit(val) { setUnitState(val); updatePref({ unit: val }); }
  function setFrequency(val) { setFrequencyState(val); updatePref({ frequency: val }); }

  function startEdit() {
    setName(user?.fullName || user?.username || "");
    setError("");
    setNotice("");
    setEditing(true);
  }

  function cancelEdit() {
    setName(user?.fullName || user?.username || "");
    setError("");
    setEditing(false);
  }

  async function saveName() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(tx("Tên hiển thị không được để trống.", "Display name cannot be empty."));
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await updateCurrentUserProfile(trimmed);
      setUser(updated);
      saveUser(updated);
      setName(updated.fullName || updated.username || trimmed);
      setEditing(false);
      setNotice(tx("Đã lưu thông tin tài khoản.", "Account profile saved."));
      window.dispatchEvent(new Event("soil-monitor:user-updated"));
    } catch (err) {
      setError(err.message || tx("Không thể cập nhật thông tin tài khoản.", "Could not update account profile."));
    } finally {
      setSaving(false);
    }
  }

  return {
    user,
    push, setPush,
    email, setEmail,
    unit, setUnit,
    frequency, setFrequency,
    editing, startEdit, cancelEdit,
    name, setName,
    saving, notice, error, saveName,
  };
}
