import { useState } from "react";
import MyTickets from "./MyTickets";
import SupportTickets from "./SupportTickets";
import { useAuth } from "../../auth/authContext";
import { Segmented } from "./TicketingStyles";

export default function TicketingHome() {
  const { session } = useAuth();
  const [view, setView] = useState<"mine" | "support">("mine");
  const hasSupportAccess =
    session?.user.roles.includes("ADMIN") || session?.user.roles.includes("HR");

  return (
    <div className="flex flex-col min-h-0">
      {/* Page header — single source of truth for title + view switch */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          {/* <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: "#EFF6FF" }}
          >
            <span className="text-[13px] font-bold" style={{ color: T.primary }}>
              T
            </span>
          </div> */}
          <div>
            <div className="font-semibold text-gray-800 text-[12px]">
              Ticketing System
            </div>
            <div className="text-[10px] text-gray-500">
              HRMS · Support &amp; Issue Tracking
            </div>
          </div>
        </div>

        {hasSupportAccess && (
          <Segmented
            value={view}
            onChange={(k) => setView(k as "mine" | "support")}
            options={[
              { key: "mine", label: "My Tickets" },
              { key: "support", label: "Support Tickets" },
            ]}
          />
        )}
      </div>

      {/* Child owns its toolbar + table, no extra header strip */}
      <div className="flex-1 min-w-0">
        {view === "mine" && <MyTickets />}
        {view === "support" && hasSupportAccess && <SupportTickets />}
      </div>
    </div>
  );
}