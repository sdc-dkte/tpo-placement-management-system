import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Eye, EyeOff, KeyRound } from "lucide-react";
import { changePasswordApi } from "../../../api/auth";
import { useAuth } from "../../../context/useAuth";
import { ConsoleButton } from "../../../components/console/ConsoleUI";

const MIN_PASSWORD_LENGTH = 8;

function PasswordInput({ id, label, value, onChange, autoComplete, disabled, hint }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-gray-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          disabled={disabled}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="console-input pr-11"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center rounded-r text-gray-500 transition-colors hover:text-gray-900 disabled:opacity-50"
        >
          {visible ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
        </button>
      </div>
      {hint && <p className="text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

export default function SecuritySection() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const signingOutRef = useRef(false);

  const signOutToLogin = useCallback(async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    await logout();
    navigate("/login", { replace: true });
  }, [logout, navigate]);

  useEffect(() => {
    if (!successMessage) return undefined;
    const timer = window.setTimeout(signOutToLogin, 2000);
    return () => window.clearTimeout(timer);
  }, [successMessage, signOutToLogin]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting || successMessage) return;

    setError("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Complete all password fields.");
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }

    if (newPassword === currentPassword) {
      setError("New password must differ from the current password.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await changePasswordApi({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMessage(
        response?.message || "Password changed successfully. Please log in again.",
      );
    } catch (err) {
      setError(err?.message || "Unable to change password. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl">
      <section aria-labelledby="settings-security-heading" className="console-section">
        <div className="border-b border-gray-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <KeyRound aria-hidden="true" className="h-4 w-4 text-gray-500" />
            <h2 id="settings-security-heading" className="text-base font-semibold text-gray-900">
              Change password
            </h2>
          </div>
          <p className="mt-1 text-sm text-gray-500">
            Update your account password. You will be signed out after saving and asked to sign in again.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="console-form space-y-4 px-5 py-5">
          {error && (
            <div
              role="alert"
              className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
            >
              {error}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="flex flex-col gap-3 rounded border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>{successMessage} Redirecting to sign in…</span>
              </div>
              <ConsoleButton onClick={signOutToLogin}>Sign in now</ConsoleButton>
            </div>
          )}

          <PasswordInput
            id="current-password"
            label="Current password"
            value={currentPassword}
            onChange={setCurrentPassword}
            autoComplete="current-password"
            disabled={submitting || Boolean(successMessage)}
          />

          <PasswordInput
            id="new-password"
            label="New password"
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
            disabled={submitting || Boolean(successMessage)}
            hint={`Use at least ${MIN_PASSWORD_LENGTH} characters and avoid reusing your current password.`}
          />

          <PasswordInput
            id="confirm-password"
            label="Confirm new password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            disabled={submitting || Boolean(successMessage)}
          />

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-200 pt-4">
            <ConsoleButton
              type="submit"
              variant="primary"
              disabled={submitting || Boolean(successMessage)}
            >
              {submitting ? "Updating password…" : "Update password"}
            </ConsoleButton>
          </div>
        </form>
      </section>
    </div>
  );
}
