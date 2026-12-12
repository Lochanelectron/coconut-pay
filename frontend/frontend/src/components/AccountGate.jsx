import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

export default function AccountGate({ children, required = false }) {
  const [auth, setAuth] = useState(null);
  const [error, setError] = useState("");
  const button = useRef(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/auth/config", { credentials: "same-origin" }).then((r) => r.json()),
      fetch("/api/auth/me", { credentials: "same-origin" }).then((r) => r.json()),
    ]).then(([config, me]) => {
      if (active) setAuth({ enabled: config.enabled, clientId: config.client_id, user: me.user });
    }).catch(() => { if (active) setError("Account service unavailable."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!auth?.enabled || auth.user || !button.current) return;
    let cancelled = false;
    const setup = () => {
      if (cancelled || !window.google || !button.current) return;
      window.google.accounts.id.initialize({
        client_id: auth.clientId,
        callback: async ({ credential }) => {
          try {
            const res = await fetch("/api/auth/google", {
              method: "POST", credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ credential }),
            });
            if (!res.ok) throw new Error("Google sign-in failed");
            window.location.reload();
          } catch (err) { setError(err.message); }
        },
      });
      button.current.innerHTML = "";
      window.google.accounts.id.renderButton(button.current, {
        theme: "outline", size: "large", text: "signin_with", width: 260,
      });
    };
    if (window.google?.accounts?.id) setup();
    else {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = setup;
      script.onerror = () => setError("Could not load Google sign-in.");
      document.head.appendChild(script);
    }
    return () => { cancelled = true; };
  }, [auth]);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    window.location.assign("/");
  }

  if (error) return <div className="account-panel"><p className="error-text">{error}</p><Link to="/">Return home</Link></div>;
  if (!auth) return required ? <div className="account-panel">Checking account…</div> : children;
  if (!auth.enabled) return required
    ? <div className="account-panel">Google sign-in is being configured. <Link to="/">Return home</Link></div>
    : children;

  if (auth.user) return (
    <>
      <div className="account-panel">
        <span>🥥 Signed in as <strong>{auth.user.name || auth.user.email || "Google user"}</strong></span>
        <button type="button" onClick={signOut} className="account-signout">Sign out</button>
      </div>
      {children}
    </>
  );
  return (
    <>
      <div className="account-panel">
        <p>One Google account works for both customer and merchant.</p>
        <div ref={button} className="google-login-button" />
      </div>
      {!required && children}
    </>
  );
}
