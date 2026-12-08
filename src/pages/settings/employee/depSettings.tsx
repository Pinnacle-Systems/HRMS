import { useState, useEffect } from "react";
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Dialog,
  DialogContent,
  DialogActions,
  TextField,
  Switch,
  FormControlLabel,
  Chip,
  Tooltip,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import ArrowUpward from "@mui/icons-material/ArrowUpward";
import ArrowDownward from "@mui/icons-material/ArrowDownward";
import KeyboardDoubleArrowRightIcon from "@mui/icons-material/KeyboardDoubleArrowRight";
import { getCurrentRouteLabel } from "../const";
import {
  departmentService,
  type SubDepartment,
} from "../../../services/modules/department";
import { branchService } from "../../../services/modules/branch";
import { useUI } from "../../../context/Snackbar";
import { GlobalPagination } from "../../../components/GlobalPagination";
import { GlobalSort } from "../../../components/GlobalSort";
import { getRowColor, handleEnterAsTab } from "../../const";
import EmployeeAsyncCombobox from "../../../components/employees/EmployeeAsyncCombobox";
import type { EmployeeSummaryResponse } from "../../../services/modules/employees";
import { useAuth } from "../../../auth/authContext";

interface Department {
  id: string;
  departmentName: string;
  departmentCode: string;
  departmentHeadId: string;
  departmentHeadName?: string;
  branchId: string;
  branchName?: string;
  active: boolean;
}

interface Branch {
  id: string;
  branchName: string;
  branchCode: string;
}

// Sort options
const sortOptions = [
  { value: "departmentName", label: "Department Name" },
  { value: "departmentCode", label: "Department Code" },
  { value: "departmentHeadId", label: "Department Head" },
  { value: "branchId", label: "Branch" },
  { value: "createdAt", label: "Created Date" },
  { value: "updatedAt", label: "Updated Date" },
];

