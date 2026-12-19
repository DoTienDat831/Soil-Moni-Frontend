import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { login, registerAccount } from "../services/auth";

const emptyForm = { username: "", fullName: "", email: "", password: "", confirmPassword: "" };

export default function useAuthForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const [registering, setRegistering] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function update(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function toggleMode() {
    setRegistering((current) => !current);
    setMessage("");
  }

  async function submit(event) {
    event.preventDefault();
    setMessage("");
    if (registering && form.password !== form.confirmPassword) {
      setMessage("Mật khẩu xác nhận không khớp.");
      return;
    }

    setBusy(true);
    try {
      if (registering) {
        await registerAccount({
          username: form.username.trim(),
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
        });
        setRegistering(false);
        setForm((current) => ({ ...current, password: "", confirmPassword: "" }));
        setMessage("Đăng ký thành công. Tài khoản của bạn đang chờ ADMIN duyệt trước khi có thể đăng nhập.");
      } else {
        const user = await login({ email: form.email.trim(), password: form.password });
        if (user && user.approved === false) {
          setMessage("Tài khoản của bạn chưa được duyệt. Vui lòng chờ ADMIN phê duyệt trước khi đăng nhập.");
          return;
        }
        const from = location.state?.from;
        const target = from?.pathname && from.pathname !== "/login"
          ? `${from.pathname}${from.search || ""}${from.hash || ""}`
          : "/overview";
        navigate(target, { replace: true });
      }
    } catch (error) {
      setMessage(error.message || "Không thể hoàn tất thao tác.");
    } finally {
      setBusy(false);
    }
  }

  return { registering, form, message, busy, update, toggleMode, submit };
}
