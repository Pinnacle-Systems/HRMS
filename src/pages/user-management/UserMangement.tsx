import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import {
  DeleteOutlineOutlined,
  Add as AddIcon,
  Person as PersonIcon,
  Security as SecurityIcon,
  Settings as SettingsIcon,
  SettingsAccessibilityOutlined,
  WhatsApp as WhatsAppIcon,
  EmailOutlined,
  CloseOutlined,
  SmsOutlined,
} from "@mui/icons-material";
import { useAuth } from "../../auth/authContext";
import { useUI } from "../../context/Snackbar";
import { branchService } from "../../services/modules/branch";
import {
  roleAdminService,
  type RoleOption,
  type UserRoleGrantRecord,
} from "../../services/modules/roleAdmin";
import { EmployeeSelector } from "../../components/policy-management/common/EmployeeSelector";
import { getRowColor } from "../const";
import { useNavigate, useParams } from "react-router-dom";
import { EMPTY_FORM } from "./const";

// Inline configuration screens
import { WhatsAppConfigurations } from "./WhatsAppConfig";
import { SMSConfigurations } from "./SmsConfiguration";
import { EmailConfigurations } from "./EmailConfiguration";

// Inline access-control screens (new)
import { RolesTab } from "./RolesTab";
import { RoleRightsGrid } from "./RoleRightsGrid";
import { EffectiveRights } from "./EffectiveRights";
import type { AccessRole } from "../../services/modules/access";
import { accessService, accessErrorMessage } from "../../services/modules/access";

