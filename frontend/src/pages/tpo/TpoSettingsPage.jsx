import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { History, Shield, User } from "lucide-react";
import { ConsoleFilterTabs, ConsolePageHeader } from "../../components/console/ConsoleUI";
import ProfileSection from "./settings/ProfileSection";
import SecuritySection from "./settings/SecuritySection";
import AuditLogsSection from "./settings/AuditLogsSection";

const TABS = [
  { key: "profile", label: "Profile", icon: <User aria-hidden="true" className="h-4 w-4" /> },
  { key: "security", label: "Security", icon: <Shield aria-hidden="true" className="h-4 w-4" /> },
  { key: "audit-logs", label: "Audit logs", icon: <History aria-hidden="true" className="h-4 w-4" /> },
];

const VALID_TABS = new Set(TABS.map((tab) => tab.key));

export default function TpoSettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab = VALID_TABS.has(requestedTab) ? requestedTab : "profile";

  const handleTabChange = (tab) => {
    setSearchParams(tab === "profile" ? {} : { tab }, { replace: true });
  };

  return (
    <main className="console-page flex-1">
      <ConsolePageHeader
        title="Settings"
        breadcrumbs={[{ label: "Settings" }]}
        description="Manage your account details, password security, and administrative audit activity."
      />

      <ConsoleFilterTabs
        items={TABS}
        value={activeTab}
        onChange={handleTabChange}
        label="Settings sections"
      />

      <AnimatePresence mode="wait">
        <Motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
        >
          {activeTab === "profile" && <ProfileSection />}
          {activeTab === "security" && <SecuritySection />}
          {activeTab === "audit-logs" && <AuditLogsSection />}
        </Motion.div>
      </AnimatePresence>

      <footer className="border-t border-gray-200 pt-4 text-xs text-gray-500">
        Planned for future releases: User management (when roles expand), Departments, and Academic configuration.
      </footer>
    </main>
  );
}
