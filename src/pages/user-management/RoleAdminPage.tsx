import { useEffect, useState } from "react";
import { Tab, Tabs, Typography } from "@mui/material";
import { UsersTab } from "./UsersTab";
import { RolesTab } from "./RolesTab";
import { RoleRightsGrid } from "./RoleRightsGrid";
import { EffectiveRights } from "./EffectiveRights";
import {
  accessService,
  accessErrorMessage,
  type AccessRole,
} from "../../services/modules/access";
import { useUI } from "../../context/Snackbar";

export interface SelectedUser {
  id: string;
  name: string;
  emailAddress?: string;
  [k: string]: any;
}

export default function RoleAdminPage() {
  const { showSnackbar } = useUI();

  const [tab, setTab] = useState(0);
  const [roles, setRoles] = useState<AccessRole[]>([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState<AccessRole | null>(null);
  const [selectedUser, setSelectedUser] = useState<SelectedUser | null>(null);

  const loadRoles = async () => {
    setRolesLoading(true);
    try {
      const res: any = await accessService.listRoles();
      const list: AccessRole[] = Array.isArray(res?.data) ? res.data : [];
      
      setRoles(list);
      if (selectedRole) {
        const fresh = list.find((r) => r.id === selectedRole.id) ?? null;
        setSelectedRole(fresh);
      }
    } catch (e: any) {
      showSnackbar(accessErrorMessage(e), "error");
    } finally {
      setRolesLoading(false);
    }
  };

  useEffect(() => {
    loadRoles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goToRights = (role: AccessRole) => {
    setSelectedRole(role);
    setTab(2);
  };

  const goToEffective = (user: SelectedUser) => {
    setSelectedUser(user);
    setTab(3);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="!font-bold !text-[12px]">
            User &amp; Role Administration
          </div>
          <Typography variant="body2" className="!text-[12px] text-gray-500">
            Create users, create roles, assign screens / forms / reports /
            buttons, and preview effective rights.
          </Typography>
        </div>
        {/* <Button
          size="small"
          variant="outlined"
          startIcon={<RefreshIcon fontSize="small" />}
          onClick={loadRoles}
          disabled={rolesLoading}
        >
          Refresh
        </Button> */}
      </div>

      <div className="border border-gray-200">
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          sx={{
            "& .MuiTabs-indicator": {
              backgroundColor: "var(--color-primary)",
              height: 3,
              borderRadius: "3px 3px 0 0",
            },
          }}
        >
          <Tab label="Users" className="!text-gray-800"/>
          <Tab label="Roles" className="!text-gray-800"/>
          <Tab label="Role Rights" className="!text-gray-800"/>
          <Tab label="Effective Rights" className="!text-gray-800"/>
        </Tabs>
      </div>

      {tab === 0 && (
        <UsersTab roles={roles} onSelectUser={goToEffective} />
      )}

      {tab === 1 && (
        <RolesTab
          roles={roles}
          loading={rolesLoading}
          onReload={loadRoles}
          onSelect={goToRights}
          onChanged={loadRoles}
        />
      )}

      {tab === 2 && (
        selectedRole ? (
          <RoleRightsGrid
            key={selectedRole.id}
            role={selectedRole}
            onSaved={loadRoles}
          />
        ) : (
          <div className="p-8 text-center text-[12px] border border-gray-200 text-gray-500">
            Select a role in the <b>Roles</b> tab to edit its rights.
          </div>
        )
      )}

      {tab === 3 && (
        selectedUser ? (
          <EffectiveRights user={selectedUser} />
        ) : (
          <div className="p-8 text-center text-[12px] border border-gray-200 text-gray-500">
            Select a user in the <b>Users</b> tab to preview effective rights.
          </div>
        )
      )}
    </div>
  );
}