/**
 * Login / Register Page — WovenHaat (Dev 3 / Manav Chotai)
 * Left: textile fabric image with brand text overlay
 * Right: Sign In / Create Account tabs with placeholders, no emojis
 */
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useGoogleLogin } from "@react-oauth/google";
import { useAuth } from "../context/AuthContext.jsx";
import { ROUTES } from "../constants/routes.js";
import { apiRequest } from "../services/apiClient.js";
import PageMeta from "../components/PageMeta.jsx";

import loginBg from "../assets/login-bg.jpg";

/* Textile fabric image — rolled carpet reference photograph */
const TEXTILE_IMG = loginBg;

function EyeIcon({ open }) {
  return open ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>
  );
}

/* Basic email shape check — both forms set noValidate, so type="email"
   never validates on its own and an address like "abc" would pass. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || "";

function GoogleOAuthButton({ id, label, disabled, onAuthSuccess, onAuthError }) {
  const startGoogleAuth = useGoogleLogin({
    onSuccess: (tokenResponse) => onAuthSuccess(tokenResponse),
    onError: () => onAuthError("Google sign-in was cancelled or failed. Please try again."),
    onNonOAuthError: () => onAuthError("Google sign-in popup could not be opened. Please try again."),
  });

  return (
    <button type="button" className="lp-google" id={id} onClick={() => startGoogleAuth()} disabled={disabled}>
      <GoogleIcon /> {label}
    </button>
  );
}

function GoogleButton({ id, label, disabled, onAuthSuccess, onAuthError }) {
  if (!GOOGLE_CLIENT_ID) {
    return (
      <button
        type="button"
        className="lp-google"
        id={id}
        disabled={disabled}
        onClick={() => onAuthError("Google sign-in is not configured yet. Please add VITE_GOOGLE_CLIENT_ID in .env.local.")}
      >
        <GoogleIcon /> {label}
      </button>
    );
  }

  return (
    <GoogleOAuthButton
      id={id}
      label={label}
      disabled={disabled}
      onAuthSuccess={onAuthSuccess}
      onAuthError={onAuthError}
    />
  );
}

/* ── Sign In form ── */
function SignInForm({ onSuccess, onForgot }) {
  const { login, loginWithGoogle, loading, error, clearError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [formErr, setFormErr] = useState("");

  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showResetPw, setShowResetPw] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetErr, setResetErr] = useState("");
  const [resetNotice, setResetNotice] = useState("");

  const enterResetMode = () => {
    clearError();
    setFormErr("");
    setResetErr("");
    setResetNotice("");
    setResetToken("");
    setNewPassword("");
    setShowResetPw(false);
    setResetEmail(email);
    setResetMode(true);
  };

  const exitResetMode = () => {
    setResetMode(false);
    setResetToken("");
    setNewPassword("");
    setShowResetPw(false);
    setResetErr("");
    setResetNotice("");
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setResetErr("");
    setResetNotice("");
    const trimmedEmail = resetEmail.trim();
    if (!trimmedEmail) {
      setResetErr("Please enter your email address.");
      return;
    }

    setResetLoading(true);
    try {
      const data = await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: { email: trimmedEmail },
      });
      setResetToken(data.resetToken || "");
      setResetNotice(
        data.message
          ? `${data.message}. Enter your new password below.`
          : "Email verified. Enter your new password below."
      );
    } catch (err) {
      setResetErr(err.message || "Unable to verify email. Please try again.");
    } finally {
      setResetLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setResetErr("");
    if (!newPassword || newPassword.length < 8) {
      setResetErr("Password must be at least 8 characters.");
      return;
    }

    setResetLoading(true);
    try {
      const data = await apiRequest("/auth/reset-password", {
        method: "POST",
        body: { token: resetToken, password: newPassword },
      });
      clearError();
      setFormErr("");
      setEmail(resetEmail.trim());
      setPassword("");
      setResetMode(false);
      setResetToken("");
      setNewPassword("");
      setShowResetPw(false);
      setResetNotice(data.message || "Password updated successfully. Please sign in.");
    } catch (err) {
      setResetErr(err.message || "Failed to reset password. Please try again.");
    } finally {
      setResetLoading(false);
    }
  };

  const handleGoogleSuccess = async (tokenResponse) => {
    clearError();
    setFormErr("");
    setResetNotice("");
    const { ok, error: err } = await loginWithGoogle({ access_token: tokenResponse.access_token });
    if (ok) onSuccess();
    else setFormErr(err || "Google sign in failed. Please try again.");
  };

  const handleGoogleError = (msg) => {
    clearError();
    setFormErr(msg);
    setResetNotice("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    setFormErr("");
    setResetNotice("");
    if (!email || !password) { setFormErr("Please fill in all fields."); return; }
    if (!EMAIL_RE.test(email.trim())) { setFormErr("Enter a valid email address."); return; }
    const { ok, error: err } = await login({ email: email.trim(), password });
    if (ok) onSuccess();
    else setFormErr(err || "Sign in failed. Please try again.");
  };

  if (resetMode) {
    if (!resetToken) {
      return (
        <form className="lp-form" onSubmit={handleForgotSubmit} noValidate id="forgot-password-form">
          <h2 className="lp-form__title">Reset password</h2>
          <p className="lp-form__sub">Enter your account email to verify and reset your password</p>
          {resetErr && <div className="lp-alert" role="alert">{resetErr}</div>}

          <div className="lp-field">
            <label htmlFor="reset-email" className="lp-field__label">Email address</label>
            <input
              id="reset-email"
              type="email"
              className="lp-field__input"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="e.g. manav@example.com"
              autoComplete="email"
              required
            />
          </div>

          <button type="submit" className="lp-submit" disabled={resetLoading} id="forgot-submit">
            {resetLoading ? "Verifying..." : "Verify Email"}
          </button>

          <div className="lp-row">
            <button type="button" className="lp-switch__btn" onClick={exitResetMode} id="reset-back-btn">
              Back to Sign In
            </button>
            {onForgot && (
              <button type="button" className="lp-switch__btn" onClick={onForgot} id="forgot-otp-link">
                Use 6-digit OTP instead
              </button>
            )}
          </div>
        </form>
      );
    }

    return (
      <form className="lp-form" onSubmit={handleResetSubmit} noValidate id="reset-password-form">
        <h2 className="lp-form__title">Set new password</h2>
        <p className="lp-form__sub">Create a new password for {resetEmail.trim()}</p>
        {resetNotice && <div className="lp-alert lp-alert--success" role="status">{resetNotice}</div>}
        {resetErr && <div className="lp-alert" role="alert">{resetErr}</div>}

        <div className="lp-field">
          <label htmlFor="reset-new-password" className="lp-field__label">New password</label>
          <div className="lp-field__pw-wrap">
            <input
              id="reset-new-password"
              type={showResetPw ? "text" : "password"}
              className="lp-field__input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
              required
            />
            <button type="button" className="lp-field__eye" onClick={() => setShowResetPw((s) => !s)} aria-label="Toggle password visibility">
              <EyeIcon open={showResetPw} />
            </button>
          </div>
        </div>

        <button type="submit" className="lp-submit" disabled={resetLoading} id="reset-submit">
          {resetLoading ? "Updating password..." : "Update Password"}
        </button>

        <p className="lp-switch">
          <button type="button" className="lp-switch__btn" onClick={exitResetMode} id="reset-back-btn">
            Back to Sign In
          </button>
        </p>
      </form>
    );
  }

  return (
    <form className="lp-form" onSubmit={handleSubmit} noValidate id="signin-form">
      <h2 className="lp-form__title">Welcome back</h2>
      <p className="lp-form__sub">Sign in to your WovenHaat account</p>
      {resetNotice && <div className="lp-alert lp-alert--success" role="status">{resetNotice}</div>}
      {(formErr || error) && <div className="lp-alert" role="alert">{formErr || error}</div>}

      <div className="lp-field">
        <label htmlFor="signin-email" className="lp-field__label">Email address</label>
        <input
          id="signin-email"
          type="email"
          className="lp-field__input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="e.g. manav@example.com"
          autoComplete="email"
          required
        />
      </div>

      <div className="lp-field">
        <label htmlFor="signin-password" className="lp-field__label">Password</label>
        <div className="lp-field__pw-wrap">
          <input
            id="signin-password"
            type={showPw ? "text" : "password"}
            className="lp-field__input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            autoComplete="current-password"
            required
          />
          <button type="button" className="lp-field__eye" onClick={() => setShowPw((s) => !s)} aria-label="Toggle password visibility">
            <EyeIcon open={showPw} />
          </button>
        </div>
      </div>

      <div className="lp-row">
        <label className="lp-remember">
          <input type="checkbox" id="signin-remember" /> Remember me
        </label>
        <button type="button" className="lp-forgot" onClick={enterResetMode} id="forgot-password-btn">
          Forgot password?
        </button>
      </div>

      <button type="submit" className="lp-submit" disabled={loading} id="signin-submit">
        {loading ? "Signing in..." : "Sign In"}
      </button>

      <div className="lp-divider"><span>or continue with</span></div>

      <GoogleButton
        id="signin-google"
        label="Sign in with Google"
        disabled={loading}
        onAuthSuccess={handleGoogleSuccess}
        onAuthError={handleGoogleError}
      />
    </form>
  );
}

