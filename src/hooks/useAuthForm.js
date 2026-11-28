import { useState } from "react";
import { useNavigate } from "react-router";
import { login, registerAccount } from "../services/auth";

const emptyForm = { username: "", fullName: "", email: "", password: "", confirmPassword: "" };

export default function useAuthForm() {
  const navigate = useNavigate();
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
        setMessage("Tạo tài khoản thành công. Hãy đăng nhập để tiếp tục.");
      } else {
        await login({ email: form.email.trim(), password: form.password });
        navigate("/overview", { replace: true });
      }
    } catch (error) {
      setMessage(error.message || "Không thể hoàn tất thao tác.");
    } finally {
      setBusy(false);
    }
  }

  return { registering, form, message, busy, update, toggleMode, submit };
}
