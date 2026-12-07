"use client";
import { useState } from "react";

export default function AuthForm({ mode }) {
  const signup = mode === "signup";
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      const r = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(f)),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Something went wrong. Try again.");
      window.location.href = "/";
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <form className="authcard" onSubmit={submit}>
        <div>
          <h1>Day Clock</h1>
          <div className="sub">{signup ? "Create your account. Your log is private to you." : "Log in to your time card."}</div>
        </div>
        {signup && (
          <label>
            Name
            <input name="name" autoComplete="name" maxLength={120} />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            required
            minLength={signup ? 8 : undefined}
            autoComplete={signup ? "new-password" : "current-password"}
          />
        </label>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="primary" disabled={busy}>{busy ? "Please wait…" : signup ? "Create account" : "Log in"}</button>
        <div className="alt">
          {signup ? (
            <>Already have an account? <a href="/login">Log in</a></>
          ) : (
            <>New here? <a href="/signup">Create an account</a></>
          )}
        </div>
      </form>
    </main>
  );
}
