import { useState, type FormEvent } from "react";
import { Button, Input } from "../components";
import { Field } from "../components/shared/ModuleUI";
import { messageOf } from "../lib/api";
import { useSession } from "../store";

export default function Login() {
  const { login, error: sessionError } = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try { await login(username.trim(), password); } catch (reason) {
      const message = messageOf(reason);
      setError(message === "Invalid credentials" ? "Username atau password salah." : message);
      setBusy(false);
    }
  };
  return <div className="flex min-h-screen items-center justify-center bg-[#f9fafb] p-4 text-[#111827]">
    <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-[#e5e7eb] bg-white p-7 shadow-[0_12px_32px_rgba(17,24,39,0.06)]">
      <div className="mb-6 flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-[#111827] text-sm font-bold text-white">HR</span><span><span className="block text-base font-bold">HR Hub</span><span className="block text-xs text-[#6b7280]">Masuk dengan akun Agro Supply Chain Anda</span></span></div>
      <div className="space-y-4">
        {(error || sessionError) && <p role="alert" className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3 text-xs text-[#b91c1c]">{error || sessionError}</p>}
        <Field label="Username atau email"><Input autoFocus autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} /></Field>
        <Field label="Password"><Input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
        <Button variant="accent" type="submit" disabled={busy} className="w-full">{busy ? "Memeriksa…" : "Masuk"}</Button>
      </div>
    </form>
  </div>;
}
