import { useEffect, useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { getMeApi } from "../../../api/auth";
import { useAuth } from "../../../context/useAuth";
import { ConsoleButton } from "../../../components/console/ConsoleUI";
import { formatAccountDate } from "./auditLogUtils";

function formatRoleLabel(role) {
  if (role === "TPO") return "TPO Administrator";
  if (role === "STUDENT") return "Student";
  return role || "—";
}

export default function ProfileSection() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(user);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setLoading(true);
      setError("");
      try {
        const response = await getMeApi();
        if (active && response?.user) {
          setProfile(response.user);
        }
      } catch (err) {
        if (active) {
          setError(err?.message || "Unable to refresh account profile.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadProfile();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const activeProfile = profile || user;

  const details = [
    { label: "Full name", value: activeProfile?.name || "—" },
    { label: "Institutional email", value: activeProfile?.email || "—" },
    { label: "Role", value: formatRoleLabel(activeProfile?.role) },
    {
      label: "Account ID",
      value: activeProfile?.id ? `#${activeProfile.id}` : "—",
      tabular: true,
    },
    {
      label: "Member since",
      value: formatAccountDate(activeProfile?.createdAt),
      tabular: true,
    },
  ];

  return (
    <div className="max-w-3xl space-y-4">
      <section aria-labelledby="settings-profile-heading" className="console-section">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-200 px-5 py-4">
          <div className="space-y-1">
            <h2 id="settings-profile-heading" className="text-base font-semibold text-gray-900">
              Personal information
            </h2>
            <p className="text-sm text-gray-500">
              Account identity details retrieved from the placement server.
            </p>
          </div>
          <ConsoleButton
            onClick={() => setReloadKey((prev) => prev + 1)}
            disabled={loading}
          >
            <RefreshCw aria-hidden="true" className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </ConsoleButton>
        </div>

        {error && (
          <div
            role="alert"
            className="mx-5 mt-4 flex flex-wrap items-center justify-between gap-2 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
          >
            <span>{error} Showing cached session details.</span>
            <ConsoleButton
              variant="secondary"
              onClick={() => setReloadKey((prev) => prev + 1)}
              disabled={loading}
            >
              Retry
            </ConsoleButton>
          </div>
        )}

        <dl className="divide-y divide-gray-200 px-5">
          {details.map((item) => (
            <div
              key={item.label}
              className="grid grid-cols-1 gap-1 py-4 sm:grid-cols-3 sm:gap-4"
            >
              <dt className="text-sm font-medium text-gray-500">{item.label}</dt>
              <dd
                className={`text-sm font-medium text-gray-900 sm:col-span-2 ${
                  item.tabular ? "tabular-nums" : ""
                }`}
              >
                {item.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="flex items-start gap-2.5 border-t border-gray-200 bg-slate-50 px-5 py-3 text-xs text-gray-600">
          <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" />
          <p>
            Profile editing is read-only in V1 because no account update endpoint is currently
            available on the backend. Contact the system administrator for name or email changes.
          </p>
        </div>
      </section>
    </div>
  );
}