export default function UserManagement() {
  const [loading, setLoading] = useState(false);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [grants, setGrants] = useState<UserRoleGrantRecord[]>([]);
  const [branches, setBranches] = useState<Array<{ id: string; branchName: string }>>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const { showSnackbar, showConfirmDialog } = useUI();
  const { session } = useAuth();
  const navigate = useNavigate();

  const [selectedUser, setSelectedUser] = useState<any>("");
  const { tab: selectedTabPath } = useParams<{ tab?: string }>();

  // ---- Access-control state (Role Rights tab) ----
  const [accessRoles, setAccessRoles] = useState<AccessRole[]>([]);
  const [accessRolesLoading, setAccessRolesLoading] = useState(false);
  const [selectedAccessRole, setSelectedAccessRole] = useState<AccessRole | null>(null);

  // ---- Dialog states ----
  const [openUserDialog, setOpenUserDialog] = useState(false);

  // ---- Configurations sub-tab ----
  const [configTab, setConfigTab] = useState(0);

  const activeUserId = useMemo(
    () => selectedUser?.id || session?.user.userId || "",
    [selectedUser, session]
  );

  /* -------------------------------------------------------------- */
  /* Loaders                                                        */
  /* -------------------------------------------------------------- */

  const loadBranches = async () => {
    try {
      const response: any = await branchService.getActiveBranches();
      let branch: any;
      if (response.success) {
        const res = response.data.content || response.data || [];
        if (session?.branchId) {
          branch = res.filter((item: any) => item.id === session?.branchId);
        } else {
          branch = res;
        }
        setBranches(branch);
      }
    } catch (error: any) {
      showSnackbar(error.message, "error");
    }
  };

  const loadRoles = async () => {
    try {
      const response: any = await roleAdminService.getRoles();
      const items = Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response?.data?.data)
        ? response.data.data
        : [];
      setRoles(items);
    } catch {
      setRoles([]);
    }
  };

  const loadAccessRoles = async () => {
    setAccessRolesLoading(true);
    try {
      const res: any = await accessService.listRoles();
      const list: AccessRole[] = Array.isArray(res?.data) ? res.data : [];
      setAccessRoles(list);
      if (selectedAccessRole) {
        const fresh = list.find((r) => r.id === selectedAccessRole.id) ?? null;
        setSelectedAccessRole(fresh);
      }
    } catch (e: any) {
      showSnackbar(accessErrorMessage(e), "error");
    } finally {
      setAccessRolesLoading(false);
    }
  };

  const loadGrants = async (targetUserId: string) => {
    if (!targetUserId) {
      setGrants([]);
      return;
    }
    setLoading(true);
    try {
      const response: any = await roleAdminService.getUserRoleGrants(targetUserId);
      const data = Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response?.data?.data)
        ? response.data.data
        : [];
      setGrants(data);
    } catch (error: any) {
      showSnackbar(error?.message || "Failed to load role grants", "error");
      setGrants([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBranches();
    loadRoles();
    loadAccessRoles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedUser?.id) loadGrants(selectedUser.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUser?.id]);

  /* -------------------------------------------------------------- */
  /* Role grant handlers                                            */
  /* -------------------------------------------------------------- */

  const onAssign = async () => {
    if (!activeUserId) {
      showSnackbar("Select a user first", "warning");
      return;
    }
    if (!form.roleId) {
      showSnackbar("Select a role to assign", "warning");
      return;
    }
    setLoading(true);
    try {
      const payload = {
        roleId: form.roleId,
        ...(form.branchId ? { branchId: form.branchId } : {}),
      };
      const response: any = await roleAdminService.createUserRoleGrant(
        activeUserId,
        payload
      );
      if (response?.success) {
        showSnackbar("Role grant added successfully", "success");
        setForm(EMPTY_FORM);
        await loadGrants(activeUserId);
      } else {
        showSnackbar(response?.message || "Unable to add role grant", "error");
      }
    } catch (error: any) {
      showSnackbar(error?.message || "Unable to add role grant", "error");
    } finally {
      setLoading(false);
    }
  };

  const onDelete = async (grantId: string) => {
    if (!activeUserId) return;
    showConfirmDialog({
      title: "Remove role grant",
      message: "This will delete the role grant for the selected user. Continue?",
      confirmText: "Delete",
      cancelText: "Cancel",
      onConfirm: async () => {
        setLoading(true);
        try {
          const response: any = await roleAdminService.deleteUserRoleGrant(
            activeUserId,
            grantId
          );
          if (response?.success) {
            showSnackbar("Role grant removed", "success");
            await loadGrants(activeUserId);
          } else {
            showSnackbar(response?.message || "Unable to remove role grant", "error");
          }
        } catch (error: any) {
          showSnackbar(error?.message || "Unable to remove role grant", "error");
        } finally {
          setLoading(false);
        }
      },
    });
  };

  /* -------------------------------------------------------------- */
  /* Tabs                                                           */
  /* -------------------------------------------------------------- */

  const tabs = [
    { path: "role-mapping", label: "Role Mapping", icon: <SecurityIcon className="!w-4" /> },
    { path: "role-rights", label: "Role Rights", icon: <SettingsAccessibilityOutlined className="!w-4" /> },
    { path: "effective-rights", label: "Effective Rights", icon: <PersonIcon className="!w-4" /> },
    { path: "configurations", label: "Configurations", icon: <SettingsIcon className="!w-4" /> },
  ];
  const selectedTab = Math.max(
    tabs.findIndex((tab) => tab.path === selectedTabPath),
    0
  );

  /* -------------------------------------------------------------- */
  /* Render                                                         */
  /* -------------------------------------------------------------- */

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[14px] font-bold">User Management</div>
          <p className="text-[12px] text-gray-500">
            Manage users, roles, rights, and system configurations
          </p>
        </div>
      </div>

      {/* Tab shell */}
      <Paper className="border border-gray-200 bg-white-50">
        <Tabs
          value={selectedTab}
          onChange={(_, newValue) =>
            navigate(`/user-management/${tabs[newValue].path}`)
          }
          className="border-b border-gray-200"
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            "& .MuiTabs-indicator": {
              backgroundColor: "var(--color-primary)",
              height: 3,
              borderRadius: "3px 3px 0 0",
            },
          }}
        >
          {tabs.map((tab, index) => (
            <Tab
              key={index}
              label={tab.label}
              icon={tab.icon}
              iconPosition="start"
              className="!text-gray-600 !text-[12px] !min-h-[40px] !h-[50px]"
            />
          ))}
        </Tabs>

        <div className="p-4">
          {/* -------------------------------------------------- */}
          {/* Tab 0 — Role Mapping                                */}
          {/* -------------------------------------------------- */}
          {selectedTab === 0 && (
            <div className="space-y-3 h-[calc(100vh-240px)] overflow-y-auto">
              {/* User Selection Section */}
              <div className="bg-white-50 flex items-center justify-between rounded-md p-4 border border-gray-200">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <PersonIcon className="text-blue-600 !w-5 !h-5" />
                  </div>
                  <div>
                    <Typography variant="subtitle1" className="font-semibold text-gray-800">
                      Select User
                    </Typography>
                    <Typography variant="caption" className="text-gray-500">
                      Search and select a user to manage their role assignments
                    </Typography>
                  </div>
                </div>

                <div className="flex flex-col md:flex-row gap-3 items-start md:items-center">
                  <div className="flex-1 w-[230px]">
                    <EmployeeSelector
                      value={selectedUser ? selectedUser : null}
                      onChange={(value) => setSelectedUser(value)}
                      label="Search Employees"
                      placeholder="Type employee name or email..."
                    />
                  </div>
                  {selectedUser && (
                    <Chip
                      label={
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{selectedUser.name}</span>
                          <span className="text-gray-400">|</span>
                          <span className="text-xs">{selectedUser.emailAddress}</span>
                        </div>
                      }
                      onDelete={() => {
                        setSelectedUser(null);
                        setGrants([]);
                      }}
                      color="default"
                      className="!bg-gray-200 !text-gray-800"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-4">
                  {selectedUser ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Role Assignment Card */}
                      <div className="lg:col-span-2">
                        <Paper className="border border-gray-200 bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                          <div className="px-6 py-4 border-b border-gray-200">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="p-1.5 bg-primary-100 rounded-lg">
                                  <SecurityIcon className="text-primary !w-5 !h-5" />
                                </div>
                                <div>
                                  <Typography variant="subtitle1" className="font-semibold text-gray-800">
                                    Role Assignment
                                  </Typography>
                                  <Typography variant="caption" className="text-gray-500">
                                    Assign roles to {selectedUser.name}
                                  </Typography>
                                </div>
                              </div>
                              <Chip
                                label={`${grants.length} Role${grants.length !== 1 ? "s" : ""} Assigned`}
                                size="small"
                                color="primary"
                                variant="outlined"
                              />
                            </div>
                          </div>

                          <div className="bg-white-50 p-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <FormControl fullWidth>
                                <InputLabel className="!text-gray-600">Select Role *</InputLabel>
                                <Select
                                  value={form.roleId}
                                  label="Select Role *"
                                  onChange={(e) =>
                                    setForm((prev) => ({ ...prev, roleId: e.target.value }))
                                  }
                                  className="!rounded-lg"
                                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: "10px" } }}
                                >
                                  {roles.map((role) => (
                                    <MenuItem key={role.roleId} value={role.roleId} className="!py-2">
                                      <div className="flex items-center gap-2">
                                        <SecurityIcon className="!w-4 !h-4 text-gray-400" />
                                        <span>{role.name}</span>
                                      </div>
                                    </MenuItem>
                                  ))}
                                </Select>
                              </FormControl>

                              <FormControl fullWidth>
                                <InputLabel className="!text-gray-600">Branch Scope</InputLabel>
                                <Select
                                  value={form.branchId}
                                  label="Branch Scope"
                                  onChange={(e) =>
                                    setForm((prev) => ({ ...prev, branchId: e.target.value }))
                                  }
                                  className="!rounded-lg"
                                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: "10px" } }}
                                >
                                  <MenuItem value="">
                                    <div className="flex items-center gap-2">
                                      <span className="text-blue-600">🌐</span>
                                      <span>Tenant-wide</span>
                                    </div>
                                  </MenuItem>
                                  {branches.map((branch) => (
                                    <MenuItem key={branch.id} value={branch.id}>
                                      <div className="flex items-center gap-2">
                                        <span className="text-gray-400">🏢</span>
                                        <span>{branch.branchName}</span>
                                      </div>
                                    </MenuItem>
                                  ))}
                                </Select>
                              </FormControl>
                            </div>

                            <div className="mt-4 flex justify-end">
                              <Button
                                variant="contained"
                                className="!bg-primary !rounded-xl !px-6 !py-2.5 shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all"
                                onClick={onAssign}
                                disabled={!activeUserId || loading || !form.roleId}
                                startIcon={!loading && <AddIcon />}
                              >
                                {loading ? (
                                  <CircularProgress size={20} className="!text-white" />
                                ) : (
                                  "Assign Role"
                                )}
                              </Button>
                            </div>
                          </div>
                        </Paper>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-16 border border-gray-200 rounded-lg bg-gray-50">
                      <div className="w-16 h-16 mx-auto bg-gray-100 rounded-full flex items-center justify-center mb-2">
                        <PersonIcon className="!w-12 !h-12 text-gray-300" />
                      </div>
                      <Typography variant="h6" className="text-gray-600 font-medium">
                        No User Selected
                      </Typography>
                      <Typography variant="body2" className="text-gray-400 mt-1">
                        Search and select a user from the dropdown above to manage their roles
                      </Typography>
                    </div>
                  )}

                  {/* Summary Card */}
                  <div className="lg:col-span-1">
                    <Paper className="border bg-white-50 border-gray-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                      <div className="bg-white px-6 py-4 border-b border-gray-200">
                        <Typography variant="subtitle1" className="font-semibold text-gray-800">
                          Quick Summary
                        </Typography>
                      </div>
                      <div className="grid grid-cols-3 justify-between gap-2 p-4">
                        <div className="flex items-center justify-between p-3 border border-blue-500 rounded-lg w-full">
                          <span className="text-[12px] text-gray-600">Total Roles</span>
                          <span className="text-[12px] font-bold text-blue-600">{grants.length}</span>
                        </div>
                        <div className="flex items-center justify-between p-3 border border-green-500 rounded-lg">
                          <span className="text-[12px] text-gray-600">Tenant-wide</span>
                          <span className="text-[12px] font-bold text-green-600">
                            {grants.filter((g) => g.scope === "TENANT").length}
                          </span>
                        </div>
                        <div className="flex items-center justify-between p-3 border border-purple-500 rounded-lg">
                          <span className="text-[12px] text-gray-600">Branch Scoped</span>
                          <span className="text-[12px] font-bold text-purple-600">
                            {grants.filter((g) => g.scope === "BRANCH").length}
                          </span>
                        </div>
                      </div>
                    </Paper>
                  </div>
                </div>

                {/* Current Role Assignments Table */}
                {selectedUser && grants.length > 0 && (
                  <div>
                    <Paper className="border border-gray-200 bg-white rounded-xl overflow-hidden shadow-sm">
                      <div className="px-6 py-4 border-b border-gray-200">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="p-1.5 bg-indigo-100 rounded-lg">
                              <SecurityIcon className="text-indigo-600 !w-5 !h-5" />
                            </div>
                            <div>
                              <Typography variant="subtitle1" className="font-semibold text-gray-800">
                                Current Role Assignments
                              </Typography>
                              <Typography variant="caption" className="text-gray-500">
                                Manage existing role grants for {selectedUser.name}
                              </Typography>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="overflow-x-auto p-5 bg-white-50">
                        <table className="w-full border border-gray-200">
                          <thead>
                            <tr className="bg-gray-50">
                              <th className="!font-semibold !text-gray-700 text-left px-3 py-2">Role</th>
                              <th className="!font-semibold !text-gray-700 text-left px-3 py-2">Scope</th>
                              <th className="!font-semibold !text-gray-700 text-left px-3 py-2">Branch</th>
                              <th className="!font-semibold !text-gray-700 text-center px-3 py-2">Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {loading ? (
                              <tr>
                                <td colSpan={4} align="center" className="py-8">
                                  <CircularProgress size={30} />
                                </td>
                              </tr>
                            ) : (
                              grants.map((grant, index) => (
                                <tr key={grant.grantId} style={getRowColor(index)}>
                                  <td className="px-3 py-2">
                                    <div className="flex items-center gap-2">
                                      <SecurityIcon className="!w-4 !h-4 text-primary" />
                                      <span className="font-medium text-gray-800">
                                        {grant.roleName}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="px-3 py-2">
                                    <Chip
                                      label={grant.scope}
                                      size="small"
                                      className={`!font-medium ${
                                        grant.scope === "BRANCH"
                                          ? "!bg-purple-100 !text-purple-700"
                                          : "!bg-blue-100 !text-blue-700"
                                      }`}
                                    />
                                  </td>
                                  <td className="px-3 py-2">
                                    {grant.branchName ? (
                                      <div className="flex items-center gap-1.5">
                                        <span className="text-gray-400">🏢</span>
                                        <span className="text-gray-700">{grant.branchName}</span>
                                      </div>
                                    ) : (
                                      <span className="text-gray-400">Tenant-wide</span>
                                    )}
                                  </td>
                                  <td align="center" className="px-3 py-2">
                                    <Button
                                      variant="text"
                                      color="error"
                                      size="small"
                                      onClick={() => onDelete(grant.grantId)}
                                      className="!text-red-500 hover:!bg-red-50 !rounded-lg"
                                      startIcon={<DeleteOutlineOutlined className="!w-4 !h-4" />}
                                    >
                                      Remove
                                    </Button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </Paper>
                  </div>
                )}

                {grants.length === 0 && selectedUser && (
                  <div className="grid items-center justify-center py-16 border border-gray-200 rounded-lg bg-gray-50">
                    <div>
                      <div className="w-16 h-16 mx-auto bg-gray-100 rounded-full flex items-center justify-center mb-2">
                        <PersonIcon className="!w-12 !h-12 text-gray-300" />
                      </div>
                      <Typography variant="h6" className="text-gray-600 font-medium">
                        No Role Grants Assigned for this User.
                      </Typography>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* -------------------------------------------------- */}
          {/* Tab 1 — Role Rights  (Roles + Rights grid inline)  */}
          {/* -------------------------------------------------- */}
          {selectedTab === 1 && (
            <div className="space-y-4">
              <RolesTab
                roles={accessRoles}
                loading={accessRolesLoading}
                onReload={loadAccessRoles}
                onSelect={(r) => setSelectedAccessRole(r)}
                onChanged={loadAccessRoles}
              />
              {selectedAccessRole ? (
                <RoleRightsGrid
                  key={selectedAccessRole.id}
                  role={selectedAccessRole}
                  onSaved={loadAccessRoles}
                />
              ) : (
                <Paper className="p-8 text-center text-gray-500 border border-gray-200">
                  Select a role above to edit its rights.
                </Paper>
              )}
            </div>
          )}

          {/* -------------------------------------------------- */}
          {/* Tab 2 — Effective Rights for selected user         */}
          {/* -------------------------------------------------- */}
          {selectedTab === 2 && (
            selectedUser ? (
              <EffectiveRights user={selectedUser} />
            ) : (
              <Paper className="p-8 text-center text-gray-500 border border-gray-200">
                Select a user in the <b>Role Mapping</b> tab first, then return here.
              </Paper>
            )
          )}

          {/* -------------------------------------------------- */}
          {/* Tab 3 — Configurations (Email / SMS / WhatsApp)    */}
          {/* -------------------------------------------------- */}
          {selectedTab === 3 && (
            <div className="space-y-3">
              <Tabs
                value={configTab}
                onChange={(_, v) => setConfigTab(v)}
                variant="scrollable"
                scrollButtons="auto"
                sx={{
                  "& .MuiTabs-indicator": {
                    backgroundColor: "var(--color-primary)",
                    height: 3,
                    borderRadius: "3px 3px 0 0",
                  },
                }}
              >
                <Tab
                  label="Email SMTP"
                  icon={<EmailOutlined className="!w-4" />}
                  iconPosition="start"
                  className="!text-gray-600 !text-[12px] !min-h-[40px] !h-[44px]"
                />
                <Tab
                  label="SMS"
                  icon={<SmsOutlined className="!w-4" />}
                  iconPosition="start"
                  className="!text-gray-600 !text-[12px] !min-h-[40px] !h-[44px]"
                />
                <Tab
                  label="WhatsApp"
                  icon={<WhatsAppIcon className="!w-4" />}
                  iconPosition="start"
                  className="!text-gray-600 !text-[12px] !min-h-[40px] !h-[44px]"
                />
              </Tabs>

              <div className="pt-1">
                {configTab === 0 && <EmailConfigurations />}
                {configTab === 1 && <SMSConfigurations />}
                {configTab === 2 && <WhatsAppConfigurations />}
              </div>
            </div>
          )}
        </div>
      </Paper>

      {/* Add/Edit User Dialog — unchanged */}
      <Dialog open={openUserDialog} onClose={() => setOpenUserDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle className="border-b !p-2 border-gray-200 flex items-center justify-between">
          <div className="ml-4">{selectedUser ? "Edit User" : "Add New User"}</div>
          <IconButton onClick={() => setOpenUserDialog(false)}>
            <CloseOutlined className="text-gray-800" />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={3} className="mt-6">
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                label="First Name"
                value={selectedUser?.name || ""}
                onChange={(e) =>
                  setSelectedUser((prev: any) => ({ ...prev!, name: e.target.value }))
                }
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                label="Last Name"
                value={selectedUser?.emailAddress || ""}
                onChange={(e) =>
                  setSelectedUser((prev: any) => ({
                    ...prev!,
                    emailAddress: e.target.value,
                  }))
                }
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                label="Phone"
                value={selectedUser?.phone || ""}
                onChange={(e) =>
                  setSelectedUser((prev: any) => ({ ...prev!, phone: e.target.value }))
                }
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                label="Employee Code"
                value={selectedUser?.employeeCode || ""}
                onChange={(e) =>
                  setSelectedUser((prev: any) => ({ ...prev!, employeeCode: e.target.value }))
                }
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions className="!p-4 !border-t !border-gray-200">
          <Button
            onClick={() => setOpenUserDialog(false)}
            variant="outlined"
            className="!border-gray-200 !text-gray-800"
          >
            Cancel
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}