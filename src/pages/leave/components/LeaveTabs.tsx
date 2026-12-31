import { Tab, Tabs } from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import { canAccessPath } from "../../../auth/accessConfig";
import { useAuth } from "../../../auth/authContext";
import {
  isEssUser,
  isHiddenFromEss,
  PERMISSION_REQUESTS_PATH,
} from "../../../auth/essAccess";
import { getVisibleLeaveRoutes, type LeaveRouteGroup } from "../leaveRoutes";

type LeaveTabsProps = {
  group?: LeaveRouteGroup;
};

export default function LeaveTabs({ group }: LeaveTabsProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { session } = useAuth();
  const ess = isEssUser(session?.user);
  const visibleRoutes = getVisibleLeaveRoutes(session?.user, group).filter(
    (route) =>
      !ess ||
      // Employees open Permission Requests from the menu, not from a tab
      (route.path !== PERMISSION_REQUESTS_PATH &&
        !isHiddenFromEss(route.path) &&
        canAccessPath(session?.access, route.path) !== false),
  );
  const activeRoute = visibleRoutes.find(
    (route) => location.pathname === route.path || location.pathname.startsWith(`${route.path}/`),
  );

  return (
    <Tabs
      value={activeRoute?.path ?? false}
      variant="scrollable"
      scrollButtons="auto"
      className="!border-b !border-gray-300"
      sx={{
        "& .MuiTabs-indicator": {
          backgroundColor: "var(--color-primary)",
          height: 3,
        },
      }}
    >
      {visibleRoutes.map((route) => (
        <Tab
          key={route.path}
          value={route.path}
          label={route.label}
          onClick={() => navigate(route.path)}
          className="!text-gray-900"
        />
      ))}
    </Tabs>
  );
}
