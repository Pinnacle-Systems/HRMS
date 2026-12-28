import { useEffect, useState } from "react";
import {
  Button,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { EmployeeSelector } from "../../components/policy-management/common/EmployeeSelector";
import {
  roleAdminService,
  type RoleOption,
  type UserRoleGrantRecord,
} from "../../services/modules/roleAdmin";
import { branchService } from "../../services/modules/branch";
import { useUI } from "../../context/Snackbar";
import { useAuth } from "../../auth/authContext";
import type { AccessRole } from "../../services/modules/access";
import type { SelectedUser } from "./RoleAdminPage";
import { getRowColor } from "../const";

export function UsersTab({
  roles,
  onSelectUser,
}: {
  roles: AccessRole[];
  onSelectUser: (u: SelectedUser) => void;
}) {
  const { showSnackbar } = useUI();
  const { session } = useAuth();

  const [selectedUser, setSelectedUser] = useState<any | null>(null);
    // const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  
  const [grants, setGrants] = useState<UserRoleGrantRecord[]>([]);
  const [branches, setBranches] = useState<Array<{ id: string; branchName: string }>>([]);
  const [roleOptions, setRoleOptions] = useState<RoleOption[]>([]);
  const [form, setForm] = useState<{ roleId: string; branchId: string }>({
    roleId: "",
    branchId: "",
  });
  const [loading, setLoading] = useState(false);

  const loadBranches = async () => {
    try {
      const res: any = await branchService.getActiveBranches();
      if (res?.success) {
        const list = res.data?.content || res.data || [];
        setBranches(
          session?.branchId
            ? list.filter((b: any) => b.id === session.branchId)
            : list
        );
      }
    } catch (e: any) {
      showSnackbar(e?.message || "Failed to load branches", "error");
    }
  };

  const loadRoleOptions = async () => {
    try {
      const res: any = await roleAdminService.getRoles();
      const items = Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.data?.data)
        ? res.data.data
        : [];
      setRoleOptions(items);
    } catch {
      setRoleOptions([]);
    }
  };

  const loadGrants = async (userId: string) => {
    if (!userId) {
      setGrants([]);
      return;
    }
    setLoading(true);
    try {
      const res: any = await roleAdminService.getUserRoleGrants(userId);
      const items = Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.data?.data)
        ? res.data.data
        : [];
      setGrants(items);
    } catch (e: any) {
      showSnackbar(e?.message || "Failed to load role grants", "error");
      setGrants([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBranches();
    loadRoleOptions();
  }, []);

  useEffect(() => {
    if (selectedUser?.id) loadGrants(selectedUser.id);
  }, [selectedUser?.id]);

  const assign = async () => {
    if (!selectedUser?.id || !form.roleId) {
      showSnackbar("Select a user and a role first", "warning");
      return;
    }
    setLoading(true);
    try {
      const payload: any = { roleId: form.roleId };
      if (form.branchId) payload.branchId = form.branchId;
      const res: any = await roleAdminService.createUserRoleGrant(
        selectedUser.id,
        payload
      );
      if (res?.success) {
        showSnackbar("Role grant added", "success");
        setForm({ roleId: "", branchId: "" });
        await loadGrants(selectedUser.id);
      } else {
        showSnackbar(res?.message || "Unable to add role grant", "error");
      }
    } catch (e: any) {
      showSnackbar(e?.message || "Unable to add role grant", "error");
    } finally {
      setLoading(false);
    }
  };

  const revoke = async (grantId: string) => {
    if (!selectedUser?.id) return;
    setLoading(true);
    try {
      const res: any = await roleAdminService.deleteUserRoleGrant(
        selectedUser.id,
        grantId
      );
      if (res?.success) {
        showSnackbar("Role grant removed", "success");
        await loadGrants(selectedUser.id);
      } else {
        showSnackbar(res?.message || "Unable to remove role grant", "error");
      }
    } catch (e: any) {
      showSnackbar(e?.message || "Unable to remove role grant", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-4 border border-gray-200">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="w-[260px]">
            <EmployeeSelector
              value={selectedUser}
              onChange={setSelectedUser}
              label="Search Employees"
              placeholder="Type name or email..."
            />
          </div>
          {selectedUser && (
            <Chip
              label={`${selectedUser.name} · ${selectedUser.emailAddress ?? ""}`}
              onDelete={() => {
                setSelectedUser(null);
                setGrants([]);
              }}
              color="success"
              className="!h-5 !text-[10px]"
            />
          )}
          {selectedUser && (
            <Button
              size="small"
              variant="outlined"
              color="info"
              onClick={() => onSelectUser(selectedUser)}
            >
              Preview effective rights
            </Button>
          )}
          {roles.length > 0 && (
            <Chip
              size="small"
              variant="outlined"
              className="!text-gray-800"
              label={`${roles.length} role(s) available`}
            />
          )}
        </div>
      </div>

      {selectedUser && (
        <>
          <div className="p-4 border border-gray-200">
            <Typography>
              Assign role
            </Typography>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <FormControl fullWidth>
                <InputLabel>Role</InputLabel>
                <Select
                  value={form.roleId}
                  label="Role"
                  onChange={(e) =>
                    setForm((f) => ({ ...f, roleId: e.target.value }))
                  }
                >
                  {roleOptions.map((r) => (
                    <MenuItem key={r.roleId} value={r.roleId}>
                      {r.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl fullWidth>
                <InputLabel>Branch (optional)</InputLabel>
                <Select
                  value={form.branchId}
                  label="Branch (optional)"
                  onChange={(e) =>
                    setForm((f) => ({ ...f, branchId: e.target.value }))
                  }
                >
                  <MenuItem value="">Tenant-wide</MenuItem>
                  {branches.map((b) => (
                    <MenuItem key={b.id} value={b.id}>
                      {b.branchName}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Button
                variant="contained"
                className="!bg-primary"
                disabled={loading || !form.roleId}
                onClick={assign}
              >
                {loading ? <CircularProgress size={18} /> : "Assign"}
              </Button>
            </div>
          </div>

          <div className="border border-gray-200">
            <div className="px-4 py-2 border-b !border-gray-200">
              <Typography>Current role grants</Typography>
            </div>
            <Table>
              <TableHead>
                <TableRow className="bg-gray-50">
                  <TableCell className="!font-bold">Role</TableCell>
                  <TableCell className="!font-bold">Scope</TableCell>
                  <TableCell className="!font-bold">Branch</TableCell>
                  <TableCell className="!font-bold" align="right">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={4} align="center" className="py-6">
                      <CircularProgress size={24} />
                    </TableCell>
                  </TableRow>
                ) : grants.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} align="center">
                        <div className="py-6 text-gray-500">No grants for this user</div>                      
                    </TableCell>
                  </TableRow>
                ) : (
                  grants.map((g,i) => (
                    <TableRow key={g.grantId} sx={getRowColor(i)}>
                      <TableCell>{g.roleName}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={g.scope}
                          color={g.scope === "BRANCH" ? "secondary" : "primary"}
                          className="!h-5 !text-[10px]"
                        />
                      </TableCell>
                      <TableCell>{g.branchName ?? "Tenant-wide"}</TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          color="error"
                          onClick={() => revoke(g.grantId)}
                        >
                          Remove
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}