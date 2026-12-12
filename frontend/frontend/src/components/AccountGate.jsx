import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

export default function AccountGate({ children, required = false }) {
  const [state, setState] = useState(null);
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then((response) => {
        if (!response.ok) throw new Error("Account service unavailable");
        return response.json();
      })
      .then((result) => { if (active) setState(result); })
      .catch(() => { if (active) setNotice("Could not connect to the account service."); });
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(mode === "login" ? "/api/auth/login" : "/api/auth/signup", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Authentication failed.");
      setPassword("");
      if (data.confirmation_required) {
        setNotice("Account created. Check your email to confirm it, then sign in.");
        setMode("login");
        return;
      }
      if (data.user) {
        window.location.reload();
        return;
      }
      setNotice("Please verify your email before signing in.");
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    window.location.assign("/");
  }

  const login = state?.enabled && !state?.user;
  return (
    <>
      {state?.enabled && state.user && (
        <div className="account-panel">
          <span>🥥 Signed in as <strong>{state.user.email}</strong></span>
          <button className="account-signout" type="button" onClick={signOut}>Sign out</button>
        </div>
      )}
      {login && (
        <main className="account-login-screen">
        <form className="account-panel account-form" onSubmit={submit}>
          <strong>{mode === "login" ? "Sign in" : "Create an account"}</strong>
          <p>One account works for both customer and merchant.</p>
          <label htmlFor="coconut-email">Email</label>
          <input id="coconut-email" type="email" autoComplete="email" required value={email}
            onChange={(event) => setEmail(event.target.value)} maxLength={250}/>
          <label htmlFor="coconut-password">Password</label>
          <input id="coconut-password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"}
            required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)}/>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? "Working…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
          <button type="button" className="account-signout"
            onClick={() => { setMode(mode === "login" ? "signup" : "login"); setNotice(""); }}>
            {mode === "login" ? "New here? Create account" : "Already have an account? Sign in"}
          </button>
          <p className="account-notice" role="status" aria-live="polite">{notice}</p>
        </form>
        </main>
      )}
      {!login && notice && <div className="account-panel"><p className="error-text">{notice}</p></div>}
      {(state?.user || (!required && state?.enabled === false)) && children}
      {required && state?.enabled === false && (
        <p className="account-panel">Accounts are not configured yet. <Link to="/">Return home</Link></p>
      )}
      {!state && !notice && <div className="account-login-screen"><div className="account-panel">Checking account…</div></div>}
    </>
  );
}