/* ── Create Account form ── */
function RegisterForm({ onSuccess }) {
  const { register, loginWithGoogle, loading, error, clearError } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [formErr, setFormErr] = useState("");

  const handleGoogleSuccess = async (tokenResponse) => {
    clearError();
    setFormErr("");
    const { ok, error: err } = await loginWithGoogle({ access_token: tokenResponse.access_token });
    if (ok) onSuccess();
    else setFormErr(err || "Google sign up failed. Please try again.");
  };

  const handleGoogleError = (msg) => {
    clearError();
    setFormErr(msg);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    setFormErr("");
    if (!name || !email || !password || !confirm) { setFormErr("All fields are required."); return; }
    if (!EMAIL_RE.test(email.trim())) { setFormErr("Enter a valid email address."); return; }
    if (password !== confirm) { setFormErr("Passwords do not match."); return; }
    if (password.length < 8) { setFormErr("Password must be at least 8 characters."); return; }
    const { ok, error: err } = await register({ name: name.trim(), email: email.trim(), password });
    if (ok) onSuccess();
    else setFormErr(err || "Registration failed. Please try again.");
  };

  return (
    <form className="lp-form" onSubmit={handleSubmit} noValidate id="register-form">
      <h2 className="lp-form__title">Create account</h2>
      <p className="lp-form__sub">Join WovenHaat and discover handwoven art</p>
      {(formErr || error) && <div className="lp-alert" role="alert">{formErr || error}</div>}

      <div className="lp-field">
        <label htmlFor="reg-name" className="lp-field__label">Full name</label>
        <input
          id="reg-name"
          type="text"
          className="lp-field__input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Manav Chotai"
          autoComplete="name"
          required
        />
      </div>

      <div className="lp-field">
        <label htmlFor="reg-email" className="lp-field__label">Email address</label>
        <input
          id="reg-email"
          type="email"
          className="lp-field__input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="e.g. manav@example.com"
          autoComplete="email"
          required
        />
      </div>

      <div className="lp-field">
        <label htmlFor="reg-password" className="lp-field__label">Password</label>
        <div className="lp-field__pw-wrap">
          <input
            id="reg-password"
            type={showPw ? "text" : "password"}
            className="lp-field__input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            autoComplete="new-password"
            required
          />
          <button type="button" className="lp-field__eye" onClick={() => setShowPw((s) => !s)} aria-label="Toggle password visibility">
            <EyeIcon open={showPw} />
          </button>
        </div>
      </div>

      <div className="lp-field">
        <label htmlFor="reg-confirm" className="lp-field__label">Confirm password</label>
        <input
          id="reg-confirm"
          type="password"
          className="lp-field__input"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          required
        />
      </div>

      <button type="submit" className="lp-submit" disabled={loading} id="register-submit">
        {loading ? "Creating account..." : "Create Account"}
      </button>

      <div className="lp-divider"><span>or continue with</span></div>

      <GoogleButton
        id="register-google"
        label="Sign up with Google"
        disabled={loading}
        onAuthSuccess={handleGoogleSuccess}
        onAuthError={handleGoogleError}
      />
    </form>
  );
}

