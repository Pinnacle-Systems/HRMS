import { Box } from "@mui/material";
import {
  PlayCircleOutlined, LockOutlined,

} from "@mui/icons-material";
import type { TabPanelProps } from "../shift-settings/types";
import { PeriodFinalisation } from "./PeriodFinalisation";
import { ProcessAttendance } from "./ProcessAttendance";
import { useLocation, useNavigate, useParams } from "react-router-dom";

function TabPanel({ children, value, index }: TabPanelProps) {
  return (
    <div hidden={value !== index}>
      {value === index && <Box sx={{ py: 0 }}>{children}</Box>}
    </div>
  );
}

const TABS = [

   {
    path: "run",
    label: "Process Attendance",
    icon: <PlayCircleOutlined className="!w-4" />,
    component: <ProcessAttendance />,
  },
  //  {
  //   label: "Consolidate",
  //   icon: <SummarizeOutlined className="!w-4" />,
  //   component: <AttendanceConsolidated />,
  // }, 
 
  {
    path: "finalisation",
    label: "Period Finalisation",
    icon: <LockOutlined className="!w-4" />,
    component: <PeriodFinalisation />,
  }, 
  //  {
  //   label: "Generate",
  //   icon: <LockOutlined className="!w-4" />,
  //   component: <AttendanceGenerate />,
  // }, 
];

export default function AttendanceProcessing() {
  const { tab: activeTabPath } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const activeTab = Math.max(TABS.findIndex((tab) => tab.path === activeTabPath), 0);

  return (
    <div className="w-full">
      {/* Header */}
      <div className="mb-2">
        <div className="font-semibold text-gray-800">Attendance Processing</div>
        <div className="text-gray-500 text-[12px]">
          Track, process, and finalise employee attendance records
        </div>
      </div>

      <div className="border border-gray-300 bg-white">
        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-gray-300 p-2 overflow-x-auto">
          <div className="flex flex-nowrap gap-2">
            {TABS.map((tab, index) => {
              const active = activeTab === index;
              return (
                <button
                  key={index}
                  onClick={() => navigate(`/attendance/process/${tab.path}${location.search}`)}
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-md text-sm transition-all duration-200 whitespace-nowrap
                    ${active
                      ? "bg-primary-50 text-primary shadow-sm"
                      : "bg-white text-gray-600 hover:bg-primary-50 hover:text-primary"
                    }`}
                >
                  {tab.icon}
                  <span className="text-[12px]">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Content */}
        <div>
          {TABS.map((tab, index) => (
            <TabPanel key={index} value={activeTab} index={index}>
              {tab.component}
            </TabPanel>
          ))}
        </div>
      </div>
    </div>
  );
}
