import type { ReactNode } from "react";
import AttachMoneyOutlined from "@mui/icons-material/AttachMoneyOutlined";
import BadgeOutlined from "@mui/icons-material/BadgeOutlined";
import BeachAccessOutlined from "@mui/icons-material/BeachAccessOutlined";
import CategoryOutlined from "@mui/icons-material/CategoryOutlined";
import DashboardOutlined from "@mui/icons-material/DashboardOutlined";
import FingerprintOutlined from "@mui/icons-material/FingerprintOutlined";
import HowToRegOutlined from "@mui/icons-material/HowToRegOutlined";
import MeetingRoomOutlined from "@mui/icons-material/MeetingRoomOutlined";
import MoreTimeOutlined from "@mui/icons-material/MoreTimeOutlined";
import PeopleAltOutlined from "@mui/icons-material/PeopleAltOutlined";
import PolicyOutlined from "@mui/icons-material/PolicyOutlined";
import SupportAgentOutlined from "@mui/icons-material/SupportAgentOutlined";
import WidgetsOutlined from "@mui/icons-material/WidgetsOutlined";

/** One icon per sidebar module, by module name. */
const byName: Record<string, ReactNode> = {
  Home: <DashboardOutlined />,
  Dashboard: <DashboardOutlined />,
  "My Info": <BadgeOutlined />,
  Employee: <PeopleAltOutlined />,
  Employees: <PeopleAltOutlined />,
  Attendance: <FingerprintOutlined />,
  Leave: <BeachAccessOutlined />,
  "Permission Requests": <MoreTimeOutlined />,
  Payroll: <AttachMoneyOutlined />,
  Onboarding: <HowToRegOutlined />,
  "Help Desk": <SupportAgentOutlined />,
  Others: <WidgetsOutlined />,
};

/** Backend modules are named by an admin, so fall back on their first screen. */
const byCode: Record<string, ReactNode> = {
  "visitor-management": <MeetingRoomOutlined />,
  "support-tickets": <SupportAgentOutlined />,
  "policy-evaluation": <PolicyOutlined />,
};

export function getModuleIcon(name: string, code?: string): ReactNode {
  return byName[name] ?? (code && byCode[code]) ?? <CategoryOutlined />;
}