/* ── Auth API (forgot password / OTP / reset) ──
   Set VITE_AUTH_ENDPOINT (e.g. http://localhost:5000/api/auth) once the backend
   is ready. Until then the flow runs in demo mode: no request is sent and any
   6-digit code is accepted, so the UI can be tested end to end. */
const AUTH_API = (import.meta.env.VITE_AUTH_ENDPOINT || "").replace(/\/$/, "");
const DEMO_AUTH = !AUTH_API;
const OTP_RE = /^\d{6}$/;

/* POST JSON to {AUTH_API}{path}. Returns { ok, error }. */
async function postAuth(path, body) {
  if (DEMO_AUTH) return { ok: true };
  try {
    const res = await fetch(`${AUTH_API}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    let data = {};
    try { data = await res.json(); } catch { /* empty or non-JSON body */ }
    if (res.ok) return { ok: true };
    return { ok: false, error: data.error || data.message || "Something went wrong. Please try again." };
  } catch {
    return { ok: false, error: "Cannot reach the server. Please try again." };
  }
}

/* ── Reset password form: email → OTP → new password ── */
function ResetForm({ onBack }) {
  const [step, setStep] = useState("email"); // email | otp | password | done
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [formErr, setFormErr] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setInterval(() => setCooldown((c) => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendCode = async () => {
    setBusy(true);
    setFormErr("");
    setNotice("");
    const { ok, error } = await postAuth("/forgot-password", { email: email.trim() });
    setBusy(false);
    if (!ok) { setFormErr(error); return; }
    setCooldown(30);
    setOtp("");
    setStep("otp");
  };

  const handleEmail = (e) => {
    e.preventDefault();
    setFormErr("");
    if (!email.trim()) { setFormErr("Please enter your email address."); return; }
    if (!EMAIL_RE.test(email.trim())) { setFormErr("Enter a valid email address."); return; }
    sendCode();
  };

  const handleOtp = async (e) => {
    e.preventDefault();
    setFormErr("");
    setNotice("");
    if (!OTP_RE.test(otp.trim())) { setFormErr("Enter the 6-digit code from your email."); return; }
    setBusy(true);
    const { ok, error } = await postAuth("/verify-otp", { email: email.trim(), otp: otp.trim() });
    setBusy(false);
    if (!ok) { setFormErr(error); return; }
    setStep("password");
  };

  const handleResend = async () => {
    if (cooldown > 0 || busy) return;
    setBusy(true);
    setFormErr("");
    setNotice("");
    const { ok, error } = await postAuth("/forgot-password", { email: email.trim() });
    setBusy(false);
    if (!ok) { setFormErr(error); return; }
    setCooldown(30);
    setNotice(DEMO_AUTH ? "Demo mode: no email was sent." : "A new code has been sent to your email.");
  };

  const handlePassword = async (e) => {
    e.preventDefault();
    setFormErr("");
    if (!password || !confirm) { setFormErr("Please fill in both password fields."); return; }
    if (password.length < 8) { setFormErr("Password must be at least 8 characters."); return; }
    if (password !== confirm) { setFormErr("Passwords do not match."); return; }
    setBusy(true);
    const { ok, error } = await postAuth("/reset-password", { email: email.trim(), otp: otp.trim(), password });
    setBusy(false);
    if (!ok) { setFormErr(error); return; }
    setStep("done");
  };

  if (step === "done") {
    return (
      <div className="lp-form" id="reset-done">
        <h2 className="lp-form__title">Password reset</h2>
        <p className="lp-form__sub">Your password has been changed. You can now sign in with your new password.</p>
        <button type="button" className="lp-submit" onClick={onBack}>Back to Sign In</button>
      </div>
    );
  }

  if (step === "password") {
    return (
      <form className="lp-form" onSubmit={handlePassword} noValidate id="newpassword-form">
        <h2 className="lp-form__title">Set new password</h2>
        <p className="lp-form__sub">Enter a new password for <strong>{email.trim()}</strong>.</p>
        {formErr && <div className="lp-alert" role="alert">{formErr}</div>}

        <div className="lp-field">
          <label htmlFor="new-password" className="lp-field__label">New password</label>
          <div className="lp-field__pw-wrap">
            <input
              id="new-password"
              type={showPw ? "text" : "password"}
              className="lp-field__input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
              required
            />
            <button type="button" className="lp-field__eye" onClick={() => setShowPw((s) => !s)} aria-label="Toggle password visibility">
              <EyeIcon open={showPw} />
            </button>
          </div>
        </div>

        <div className="lp-field">
          <label htmlFor="new-confirm" className="lp-field__label">Confirm new password</label>
          <input
            id="new-confirm"
            type={showPw ? "text" : "password"}
            className="lp-field__input"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Re-enter your new password"
            autoComplete="new-password"
            required
          />
        </div>

        <button type="submit" className="lp-submit" disabled={busy} id="newpassword-submit">
          {busy ? "Saving..." : "Reset password"}
        </button>

        <p className="lp-switch">
          <button type="button" className="lp-switch__btn" onClick={onBack}>Back to sign in</button>
        </p>
      </form>
    );
  }

  if (step === "otp") {
    return (
      <form className="lp-form" onSubmit={handleOtp} noValidate id="otp-form">
        <h2 className="lp-form__title">Enter OTP</h2>
        <p className="lp-form__sub">
          {DEMO_AUTH
            ? <>Demo mode: no email was sent. Any 6-digit code works for <strong>{email.trim()}</strong>.</>
            : <>We sent a 6-digit code to <strong>{email.trim()}</strong>. It expires in 10 minutes.</>}
        </p>
        {formErr && <div className="lp-alert" role="alert">{formErr}</div>}
        {notice && !formErr && <div className="lp-alert" role="status">{notice}</div>}

        <div className="lp-field">
          <label htmlFor="reset-otp" className="lp-field__label">6-digit code</label>
          <input
            id="reset-otp"
            type="text"
            inputMode="numeric"
            maxLength={6}
            className="lp-field__input lp-otp"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            autoComplete="one-time-code"
            required
          />
        </div>

        <button type="submit" className="lp-submit" disabled={busy} id="otp-submit">
          {busy ? "Checking..." : "Verify code"}
        </button>

        <div className="lp-row">
          <button type="button" className="lp-switch__btn" onClick={() => { setStep("email"); setFormErr(""); setNotice(""); setOtp(""); }}>
            Change email
          </button>
          <button type="button" className="lp-switch__btn" onClick={handleResend} disabled={cooldown > 0 || busy} id="otp-resend">
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form className="lp-form" onSubmit={handleEmail} noValidate id="reset-form">
      <h2 className="lp-form__title">Forgot password</h2>
      <p className="lp-form__sub">Enter your email address and we will send you a 6-digit code to reset your password.</p>
      {formErr && <div className="lp-alert" role="alert">{formErr}</div>}

      <div className="lp-field">
        <label htmlFor="reset-email" className="lp-field__label">Email address</label>
        <input
          id="reset-email"
          type="email"
          className="lp-field__input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="e.g. manav@example.com"
          autoComplete="email"
          required
        />
      </div>

      <button type="submit" className="lp-submit" disabled={busy} id="reset-submit">
        {busy ? "Sending..." : "Send code"}
      </button>

      <p className="lp-switch">
        <button type="button" className="lp-switch__btn" onClick={onBack}>Back to sign in</button>
      </p>
    </form>
  );
}

/* ── Main ── */
export default function LoginPage() {
  const [tab, setTab] = useState("signin");
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || ROUTES.account;

  const handleSuccess = () => navigate(from, { replace: true });

  return (
    <>
      <PageMeta
        title="Sign In — WovenHaat"
        description="Sign in or create your WovenHaat account to access your cart, orders and wishlist."
      />
      <div className="lp-page">
        {/* ── Left panel — textile image ── */}
        <div className="lp-brand">
          <img
            src={TEXTILE_IMG}
            alt="Handwoven Indian textile"
            className="lp-brand__img"
          />
          <div className="lp-brand__overlay" />
          <div className="lp-brand__text">
            <h1 className="lp-brand__headline">
              India's finest<br />handwoven textiles
            </h1>
            <p className="lp-brand__tagline">
              Authentic craftsmanship from the looms of Kutch, Bhujodi and Panipat — delivered to your door.
            </p>
            <div className="lp-brand__stats">
              <div className="lp-stat"><span className="lp-stat__num">5000+</span><span className="lp-stat__label">Happy Customers</span></div>
              <div className="lp-stat"><span className="lp-stat__num">200+</span><span className="lp-stat__label">Artisan Weavers</span></div>
              <div className="lp-stat"><span className="lp-stat__num">10yr</span><span className="lp-stat__label">Craft Heritage</span></div>
            </div>
          </div>
        </div>

        {/* ── Right panel — forms ── */}
        <div className="lp-form-panel">
          <div className="lp-tabs" role="tablist">
            <button
              className={`lp-tab${tab === "signin" ? " is-active" : ""}`}
              onClick={() => setTab("signin")}
              role="tab"
              aria-selected={tab === "signin"}
              id="tab-signin"
            >
              Sign In
            </button>
            <button
              className={`lp-tab${tab === "register" ? " is-active" : ""}`}
              onClick={() => setTab("register")}
              role="tab"
              aria-selected={tab === "register"}
              id="tab-register"
            >
              Create Account
            </button>
          </div>

          <div className="lp-form-container">
            {tab === "signin" && <SignInForm onSuccess={handleSuccess} onForgot={() => setTab("reset")} />}
            {tab === "register" && <RegisterForm onSuccess={handleSuccess} />}
            {tab === "reset" && <ResetForm onBack={() => setTab("signin")} />}
          </div>

          {tab !== "reset" && (
            <p className="lp-switch">
              {tab === "signin" ? (
                <>New to WovenHaat?{" "}
                  <button className="lp-switch__btn" onClick={() => setTab("register")}>Create an account</button>
                </>
              ) : (
                <>Already have an account?{" "}
                  <button className="lp-switch__btn" onClick={() => setTab("signin")}>Sign in</button>
                </>
              )}
            </p>
          )}
        </div>
      </div>

    </>
  );
}