export default function DepartmentSettings() {
  // Pagination & Sorting State
  const [departments, setDepartments] = useState<Department[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(20);
  const [sortBy, setSortBy] = useState("departmentName");
  const [sortOrder, setSortOrder] = useState<"ASC" | "DESC">("ASC");
  const [searchTerm, setSearchTerm] = useState("");
  const { session } = useAuth();

  // Dialog State
  const [openDialog, setOpenDialog] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(
    null,
  );
  const { showSnackbar, showSpinner, hideSpinner, showConfirmDialog } = useUI();
  const [formData, setFormData] = useState<Partial<Department>>({
    departmentName: "",
    departmentCode: "",
    departmentHeadId: "",
    branchId: session?.branchId || "",
    active: true,
  });
  const [selectedDepartmentHead, setSelectedDepartmentHead] =
    useState<EmployeeSummaryResponse | null>(null);
  const [subDepartmentDialog, setSubDepartmentDialog] =
    useState<Department | null>(null);
  const [subDepartments, setSubDepartments] = useState<SubDepartment[]>([]);
  const [editingSubDepartment, setEditingSubDepartment] =
    useState<SubDepartment | null>(null);
  const [subDepartmentName, setSubDepartmentName] = useState("");
  const [subDepartmentCode, setSubDepartmentCode] = useState("");

  // Fetch departments
  const getDepartments = async () => {
    showSpinner();
    try {
      const params: any = {
        page: page,
        size: limit,
        sort: `${sortBy},${sortOrder}`,
      };
      if (searchTerm) {
        params.search = searchTerm;
      }
      const response: any = await departmentService.getDepartments(params);
      if (response.success) {
        setDepartments(response.data.content || response.data || []);
        setTotal(response.data.totalElements || response.data.total || 0);
      }
    } catch (error: any) {
      showSnackbar(error.message, "error");
    } finally {
      hideSpinner();
    }
  };

  // Fetch branches for dropdown
  const getBranches = async () => {
    try {
      const response: any = await branchService.getDropdownBranches();
      setBranches(response.data.content || response.data || []);
    } catch (error: any) {
      console.error("Failed to load branches:", error.message);
    }
  };

  useEffect(() => {
    Promise.resolve().then(() => {
      getDepartments();
      getBranches();
    });
  }, [page, limit, sortBy, sortOrder, searchTerm]);


  const handlePageChange = (newPage: number) => {
    setPage(newPage - 1);
  };

  const handleLimitChange = (newLimit: number) => {
    setLimit(newLimit);
    setPage(0);
  };

  const handleSortChange = (
    newSortBy: string,
    newSortOrder?: "ASC" | "DESC",
  ) => {
    setSortBy(newSortBy);
    setSortOrder(newSortOrder || "ASC");
    setPage(0);
  };

  const handleSearch = (term: string) => {
    setSearchTerm(term);
    setPage(0);
  };

  const handleOpenDialog = (department?: Department) => {
    if (department) {
      setEditingDepartment(department);
      setFormData(department);
      setSelectedDepartmentHead(
        department.departmentHeadId
          ? {
            id: department.departmentHeadId,
            name: String(
              department.departmentHeadName || department.departmentHeadId,
            ),
          }
          : null,
      );
    } else {
      setEditingDepartment(null);
      setSelectedDepartmentHead(null);
      setFormData({
        departmentName: "",
        departmentCode: "",
        departmentHeadId: "",
        branchId: session?.branchId || "",
        active: true,
      });
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingDepartment(null);
    setSelectedDepartmentHead(null);
    setFormData({});
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSwitchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      active: e.target.checked,
    }));
  };

  const handleSave = async () => {
    if (
      !formData.departmentName ||
      !formData.departmentCode ||
      !formData.branchId
    ) {
      showSnackbar("Please fill all required fields", "error");
      return;
    }

    showSpinner();
    try {
      if (editingDepartment) {
        const updatedValues = {
          departmentName: formData.departmentName,
          departmentHeadId: formData.departmentHeadId,
          branchId: formData.branchId,
          departmentCode: formData.departmentCode,
          active: formData.active,
        };
        const res: any = await departmentService.updateDepartment(
          editingDepartment.id,
          updatedValues,
        );
        if (res.success) {
          showSnackbar(res.message, "success");
        }
      } else {
        const res: any = await departmentService.createDepartment(formData);
        if (res.success) {
          showSnackbar(res.message, "success");
        }
      }
      await getDepartments();
      handleCloseDialog();
    } catch (error: any) {
      showSnackbar(error.message, "error");
    } finally {
      hideSpinner();
    }
  };

  const handleDelete = async (id: string, departmentName: string) => {
    showConfirmDialog({
      title: "Delete Department",
      message: `Are you sure you want to delete "${departmentName}"?`,
      confirmText: "Delete",
      cancelText: "Cancel",
      onConfirm: async () => {
        showSpinner();
        try {
          const res: any = await departmentService.deleteDepartmentById(id);
          if (res.success) {
            showSnackbar(res.message, "success");
          }
          await getDepartments();
        } catch (error: any) {
          showSnackbar(error.message, "error");
        } finally {
          hideSpinner();
        }
      },
    });
  };

  const handleToggleStatus = async (department: Department) => {
    showSpinner();
    try {
      const res: any = await departmentService.toggleDepartmentById(department.id);
      if (res.success) {
        showSnackbar(`Department ${!department.active ? "activated" : "deactivated"} successfully!`, "success");
        await getDepartments();
      }
    } catch (error: any) {
      showSnackbar(error.message, "error");
    } finally {
      hideSpinner();
    }
  };

  const loadSubDepartments = async (departmentId: string) => {
    const response = await departmentService.getSubDepartmentsByDepartmentId(
      departmentId,
    );
    if (response.success) {
      setSubDepartments(Array.isArray(response.data) ? response.data : []);
    }
  };

  const handleOpenSubDepartments = async (department: Department) => {
    setSubDepartmentDialog(department);
    setEditingSubDepartment(null);
    setSubDepartmentName("");
    setSubDepartmentCode("");
    showSpinner();
    try {
      await loadSubDepartments(department.id);
    } catch (error: any) {
      showSnackbar(error.message, "error");
    } finally {
      hideSpinner();
    }
  };

  const handleCloseSubDepartments = () => {
    setSubDepartmentDialog(null);
    setSubDepartments([]);
    setEditingSubDepartment(null);
    setSubDepartmentName("");
    setSubDepartmentCode("");
  };

  const handleEditSubDepartment = (subDepartment: SubDepartment) => {
    setEditingSubDepartment(subDepartment);
    setSubDepartmentName(subDepartment.subDepartmentName);
    setSubDepartmentCode(subDepartment.subDepartmentCode);
  };

  const handleSaveSubDepartment = async () => {
    if (
      !subDepartmentDialog ||
      !subDepartmentName.trim() ||
      !subDepartmentCode.trim()
    ) {
      showSnackbar("Please enter a sub-department name and code", "error");
      return;
    }

    showSpinner();
    try {
      const payload = {
        subDepartmentName: subDepartmentName.trim(),
        subDepartmentCode: subDepartmentCode.trim(),
      };
      const response = editingSubDepartment
        ? await departmentService.updateSubDepartment(
          editingSubDepartment.id,
          payload,
        )
        : await departmentService.createSubDepartment(
          subDepartmentDialog.id,
          payload,
        );

      if (response.success) {
        showSnackbar(response.message, "success");
        setEditingSubDepartment(null);
        setSubDepartmentName("");
        setSubDepartmentCode("");
        await loadSubDepartments(subDepartmentDialog.id);
      }
    } catch (error: any) {
      showSnackbar(error.message, "error");
    } finally {
      hideSpinner();
    }
  };

  const handleToggleSubDepartment = async (subDepartment: SubDepartment) => {
    showSpinner();
    try {
      const response = await departmentService.toggleSubDepartmentActive(
        subDepartment.id,
      );
      if (response.success && subDepartmentDialog) {
        showSnackbar(response.message, "success");
        await loadSubDepartments(subDepartmentDialog.id);
      }
    } catch (error: any) {
      showSnackbar(error.message, "error");
    } finally {
      hideSpinner();
    }
  };

  const handleDeleteSubDepartment = (subDepartment: SubDepartment) => {
    showConfirmDialog({
      title: "Delete Sub-department",
      message: `Are you sure you want to delete "${subDepartment.subDepartmentName}"?`,
      confirmText: "Delete",
      cancelText: "Cancel",
      onConfirm: async () => {
        showSpinner();
        try {
          const response = await departmentService.deleteSubDepartment(
            subDepartment.id,
          );
          if (response.success) {
            showSnackbar(response.message, "success");
            if (subDepartmentDialog) {
              await loadSubDepartments(subDepartmentDialog.id);
            }
          }
        } catch (error: any) {
          showSnackbar(error.message, "error");
        } finally {
          hideSpinner();
        }
      },
    });
  };

  const getSortIcon = (column: string) => {
    if (sortBy !== column) return null;
    return sortOrder === "ASC" ? (
      <ArrowUpward fontSize="small" className="ml-1" />
    ) : (
      <ArrowDownward fontSize="small" className="ml-1" />
    );
  };

  const commonsx = {
    "& .MuiDialog-paper": {
      width: "500px",
      maxWidth: "500px",
    },
  };

  return (
    <>
      <div className="flex justify-between items-center mt-3 mb-3">
        <div className="text-gray-500 text-sm flex items-center gap-1">
          Settings <KeyboardDoubleArrowRightIcon className="!w-4 !h-4" />
          <span className="text-primary font-medium">
            {getCurrentRouteLabel()}
          </span>
        </div>
        <Button
          variant="contained"
          onClick={() => handleOpenDialog()}
          className="!bg-primary"
        >
          Add New Department
        </Button>
      </div>

      <div className="">
        {/* Search and Sort Bar */}
        <div className="flex justify-between items-center mb-4 gap-4">
          <TextField
            fullWidth
            variant="outlined"
            placeholder="Search by department name, code or head..."
            value={searchTerm}
            onChange={(e) => handleSearch(e.target.value)}
            className="!flex-1"
          />
          <GlobalSort
            options={sortOptions}
            currentSortBy={sortBy}
            currentSortOrder={sortOrder === "ASC" ? "asc" : "desc"}
            onSortChange={(newSortBy, newSortOrder) => {
              handleSortChange(
                newSortBy,
                newSortOrder === "asc" ? "ASC" : "DESC",
              );
            }}
          />
        </div>

        {/* Departments Table */}
        <TableContainer
          className="h-[calc(100vh-290px)] overflow-auto">
          <Table stickyHeader className="border border-gray-200 bg-white-50 rounded-sm">
            <TableHead className="bg-gray-100">
              <TableRow>
                <TableCell className="!font-semibold text-gray-800">
                  S No
                </TableCell>
                <TableCell
                  className="!font-semibold text-gray-800 cursor-pointer hover:bg-gray-200"
                  onClick={() =>
                    handleSortChange(
                      "departmentCode",
                      sortOrder === "ASC" ? "DESC" : "ASC",
                    )
                  }
                >
                  <div className="flex items-center gap-1">
                    Department Code
                    {getSortIcon("departmentCode")}
                  </div>
                </TableCell>
                <TableCell
                  className="!font-semibold text-gray-800 cursor-pointer hover:bg-gray-200"
                  onClick={() =>
                    handleSortChange(
                      "departmentName",
                      sortOrder === "ASC" ? "DESC" : "ASC",
                    )
                  }
                >
                  <div className="flex items-center gap-1">
                    Department Name
                    {getSortIcon("departmentName")}
                  </div>
                </TableCell>
                <TableCell
                  className="!font-semibold text-gray-800 cursor-pointer hover:bg-gray-200"
                  onClick={() =>
                    handleSortChange(
                      "branchId",
                      sortOrder === "ASC" ? "DESC" : "ASC",
                    )
                  }
                >
                  <div className="flex items-center gap-1">
                    Branch
                    {getSortIcon("branchId")}
                  </div>
                </TableCell>
                <TableCell
                  className="!font-semibold text-gray-800 cursor-pointer hover:bg-gray-200"
                  onClick={() =>
                    handleSortChange(
                      "departmentHeadId",
                      sortOrder === "ASC" ? "DESC" : "ASC",
                    )
                  }
                >
                  <div className="flex items-center gap-1">
                    Department Head
                    {getSortIcon("departmentHeadId")}
                  </div>
                </TableCell>
                <TableCell className="!font-semibold text-gray-800 cursor-pointer hover:bg-gray-200">
                  <div className="flex items-center gap-1">Status</div>
                </TableCell>
                <TableCell className="!font-semibold text-gray-800 text-center">
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {departments.map((department, index) => (
                <TableRow key={department.id} hover sx={getRowColor(index)}>
                  <TableCell className="font-medium text-gray-800">
                    {page * limit + index + 1}
                  </TableCell>
                  <TableCell>{department.departmentCode}</TableCell>
                  <TableCell className="font-medium text-gray-800">
                    {department.departmentName}
                  </TableCell>
                  <TableCell className="text-gray-800">
                    {department.branchName || department.branchId}
                  </TableCell>
                  <TableCell className="text-gray-800">
                    {department.departmentHeadName ||
                      department.departmentHeadId ||
                      "-"}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={department.active ? "Active" : "Inactive"}
                      color={department.active ? "success" : "error"}
                      size="small"
                      onClick={() => handleToggleStatus(department)}
                      className="cursor-pointer"
                    />
                  </TableCell>
                  <TableCell className="text-center">
                    <Tooltip title="Edit">
                      <IconButton
                        size="small"
                        color="primary" className="!mr-2"
                        onClick={() => handleOpenDialog(department)}
                      >
                        <EditIcon className="!w-4" sx={{ color: "#0087ff" }} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Manage sub-departments">
                      <IconButton
                        size="small"
                        color="primary"
                        className="!mr-2"
                        onClick={() => handleOpenSubDepartments(department)}
                      >
                        <AccountTreeIcon className="!w-4" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() =>
                          handleDelete(department.id, department.departmentName)
                        }
                      >
                        <DeleteIcon className="!w-4" sx={{ color: "#ef4444" }} />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {departments.length === 0 && (
            <div className="bg-white-50 border border-gray-200 text-gray-800 text-center py-8 text-gray-500">
              No departments found
            </div>
          )}
        </TableContainer>

        {/* Global Pagination */}
        {total > 0 && (
          <GlobalPagination
            total={total}
            page={page + 1}
            limit={limit}
            onPageChange={handlePageChange}
            onLimitChange={handleLimitChange}
            pageSizeOptions={[10, 20, 50, 100]}
            showTotal={true}
          />
        )}
      </div>

      {/* Add/Edit Department Dialog */}
      <Dialog
        open={openDialog}
        onClose={handleCloseDialog}
        maxWidth="md"
        sx={commonsx}
      >
        <div className="flex items-center justify-between p-2 border-b border-gray-300">
          <div className="text-gray-800 ml-4 text-[12px]">
            {editingDepartment ? "Edit Department" : "Add New Department"}
          </div>
          <IconButton onClick={handleCloseDialog}>
            <CloseOutlined className="!text-gray-800" />
          </IconButton>
        </div>
        <DialogContent>
          <div className="grid gap-5" onKeyDown={handleEnterAsTab}>
            <div>
              <TextField
                fullWidth
                label="Department Name"
                name="departmentName"
                value={formData.departmentName || ""}
                onChange={handleInputChange}
                required
              />
            </div>
            <div>
              <TextField
                fullWidth
                label="Department Code"
                name="departmentCode"
                value={formData.departmentCode || ""}
                onChange={handleInputChange}
                required
              />
            </div>
            {
              !session?.branchId &&
              <div>
                <FormControl fullWidth required>
                  <InputLabel>Select Branch</InputLabel>
                  <Select
                    value={formData.branchId || ""}
                    label="Select Branch"
                    onChange={(e) =>
                      handleSelectChange("branchId", e.target.value)
                    }
                  >
                    <MenuItem value="">Select Branch</MenuItem>
                    {branches.map((branch) => (
                      <MenuItem key={branch.id} value={branch.id}>
                        {branch.branchName} ({branch.branchCode})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </div>
            }
            {/* Department Head Autocomplete */}
            <div>
              <EmployeeAsyncCombobox
                value={formData.departmentHeadId || null}
                selectedEmployee={selectedDepartmentHead}
                label="Assign Department Head"
                placeholder="Search employee by name or ID..."
                onChange={(employeeId, employee) => {
                  setSelectedDepartmentHead(employee || null);
                  setFormData((prev) => ({
                    ...prev,
                    departmentHeadId: employeeId || "",
                    departmentHeadName: employee?.name || "",
                  }));
                }}
              />
            </div>

            <div>
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.active || false}
                    onChange={handleSwitchChange}
                    color="primary"
                  />
                }
                label="Active"
                className="text-gray-800"
              />
            </div>
          </div>
        </DialogContent>
        <DialogActions className="!p-4 !border-t !border-gray-300">
          <Button
            onClick={handleCloseDialog}
            variant="outlined"
            className="!text-gray-800 !border-gray-300"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            variant="contained"
            className="!bg-primary"
          >
            {editingDepartment ? "Update" : "Save"} Department
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(subDepartmentDialog)}
        onClose={handleCloseSubDepartments}
        maxWidth="md"
        fullWidth
      >
        <div className="flex items-center justify-between p-2 border-b border-gray-300">
          <div className="text-gray-800 ml-4 text-sm font-medium">
            Sub-departments{": "}
            {subDepartmentDialog?.departmentName}
          </div>
          <IconButton onClick={handleCloseSubDepartments}>
            <CloseOutlined className="!text-gray-800" />
          </IconButton>
        </div>
        <DialogContent>
          <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-center mb-5">
            <TextField
              label="Sub-department Name"
              value={subDepartmentName}
              onChange={(event) => setSubDepartmentName(event.target.value)}
              required
            />
            <TextField
              label="Sub-department Code"
              value={subDepartmentCode}
              onChange={(event) => setSubDepartmentCode(event.target.value)}
              required
            />
            <Button
              variant="contained"
              onClick={handleSaveSubDepartment}
              className="!bg-primary"
            >
              {editingSubDepartment ? "Update" : "Add"}
            </Button>
            {editingSubDepartment && (
              <Button
                onClick={() => {
                  setEditingSubDepartment(null);
                  setSubDepartmentName("");
                  setSubDepartmentCode("");
                }}
              >
                Cancel edit
              </Button>
            )}
          </div>
          <TableContainer className="max-h-[50vh] overflow-auto border border-gray-200 rounded-sm">
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell className="!font-semibold">Code</TableCell>
                  <TableCell className="!font-semibold">Name</TableCell>
                  <TableCell className="!font-semibold">Status</TableCell>
                  <TableCell className="!font-semibold text-center">
                    Actions
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {subDepartments.map((subDepartment, i) => (
                  <TableRow key={subDepartment.id} sx={getRowColor(i)}>
                    <TableCell>{subDepartment.subDepartmentCode}</TableCell>
                    <TableCell>{subDepartment.subDepartmentName}</TableCell>
                    <TableCell>
                      <Chip
                        label={subDepartment.active ? "Active" : "Inactive"}
                        color={subDepartment.active ? "success" : "error"}
                        size="small"
                        onClick={() => handleToggleSubDepartment(subDepartment)}
                        className="cursor-pointer"
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      <Tooltip title="Edit">
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => handleEditSubDepartment(subDepartment)}
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() =>
                            handleDeleteSubDepartment(subDepartment)
                          }
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
                {subDepartments.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} align="center">
                      No sub-departments found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
      </Dialog>
    </>
  );
}
