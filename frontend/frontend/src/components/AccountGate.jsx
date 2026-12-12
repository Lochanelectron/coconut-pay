import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Mascot from "./Mascot";

function EyeIcon({ open }) {
  return open ? (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3l18 18M10.6 5.1A11.4 11.4 0 0 1 12 5c6.5 0 10 7 10 7a15 15 0 0 1-3.4 4.2M6.1 6.2C3.3 8.3 2 12 2 12s3.5 7 10 7c1.7 0 3.2-.5 4.4-1.2" />
      <path d="M10 10a3 3 0 0 0 4 4" />
    </svg>
  );
}

export default function AccountGate({ children, required = false }) {
  const [state, setState] = useState(null);
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
        setNotice("Account created! Check your email to confirm it, then sign in.");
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

  function changeMode() {
    setMode((value) => value === "login" ? "signup" : "login");
    setNotice("");
    setPassword("");
    setShowPassword(false);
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
          <div className="auth-deco auth-deco-left" aria-hidden="true">✳</div>
          <div className="auth-deco auth-deco-right" aria-hidden="true">✳</div>
          <div className="auth-shell">
            <div className="auth-brand" aria-label="Coconut Pay">
              <span className="auth-brand-icon"><Mascot size={50} /></span>
              <span>Coconut<span className="auth-brand-highlight">Pay</span></span>
            </div>

            <form className="auth-card" onSubmit={submit}>
              <div className="auth-icon-wrap" aria-hidden="true"><Mascot size={68} /></div>
              <div className="auth-intro">
                <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
                <p>{mode === "login" ? "Your money has places to be. Let's get you in." : "One account for every side of the transaction."}</p>
              </div>

              <div className="auth-field">
                <label htmlFor="coconut-email">Email address</label>
                <input id="coconut-email" type="email" autoComplete="email" required
                  placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={250} />
              </div>
              <div className="auth-field">
                <label htmlFor="coconut-password">Password</label>
                <div className="auth-password-wrap">
                  <input id="coconut-password" type={showPassword ? "text" : "password"}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    required minLength={8} placeholder={mode === "login" ? "Enter your password" : "At least 8 characters"}
                    value={password} onChange={(event) => setPassword(event.target.value)} />
                  <button className="auth-password-toggle" type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
                    <EyeIcon open={showPassword} />
                  </button>
                </div>
              </div>

              <p className="auth-feedback" role="status" aria-live="polite">{notice || "\u00a0"}</p>

              <button className="auth-submit" type="submit" disabled={busy}>
                {busy ? "One moment…" : mode === "login" ? "Continue to Coconut Pay" : "Create my account"}
                {!busy && <span aria-hidden="true">→</span>}
              </button>

              <div className="auth-divider" aria-hidden="true"><span>ONE ACCOUNT, TWO ROLES</span></div>

              <p className="auth-mode-switch">
                {mode === "login" ? "New to Coconut Pay?" : "Already have an account?"}
                {" "}
                <button type="button" onClick={changeMode}>{mode === "login" ? "Create an account" : "Sign in"}</button>
              </p>
            </form>

            <p className="auth-footer-note"><span aria-hidden="true">✦</span> Send as a customer. Receive as a merchant. <span aria-hidden="true">✦</span></p>
            <p className="auth-simulation-note">SIMULATED PAYMENTS ONLY · NO REAL MONEY</p>
          </div>
        </main>
      )}

      {!login && notice && <div className="account-panel"><p className="error-text">{notice}</p></div>}
      {(state?.user || (!required && state?.enabled === false)) && children}
      {required && state?.enabled === false && (
        <p className="account-panel">Accounts are not configured yet. <Link to="/">Return home</Link></p>
      )}
      {!state && !notice && (
        <div className="account-login-screen"><div className="account-panel">Checking account…</div></div>
      )}
    </>
  );
}
