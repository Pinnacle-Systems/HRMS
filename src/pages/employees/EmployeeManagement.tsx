import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import {
  employeeService,
  normalizeEmployeePageResponse,
  normalizeBulkUploadResponse,
  type EmployeeDetailsReportFormat,
  type EmployeeDetailsReportLanguage,
  type EmployeeListQuery,
  type BulkUploadResponse,
  type EmployeeSummaryResponse,
  type EmployeeStatsSummary,
} from "../../services/modules/employees.ts";
import { departmentService } from "../../services/modules/department.ts";
import { categoryService } from "../../services/modules/category.ts";
import { useUI } from "../../context/Snackbar.tsx";
import { GlobalPagination } from "../../components/GlobalPagination.tsx";
import FilterPopup from "../../components/FilterPopup.tsx";
import {
  type Branches,
  type Department,
  type Designation,
  type Employee,
  type SubDepartment,
} from "./type.ts";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import "dayjs/locale/en-gb";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import {
  getRowColor,
  getStickyLeftOffsetSx,
  getStickyLeftSx,
  getStickyRightSx,
  handleEnterAsTab,
  stickyHeaderLeftOffsetSx,
  stickyHeaderLeftSx,
  stickyHeaderRightSx,
} from "../const.ts";
import { useNavigate } from "react-router-dom";
import { branchService } from "../../services/modules/branch.ts";
import { formatDate } from "../../utils/dateFormatter.ts";
import type { FilterConfig } from "../../types/filter.ts";
import { operatorLabels } from "../../types/filterOperators.ts";
import {
  getEmployeeFilterFields,
  serializeEmployeeFilters,
} from "./EmployeeFilterConfig.ts";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import type { Category } from "../../services/modules/shifts.ts";
import {
  ArrowDownward,
  ArrowUpward,
  CheckCircleOutlined,
  CloseOutlined,
  CloudUploadOutlined,
  Delete,
  DownloadOutlined,
  Edit,
  ErrorOutlineOutlined,
  ExpandLessOutlined,
  ExpandMoreOutlined,
  FileDownloadOutlined,
  FileUploadOutlined,
  HowToRegOutlined,
  MoneyOffCsred,
  MoreVertOutlined,
  NoAccountsOutlined,
  PaidOutlined,
  PrintOutlined,
  VisibilityOutlined,
} from "@mui/icons-material";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  createFilterOptions,
  FormControl,
  FormControlLabel,
  FormHelperText,
  IconButton,
  InputLabel,
  LinearProgress,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useAuth } from "../../auth/authContext.ts";
import { masterSx, resignationTypes } from "./const.ts";
import DataState from "../../components/DataState.tsx";
import { dialogsx } from "../../const.ts";
import { useAccess } from "../../hooks/useAccess.ts";
import { useEmployeeTopup } from "../subscription/useEmployeeTopup";

// ---------- Helpers ----------
const isEmployeeInactive = (employee: EmployeeSummaryResponse): boolean => {
  return (
    employee.isActive === false ||
    employee.employeeStatus === "INACTIVE" ||
    employee.employeeStatus === "RESIGNED" ||
    employee.employeeStatus === "TERMINATED" ||
    !!employee.deactivatedAt
  );
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_REGEX = /^[0-9+\-\s()]{7,15}$/;
const EMPLOYEE_DETAILS_REPORT_FORMS = [
  { value: "details", label: "Employee details" },
  { value: "pf-form-2", label: "PF Form 2 — nomination & declaration" },
  { value: "esi-form-1", label: "ESI Form 1 — declaration & instructions" },
  { value: "form-34", label: "Form 34 — nomination of dues" },
  { value: "appointment-order", label: "Appointment order" },
  { value: "all", label: "All forms" },
];

// Build a full profile update while keeping the new joining date and resetting exit dates.
function buildRehirePutPayload(
  prev: Record<string, any>,
  formData: Partial<Employee>,
  newJoiningDate: string,
  previousEmployeeId: string,
) {
  const pick = (key: string) => prev?.[key] ?? null;

  const put: Record<string, any> = {
    // Personal
    firstName: pick("firstName"),
    middleName: pick("middleName"),
    lastName: pick("lastName"),
    nickName: pick("nickName"),
    employeeReferenceNumber: pick("employeeReferenceNumber"),
    emailAddress: formData.emailAddress ?? pick("emailAddress"),
    personalEmailAddress: pick("personalEmailAddress"),
    mobileNumber: formData.mobileNumber ?? pick("mobileNumber"),
    extensionNumber: pick("extensionNumber"),
    genderId: pick("genderId"),
    dateOfBirth: pick("dateOfBirth"),
    birthday: pick("birthday"),
    maritalStatusId: pick("maritalStatusId"),
    marriageDate: pick("marriageDate"),
    bloodGroupId: pick("bloodGroupId"),
    fathersName: pick("fathersName"),
    spouseName: pick("spouseName"),
    nationalityId: pick("nationalityId"),
    religionId: pick("religionId"),
    height: pick("height"),
    weight: pick("weight"),
    disabilityTypeId: pick("disabilityTypeId"),
    identificationMark: pick("identificationMark"),
    hobbies: pick("hobbies"),
    languagesKnown: pick("languagesKnown"),

    // Employment (form wins if user selected something new)
    employeeStatusId: formData.employeeStatusId ?? null,
    previouslyWorked: true,
    previousEmployeeId,
    designationId: formData.designationId ?? pick("designationId"),
    gradeId: pick("gradeId"),
    empTypeId: pick("empTypeId"),
    departmentId: formData.departmentId ?? pick("departmentId"),
    subDepartmentId: formData.subDepartmentId ?? pick("subDepartmentId"),
    assignedHrId: pick("assignedHrId"),
    branchId: formData.branchId ?? pick("branchId"),
    employeeGroupId: formData.employeeGroupId ?? pick("employeeGroupId"),
    managerId: pick("managerId"),
    bandId: pick("bandId"),

    // Dates — new joining, RESET exit-related ones
    joiningDate: newJoiningDate,
    confirmationDate: null,
    relievedDate: null,
    probationPeriod: pick("probationPeriod"),
    noticePeriod: pick("noticePeriod"),

    // Assignments / policies
    attendanceSchemaId: pick("attendanceSchemaId"),
    vehicleTypeId: pick("vehicleTypeId"),
    currentCompanyExperience: pick("currentCompanyExperience"),
    referredBy: pick("referredBy"),
    bonusPolicyId: pick("bonusPolicyId"),
    otPolicyId: pick("otPolicyId"),
    otAmount: pick("otAmount"),

    // Flags
    hostel: pick("hostel") ?? false,
    vehicleFacility: pick("vehicleFacility") ?? false,
    migrant: pick("migrant") ?? false,
    exService: pick("exService") ?? false,
    monthly: pick("monthly") ?? false,
    physicallyChallenged: pick("physicallyChallenged") ?? false,
    internationalEmployee: pick("internationalEmployee") ?? false,
    pfEligible: pick("pfEligible") ?? false,
    excessEpfEligible: pick("excessEpfEligible") ?? false,
    excessEpsEligible: pick("excessEpsEligible") ?? false,
    existingEpsMember: pick("existingEpsMember") ?? false,
    esiEligible: pick("esiEligible") ?? false,
    lwfCovered: pick("lwfCovered") ?? false,

    // Remarks
    adminRemarks: pick("adminRemarks"),

    // Statutory IDs
    idCardNo: pick("idCardNo"),
    midNo: pick("midNo"),
    oldIdNo: prev.employeeId ?? pick("oldIdNo"),
    panNumber: pick("panNumber"),
    aadhaarEnrolmentNo: pick("aadhaarEnrolmentNo"),
    nameAsOnAadhaar: pick("nameAsOnAadhaar"),
    aadhaarNumber: pick("aadhaarNumber"),
    universalAccountNumber: pick("universalAccountNumber"),
    pranNumber: pick("pranNumber"),
    nameAsPerPran: pick("nameAsPerPran"),
    passportNumber: pick("passportNumber"),
    visaType: pick("visaType"),
    visaExpiry: pick("visaExpiry"),
    loginIpAddress: pick("loginIpAddress"),
    loginUserName: pick("loginUserName"),
    nameInPan: pick("nameInPan"),
    nameInPassport: pick("nameInPassport"),
    placeOfIssue: pick("placeOfIssue"),
    dateOfIssue: pick("dateOfIssue"),
    expiryDate: pick("expiryDate"),
    insuranceNumber: pick("insuranceNumber"),
    nameInInsurance: pick("nameInInsurance"),
    insuranceValidFrom: pick("insuranceValidFrom"),
    insuranceValidTo: pick("insuranceValidTo"),

    // Background verification
    backgroundCheckStatus: pick("backgroundCheckStatus"),
    backgroundVerificationIndicator: pick("backgroundVerificationIndicator"),
    backgroundVerificationCompletedOn: pick("backgroundVerificationCompletedOn"),
    agencyName: pick("agencyName"),
    backgroundCheckRemarks: pick("backgroundCheckRemarks"),

    // Bank
    bankAccountNumber: pick("bankAccountNumber"),
    ifscCode: pick("ifscCode"),
    bankAccountTypeId: pick("bankAccountTypeId"),
    bankName: pick("bankName"),
    bankBranch: pick("bankBranch"),
    salaryPaymentModeId: pick("salaryPaymentModeId"),
    salaryTypeId: pick("salaryTypeId"),
    ddPayableAt: pick("ddPayableAt"),
    nameAsPerBankRecords: pick("nameAsPerBankRecords"),
    iban: pick("iban"),

    // PF / ESI
    pfNumber: pick("pfNumber"),
    pfSchemeId: pick("pfSchemeId"),
    pfJoiningDate: pick("pfJoiningDate"),
    esiNumber: pick("esiNumber"),
    esiJoiningDate: pick("esiJoiningDate"),
    esiRelievingDate: pick("esiRelievingDate"),
  };

  return put;
}

type FormErrorField =
  | "name"
  | "emailAddress"
  | "joiningDate"
  | "departmentId"
  | "subDepartmentId"
  | "designationId"
  | "employeeGroupId"
  | "templateId"
  | "mobileNumber"
  | "branchId"
  | "previousEmployeeId"
  | "manualEmployeeId";

type FormErrors = Partial<Record<FormErrorField, string>>;

type AddMenuOption = { action: "add"; id: string; label: string };
type DepartmentMenuOption = Department | AddMenuOption;
type DesignationMenuOption = Designation | AddMenuOption;

const ADD_DEPARTMENT_OPTION: AddMenuOption = {
  action: "add",
  id: "__add_department__",
  label: "Add department",
};
const ADD_DESIGNATION_OPTION: AddMenuOption = {
  action: "add",
  id: "__add_designation__",
  label: "Add designation",
};

export default function EmployeeManagement() {
  const { showSnackbar, showSpinner, hideSpinner, showConfirmDialog } = useUI();
  const navigate = useNavigate();
  const { session } = useAuth();
  const topup = useEmployeeTopup();

  // ---------- List state ----------
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeeStats, setEmployeeStats] = useState<EmployeeStatsSummary | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(20);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortCriteria, setSortCriteria] = useState<Array<{ field: string; order: "ASC" | "DESC" }>>([
    { field: "employeeId", order: "ASC" },
  ]);

  // ---------- Filters ----------
  const [filterOpen, setFilterOpen] = useState(false);
  const [activeFilters, setActiveFilters] = useState<FilterConfig | null>(null);
  const [employeeView, setEmployeeView] = useState<"active" | "inactive" | "all">("active");

  // ---------- Dialogs ----------
  const [employeeDialogOpen, setEmployeeDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [bulkUploadDialogOpen, setBulkUploadDialogOpen] = useState(false);
  const [addDepartmentDialogOpen, setAddDepartmentDialogOpen] = useState(false);
  const [newDepartmentName, setNewDepartmentName] = useState("");
  const [newDepartmentCode, setNewDepartmentCode] = useState("");
  const [newDepartmentBranchId, setNewDepartmentBranchId] = useState("");
  const [creatingDepartment, setCreatingDepartment] = useState(false);
  const [designationCategoryId, setDesignationCategoryId] = useState("");
  const [addDesignationDialogOpen, setAddDesignationDialogOpen] = useState(false);
  const [newDesignationName, setNewDesignationName] = useState("");
  const [newDesignationCode, setNewDesignationCode] = useState("");
  const [creatingDesignation, setCreatingDesignation] = useState(false);

  // ---------- Form ----------
  const [formData, setFormData] = useState<Partial<Employee>>({});
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const fieldRefs = useRef<Partial<Record<FormErrorField, HTMLElement | null>>>({});

  // ---------- Bulk upload ----------
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadResult, setUploadResult] = useState<BulkUploadResponse | null>(null);
  const [excelHasEmployeeIdColumn, setExcelHasEmployeeIdColumn] = useState(false);

  // ---------- Master data ----------
  const [departments, setDepartments] = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [branches, setBranches] = useState<Branches[]>([]);
  const [empStatus, setEmpStatus] = useState<Category[]>([]);
  const [employeeTypes, setEmployeeTypes] = useState<Category[]>([]);
  const [_filterEmployees, setFilterEmployees] = useState<EmployeeSummaryResponse[]>([]);
  const [employeeGroups, setEmployeeGroups] = useState<Category[]>([]);
  const [shiftCommonTemplates, setShiftCommonTemplates] = useState<Category[]>([]);

  // ---------- Employee-ID generation ----------
  const [hasManualEmpId, setHasManualEmpId] = useState(false);
  const [empCodeType, setEmpCodeType] = useState("pattern");
  const [empGenerationFlow, setEmpGenerationFlow] = useState<"new" | "continue">("new");
  const [empPrefix, setEmpPrefix] = useState("EMP");
  const [empStartNumber, setEmpStartNumber] = useState("1");
  const [zero, setZero] = useState(0);
  const [manualEmployeeId, setManualEmployeeId] = useState("");
  const [empDigitCount, setEmpDigitCount] = useState("4");
  const [employeeIdConfig, setEmployeeIdConfig] = useState<any>(null);
  const [nextIdPreview, setNextIdPreview] = useState<string>("");

  // ---------- Export ----------
  const [exportAnchorEl, setExportAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedEmployeeForExport, setSelectedEmployeeForExport] = useState<string | null>(null);
  const [selectedReportEmployeeIds, setSelectedReportEmployeeIds] = useState<string[]>([]);
  const [detailsReportDialogOpen, setDetailsReportDialogOpen] = useState(false);
  const [detailsReportFormat, setDetailsReportFormat] = useState<EmployeeDetailsReportFormat>("pdf");
  const [detailsReportLanguage, setDetailsReportLanguage] =
    useState<EmployeeDetailsReportLanguage>("both");
  const [detailsReportForms, setDetailsReportForms] = useState<string[]>(["details"]);

  // ---------- Row actions ----------
  const [actionMenuAnchor, setActionMenuAnchor] = useState<null | HTMLElement>(null);
  const [actionMenuEmployee, setActionMenuEmployee] = useState<Employee | null>(null);

  // ---------- Deactivate / relieving ----------
  const [relievingDialogOpen, setRelievingDialogOpen] = useState(false);
  const [relievingDialogEmployee, setRelievingDialogEmployee] = useState<Employee | null>(null);
  const [relievingDate, setRelievingDate] = useState("");
  const [proposedRelievedDate, setProposedRelievedDate] = useState("");
  const [systemGeneratedRelievedDate, setSystemGeneratedRelievedDate] = useState("");
  const [resignationType, setResignationType] = useState("");
  const [adminRemarks, setAdminRemarks] = useState("");
  const [eligibleForRehire, setEligibleForRehire] = useState(false);

  // ---------- Resigned dialog ----------
  const [resignedDialogOpen, setResignedDialogOpen] = useState(false);
  const [resignedEmployees, _setResignedEmployees] = useState<Employee[]>([]);
  const [resignedSearch, setResignedSearch] = useState("");
  const [expandedResignedEmployeeId, setExpandedResignedEmployeeId] = useState<string | null>(null);
  const [resignedEmployeeDetails, setResignedEmployeeDetails] = useState<Record<string, any>>({});
  const [resignedDetailsLoading, setResignedDetailsLoading] = useState<string | null>(null);

  // ---------- Hard-delete conflict ----------
  const [hardDeleteErrorDialogOpen, setHardDeleteErrorDialogOpen] = useState(false);
  const [hardDeleteErrorEmployee, setHardDeleteErrorEmployee] = useState<Employee | null>(null);
  const [hardDeleteErrorMessage, setHardDeleteErrorMessage] = useState<string>("");

  // ---------- Rejoin (previously worked) ----------
  const [previouslyWorked, setPreviouslyWorked] = useState(false);
  const [previousEmployeeId, setPreviousEmployeeId] = useState("");
  const [inactiveEmployees, setInactiveEmployees] = useState<EmployeeSummaryResponse[]>([]);
  const [inactiveEmployeesLoading, setInactiveEmployeesLoading] = useState(false);
  const [previousEmployeeDetails, setPreviousEmployeeDetails] = useState<any | null>(null);
  const [previousDetailsLoading, setPreviousDetailsLoading] = useState(false);
  const [fetchPreviousData, setFetchPreviousData] = useState(false);
  const previousEmployeeRequestId = useRef(0);

  // ---------- Personal Files preview ----------
  const [personalFilesPreviewOpen, setPersonalFilesPreviewOpen] = useState(false);
  const [personalFilesPreviewUrl, setPersonalFilesPreviewUrl] = useState<string | null>(null);
  const [personalFilesPreviewBlob, setPersonalFilesPreviewBlob] = useState<Blob | null>(null);
  const [personalFilesPreviewLoading, setPersonalFilesPreviewLoading] = useState(false);
  const [personalFilesPreviewError, setPersonalFilesPreviewError] = useState<string | null>(null);
  const [personalFilesPreviewFormat, setPersonalFilesPreviewFormat] =
    useState<EmployeeDetailsReportFormat>("pdf");

  const { can } = useAccess();

  // ---------- Derived ----------
  const filterFields = useMemo(
    () =>
      getEmployeeFilterFields(
        departments,
        designations,
        branches,
        employeeTypes,
        _filterEmployees,
        employeeGroups,
        shiftCommonTemplates,
      ),
    [departments, designations, branches, employeeTypes, _filterEmployees, employeeGroups, shiftCommonTemplates],
  );

  // ---------- Error helpers ----------
  const clearFieldError = (field: FormErrorField) => {
    setFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const openAddDepartmentDialog = () => {
    const branchId =
      session?.branchId ||
      formData.branchId ||
      branches.find((branch) => branch.branchName === formData.branch)?.id ||
      "";
    setNewDepartmentName("");
    setNewDepartmentCode("");
    setNewDepartmentBranchId(branchId);
    setAddDepartmentDialogOpen(true);
  };

  const handleCreateDepartment = async () => {
    const branchId = session?.branchId || newDepartmentBranchId;
    if (!newDepartmentName.trim() || !newDepartmentCode.trim() || !branchId) {
      showSnackbar("Department name, code, and branch are required.", "error");
      return;
    }

    setCreatingDepartment(true);
    showSpinner();
    try {
      const response: any = await departmentService.createDepartment({
        departmentName: newDepartmentName.trim(),
        departmentCode: newDepartmentCode.trim(),
        departmentHeadId: "",
        branchId,
        active: true,
      });
      if (response?.success === false) {
        throw new Error(response.message || "Failed to create department.");
      }

      const departmentsResponse: any = await departmentService.getActiveDepartments();
      const refreshedDepartments =
        departmentsResponse.data.content || departmentsResponse.data || [];
      setDepartments(refreshedDepartments);

      const createdDepartment = refreshedDepartments.find(
        (department: Department) =>
          department.departmentName?.toLowerCase() === newDepartmentName.trim().toLowerCase() &&
          String(department.branchId || branches.find((branch) => branch.branchName === department.branchName)?.id) ===
            String(branchId),
      );
      if (createdDepartment) {
        const selectedBranch = branches.find((branch) => String(branch.id) === String(branchId));
        setFormData((previous) => ({
          ...previous,
          branch: selectedBranch?.branchName || previous.branch,
          branchId,
          department: createdDepartment,
          departmentId: createdDepartment.id,
          subDepartment: null,
          subDepartmentId: "",
        }));
        clearFieldError("departmentId");
        clearFieldError("subDepartmentId");
      }

      setAddDepartmentDialogOpen(false);
      showSnackbar("Department created successfully.", "success");
    } catch (error: any) {
      showSnackbar(error?.message || "Failed to create department.", "error");
    } finally {
      hideSpinner();
      setCreatingDepartment(false);
    }
  };

  const openAddDesignationDialog = () => {
    if (!designationCategoryId) {
      showSnackbar("Designation category is unavailable.", "error");
      return;
    }
    setNewDesignationName("");
    setNewDesignationCode("");
    setAddDesignationDialogOpen(true);
  };

  const handleCreateDesignation = async () => {
    if (!designationCategoryId) {
      showSnackbar("Designation category is unavailable.", "error");
      return;
    }
    if (!newDesignationName.trim() || !newDesignationCode.trim()) {
      showSnackbar("Designation name and code are required.", "error");
      return;
    }

    setCreatingDesignation(true);
    showSpinner();
    try {
      const response: any = await categoryService.createCategoryItem(
        designationCategoryId,
        {
          name: newDesignationName.trim(),
          code: newDesignationCode.trim(),
          active: true,
        },
      );
      if (response?.success === false) {
        throw new Error(response.message || "Failed to create designation.");
      }

      const categoriesResponse: any = await categoryService.getActiveCategoryItem();
      const categories = categoriesResponse?.data ?? categoriesResponse;
      const designationCategory = Array.isArray(categories)
        ? categories.find((category: any) =>
            category.categoryName?.toLowerCase().includes("designation"),
          )
        : undefined;
      const refreshedDesignations: Designation[] = designationCategory?.items || [];
      setDesignations(refreshedDesignations);
      if (designationCategory?.id) {
        setDesignationCategoryId(String(designationCategory.id));
      }

      const createdDesignation = refreshedDesignations.find(
        (designation) =>
          designation.name?.toLowerCase() === newDesignationName.trim().toLowerCase() &&
          designation.code?.toLowerCase() === newDesignationCode.trim().toLowerCase(),
      );
      if (createdDesignation) {
        setFormData((previous) => ({
          ...previous,
          designation: createdDesignation,
          designationId: createdDesignation.id,
        }));
        clearFieldError("designationId");
      }

      setAddDesignationDialogOpen(false);
      showSnackbar("Designation created successfully.", "success");
    } catch (error: any) {
      showSnackbar(error?.message || "Failed to create designation.", "error");
    } finally {
      hideSpinner();
      setCreatingDesignation(false);
    }
  };

  const focusFirstError = (errors: FormErrors) => {
    const order: FormErrorField[] = [
      "manualEmployeeId",
      "name",
      "emailAddress",
      "joiningDate",
      "branchId",
      "departmentId",
      "subDepartmentId",
      "designationId",
      "mobileNumber",
      "previousEmployeeId",
      "employeeGroupId",
      "templateId",
    ];
    for (const key of order) {
      if (errors[key]) {
        const el = fieldRefs.current[key];
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          (el as HTMLInputElement).focus?.();
        }
        return;
      }
    }
  };

  // ---------- API helpers ----------
  const loadEmployeeIdConfig = async () => {
    try {
      const res: any = await employeeService.getEmployeeId();
      const config = res?.data ?? res;
      setEmployeeIdConfig(config);
      if (!config.configured) {
        setEmpGenerationFlow("new");
        setExcelHasEmployeeIdColumn(true);
        return;
      }
      setEmpCodeType(config.formatType.toLowerCase());
      setEmpPrefix(config.prefix || "EMP");
      setZero(config.paddingWidth || 0);
      setEmpStartNumber(String(config.startingNumber || 1));
      setEmpDigitCount(String(config.numberOfDigits || 4));
      setEmpGenerationFlow(config.lastGeneratedId ? "continue" : "new");
    } catch (error: any) {
      console.error("Failed to load employee ID config:", error);
    }
  };

  const generatePreview = async () => {
    showSpinner();
    try {
      const payload: any = {
        formatType: empCodeType.toUpperCase(),
        prefix: empCodeType === "pattern" ? empPrefix : undefined,
        startingNumber:
          empCodeType === "pattern" || empCodeType === "number"
            ? parseInt(empStartNumber)
            : undefined,
        numberOfDigits:
          empCodeType === "alphanumeric" ? parseInt(empDigitCount) : undefined,
        paddingWidth: zero ? zero : undefined,
      };
      const res: any = await employeeService.previewEmployeeId(payload);
      const response = res?.data ?? res;
      setNextIdPreview(response.previewId);
    } catch {
      setNextIdPreview("Error generating preview");
    } finally {
      hideSpinner();
    }
  };

  const getEmployees = async () => {
    showSpinner();
    try {
      const sortParams = sortCriteria.map((s) => `${s.field},${s.order.toLowerCase()}`);

      const params: EmployeeListQuery = {
        page,
        size: limit,
        sort: sortParams,
        branch: session?.branchId || undefined,
        filters: serializeEmployeeFilters(activeFilters),
      };

      if (searchTerm) params.search = searchTerm;
      if (employeeView === "active") {
        params.includeActive = true;
      } else if (employeeView === "inactive") {
        params.includeInactive = true;
      }
      const response = await employeeService.getEmployees(params);
      const employeePage = normalizeEmployeePageResponse(response);
      const employeeData = employeePage.content as Employee[];

      let visibleEmployees = employeeData;

      if (employeeView === "inactive") {
        visibleEmployees = employeeData.filter((employee) => isEmployeeInactive(employee));
      } else if (employeeView === "active") {
        visibleEmployees = employeeData.filter((employee) => !isEmployeeInactive(employee));
      }

      setTotal(employeePage.totalElements);

      setEmployees(visibleEmployees);

      try {
        const summaryResponse = await employeeService.getSummary();
        setEmployeeStats(summaryResponse.data);
      } catch (error) {
        console.error("Failed to load employee statistics:", error);
      }
    } catch (error: any) {
      showSnackbar(error.message || "Failed to load employees", "error");
    } finally {
      hideSpinner();
    }
  };

  const getMasterData = async () => {
    try {
      const deptRes: any = await departmentService.getActiveDepartments();
      setDepartments(deptRes.data.content || deptRes.data || []);

      const branchRes: any = await branchService.getDropdownBranches();
      setBranches(branchRes.data.content || branchRes.data || []);

      const category: any = await categoryService.getActiveCategoryItem();

      const designationCategory = category.data.find((element: any) =>
        element.categoryName?.toLowerCase().includes("designation"),
      );
      if (designationCategory) {
        setDesignationCategoryId(String(designationCategory.id));
        setDesignations(designationCategory.items);
      }

      const empStatusCategory = category.data.find((element: any) => {
        const categoryName = element.categoryName?.toLowerCase() || "";
        return categoryName.includes("employee status") || categoryName.includes("emp status");
      });
      if (empStatusCategory) {
        setEmpStatus(empStatusCategory.items);
      }

      const employeeGroupCategory = category.data.find((element: any) =>
        element.categoryName?.toLowerCase().includes("employee group"),
      );
      if (employeeGroupCategory) {
        setEmployeeGroups(employeeGroupCategory.items);
      }

      const employeeTypeCategory = category.data.find((element: any) => {
        const categoryName = element.categoryName?.toLowerCase() || "";
        return categoryName.includes("employee type") || categoryName.includes("employment type");
      });
      if (employeeTypeCategory) {
        setEmployeeTypes(employeeTypeCategory.items);
      }

      const employeeOptionsResponse = await employeeService.getEmployees({
        page: 0,
        sort: "name,asc",
        includeInactive: true,
        branch: session?.branchId || undefined,
      });
      setFilterEmployees(normalizeEmployeePageResponse(employeeOptionsResponse).content);

      const shiftCommonTemplateCategory = category.data.find(
        (element: any) => element.categoryName === "Shift Common Template",
      );
      if (shiftCommonTemplateCategory) {
        setShiftCommonTemplates(shiftCommonTemplateCategory.items);
      }
    } catch (error: any) {
      showSnackbar(error.message, "error");
    }
  };

  // ---------- Effects ----------
  useEffect(() => {
    loadEmployeeIdConfig();
  }, []);

  useEffect(() => {
    if (employeeIdConfig) {
      setExcelHasEmployeeIdColumn(!employeeIdConfig.configured);
    }
  }, [employeeIdConfig]);

  useEffect(() => {
    if (hasManualEmpId || !employeeDialogOpen) return;
    if (empGenerationFlow === "continue") {
      setNextIdPreview(employeeIdConfig?.nextSequencePreview || "");
      return;
    }
    const timer = setTimeout(() => {
      if (empCodeType === "pattern" && (!empPrefix || !empStartNumber || !zero)) return;
      generatePreview();
    }, 300);
    return () => clearTimeout(timer);
  }, [
    empCodeType,
    empPrefix,
    zero,
    empStartNumber,
    empDigitCount,
    empGenerationFlow,
    employeeDialogOpen,
    hasManualEmpId,
    employeeIdConfig,
  ]);

  useEffect(() => {
    getEmployees();
  }, [page, limit, searchTerm, activeFilters, employeeView, sortCriteria]);

  useEffect(() => {
    getMasterData();
  }, []);

  useEffect(() => {
    if (!previouslyWorked || isEditing) return;
    if (inactiveEmployees.length > 0) return;

    let cancelled = false;
    setInactiveEmployeesLoading(true);
    (async () => {
      try {
        const inactive: EmployeeSummaryResponse[] = [];
        let page = 0;
        let hasNextPage = true;

        while (hasNextPage) {
          const response = await employeeService.getEmployees({
            page,
            sort: "employeeId,asc",
            branch: session?.branchId || undefined,
            includeInactive: true,
          });
          const pageData = normalizeEmployeePageResponse(response);
          inactive.push(...pageData.content.filter(isEmployeeInactive));

          hasNextPage =
            !pageData.last &&
            pageData.content.length > 0 &&
            (pageData.totalPages === 0 || page + 1 < pageData.totalPages);
          page += 1;
        }

        if (!cancelled) setInactiveEmployees(inactive);
      } catch (error: any) {
        if (!cancelled) {
          showSnackbar(error.message || "Failed to load previous employees", "error");
        }
      } finally {
        if (!cancelled) setInactiveEmployeesLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [previouslyWorked, isEditing]);

  useEffect(() => {
    return () => {
      if (personalFilesPreviewUrl) URL.revokeObjectURL(personalFilesPreviewUrl);
    };
  }, []);

  // ---------- Filters ----------
  const handleApplyFilters = (filters: FilterConfig) => {
    setActiveFilters(filters);
    setPage(0);
  };

  const removeFilter = (ruleId: string) => {
    if (activeFilters) {
      const newRules = activeFilters.rules.filter((rule) => rule.id !== ruleId);
      if (newRules.length > 0) {
        const newFilters = { ...activeFilters, rules: newRules };
        setActiveFilters(newFilters);
      } else {
        clearAllFilters();
      }
      setPage(0);
    }
  };

  const clearAllFilters = () => {
    setActiveFilters(null);
    setPage(0);
  };

  const getActiveFilterCount = (): number => {
    return activeFilters?.rules.length || 0;
  };

  // ---------- Sorting ----------
  const toggleSort = (field: string) => {
    setSortCriteria((prev) => {
      const existingIndex = prev.findIndex((s) => s.field === field);
      if (existingIndex >= 0) {
        const currentOrder = prev[existingIndex].order;
        if (currentOrder === "ASC") {
          const newCriteria = [...prev];
          newCriteria[existingIndex] = { field, order: "DESC" };
          return newCriteria;
        }
        if (currentOrder === "DESC") {
          return prev.filter((s) => s.field !== field);
        }
      } else {
        return [{ field, order: "ASC" }];
      }
      return prev;
    });
    setPage(0);
  };

  const getSortIcon = (column: string) => {
    const sortCriterion = sortCriteria.find((s) => s.field === column);
    if (!sortCriterion) return null;
    const orderIcon =
      sortCriterion.order === "ASC" ? (
        <ArrowUpward fontSize="small" className="!w-3" />
      ) : (
        <ArrowDownward fontSize="small" className="!w-3" />
      );

    return <span className="flex items-center">{orderIcon}</span>;
  };

  // ---------- Employee-ID helpers ----------
  const generateEmployeeIdPreview = () => {
    if (hasManualEmpId) {
      return manualEmployeeId || "Manual Entry";
    }
    if (empGenerationFlow === "continue" && employeeIdConfig?.configured) {
      return employeeIdConfig.nextSequencePreview;
    }
    return nextIdPreview || "Enter details to preview";
  };

  const getEmployeeIdForCreation = async (): Promise<string> => {
    if (hasManualEmpId) {
      return manualEmployeeId;
    }
    if (empGenerationFlow === "continue" && employeeIdConfig?.configured) {
      return employeeIdConfig.nextSequencePreview;
    }

    const payload: any = { formatType: empCodeType.toUpperCase() };
    if (empCodeType === "pattern") {
      payload.prefix = empPrefix;
      payload.paddingWidth = zero;
      payload.startingNumber = parseInt(empStartNumber);
    }
    if (empCodeType === "number") {
      payload.paddingWidth = zero;
      payload.startingNumber = parseInt(empStartNumber);
    }
    if (empCodeType === "alphanumeric") {
      payload.numberOfDigits = parseInt(empDigitCount);
    }

    await employeeService.updateEmployeeId(payload);
    const previewRes: any = await employeeService.previewEmployeeId(payload);
    const preview = previewRes?.data ?? previewRes;
    return preview.previewId;
  };

  const configureEmployeeId = async () => {
    if (!validateEmployeeIdConfig()) return;
    showSpinner();
    try {
      const payload: any = { formatType: empCodeType.toUpperCase() };
      if (empCodeType === "pattern") {
        payload.prefix = empPrefix;
        payload.paddingWidth = zero;
        payload.startingNumber = parseInt(empStartNumber);
      }
      if (empCodeType === "number") {
        payload.paddingWidth = zero;
        payload.startingNumber = parseInt(empStartNumber);
      }
      if (empCodeType === "alphanumeric") {
        payload.numberOfDigits = parseInt(empDigitCount);
      }
      await employeeService.updateEmployeeId(payload);
      await loadEmployeeIdConfig();
      showSnackbar("Employee ID configuration saved.", "success");
    } catch (error: any) {
      showSnackbar(error.message || "Failed to save configuration", "error");
    } finally {
      hideSpinner();
    }
  };

  const validateEmployeeIdConfig = () => {
    if (hasManualEmpId) return true;
    if (empGenerationFlow === "continue") return true;
    if (empCodeType === "pattern") {
      if (!empPrefix.trim()) {
        showSnackbar("Prefix is required", "error");
        return false;
      }
      if (!empStartNumber) {
        showSnackbar("Starting number is required", "error");
        return false;
      }
    }
    if (empCodeType === "number" && !empStartNumber) {
      showSnackbar("Starting number is required", "error");
      return false;
    }
    if (empCodeType === "alphanumeric" && !empDigitCount) {
      showSnackbar("Number of digits is required", "error");
      return false;
    }
    return true;
  };

  // ---------- FORM VALIDATION ----------
  const validateEmployeeForm = (): boolean => {
    const errors: FormErrors = {};

    if (!isEditing && hasManualEmpId) {
      if (!manualEmployeeId.trim()) {
        errors.manualEmployeeId = "Employee ID is required";
      }
    }

    if (!isEditing) {
      if (!formData.name?.trim()) {
        errors.name = "Employee name is required";
      }
    }

    if (!isEditing) {
      if (!formData.emailAddress?.trim()) {
        errors.emailAddress = "Email is required";
      } else if (!EMAIL_REGEX.test(formData.emailAddress.trim())) {
        errors.emailAddress = "Enter a valid email address";
      }
    }

    if (!formData.joiningDate) {
      errors.joiningDate = "Joining date is required";
    }

    if (!session?.branchId && !formData.branchId) {
      errors.branchId = "Branch is required";
    }

    if (!formData.departmentId) {
      errors.departmentId = "Department is required";
    }

    if (!formData.designationId) {
      errors.designationId = "Designation is required";
    }

    if (formData.mobileNumber && !MOBILE_REGEX.test(formData.mobileNumber.trim())) {
      errors.mobileNumber = "Enter a valid mobile number";
    }

    if (!isEditing && previouslyWorked && !previousEmployeeId) {
      errors.previousEmployeeId = "Select the previous employee record";
    }

    if (!formData.employeeGroupId) {
      errors.employeeGroupId = "Employee group is required";
    }

    if (!formData.templateId) {
      errors.templateId = "Shift common template is required";
    }

    setFormErrors(errors);

    const isValid = Object.keys(errors).length === 0;
    if (!isValid) {
      focusFirstError(errors);
      showSnackbar("Please fill all required fields before saving.", "error");
    }
    return isValid;
  };

  // ---------- Form lifecycle ----------
  const resetForm = () => {
    setFormData({
      name: "",
      emailAddress: "",
      joiningDate: "",
      employeeId: "",
      departmentId: "",
      designationId: "",
      subDepartment: null,
      subDepartmentId: "",
      mobileNumber: "",
      branchId: session?.branchId || "",
      employeeGroupId: "",
      template: "",
    });
    setFormErrors({});

    setHasManualEmpId(false);
    setEmpCodeType("pattern");
    setEmpPrefix("EMP");
    setZero(0);
    setEmpStartNumber("1");
    setEmpDigitCount("4");
    setManualEmployeeId("");
    setSelectedEmployee(null);
    setEmpGenerationFlow(employeeIdConfig?.configured ? "continue" : "new");
    setPreviouslyWorked(false);
    setPreviousEmployeeId("");
    setPreviousEmployeeDetails(null);
    setPreviousDetailsLoading(false);
    setFetchPreviousData(false);
  };

  const handleOpenAddDialog = () => {
    setIsEditing(false);
    resetForm();
    setEmployeeDialogOpen(true);
    loadEmployeeIdConfig();
  };

  const handleOpenEditDialog = async (employee: Employee) => {
    setIsEditing(true);
    setFormErrors({});
    const response: any = await employeeService.getEmployeeById(employee.id);
    const detail = response?.data ?? response;
    setSelectedEmployee(detail);

    const resolvedDepartment =
      departments.find(
        (d) =>
          String(d.id) === String(detail.departmentId) ||
          d.departmentName === detail.department ||
          d.departmentName === employee.department,
      ) ?? null;

    const subDeptId = detail.subDepartmentId ?? detail.subDepartmentID ?? null;
    const subDeptName = detail.subDepartment ?? detail.subDepartmentName ?? null;

    const resolvedSubDepartment =
      resolvedDepartment?.subDepartments?.find(
        (s) =>
          (subDeptId != null && String(s.id) === String(subDeptId)) ||
          (subDeptName != null && s.subDepartmentName === subDeptName),
      ) ?? null;

    const resolvedDesignation = designations.find(
      (d) => String(d.id) === String(detail.designationId) || d.name === detail.designation,
    );
    const resolvedBranchId =
      detail.branchId || branches.find((b) => b.branchName === detail.branch)?.id;
    const resolvedEmployeeStatus = empStatus.find(
      (s) => String(s.id) === String(detail.employeeStatusId) || s.name === detail.employeeStatus,
    );
    const resolvedEmployeeGroup = employeeGroups.find(
      (s) => String(s.id) === String(detail.employeeGroupId) || s.name === detail.employeeGroup,
    );
    const resolvedTemplate = shiftCommonTemplates.find(
      (s) => String(s.id) === String(detail.templateId) || s.name === detail.template,
    );

    setFormData({
      name: detail.name ?? employee.name,
      emailAddress: detail.emailAddress ?? employee.emailAddress,
      joiningDate: (detail.joiningDate ?? employee.joiningDate)?.split("T")[0] || "",
      branch: detail.branch ?? employee.branch ?? "",
      branchId: session?.branchId || resolvedBranchId || "",
      employeeId: detail.employeeId ?? employee.employeeId,
      mobileNumber: detail.mobileNumber ?? employee.mobileNumber ?? "",
      department: resolvedDepartment,
      departmentId: resolvedDepartment?.id || detail.departmentId || employee.departmentId || "",
      designation: resolvedDesignation || null,
      designationId: resolvedDesignation?.id || detail.designationId || employee.designationId || "",
      employeeStatus: resolvedEmployeeStatus || null,
      employeeStatusId: resolvedEmployeeStatus?.id || detail.employeeStatusId || employee.employeeStatusId || "",
      employeeGroup: resolvedEmployeeGroup || null,
      employeeGroupId: resolvedEmployeeGroup?.id || detail.employeeGroupId || employee.employeeGroupId || "",
      template: resolvedTemplate || null,
      templateId: resolvedTemplate?.id || detail.templateId || employee.templateId || "",
      subDepartment: resolvedSubDepartment,
      subDepartmentId: resolvedSubDepartment?.id || (subDeptId != null ? String(subDeptId) : ""),
    });
    setEmployeeDialogOpen(true);
  };

  // ---------- Rejoin ----------
  const handleSelectPreviousEmployee = async (
    newValue: EmployeeSummaryResponse | null,
  ) => {
    const requestId = ++previousEmployeeRequestId.current;
    setPreviousEmployeeId(newValue?.id || "");
    setPreviousEmployeeDetails(null);
    setFetchPreviousData(false);
    clearFieldError("previousEmployeeId");

    if (!newValue) {
      setPreviousDetailsLoading(false);
      return;
    }

    setFormData((prev) => ({
      ...prev,
      name: newValue.name || "",
      emailAddress: newValue.emailAddress || "",
      mobileNumber: newValue.mobileNumber || "",
    }));

    setPreviousDetailsLoading(true);
    try {
      const res: any = await employeeService.getEmployeeById(newValue.id);
      const details = res?.data ?? res;
      if (requestId !== previousEmployeeRequestId.current) return;
      setPreviousEmployeeDetails(details);

      const resolvedDepartment = departments.find(
        (d) => d.id === details.departmentId || d.departmentName === details.department,
      );
      const resolvedDesignation = designations.find(
        (d) => d.id === details.designationId || d.name === details.designation,
      );
      const resolvedGroup = employeeGroups.find(
        (g) => g.id === details.employeeGroupId || g.name === details.employeeGroup,
      );
      const resolvedTemplate = shiftCommonTemplates.find(
        (t) => t.id === details.templateId || t.name === details.template,
      );
      const resolvedBranchId =
        details.branchId || branches.find((b) => b.branchName === details.branch)?.id;

      setFormData((prev) => ({
        ...prev,
        name: details.name || details.firstName || newValue.name || "",
        emailAddress: details.emailAddress || newValue.emailAddress || "",
        mobileNumber: details.mobileNumber || newValue.mobileNumber || "",
        department: resolvedDepartment || null,
        departmentId: resolvedDepartment?.id || details.departmentId || "",
        designation: resolvedDesignation || null,
        designationId: resolvedDesignation?.id || details.designationId || "",
        employeeGroup: resolvedGroup || null,
        employeeGroupId: resolvedGroup?.id || details.employeeGroupId || "",
        template: resolvedTemplate || null,
        templateId: resolvedTemplate?.id || details.templateId || "",
        branch: details.branch || "",
        branchId: resolvedBranchId || session?.branchId || "",
      }));
    } catch (error: any) {
      if (requestId === previousEmployeeRequestId.current) {
        showSnackbar(error.message || "Failed to load previous employee details", "error");
      }
    } finally {
      if (requestId === previousEmployeeRequestId.current) {
        setPreviousDetailsLoading(false);
      }
    }
  };

  // ---------- Save ----------
  const handleSaveEmployee = async () => {
    if (!validateEmployeeForm()) return;
    if (!validateEmployeeIdConfig()) return;
    if (previouslyWorked && fetchPreviousData && !previousEmployeeDetails) {
      showSnackbar("Wait for the previous employee details to finish loading.", "error");
      return;
    }

    if (!isEditing) {
      showSpinner();
      const allowed = await topup.beforeAdd(() => void handleSaveEmployee());
      hideSpinner();
      if (!allowed) return;
    }

    showSpinner();
    try {
      if (isEditing) {
        const empId = selectedEmployee!.id;
        await employeeService.updateAdminInfo(empId, {
          joiningDate: formData.joiningDate,
          branchId: formData.branchId || selectedEmployee?.branchId,
          departmentId: formData.departmentId || selectedEmployee?.departmentId,
          subDepartmentId: formData.subDepartmentId || selectedEmployee?.subDepartmentId,
          designationId: formData.designationId || selectedEmployee?.designationId,
          employeeStatusId: formData.employeeStatusId || selectedEmployee?.employeeStatusId,
          employeeGroupId: formData.employeeGroupId || selectedEmployee?.employeeGroupId,
          templateId: formData.templateId || selectedEmployee?.templateId,
          gradeId: selectedEmployee?.gradeId,
          empTypeId: selectedEmployee?.empTypeId,
          managerId: selectedEmployee?.managerId,
          bandId: selectedEmployee?.bandId,
          confirmationDate: selectedEmployee?.confirmationDate,
          relievedDate: selectedEmployee?.relievedDate,
          probationPeriod: selectedEmployee?.probationPeriod,
          noticePeriod: selectedEmployee?.noticePeriod,
          vehicleTypeId: selectedEmployee?.vehicleTypeId,
          hostel: selectedEmployee?.hostel,
          currentCompanyExperience: selectedEmployee?.currentCompanyExperience,
          referredBy: selectedEmployee?.referredBy,
          bonusPolicyId: selectedEmployee?.bonusPolicyId,
          otPolicyId: selectedEmployee?.otPolicyId,
          otAmount: selectedEmployee?.otAmount,
          vehicleFacility: selectedEmployee?.vehicleFacility,
          migrant: selectedEmployee?.migrant,
          exService: selectedEmployee?.exService,
          monthly: selectedEmployee?.monthly,
          adminRemarks: selectedEmployee?.adminRemarks,
          idCardNo: selectedEmployee?.idCardNo,
          midNo: selectedEmployee?.midNo,
          oldIdNo: selectedEmployee?.oldIdNo || selectedEmployee?.employeeId,
        });
        showSnackbar("Employee updated successfully!", "success");
        setEmployeeDialogOpen(false);
        resetForm();
        getEmployees();
        return;
      }

      const employeeId = await getEmployeeIdForCreation();

      const createPayload: any = {
        employeeId,
        firstName: formData.name,
        middleName: undefined,
        lastName: undefined,
        emailAddress: formData.emailAddress,
        mobileNumber: formData.mobileNumber || null,
        joiningDate: formData.joiningDate,
        designationId: formData.designationId,
        departmentId: formData.departmentId,
        subDepartmentId: formData.subDepartmentId,
        branchId: formData.branchId,
        employeeGroupId: formData.employeeGroupId,
        employeeStatusId: formData.employeeStatusId || null,
        userId: null,
        template: formData.templateId,
        previouslyWorked: Boolean(previouslyWorked),
        previousEmployeeId: previouslyWorked ? previousEmployeeId : null,
        aadhaarLockedFields: [],
      };
      const createRes: any = await employeeService.createEmployee(createPayload);
      const newEmployee = createRes?.data?.data ?? createRes?.data ?? createRes;
      const newEmployeeId: string = newEmployee?.id;

      if (previouslyWorked && fetchPreviousData) {
        if (!newEmployeeId) {
          showSnackbar(
            `Employee created with ID ${employeeId}, but its record ID was not returned, so previous data could not be applied.`,
            "error",
          );
          await loadEmployeeIdConfig();
          setEmployeeDialogOpen(false);
          resetForm();
          getEmployees();
          return;
        } else {
          try {
            const putPayload = buildRehirePutPayload(
              previousEmployeeDetails,
              formData,
              formData.joiningDate!,
              previousEmployeeId,
            );
            await employeeService.updateEmployee(newEmployeeId, putPayload);
          } catch (error: any) {
            showSnackbar(
              `Employee created with ID ${employeeId}, but previous data could not be applied: ${error.message || "Update failed."}`,
              "error",
            );
            await loadEmployeeIdConfig();
            setEmployeeDialogOpen(false);
            resetForm();
            getEmployees();
            return;
          }
        }
      }

      showSnackbar(
        previouslyWorked && fetchPreviousData
          ? `Rejoining employee created with ID ${employeeId}. Previous employee data was applied.`
          : `Employee Created! ID: ${employeeId}. Welcome email sent to ${formData.emailAddress}`,
        "success",
      );
      await loadEmployeeIdConfig();
      setEmployeeDialogOpen(false);
      resetForm();
      getEmployees();
      void topup.afterAdd();
    } catch (error: any) {
      if (!isEditing && (await topup.handleError(error, () => void handleSaveEmployee()))) return;
      showSnackbar(error?.message || "Failed to save employee.", "error");
    } finally {
      hideSpinner();
    }
  };

  // ---------- Resigned helpers ----------
  const getResignedField = (employee: Employee, ...fields: string[]): any => {
    for (const field of fields) {
      const value = (employee as unknown as Record<string, unknown>)[field];
      if (value !== undefined && value !== null && value !== "") return value;
    }
    return "-";
  };

  const toggleResignedEmployeeDetails = async (employee: Employee) => {
    const employeeId = employee.id;
    if (expandedResignedEmployeeId === employeeId) {
      setExpandedResignedEmployeeId(null);
      return;
    }

    setExpandedResignedEmployeeId(employeeId);
    if (resignedEmployeeDetails[employeeId]) return;

    setResignedDetailsLoading(employeeId);
    try {
      const response: any = await employeeService.getEmployeeById(employeeId);
      setResignedEmployeeDetails((current) => ({
        ...current,
        [employeeId]: response?.data ?? response,
      }));
    } catch (error: any) {
      showSnackbar(error.message || "Failed to load employee details", "error");
    } finally {
      setResignedDetailsLoading(null);
    }
  };

  const filteredResignedEmployees = resignedEmployees.filter((employee) => {
    const query = resignedSearch.trim().toLowerCase();
    if (!query) return true;
    return [
      getResignedField(employee, "employeeId", "employeeCode", "code"),
      getResignedField(employee, "panNumber", "panNo", "pan"),
      getResignedField(employee, "universalAccountNumber", "uanNo", "uanNumber", "uan"),
      getResignedField(employee, "aadhaarNumber", "aadharNumber", "aadhaarNo", "aadharNo"),
      getResignedField(employee, "pfNumber"),
    ].some((value) => String(value).toLowerCase().includes(query));
  });

  // ---------- Deactivate / hard-delete ----------
  const handleDeactivateEmployee = async (
    id: string,
    name: string,
    remarks: string,
    eligible: boolean,
    details: Record<string, string | boolean | undefined> = {},
  ) => {
    showConfirmDialog({
      title: "Deactivate Employee",
      message: `Deactivate "${name}"? The employee will be marked inactive. All history (leave, payroll, onboarding) is retained and the employee can be reactivated later.`,
      confirmText: "Deactivate",
      cancelText: "Cancel",
      onConfirm: async () => {
        showSpinner();
        const payload = {
          remarks,
          eligibleForRehire: Boolean(eligible),
          rehireRefferedBy: session?.user.email || "System",
          rehireRefferedDateTime: new Date().toISOString(),
          ...details,
        };
        try {
          await employeeService.deactivateEmployee(id, payload);
          showSnackbar(`"${name}" has been deactivated.`, "success");
          getEmployees();
        } catch (error: any) {
          showSnackbar(error.message || "Failed to deactivate employee.", "error");
        } finally {
          hideSpinner();
        }
      },
    });
  };

  const handleHardDeleteEmployee = async (employee: Employee) => {
    showConfirmDialog({
      title: "Permanently Delete Employee",
      message: `Permanently delete "${employee.name}"? This action is IRREVERSIBLE and removes the employee row entirely. It will fail if the employee has attendance logs — deactivate instead in that case.`,
      confirmText: "Delete Permanently",
      cancelText: "Cancel",
      onConfirm: async () => {
        showSpinner();
        try {
          const res: any = await employeeService.hardDeleteEmployee(employee.id);
          const payload = res?.data ?? res;
          showSnackbar(
            payload?.message || `"${employee.name}" has been permanently deleted.`,
            "success",
          );
          getEmployees();
        } catch (error: any) {
          const status = error?.response?.status ?? error?.status ?? error?.statusCode;
          const message =
            error?.response?.data?.message ||
            error?.response?.data?.error ||
            error?.message ||
            "Failed to permanently delete employee.";

          if (status === 409) {
            setHardDeleteErrorEmployee(employee);
            setHardDeleteErrorMessage(message);
            setHardDeleteErrorDialogOpen(true);
          } else {
            showSnackbar(message, "error");
          }
        } finally {
          hideSpinner();
        }
      },
    });
  };

  const openDeactivateDialog = (employee: Employee) => {
    setRelievingDialogEmployee(employee);
    const proposed = dayjs().format("YYYY-MM-DD");
    const generated = dayjs(proposed)
      .add(Number(employee.noticePeriod || 0), "day")
      .format("YYYY-MM-DD");
    setRelievingDate(generated);
    setProposedRelievedDate(proposed);
    setSystemGeneratedRelievedDate(generated);
    setResignationType("");
    setAdminRemarks("");
    setEligibleForRehire(false);
    setRelievingDialogOpen(true);
  };

  const updateReleivingDate = async (emp: any, value: any, remarks: any) => {
    showSpinner();
    try {
      await employeeService.updateAdminInfo(emp.id, {
        relievedDate: value,
        proposedRelievedDate,
        systemGeneratedRelievedDate,
        resignationType,
        eligibleForRehire,
        joiningDate: formData.joiningDate,
        branchId: formData.branchId || selectedEmployee?.branchId || session?.branchId,
        departmentId: formData.departmentId || selectedEmployee?.departmentId,
        designationId: formData.designationId || selectedEmployee?.designationId,
        employeeStatusId: formData.employeeStatusId || selectedEmployee?.employeeStatusId,
        employeeGroupId: formData.employeeGroupId || selectedEmployee?.employeeGroupId,
        template: formData.template || selectedEmployee?.template,
        gradeId: selectedEmployee?.gradeId,
        empTypeId: selectedEmployee?.empTypeId,
        managerId: selectedEmployee?.managerId,
        bandId: selectedEmployee?.bandId,
        confirmationDate: selectedEmployee?.confirmationDate,
        probationPeriod: selectedEmployee?.probationPeriod,
        noticePeriod: selectedEmployee?.noticePeriod,
        vehicleTypeId: selectedEmployee?.vehicleTypeId,
        hostel: selectedEmployee?.hostel,
        currentCompanyExperience: selectedEmployee?.currentCompanyExperience,
        bonusPolicyId: selectedEmployee?.bonusPolicyId,
        otPolicyId: selectedEmployee?.otPolicyId,
        otAmount: selectedEmployee?.otAmount,
        vehicleFacility: selectedEmployee?.vehicleFacility,
        migrant: selectedEmployee?.migrant,
        exService: selectedEmployee?.exService,
        monthly: selectedEmployee?.monthly,
        adminRemarks: remarks || selectedEmployee?.adminRemarks,
        idCardNo: selectedEmployee?.idCardNo,
        midNo: selectedEmployee?.midNo,
        oldIdNo: selectedEmployee?.oldIdNo,
      });
      handleDeactivateEmployee(emp.id, emp.name, remarks, eligibleForRehire, {
        resignationType,
        proposedRelievedDate,
        systemGeneratedRelievedDate,
        relievedDate: value,
      });
    } catch (error: any) {
      showSnackbar(error.message, "error");
    } finally {
      hideSpinner();
    }
  };

  // ---------- Row menu ----------
  const openActionMenu = (event: React.MouseEvent<HTMLElement>, employee: Employee) => {
    setActionMenuEmployee(employee);
    setActionMenuAnchor(event.currentTarget);
  };

  const closeActionMenu = () => {
    setActionMenuAnchor(null);
    setActionMenuEmployee(null);
  };

  const viewEmployeeDetails = (employee: any) => {
    if (employee) navigate(`/employees/${employee.id}`);
  };

  // ---------- Bulk upload ----------
  const BULK_UPLOAD_ACCEPTED = [".csv", ".xlsx"];
  const BULK_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;

  const handleCloseBulkUploadDialog = () => {
    setBulkUploadDialogOpen(false);
    setUploadFile(null);
    setUploadProgress(0);
    setUploadResult(null);
  };

  const handleBulkUpload = async () => {
    if (!uploadFile) {
      showSnackbar("Please select a file to upload", "error");
      return;
    }
    const ext = uploadFile.name.toLowerCase().slice(uploadFile.name.lastIndexOf("."));
    if (!BULK_UPLOAD_ACCEPTED.includes(ext)) {
      showSnackbar("Invalid file type. Please upload a CSV or XLSX file.", "error");
      return;
    }
    if (uploadFile.size > BULK_UPLOAD_MAX_BYTES) {
      showSnackbar("File exceeds the 10 MB limit. Please upload a smaller file.", "error");
      return;
    }
    setUploadResult(null);
    showSpinner();
    try {
      if (!(await topup.beforeAdd(() => void handleBulkUpload()))) return;
      const response: any = await employeeService.bulkUploadEmployees(
        uploadFile,
        excelHasEmployeeIdColumn,
        session?.branchId || "",
        (progress) => {
          setUploadProgress(progress);
        },
      );
      const result = normalizeBulkUploadResponse(response);
      setUploadResult(result);
      if (result.failureCount === 0) {
        showSnackbar(`${result.successCount} employees imported successfully`, "success");
      } else {
        showSnackbar(
          `Upload completed with ${result.failureCount} row error(s). See details below.`,
          "warning",
        );
      }
      getEmployees();
      if (result.successCount > 0) void topup.afterAdd();
    } catch (error: any) {
      if (await topup.handleError(error, () => void handleBulkUpload())) return;
      showSnackbar(error.message || "Failed to upload", "error");
    } finally {
      hideSpinner();
    }
  };

  // ---------- Export ----------
  const openExportMenu = (event: React.MouseEvent<HTMLElement>, employeeId?: string) => {
    setSelectedEmployeeForExport(employeeId || null);
    setExportAnchorEl(event.currentTarget);
  };

  const closeExportMenu = () => {
    setExportAnchorEl(null);
    setSelectedEmployeeForExport(null);
  };

  const handleExport = async (format: "csv" | "xlsx" | "pdf") => {
    try {
      showSpinner();

      if (selectedEmployeeForExport) {
        await employeeService.downloadEmployeeByIdExport(selectedEmployeeForExport, format);
        showSnackbar(`Employee exported as ${format.toUpperCase()}`, "success");
      } else {
        const sortParams = sortCriteria.map((s) => `${s.field},${s.order.toLowerCase()}`);
        const params: any = {
          search: searchTerm || undefined,
          sort: sortParams,
          filters: serializeEmployeeFilters(activeFilters),
        };
        if (employeeView === "active") {
          params.includeActive = true;
        } else if (employeeView === "inactive") {
          params.includeInactive = true;
        }
        await employeeService.downloadEmployeeExport(params, format);
        showSnackbar(`Employees exported as ${format.toUpperCase()}`, "success");
      }
    } catch (error: any) {
      showSnackbar(error.message || "Failed to export", "error");
    } finally {
      hideSpinner();
      closeExportMenu();
    }
  };

  const openDetailsReportDialog = (employeeIds: string[]) => {
    setSelectedReportEmployeeIds(employeeIds);
    setDetailsReportDialogOpen(true);
  };

  const handleToggleEmployeeSelection = (employeeIds: string[], checked: boolean) => {
    const nextIds = new Set(selectedReportEmployeeIds);
    if (checked) {
      employeeIds.forEach((id) => nextIds.add(id));
      if (nextIds.size > 200) {
        showSnackbar("Details reports can include a maximum of 200 employees.", "warning");
        return;
      }
    } else {
      employeeIds.forEach((id) => nextIds.delete(id));
    }
    setSelectedReportEmployeeIds(Array.from(nextIds));
  };

  // ---------- Personal Files: Preview / Print / Download ----------
  const handlePreviewDetailsReport = async () => {
    if (selectedReportEmployeeIds.length === 0) {
      showSnackbar("Select at least one employee for the details report.", "error");
      return;
    }
    if (detailsReportForms.length === 0) {
      showSnackbar("Select at least one form to include in the report.", "error");
      return;
    }

    setPersonalFilesPreviewOpen(true);
    setPersonalFilesPreviewLoading(true);
    setPersonalFilesPreviewError(null);
    setPersonalFilesPreviewUrl(null);
    setPersonalFilesPreviewBlob(null);
    setPersonalFilesPreviewFormat(detailsReportFormat);

    try {
      const { blob } = await employeeService.downloadEmployeeDetailsReportBlob(
        selectedReportEmployeeIds,
        {
          format: detailsReportFormat,
          lang: detailsReportLanguage,
          forms: detailsReportForms,
        },
      );
      setPersonalFilesPreviewBlob(blob);

      if (detailsReportFormat === "pdf" || detailsReportFormat === "html") {
        const mime = detailsReportFormat === "pdf" ? "application/pdf" : "text/html";
        const url = URL.createObjectURL(
          blob.type ? blob : new Blob([blob], { type: mime }),
        );
        setPersonalFilesPreviewUrl(url);
      }

      setDetailsReportDialogOpen(false);
    } catch (error: any) {
      setPersonalFilesPreviewError(
        error.message || "Failed to generate employee details report.",
      );
    } finally {
      setPersonalFilesPreviewLoading(false);
    }
  };

  const downloadPreviewedReport = () => {
    if (!personalFilesPreviewBlob) return;
    const ext =
      personalFilesPreviewFormat === "excel" ? "xlsx" : personalFilesPreviewFormat;
    const filename = `employee-details-report-${Date.now()}.${ext}`;
    const url = URL.createObjectURL(personalFilesPreviewBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showSnackbar("Report downloaded.", "success");
  };

  const printPreviewedReport = () => {
    if (personalFilesPreviewUrl) {
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      iframe.src = personalFilesPreviewUrl;
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          showSnackbar("Printing failed — use the download instead.", "error");
        }
      };
      document.body.appendChild(iframe);
      setTimeout(() => iframe.remove(), 60_000);
      return;
    }

    if (personalFilesPreviewBlob) {
      const url = URL.createObjectURL(personalFilesPreviewBlob);
      window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      showSnackbar(
        "This format can't print inline. Open the file in its viewer and use Print there.",
        "warning",
      );
      return;
    }

    showSnackbar("Generate the report first, then print.", "error");
  };

  const openPreviewInNewTab = () => {
    if (personalFilesPreviewUrl) {
      window.open(personalFilesPreviewUrl, "_blank");
      return;
    }
    if (personalFilesPreviewBlob) {
      const url = URL.createObjectURL(personalFilesPreviewBlob);
      window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }
  };

  const closePersonalFilesPreview = () => {
    setPersonalFilesPreviewOpen(false);
    if (personalFilesPreviewUrl) URL.revokeObjectURL(personalFilesPreviewUrl);
    setPersonalFilesPreviewUrl(null);
    setPersonalFilesPreviewBlob(null);
    setPersonalFilesPreviewError(null);
    setPersonalFilesPreviewFormat("pdf");
  };

  const handleCancelDetailsReportDialog = () => {
    setDetailsReportDialogOpen(false);
    // If preview wasn't generated, do nothing extra.
  };

  const departmentOptions = formData.branch
    ? departments.filter((item) => item.branchName === formData.branch)
    : departments;

  // =====================================================================
  // RENDER
  // =====================================================================
  return (
    <div className="">
      <div className="flex justify-between items-center mb-4">
        <div>
          <div className="font-semibold text-gray-800">Employee Management</div>
          <div className="text-gray-500 text-[12px]">
            Manage employees, send welcome emails, and track onboarding
          </div>
        </div>
        <div className="flex gap-3 items-center">
          {can("employees", "UPLOAD") && (
            <Button
              variant="outlined"
              startIcon={<FileUploadOutlined />}
              onClick={() => setBulkUploadDialogOpen(true)}
            >
              Bulk Upload
            </Button>
          )}
          {can("employees", "NEW") && (
            <Button
              variant="contained"
              onClick={() => handleOpenAddDialog()}
              className="!bg-primary"
            >
              Add Employee
            </Button>
          )}
        </div>
      </div>

      {/* Active Filters Display */}
      {activeFilters && activeFilters.rules.length > 0 && (
        <Box
          sx={{
            mb: 1,
            display: "flex",
            gap: 1,
            alignItems: "center",
            p: 1,
            bgcolor: "grey.100",
            borderRadius: 1,
            overflow: "auto",
          }}
        >
          <Typography variant="caption" color="textSecondary">
            Filters ({activeFilters.condition}):
          </Typography>
          {activeFilters.rules.map((rule) => {
            const field = filterFields.find((f) => f.id === rule.field);

            const getDisplayValue = () => {
              if (!field) return rule.value;
              if (field.type === "select" || field.type === "multiSelect") {
                const option = field.options?.find((o) => o.value === rule.value);
                return option?.label ?? rule.value;
              }
              if (field.type === "boolean") {
                if (rule.value === true || rule.value === "true" || rule.value === "yes")
                  return "Yes";
                if (rule.value === false || rule.value === "false" || rule.value === "no")
                  return "No";
                return rule.value;
              }
              if (field.type === "date" && rule.value) {
                return dayjs(rule.value).format("DD/MM/YYYY");
              }
              if (rule.operator === "between" && rule.value2) {
                const val1 =
                  field.type === "date" ? dayjs(rule.value).format("DD/MM/YYYY") : rule.value;
                const val2 =
                  field.type === "date" ? dayjs(rule.value2).format("DD/MM/YYYY") : rule.value2;
                return `${val1} - ${val2}`;
              }
              return rule.value;
            };

            const displayValue = getDisplayValue();
            const operatorLabel = operatorLabels[rule.operator] || rule.operator;

            return (
              <Chip
                key={rule.id}
                label={`${field?.label || rule.field} ${operatorLabel} ${displayValue || ""}`}
                onDelete={() => removeFilter(rule.id)}
                size="small"
                color="primary"
                variant="outlined"
              />
            );
          })}
          <Button size="small" onClick={clearAllFilters}>
            Clear All
          </Button>
        </Box>
      )}

      {/* Workforce Summary */}
      {(() => {
        const activeCount =
          employeeStats?.totalActiveEmployees ??
          employees.filter((employee) => !isEmployeeInactive(employee)).length;
        const inactiveCount =
          employeeStats?.totalInactiveEmployees ?? employees.filter(isEmployeeInactive).length;
        const activeRate = employeeStats?.totalEmployees
          ? Math.round((activeCount / employeeStats.totalEmployees) * 100)
          : total
            ? Math.round((activeCount / total) * 100)
            : 0;
        const totalEmployees = employeeStats?.totalEmployees ?? total;
        const onboardingInProgress =
          employeeStats?.onboardingInProgress ??
          employees.filter((employee) => employee.employeeStatus === "ONBOARDING_IN_PROGRESS").length;
        const onboardingCompleted =
          employeeStats?.onboardingCompleted ??
          employees.filter((employee) => employee.employeeStatus === "ONBOARDING_COMPLETED").length;

        const summaryCards = [
          {
            label: "Total Workforce",
            value: totalEmployees,
            detail: `${employees.length} shown on this page`,
            icon: <CheckCircleOutlined />,
            tone: "text-blue-700 bg-blue-50",
            bar: "bg-blue-600",
            onClick: () => {
              setEmployeeView("all");
              setPage(0);
            },
          },
          {
            label: "Active Employees",
            value: activeCount,
            detail: `${activeRate}% of total workforce`,
            icon: <HowToRegOutlined />,
            tone: "text-emerald-700 bg-emerald-50",
            bar: "bg-emerald-500",
            onClick: () => {
              setEmployeeView("active");
              setPage(0);
            },
          },
          {
            label: "Inactive Employees",
            value: inactiveCount,
            detail: employeeView !== "active" ? "Included in this view" : "Select Inactive to view",
            icon: <NoAccountsOutlined />,
            tone: "text-rose-700 bg-rose-50",
            bar: "bg-rose-500",
            onClick: () => {
              setEmployeeView("inactive");
              setPage(0);
            },
          },
          {
            label: "Onboarding InProgress",
            value: onboardingInProgress,
            detail: "Currently in onboarding process",
            icon: <ArrowUpward />,
            tone: "text-indigo-700 bg-indigo-50",
            bar: "bg-indigo-500",
            onClick: () => {
              navigate("/settings/employee/onboarding-process/assign?status=inprogress");
            },
          },
          {
            label: "Onboarding Completed",
            value: onboardingCompleted,
            detail: "Successfully onboarded",
            icon: <ArrowUpward />,
            tone: "text-teal-700 bg-teal-50",
            bar: "bg-teal-500",
            onClick: () => {
              navigate("/settings/employee/onboarding-process/assign?status=completed");
            },
          },
        ];

        return (
          <div className="grid grid-cols-3 md:grid-cols-5 gap-2 mb-3 text-[12px]">
            {summaryCards.map((card) => (
              <div
                key={card.label}
                className="relative overflow-hidden rounded-xl border border-gray-200 px-4 py-2 shadow-sm transition-shadow cursor-pointer"
                onClick={card.onClick}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-gray-500 whitespace-nowrap">
                      {card.label}
                    </div>
                    <div className="text-xl font-semibold tracking-tight text-gray-900">
                      {card.value}
                    </div>
                  </div>
                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg ${card.tone}`}
                  >
                    {card.icon}
                  </div>
                </div>
                <div className="text-[10px] truncate text-gray-500" title={card.detail}>
                  {card.detail}
                </div>
                <div className="absolute bottom-0 left-0 h-1 w-full bg-gray-100">
                  <div
                    className={`h-full ${card.bar}`}
                    style={{
                      width: `${total ? Math.min((card.value / total) * 100, 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      {/* Search Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <TextField
          variant="outlined"
          placeholder="Search by name, email, firstName, lastName, mobileNumber or employee ID..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="min-w-[240px] flex-1"
          sx={{ minWidth: 240 }}
        />
        <div className="flex shrink-0 items-center overflow-hidden rounded-md border border-gray-300">
          {(["active", "inactive", "all"] as const).map((view) => (
            <Button
              key={view}
              variant={employeeView === view ? "contained" : "text"}
              onClick={() => {
                setEmployeeView(view);
                setPage(0);
              }}
              className={employeeView === view ? "!bg-primary !text-white" : "!text-gray-600"}
              sx={{
                borderRadius: 0,
                minWidth: 68,
                textTransform: "capitalize",
                whiteSpace: "nowrap",
              }}
            >
              {view === "active" ? "Active" : view === "inactive" ? "Inactive" : "All"}
            </Button>
          ))}
        </div>
        <Button
          variant="outlined"
          startIcon={<FilterAltOutlinedIcon />}
          onClick={() => setFilterOpen(true)}
          sx={{ position: "relative", flexShrink: 0 }}
        >
          <div>Filters</div>
          {getActiveFilterCount() > 0 && (
            <div className="bg-blue-700 text-white font-bold ml-3 rounded-full w-[60px] h-5">
              {getActiveFilterCount()}
            </div>
          )}
        </Button>

        {can("employees", "EXPORT") && (
          <Button
            variant="outlined"
            startIcon={<DownloadOutlined />}
            onClick={(e) => openExportMenu(e)}
            sx={{ flexShrink: 0 }}
          >
            Export
          </Button>
        )}

        {selectedReportEmployeeIds.length > 0 && (
          can("employees", "EXPORT") && (
            <Button
              variant="outlined"
              color="warning"
              startIcon={<FileDownloadOutlined />}
              onClick={() => openDetailsReportDialog(selectedReportEmployeeIds)}
              sx={{ flexShrink: 0 }}
            >
              Personal Files
              {selectedReportEmployeeIds.length > 0
                ? ` (${selectedReportEmployeeIds.length})`
                : ""}
            </Button>
          )
        )}

        <Menu anchorEl={exportAnchorEl} open={Boolean(exportAnchorEl)} onClose={closeExportMenu}>
          <MenuItem className="!text-[12px]" onClick={() => handleExport("csv")}>
            Export as CSV
          </MenuItem>
          <MenuItem className="!text-[12px]" onClick={() => handleExport("xlsx")}>
            Export as Excel
          </MenuItem>
          <MenuItem className="!text-[12px]" onClick={() => handleExport("pdf")}>
            Export as PDF
          </MenuItem>
        </Menu>

        {/* ---------- Details Report Config Dialog ---------- */}
        <Dialog
          open={detailsReportDialogOpen}
          onClose={handleCancelDetailsReportDialog}
          maxWidth="sm"
          fullWidth
        >
          <div className="flex items-center justify-between border-b border-gray-200 px-6 py-2">
            <div>
              <Typography variant="h6">Employee Details Report</Typography>
              <Typography variant="body2" color="text.secondary">
                {selectedReportEmployeeIds.length === 1
                  ? "Generate a report for one employee."
                  : `Generate one report per employee for ${selectedReportEmployeeIds.length} employees.`}
              </Typography>
            </div>
            <IconButton onClick={handleCancelDetailsReportDialog}>
              <CloseOutlined className="!text-gray-800" />
            </IconButton>
          </div>
          <DialogContent className="flex flex-col gap-5 !pt-5">
            <FormControl fullWidth>
              <InputLabel id="details-report-format-label">Format</InputLabel>
              <Select
                labelId="details-report-format-label"
                value={detailsReportFormat}
                label="Format"
                onChange={(event) =>
                  setDetailsReportFormat(event.target.value as EmployeeDetailsReportFormat)
                }
              >
                <MenuItem value="pdf">PDF</MenuItem>
                <MenuItem value="html">HTML</MenuItem>
                <MenuItem value="excel">Excel</MenuItem>
                <MenuItem value="csv">CSV</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel id="details-report-language-label">Language</InputLabel>
              <Select
                labelId="details-report-language-label"
                value={detailsReportLanguage}
                label="Language"
                onChange={(event) =>
                  setDetailsReportLanguage(event.target.value as EmployeeDetailsReportLanguage)
                }
              >
                <MenuItem value="both">English + Tamil</MenuItem>
                <MenuItem value="en">English</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel id="details-report-forms-label">Forms</InputLabel>
              <Select
                labelId="details-report-forms-label"
                multiple
                value={detailsReportForms}
                label="Forms"
                onChange={(event) => {
                  const selected =
                    typeof event.target.value === "string"
                      ? event.target.value.split(",")
                      : event.target.value;
                  setDetailsReportForms(
                    selected.includes("all")
                      ? ["all"]
                      : selected.filter((form) => form !== "all"),
                  );
                }}
                renderValue={(selected) =>
                  selected
                    .map(
                      (form) =>
                        EMPLOYEE_DETAILS_REPORT_FORMS.find((option) => option.value === form)
                          ?.label ?? form,
                    )
                    .join(", ")
                }
              >
                {EMPLOYEE_DETAILS_REPORT_FORMS.map((form) => (
                  <MenuItem key={form.value} value={form.value}>
                    <Checkbox
                      className="!p-0 !mr-2 text-gray-800"
                      checked={
                        detailsReportForms.includes(form.value) ||
                        detailsReportForms.includes("all")
                      }
                    />
                    <ListItemText primary={form.label} />
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </DialogContent>
          <DialogActions className="!py-2 !px-4 border-t !border-gray-200">
            <Button
              onClick={handleCancelDetailsReportDialog}
              variant="outlined"
              className="!text-gray-800 !border-gray-200"
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={handlePreviewDetailsReport}
              className="!bg-primary"
              disabled={
                selectedReportEmployeeIds.length === 0 || detailsReportForms.length === 0
              }
            >
              Preview Report
            </Button>
          </DialogActions>
        </Dialog>
      </div>

      {/* Employees Table */}
      <TableContainer
        component={Paper}
        elevation={0}
        className={`${activeFilters && activeFilters.rules.length > 0
          ? "h-[calc(100vh-385px)]"
          : "h-[calc(100vh-330px)]"
          } overflow-auto border border-gray-200 !bg-white-50`}
      >
        <Table stickyHeader>
          <TableHead className="bg-gray-100">
            <TableRow>
              <TableCell
                className="!font-semibold text-gray-800 cursor-pointer"
                sx={{ ...stickyHeaderLeftSx, minWidth: "70px" }}
              >
                <div className="flex items-center gap-1">
                  <Checkbox
                    size="small"
                    className="!p-0 text-gray-800"
                    checked={
                      employees.length > 0 &&
                      employees.every((employee) =>
                        selectedReportEmployeeIds.includes(employee.id),
                      )
                    }
                    indeterminate={
                      employees.some((employee) =>
                        selectedReportEmployeeIds.includes(employee.id),
                      ) &&
                      !employees.every((employee) =>
                        selectedReportEmployeeIds.includes(employee.id),
                      )
                    }
                    onChange={(event) =>
                      handleToggleEmployeeSelection(
                        employees.map((employee) => employee.id),
                        event.target.checked,
                      )
                    }
                  />
                  S No
                </div>
              </TableCell>
              <TableCell
                className="nth-c !font-semibold text-gray-800 cursor-pointer"
                onClick={() => toggleSort("employeeGroup")}
                sx={{ ...stickyHeaderLeftOffsetSx("84px"), minWidth: "90px" }}
              >
                <div className="flex items-center gap-1">
                  Emp Group
                  {getSortIcon("employeeGroup")}
                </div>
              </TableCell>
              <TableCell
                className="!font-semibold text-gray-800 cursor-pointer"
                onClick={() => toggleSort("employeeId")}
                sx={{ ...stickyHeaderLeftOffsetSx("174px"), minWidth: "100px" }}
              >
                <div className="relative flex items-center gap-1">
                  Employee ID{" "}
                  <Tooltip
                    title="Few Information are missing for the highlighted employees (Department / Designation / Template / Group / CTC)"
                    arrow
                  >
                    {employees.some(
                      (employee) =>
                        !employee.department ||
                        !employee.designation ||
                        !employee.template ||
                        !employee.annualCtc ||
                        !employee.employeeGroup,
                    ) ? (
                      <span className="animate-blink bg-red-500 w-2 h-2 rounded-full" />
                    ) : (
                      <span />
                    )}
                  </Tooltip>
                  {getSortIcon("employeeId")}
                </div>
              </TableCell>
              <TableCell
                className="!font-semibold text-gray-800 cursor-pointer"
                onClick={() => toggleSort("name")}
                sx={{ ...stickyHeaderLeftOffsetSx("270px"), minWidth: "150px" }}
              >
                <div className="flex items-center gap-1">
                  Employee Name
                  {getSortIcon("name")}
                </div>
              </TableCell>
              <TableCell
                className="!font-semibold text-gray-800 cursor-pointer"
                onClick={() => toggleSort("department")}
              >
                <div className="flex items-center gap-1">
                  Department
                  {getSortIcon("department")}
                </div>
              </TableCell>
              <TableCell
                className="!font-semibold text-gray-800 cursor-pointer"
              // onClick={() => toggleSort("subDepartment")}
              >
                <div className="flex items-center gap-1">
                  Sub Department
                  {/* {getSortIcon("subDepartment")} */}
                </div>
              </TableCell>
              <TableCell
                className="!font-semibold text-gray-800 cursor-pointer"
                onClick={() => toggleSort("designation")}
              >
                <div className="flex items-center gap-1">
                  Designation
                  {getSortIcon("designation")}
                </div>
              </TableCell>
              <TableCell
                className="!font-semibold text-gray-800 cursor-pointer"
                onClick={() => toggleSort("joiningDate")}
              >
                <div className="flex items-center gap-1">
                  Joining Date
                  {getSortIcon("joiningDate")}
                </div>
              </TableCell>
              <TableCell
                className="!font-semibold text-gray-800 cursor-pointer"
                onClick={() => toggleSort("emailAddress")}
              >
                <div className="flex items-center gap-1">
                  Email Address
                  {getSortIcon("emailAddress")}
                </div>
              </TableCell>
              <TableCell
                className="!font-semibold text-gray-800 cursor-pointer"
                onClick={() => toggleSort("mobileNumber")}
              >
                <div className="flex items-center gap-1">
                  Mobile Number
                  {getSortIcon("mobileNumber")}
                </div>
              </TableCell>
              <TableCell
                className="!font-semibold text-gray-800 cursor-pointer"
                onClick={() => toggleSort("template")}
              >
                <div className="flex items-center gap-1">
                  Common Template
                  {getSortIcon("template")}
                </div>
              </TableCell>
              <TableCell className="!font-semibold text-gray-800 cursor-pointer">
                <div className="flex items-center gap-1">Relieved Date</div>
              </TableCell>
              <TableCell
                className="!font-semibold text-gray-800 text-center"
                sx={{ ...stickyHeaderRightSx, minWidth: "100px" }}
              >
                <div className="text-center">Actions</div>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {employees.map((employee, index) => (
              <TableRow key={employee.id} hover sx={getRowColor(index)}>
                <TableCell sx={{ ...getStickyLeftSx(index), minWidth: "70px" }}>
                  <Checkbox
                    size="small"
                    className="!p-0 !mr-3 text-gray-800"
                    checked={selectedReportEmployeeIds.includes(employee.id)}
                    onChange={(event) =>
                      handleToggleEmployeeSelection([employee.id], event.target.checked)
                    }
                  />
                  {page * limit + index + 1}
                </TableCell>
                <TableCell
                  className="font-medium"
                  sx={{ ...getStickyLeftOffsetSx(index, "84px"), minWidth: "90px" }}
                >
                  {employee.employeeGroup || "-"}
                </TableCell>
                <TableCell
                  className="cursor-pointer"
                  onClick={() => viewEmployeeDetails(employee)}
                  sx={{ ...getStickyLeftOffsetSx(index, "174px"), minWidth: "100px" }}
                >
                  {(() => {
                    const missing: string[] = [];
                    if (!employee.department) missing.push("Department");
                    if (!employee.designation) missing.push("Designation");
                    if (!employee.template) missing.push("Template");
                    if (!employee.employeeGroup) missing.push("Group");
                    if (!employee.annualCtc) missing.push("CTC");
                    const isComplete = missing.length === 0;

                    return (
                      <Tooltip
                        title={
                          isComplete ? "All details assigned" : `Missing: ${missing.join(", ")}`
                        }
                        arrow
                      >
                        <div
                          className={`!font-bold cursor-pointer transition-colors hover:!text-blue-500 hover:!underline ${isComplete ? "!text-green-800" : "!text-red-600"
                            }`}
                        >
                          {employee.employeeId}
                        </div>
                      </Tooltip>
                    );
                  })()}
                </TableCell>
                <TableCell
                  className="font-medium"
                  sx={{ ...getStickyLeftOffsetSx(index, "270px"), minWidth: "150px" }}
                >
                  {employee.name}
                </TableCell>
                <TableCell>
                  {employee.department || "-"}
                </TableCell>
                <TableCell>{employee.subDepartment || "-"}</TableCell>
                <TableCell>{employee.designation || "-"}</TableCell>
                <TableCell>
                  {employee.joiningDate ? formatDate(employee.joiningDate) : "-"}
                </TableCell>
                <TableCell>{employee.emailAddress}</TableCell>
                <TableCell>{employee.mobileNumber || "-"}</TableCell>
                <TableCell className="font-medium">{employee.template || "-"}</TableCell>
                <TableCell>{employee.relievedDate || "-"}</TableCell>
                <TableCell
                  className="text-center"
                  sx={{ ...getStickyRightSx(index), minWidth: "50px" }}
                >
                  <div className="flex items-center justify-center">
                    <Tooltip title="More Actions">
                      <IconButton size="small" onClick={(e) => openActionMenu(e, employee)}>
                        <MoreVertOutlined className="!w-4 text-gray-800" />
                      </IconButton>
                    </Tooltip>
                    {!isEmployeeInactive(employee) && (
                      can("employees", "EDIT") && (
                        <Tooltip title="Edit">
                          <IconButton
                            size="small"
                            onClick={() => {
                              if (employee) handleOpenEditDialog(employee);
                            }}
                          >
                            <Edit className="!w-3" color="info" />
                          </IconButton>
                        </Tooltip>
                      )
                    )}
                    {!isEmployeeInactive(employee) && (
                      <Tooltip
                        title={
                          employee.annualCtc && employee.annualCtc > 0
                            ? "Click to Re-assign Salary"
                            : "Salary not assigned — click to assign"
                        }
                      >
                        <IconButton
                          size="small"
                          onClick={() => {
                            navigate(
                              `/payroll/assign?employeeId=${encodeURIComponent(employee.id)}`,
                            );
                          }}
                          sx={{ cursor: "pointer", position: "relative" }}
                        >
                          {employee.annualCtc && employee.annualCtc > 0 ? (
                            <PaidOutlined className="!w-4 text-green-600" />
                          ) : (
                            <span className="relative inline-flex items-center justify-center">
                              <MoneyOffCsred className="!w-4 text-red-500" />
                              {/* Blinking red dot — same pattern used in Employee ID column */}
                              <span className="absolute -top-1 -right-1 animate-blink bg-red-500 w-2 h-2 rounded-full" />
                            </span>
                          )}
                        </IconButton>
                      </Tooltip>
                    )}
                    {!isEmployeeInactive(employee) && (
                      can("employees", "DELETE") && (
                        <Tooltip title="Deactivate">
                          <IconButton
                            size="small"
                            onClick={() => openDeactivateDialog(employee)}
                          >
                            <NoAccountsOutlined className="!w-4" sx={{ color: "#ef4444" }} />
                          </IconButton>
                        </Tooltip>
                      )
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {employees.length === 0 && (
              <TableRow>
                <TableCell colSpan={13} className="text-center py-8 text-gray-500">
                  <DataState compact type="empty" title="No Employee Found." />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Pagination */}
      {total > 0 && (
        <GlobalPagination
          total={total}
          page={page + 1}
          limit={limit}
          onPageChange={(newPage) => setPage(newPage - 1)}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(0);
          }}
          pageSizeOptions={[10, 20, 50, 100]}
          showTotal={true}
        />
      )}

      {/* Filter Popup */}
      <FilterPopup
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onApply={handleApplyFilters}
        fields={filterFields}
        initialFilters={activeFilters || undefined}
        title="Filter Employees"
      />

      {/* Add/Edit Employee Dialog */}
      <Dialog
        open={employeeDialogOpen}
        onClose={() => setEmployeeDialogOpen(false)}
        disableEnforceFocus={topup.isOpen}
        maxWidth="md"
        sx={dialogsx}
      >
        <div className="flex items-center justify-between border-b border-gray-300 p-2">
          <div className="text-gray-800 ml-4 text-[12px]">
            {isEditing ? "Edit Employee" : "Add New Employee"}
          </div>
          <IconButton onClick={() => setEmployeeDialogOpen(false)}>
            <CloseOutlined className="!text-gray-800" />
          </IconButton>
        </div>
        <DialogContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-2" onKeyDown={handleEnterAsTab}>
            {isEditing && (
              <TextField
                fullWidth
                label="Employee ID"
                value={formData.employeeId}
                disabled
              />
            )}
            <TextField
              fullWidth
              label="Employee Name"
              value={formData.name}
              onChange={(e) => {
                setFormData({ ...formData, name: e.target.value });
                clearFieldError("name");
              }}
              required
              disabled={isEditing}
              error={!!formErrors.name}
              helperText={formErrors.name}
              inputRef={(el) => {
                fieldRefs.current.name = el;
              }}
            />
            <TextField
              fullWidth
              label="Email ID"
              type="email"
              value={formData.emailAddress}
              onChange={(e) => {
                setFormData({ ...formData, emailAddress: e.target.value });
                clearFieldError("emailAddress");
              }}
              required
              disabled={isEditing}
              error={!!formErrors.emailAddress}
              helperText={formErrors.emailAddress}
              inputRef={(el) => {
                fieldRefs.current.emailAddress = el;
              }}
            />
            <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
              <DatePicker
                label="Date of Joining"
                format="DD/MM/YYYY"
                value={formData.joiningDate ? dayjs(formData.joiningDate) : null}
                onChange={(newValue) => {
                  setFormData({
                    ...formData,
                    joiningDate: newValue ? dayjs(newValue).format("YYYY-MM-DD") : "",
                  });
                  clearFieldError("joiningDate");
                }}
                slotProps={{
                  textField: {
                    fullWidth: true,
                    required: true,
                    error: !!formErrors.joiningDate,
                    helperText: formErrors.joiningDate,
                    inputRef: (el: HTMLInputElement | null) => {
                      fieldRefs.current.joiningDate = el;
                    },
                  },
                  openPickerButton: {
                    color: "primary",
                    edge: "end",
                  },
                }}
              />
            </LocalizationProvider>
            {!session?.branchId && (
              <FormControl fullWidth error={!!formErrors.branchId}>
                <InputLabel>Branch</InputLabel>
                <Select
                  value={formData.branch || ""}
                  label="Branch"
                  className="!text-[12px]"
                  onChange={(e) => {
                    setFormData({
                      ...formData,
                      branch: e.target.value,
                      branchId: branches.find((d) => d.branchName === e.target.value)?.id,
                    });
                    clearFieldError("branchId");
                  }}
                >
                  <MenuItem value="" className="!text-[12px]">
                    Select Branch
                  </MenuItem>
                  {branches.map((bran) => (
                    <MenuItem key={bran.id} value={bran.branchName} className="!text-[12px]">
                      {bran.branchName}{" "}
                      <span className="text-gray-500 ml-2 !capitalize">
                        ({bran.branchCode})
                      </span>
                    </MenuItem>
                  ))}
                </Select>
                {formErrors.branchId && <FormHelperText>{formErrors.branchId}</FormHelperText>}
              </FormControl>
            )}
            {/* <Autocomplete
              fullWidth
              options={
                formData.branch
                  ? departments.filter((item) => item.branchName == formData.branch)
                  : departments
              }
              getOptionLabel={(option) => option.departmentName || ""}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              value={formData.department || null}
              onChange={(_, newValue) => {
                setFormData({
                  ...formData,
                  department: newValue,
                  departmentId: newValue?.id || "",
                });
                clearFieldError("departmentId");
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Department"
                  required
                  variant="outlined"
                  className="!text-[12px]"
                  error={!!formErrors.departmentId}
                  helperText={formErrors.departmentId}
                  inputRef={(el) => {
                    fieldRefs.current.departmentId = el;
                  }}
                />
              )}
              sx={masterSx}
            /> */}
            {/* Department */}
            <Autocomplete<DepartmentMenuOption>
              fullWidth
              options={[...departmentOptions, ADD_DEPARTMENT_OPTION]}
              filterOptions={(options, state) => {
                return [
                  ...createFilterOptions<DepartmentMenuOption>()(options, state).filter(
                    (option) => !("action" in option),
                  ),
                  ADD_DEPARTMENT_OPTION,
                ];
              }}
              getOptionLabel={(option) =>
                "action" in option ? option.label : option.departmentName || ""
              }
              isOptionEqualToValue={(option, value) =>
                "action" in option || "action" in value
                  ? "action" in option && "action" in value && option.id === value.id
                  : String(option.id) === String(value.id)
              }
              value={formData.department || null}
              onChange={(_, newValue) => {
                if (newValue && "action" in newValue) {
                  openAddDepartmentDialog();
                  return;
                }
                setFormData({
                  ...formData,
                  department: newValue,
                  departmentId: newValue?.id || "",
                  // reset sub-department when parent changes
                  subDepartment: null,
                  subDepartmentId: "",
                });
                clearFieldError("departmentId");
                clearFieldError("subDepartmentId");
              }}
              renderOption={(props, option) =>
                "action" in option ? (
                  <li
                    {...props}
                    style={{
                      ...props.style,
                      position: "sticky",
                      bottom: "-10px",
                      zIndex: 1,
                      backgroundColor: "white",
                      borderTop: "1px solid #e5e7eb",
                    }}
                  >
                    <Button component="span" className="!text-primary" fullWidth size="small">
                      + Add department
                    </Button>
                  </li>
                ) : (
                  <li {...props}>{option.departmentName}</li>
                )
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Department"
                  required
                  variant="outlined"
                  className="!text-[12px]"
                  error={!!formErrors.departmentId}
                  helperText={formErrors.departmentId}
                  inputRef={(el) => {
                    fieldRefs.current.departmentId = el;
                  }}
                />
              )}
              sx={masterSx}
            />

            {/* Sub Department */}
            {(() => {
              const subDepartmentOptions: SubDepartment[] =
                (formData.department as Department | null)?.subDepartments ?? [];
              const hasOptions = subDepartmentOptions.length > 0;

              return (
                <Autocomplete
                  fullWidth
                  disabled={!formData.departmentId || !hasOptions}
                  options={subDepartmentOptions}
                  getOptionLabel={(option) => option.subDepartmentName || ""}
                  isOptionEqualToValue={(option, value) => String(option.id) === String(value.id)}
                  value={formData.subDepartment || null}
                  onChange={(_, newValue) => {
                    setFormData({
                      ...formData,
                      subDepartment: newValue,
                      subDepartmentId: newValue?.id || "",
                    });
                    clearFieldError("subDepartmentId");
                  }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Sub Department"
                      variant="outlined"
                      className="!text-[12px]"
                      error={!!formErrors.subDepartmentId}
                      helperText={
                        formErrors.subDepartmentId ||
                        (!formData.departmentId
                          ? "Select a department first"
                          : !hasOptions
                            ? "No sub-departments for this department"
                            : undefined)
                      }
                      inputRef={(el) => {
                        fieldRefs.current.subDepartmentId = el;
                      }}
                    />
                  )}
                  sx={masterSx}
                />
              );
            })()}
            <Autocomplete<DesignationMenuOption>
              fullWidth
              options={[...designations, ADD_DESIGNATION_OPTION]}
              filterOptions={(options, state) => {
                return [
                  ...createFilterOptions<DesignationMenuOption>()(options, state).filter(
                    (option) => !("action" in option),
                  ),
                  ADD_DESIGNATION_OPTION,
                ];
              }}
              getOptionLabel={(option) =>
                "action" in option ? option.label : option.name || ""
              }
              isOptionEqualToValue={(option, value) =>
                "action" in option || "action" in value
                  ? "action" in option && "action" in value && option.id === value.id
                  : option.id === value.id
              }
              value={formData.designation || null}
              onChange={(_, newValue) => {
                if (newValue && "action" in newValue) {
                  openAddDesignationDialog();
                  return;
                }
                setFormData({
                  ...formData,
                  designation: newValue,
                  designationId: newValue?.id || "",
                });
                clearFieldError("designationId");
              }}
              renderOption={(props, option) =>
                "action" in option ? (
                  <li
                    {...props}
                    style={{
                      ...props.style,
                      position: "sticky",
                      bottom: "-10px",
                      zIndex: 1,
                      backgroundColor: "white",
                      borderTop: "1px solid #e5e7eb",
                    }}
                  >
                    <Button component="span" className="!text-primary" fullWidth size="small">
                      + Add designation
                    </Button>
                  </li>
                ) : (
                  <li {...props}>{option.name}</li>
                )
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Designation"
                  variant="outlined"
                  required
                  className="!text-[12px]"
                  error={!!formErrors.designationId}
                  helperText={formErrors.designationId}
                  inputRef={(el) => {
                    fieldRefs.current.designationId = el;
                  }}
                />
              )}
              sx={masterSx}
            />

            {!isEditing && (
              <>
                <TextField
                  fullWidth
                  label="Mobile Number"
                  value={formData.mobileNumber}
                  onChange={(e) => {
                    setFormData({ ...formData, mobileNumber: e.target.value });
                    clearFieldError("mobileNumber");
                  }}
                  error={!!formErrors.mobileNumber}
                  helperText={formErrors.mobileNumber}
                  inputRef={(el) => {
                    fieldRefs.current.mobileNumber = el;
                  }}
                  slotProps={{
                    htmlInput: {
                      maxLength: 10,
                    },
                  }}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={previouslyWorked}
                      className="text-gray-800"
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPreviouslyWorked(checked);
                        if (!checked) {
                          previousEmployeeRequestId.current += 1;
                          setPreviousEmployeeId("");
                          setPreviousEmployeeDetails(null);
                          setPreviousDetailsLoading(false);
                          setInactiveEmployeesLoading(false);
                          setFetchPreviousData(false);
                          clearFieldError("previousEmployeeId");
                        }
                      }}
                    />
                  }
                  label="Previously worked here (rejoining employee)"
                />
                {previouslyWorked && (
                  <>
                    <Autocomplete
                      fullWidth
                      loading={inactiveEmployeesLoading || previousDetailsLoading}
                      options={inactiveEmployees}
                      getOptionLabel={(option) =>
                        `${option.name ?? ""} (${option.employeeId ?? ""})
                         ${option.eligibleForRehire ? "" : "(Not Eligible for Rehire)"}`
                      }
                      isOptionEqualToValue={(option, value) => option.id === value.id}
                      value={
                        inactiveEmployees.find((emp) => emp.id === previousEmployeeId) || null
                      }
                      onChange={(_, newValue) => handleSelectPreviousEmployee(newValue)}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label="Previous Employee ID (old, inactive record) *"
                          variant="outlined"
                          required
                          className="!text-[12px]"
                          error={!!formErrors.previousEmployeeId}
                          helperText={
                            formErrors.previousEmployeeId ||
                            "The rejoin is created as a new employee with a new ID. The old record is left untouched."
                          }
                          inputRef={(el) => {
                            fieldRefs.current.previousEmployeeId = el;
                          }}
                        />
                      )}
                      sx={masterSx}
                    />
                    <FormControlLabel
                      className="md:col-span-2"
                      control={
                        <Checkbox
                          checked={fetchPreviousData}
                          className="text-gray-800"
                          onChange={(e) => setFetchPreviousData(e.target.checked)}
                          disabled={!previousEmployeeDetails || previousDetailsLoading}
                        />
                      }
                      label={
                        previousDetailsLoading
                          ? "Loading previous employee details…"
                          : "Fetch and apply all previous employee data (department, designation, group, template, branch, mobile, etc.) to this new record"
                      }
                    />
                  </>
                )}
              </>
            )}
            <Autocomplete
              fullWidth
              options={employeeGroups}
              getOptionLabel={(option) => option.name || ""}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              value={formData.employeeGroup || null}
              onChange={(_, newValue) => {
                setFormData({
                  ...formData,
                  employeeGroup: newValue,
                  employeeGroupId: newValue?.id || "",
                });
                clearFieldError("employeeGroupId");
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Employee Group"
                  variant="outlined"
                  className="!text-[12px]"
                  required
                  error={!!formErrors.employeeGroupId}
                  helperText={formErrors.employeeGroupId}
                  inputRef={(el) => {
                    fieldRefs.current.employeeGroupId = el;
                  }}
                />
              )}
              sx={masterSx}
            />
            <Autocomplete
              fullWidth
              options={shiftCommonTemplates}
              getOptionLabel={(option) => option.name || ""}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              value={formData.template || null}
              onChange={(_, newValue) => {
                setFormData({
                  ...formData,
                  template: newValue,
                  templateId: newValue?.id || "",
                });
                clearFieldError("templateId");
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Shift Common Template"
                  variant="outlined"
                  className="!text-[12px]"
                  required
                  error={!!formErrors.templateId}
                  helperText={formErrors.templateId}
                  inputRef={(el) => {
                    fieldRefs.current.templateId = el;
                  }}
                />
              )}
              sx={masterSx}
            />
          </div>
          {!isEditing && (
            <>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={hasManualEmpId}
                    onChange={(e) => {
                      setHasManualEmpId(e.target.checked);
                      clearFieldError("manualEmployeeId");
                    }}
                    className="text-gray-800"
                  />
                }
                label="Enter Employee ID Manually"
                className="my-2"
              />

              <div className="md:col-span-2 border border-gray-200 rounded-lg p-4 bg-gray-50">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-gray-800">Employee ID Configuration</div>
                  <Button variant="contained" size="small" onClick={configureEmployeeId}>
                    Configure
                  </Button>
                </div>
                {!hasManualEmpId ? (
                  <>
                    <FormControl fullWidth className="!mt-6">
                      <InputLabel>Generation Flow</InputLabel>
                      <Select
                        value={empGenerationFlow}
                        label="Generation Flow"
                        className="!text-[12px]"
                        onChange={(e) =>
                          setEmpGenerationFlow(e.target.value as "new" | "continue")
                        }
                      >
                        <MenuItem value="new" className="!text-[12px]">
                          Generate With New Pattern
                        </MenuItem>
                        <MenuItem
                          value="continue"
                          disabled={!employeeIdConfig?.configured}
                          className="!text-[12px]"
                        >
                          Continue Last Generated ID
                        </MenuItem>
                      </Select>
                    </FormControl>

                    {empGenerationFlow === "new" && (
                      <div
                        className={`grid grid-cols-1 ${empCodeType === "pattern" ? "md:grid-cols-4" : "md:grid-cols-3"
                          } gap-4 mt-6`}
                      >
                        <FormControl fullWidth>
                          <InputLabel>Format Type</InputLabel>
                          <Select
                            value={empCodeType}
                            label="Format Type"
                            className="!text-[12px]"
                            onChange={(e) => setEmpCodeType(e.target.value)}
                          >
                            <MenuItem value="pattern" className="!text-[12px]">
                              Pattern
                            </MenuItem>
                            <MenuItem value="alphanumeric" className="!text-[12px]">
                              Alphanumeric
                            </MenuItem>
                            <MenuItem value="number" className="!text-[12px]">
                              Number
                            </MenuItem>
                          </Select>
                        </FormControl>

                        {empCodeType === "pattern" && (
                          <>
                            <TextField
                              fullWidth
                              label="Prefix"
                              className="!text-[12px]"
                              value={empPrefix}
                              onChange={(e) => setEmpPrefix(e.target.value)}
                              placeholder="EMP"
                            />
                            <TextField
                              fullWidth
                              type="number"
                              label="Starting Number"
                              className="!text-[12px]"
                              value={empStartNumber}
                              onChange={(e) => {
                                const value = e.target.value;
                                setEmpStartNumber(value);
                                setZero(value.length);
                              }}
                              slotProps={{ htmlInput: { min: 1 } }}
                            />
                            <TextField
                              fullWidth
                              type="number"
                              label="Zero"
                              className="!text-[12px]"
                              value={zero}
                              onChange={(e) => {
                                const newZero = Number(e.target.value);
                                setZero(
                                  newZero < empStartNumber.length
                                    ? empStartNumber.length
                                    : newZero,
                                );
                              }}
                              slotProps={{ htmlInput: { min: empStartNumber.length } }}
                              helperText={`Minimum: ${empStartNumber.length}`}
                            />
                          </>
                        )}

                        {empCodeType === "alphanumeric" && (
                          <TextField
                            fullWidth
                            type="number"
                            label="Number Of Digits"
                            className="!text-[12px]"
                            value={empDigitCount}
                            onChange={(e) => setEmpDigitCount(e.target.value)}
                            helperText="Random mixed employee ID"
                          />
                        )}

                        {empCodeType === "number" && (
                          <>
                            <TextField
                              fullWidth
                              type="number"
                              label="Starting Number"
                              className="!text-[12px]"
                              value={empStartNumber}
                              onChange={(e) => {
                                const value = e.target.value;
                                setEmpStartNumber(value);
                                setZero(value.length);
                              }}
                              slotProps={{ htmlInput: { min: 1 } }}
                            />
                            <TextField
                              fullWidth
                              type="number"
                              label="Zero"
                              className="!text-[12px]"
                              value={zero}
                              onChange={(e) => {
                                const newZero = Number(e.target.value);
                                setZero(
                                  newZero < empStartNumber.length
                                    ? empStartNumber.length
                                    : newZero,
                                );
                              }}
                              slotProps={{ htmlInput: { min: empStartNumber.length } }}
                              helperText={`Minimum: ${empStartNumber.length}`}
                            />
                          </>
                        )}
                      </div>
                    )}

                    <Alert severity="info" className="mt-4">
                      <div className="flex flex-col gap-1">
                        {empGenerationFlow === "continue" && (
                          <>
                            <div>
                              Last Generated ID:&nbsp;
                              <strong>
                                {employeeIdConfig?.lastGeneratedId || "No Employees"}
                              </strong>
                            </div>
                            <div>
                              Next Sequence:&nbsp;
                              <strong>
                                {employeeIdConfig?.nextSequencePreview || "N/A"}
                              </strong>
                            </div>
                          </>
                        )}

                        {empGenerationFlow === "new" && (
                          <div>
                            Generated Preview:&nbsp;
                            <strong>{generateEmployeeIdPreview()}</strong>
                          </div>
                        )}
                      </div>
                    </Alert>
                  </>
                ) : (
                  <div className="mt-4">
                    <TextField
                      fullWidth
                      label="Employee ID *"
                      value={manualEmployeeId}
                      onChange={(e) => {
                        setManualEmployeeId(e.target.value);
                        clearFieldError("manualEmployeeId");
                      }}
                      placeholder="EMP001"
                      error={!!formErrors.manualEmployeeId}
                      helperText={formErrors.manualEmployeeId || "Enter unique employee ID"}
                      inputRef={(el) => {
                        fieldRefs.current.manualEmployeeId = el;
                      }}
                    />
                  </div>
                )}
              </div>
            </>
          )}
          <div className="text-[12px] text-gray-500 mt-2">
            On saving, onboarding will begin and the employee will receive a password setup email.
          </div>
        </DialogContent>
        <DialogActions className="!p-4 border-t !border-gray-300">
          <Button
            onClick={() => setEmployeeDialogOpen(false)}
            variant="outlined"
            className="!border-gray-300 !text-gray-800"
          >
            Cancel
          </Button>
          <Button onClick={() => handleSaveEmployee()} variant="contained" className="!bg-primary">
            {isEditing ? "Update Employee" : "Add & Send Welcome Email"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Row Action Menu */}
      <Menu
        anchorEl={actionMenuAnchor}
        open={Boolean(actionMenuAnchor)}
        onClose={closeActionMenu}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
      >
        {actionMenuEmployee && !isEmployeeInactive(actionMenuEmployee) && (
          <MenuItem
            className="!text-[12px]"
            onClick={() => {
              if (actionMenuEmployee) navigate(`/employees/${actionMenuEmployee.id}`);
              closeActionMenu();
            }}
          >
            <VisibilityOutlined className="!w-4 mr-2" sx={{ color: "var(--color-primary)" }} />
            View Details
          </MenuItem>
        )}

        {actionMenuEmployee && (
          <MenuItem
            className="!text-[12px]"
            onClick={() => {
              openDetailsReportDialog([actionMenuEmployee.id]);
              closeActionMenu();
            }}
          >
            <FileDownloadOutlined className="!w-4 mr-2" color="primary" />
            Employee Details Report
          </MenuItem>
        )}

        {actionMenuEmployee && !isEmployeeInactive(actionMenuEmployee) && (
          <MenuItem
            className="!text-[12px]"
            onClick={(e) => {
              if (actionMenuEmployee) openExportMenu(e, actionMenuEmployee.id);
            }}
          >
            <FileDownloadOutlined className="!w-4 mr-2" color="primary" />
            Export Employee
          </MenuItem>
        )}

        {actionMenuEmployee && isEmployeeInactive(actionMenuEmployee) && (
          <MenuItem
            className="!text-[12px] !text-red-600"
            onClick={() => {
              handleHardDeleteEmployee(actionMenuEmployee);
              closeActionMenu();
            }}
          >
            <Delete className="!w-4 mr-2" color="error" />
            Delete Permanently
          </MenuItem>
        )}
      </Menu>

      {/* Relieving Date Dialog */}
      <Dialog
        open={relievingDialogOpen}
        onClose={() => setRelievingDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <div className="flex items-center justify-between border-b border-gray-300 p-2">
          <div className="text-gray-800 text-[12px] ml-4 font-medium">Deactivate Employee</div>
          <IconButton onClick={() => setRelievingDialogOpen(false)}>
            <CloseOutlined className="!text-gray-800" />
          </IconButton>
        </div>
        <DialogContent>
          <div className="text-[12px] text-gray-600 mb-5">
            Enter the relieving date for <strong>{relievingDialogEmployee?.name}</strong>
          </div>
          <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
            <DatePicker
              label="Proposed Relieving Date"
              format="DD/MM/YYYY"
              value={proposedRelievedDate ? dayjs(proposedRelievedDate) : null}
              onChange={(newValue) =>
                (() => {
                  const proposed = newValue ? dayjs(newValue).format("YYYY-MM-DD") : "";
                  const generated = proposed
                    ? dayjs(proposed)
                      .add(Number(relievingDialogEmployee?.noticePeriod || 0), "day")
                      .format("YYYY-MM-DD")
                    : "";
                  setProposedRelievedDate(proposed);
                  setSystemGeneratedRelievedDate(generated);
                  setRelievingDate(generated);
                })()
              }
            />
            <TextField
              label="Notice Period (days)"
              value={relievingDialogEmployee?.noticePeriod ?? 0}
              disabled
              className="!mt-4"
            />
            <TextField
              label="System Generated Relieving Date"
              value={systemGeneratedRelievedDate}
              disabled
              className="!mt-4"
            />
            <DatePicker
              label="Relieved Date"
              format="DD/MM/YYYY"
              value={relievingDate ? dayjs(relievingDate) : null}
              onChange={(newValue) =>
                setRelievingDate(newValue ? dayjs(newValue).format("YYYY-MM-DD") : "")
              }
              slotProps={{ textField: { className: "!mt-4" } }}
            />
          </LocalizationProvider>
          <FormControl fullWidth className="!mt-4">
            <InputLabel>Resignation Type</InputLabel>
            <Select
              value={resignationType}
              label="Resignation Type"
              onChange={(event) => setResignationType(event.target.value)}
            >
              {resignationTypes.map((type) => (
                <MenuItem key={type} value={type}>
                  {type}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            label="Reason for Deactivate"
            value={adminRemarks}
            required
            multiline
            rows={3}
            onChange={(e) => setAdminRemarks(e.target.value)}
            className="!mt-5 !text-[12px]"
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={eligibleForRehire}
                onChange={(e) => setEligibleForRehire(e.target.checked)}
              />
            }
            label="Eligible for rehire"
          />
        </DialogContent>
        <DialogActions className="!p-4 border-t !border-gray-300">
          <Button
            onClick={() => setRelievingDialogOpen(false)}
            variant="outlined"
            className="!border-gray-300 !text-gray-800"
          >
            Cancel
          </Button>
          <Button
            onClick={async () => {
              if (relievingDialogEmployee) {
                await updateReleivingDate(relievingDialogEmployee, relievingDate, adminRemarks);
                setRelievingDialogOpen(false);
                setRelievingDate("");
                setProposedRelievedDate("");
                setSystemGeneratedRelievedDate("");
                setResignationType("");
                setAdminRemarks("");
                setEligibleForRehire(false);
              }
            }}
            variant="contained"
            disabled={!relievingDate || !adminRemarks}
            sx={{ bgcolor: "#ef4444", "&:hover": { bgcolor: "#dc2626" } }}
          >
            Deactivate
          </Button>
        </DialogActions>
      </Dialog>

      {/* Resigned Employees Dialog */}
      <Dialog
        open={resignedDialogOpen}
        onClose={() => setResignedDialogOpen(false)}
        maxWidth="lg"
        fullWidth
      >
        <div className="flex items-center justify-between border-b border-gray-300 p-2">
          <div className="text-gray-800 ml-4 text-[12px] font-medium">Resigned Employees</div>
          <IconButton onClick={() => setResignedDialogOpen(false)}>
            <CloseOutlined className="!text-gray-800" />
          </IconButton>
        </div>
        <DialogContent>
          <TextField
            fullWidth
            label="Search resigned employees"
            placeholder="Search by PAN, Aadhaar or Employee ID"
            value={resignedSearch}
            onChange={(event) => setResignedSearch(event.target.value)}
            className="!mb-4"
          />
          <TableContainer className="border border-gray-200 bg-white-50 rounded-md">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>S No</TableCell>
                  <TableCell>Employee Name</TableCell>
                  <TableCell>Deactivate Reason</TableCell>
                  <TableCell>Admin Remarks</TableCell>
                  <TableCell>Relieved Date</TableCell>
                  <TableCell>Eligible to Rehire</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredResignedEmployees.map((employee, index) => (
                  <Fragment key={employee.id || employee.employeeId}>
                    <TableRow sx={getRowColor(index)}>
                      <TableCell>
                        <IconButton
                          size="small"
                          aria-label={
                            expandedResignedEmployeeId === employee.id
                              ? "Collapse employee details"
                              : "Expand employee details"
                          }
                          onClick={() => toggleResignedEmployeeDetails(employee)}
                        >
                          {expandedResignedEmployeeId === employee.id ? (
                            <ExpandLessOutlined className="!text-gray-800" />
                          ) : (
                            <ExpandMoreOutlined className="!text-gray-800" />
                          )}
                        </IconButton>
                        {index + 1}
                      </TableCell>
                      <TableCell>
                        <div className="py-2">{employee.name || "-"}</div>
                      </TableCell>
                      <TableCell>
                        {getResignedField(
                          employee,
                          "deactivationReason",
                          "deactivatedReason",
                          "reason",
                          "remarks",
                        )}
                      </TableCell>
                      <TableCell>
                        {getResignedField(employee, "adminRemarks", "remarks")}
                      </TableCell>
                      <TableCell>
                        {getResignedField(
                          employee,
                          "relievedDate",
                          "relievingDate",
                          "deactivatedAt",
                        ) !== "-"
                          ? formatDate(
                            getResignedField(
                              employee,
                              "relievedDate",
                              "relievingDate",
                              "deactivatedAt",
                            ),
                          )
                          : "-"}
                      </TableCell>
                      <TableCell>
                        {getResignedField(employee, "eligibleForRehire", "eligibleToRehire") ===
                          "-"
                          ? "-"
                          : getResignedField(employee, "eligibleForRehire", "eligibleToRehire")
                            ? "Yes"
                            : "No"}
                      </TableCell>
                    </TableRow>
                    {expandedResignedEmployeeId === employee.id && (
                      <TableRow>
                        <TableCell colSpan={6} className="!bg-primary-50 border border-gray-200">
                          {resignedDetailsLoading === employee.id ? (
                            <div className="py-4 text-center text-gray-500">
                              Loading employee details...
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 gap-3 p-3 text-[12px] md:grid-cols-3">
                              {[
                                ["Employee ID", "employeeId"],
                                ["Email", "emailAddress"],
                                ["Mobile", "mobileNumber"],
                                ["Branch", "branch"],
                                ["Department", "department"],
                                ["Designation", "designation"],
                                ["Date of Birth", "dateOfBirth"],
                                ["Joining Date", "joiningDate"],
                                ["Relieved Date", "relievedDate"],
                                ["PAN", "panNumber"],
                                ["Aadhaar", "aadhaarNumber"],
                                ["UAN", "universalAccountNumber"],
                                ["PF Number", "pfNumber"],
                                ["Deactivated At", "deactivatedAt"],
                                ["Deactivation Remarks", "deactivationRemarks"],
                                ["Eligible to Rehire", "eligibleForRehire"],
                              ].map(([label, field]) => {
                                const value = getResignedField(
                                  resignedEmployeeDetails[employee.id] || employee,
                                  field,
                                );
                                return (
                                  <div key={field}>
                                    <div className="font-medium text-gray-500">{label}</div>
                                    <div className="mt-1 text-gray-800">
                                      {field.toLowerCase().includes("date") ||
                                        field === "deactivatedAt"
                                        ? value === "-"
                                          ? "-"
                                          : formatDate(value)
                                        : field === "eligibleForRehire"
                                          ? value === "-"
                                            ? "-"
                                            : value
                                              ? "Yes"
                                              : "No"
                                          : value}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                ))}
                {filteredResignedEmployees.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} align="center">
                      <div className="py-6 text-gray-800">No resigned employees found.</div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
      </Dialog>

      <Dialog
        open={addDepartmentDialogOpen}
        onClose={() => !creatingDepartment && setAddDepartmentDialogOpen(false)}
        maxWidth="xs"
        fullWidth
        sx={dialogsx}
      >
        <div className="flex items-center justify-between border-b border-gray-300 p-2">
          <div className="text-gray-800 ml-4 text-[12px]">Add Department</div>
          <IconButton
            onClick={() => setAddDepartmentDialogOpen(false)}
            disabled={creatingDepartment}
          >
            <CloseOutlined className="!text-gray-800 !w-4" />
          </IconButton>
        </div>
        <DialogContent>
          <div className="grid gap-4 mt-2">
            <TextField
              fullWidth
              label="Department Name"
              value={newDepartmentName}
              onChange={(event) => setNewDepartmentName(event.target.value)}
              required
              autoFocus
            />
            <TextField
              fullWidth
              label="Department Code"
              value={newDepartmentCode}
              onChange={(event) => setNewDepartmentCode(event.target.value)}
              required
            />
            {!session?.branchId && (
              <FormControl fullWidth required>
                <InputLabel>Branch</InputLabel>
                <Select
                  value={newDepartmentBranchId}
                  label="Branch"
                  onChange={(event) => setNewDepartmentBranchId(event.target.value)}
                >
                  {branches.map((branch) => (
                    <MenuItem key={branch.id} value={branch.id}>
                      {branch.branchName} ({branch.branchCode})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
          </div>
        </DialogContent>
        <DialogActions className="!p-2 border-t !border-gray-200">
          <Button
            onClick={() => setAddDepartmentDialogOpen(false)}
            disabled={creatingDepartment} variant="outlined"
            className="!border-gray-200 !text-gray-800"
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleCreateDepartment}
            disabled={creatingDepartment}
            className="!bg-primary"
          >
            Add Department
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={addDesignationDialogOpen}
        onClose={() => !creatingDesignation && setAddDesignationDialogOpen(false)}
        maxWidth="xs"
        fullWidth
        sx={dialogsx}
      >
        <div className="flex items-center justify-between border-b border-gray-300 p-2">
          <div className="text-gray-800 ml-4 text-[12px]">Add Designation</div>
          <IconButton
            onClick={() => setAddDesignationDialogOpen(false)}
            disabled={creatingDesignation}
          >
            <CloseOutlined className="!text-gray-800" />
          </IconButton>
        </div>
        <DialogContent>
          <div className="grid gap-4 mt-2">
            <TextField
              fullWidth
              label="Designation Name"
              value={newDesignationName}
              onChange={(event) => setNewDesignationName(event.target.value)}
              required
              autoFocus
            />
            <TextField
              fullWidth
              label="Designation Code"
              value={newDesignationCode}
              onChange={(event) => setNewDesignationCode(event.target.value)}
              required
            />
          </div>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setAddDesignationDialogOpen(false)}
            disabled={creatingDesignation}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleCreateDesignation}
            disabled={creatingDesignation}
          >
            Add Designation
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bulk Upload Dialog */}
      <Dialog
        open={bulkUploadDialogOpen}
        onClose={handleCloseBulkUploadDialog}
        disableEnforceFocus={topup.isOpen}
        maxWidth="md"
        fullWidth
      >
        <div className="flex items-center justify-between p-2 border-b !border-gray-300">
          <div className="text-gray-800 ml-4 text-[12px]">Bulk Upload Employees</div>
          <IconButton onClick={handleCloseBulkUploadDialog}>
            <CloseOutlined className="text-gray-800" />
          </IconButton>
        </div>
        <DialogContent>
          <Alert severity="info" className="mb-4">
            Download the template, fill in employee details, and upload the file. Backend sends
            invite / welcome emails to newly imported employees automatically.
          </Alert>

          <div className="text-center mb-4">
            <Button
              variant="outlined"
              startIcon={<DownloadOutlined />}
              onClick={async () => {
                showSpinner();
                try {
                  await employeeService.downloadBulkUploadTemplate();
                } catch (error: any) {
                  showSnackbar(error.message || "Failed to download template.", "error");
                } finally {
                  hideSpinner();
                }
              }}
            >
              Download Template
            </Button>
          </div>
          <div className="flex items-center">
            <FormControlLabel
              control={
                <Checkbox
                  checked={excelHasEmployeeIdColumn}
                  onChange={(e) => setExcelHasEmployeeIdColumn(e.target.checked)}
                  className={`text-gray-800 ${!excelHasEmployeeIdColumn ? "animate-blink" : ""
                    }`}
                  disabled={!employeeIdConfig?.configured}
                />
              }
              label="Excel already contains Employee ID column"
            />
            <div className="text-[12px] text-red-600">
              [ Note :{" "}
              {!employeeIdConfig?.configured
                ? "Employee ID generation is not configured. Your Excel file must contain an Employee ID column"
                : excelHasEmployeeIdColumn
                  ? "Employee IDs will be read from Excel"
                  : `Employee IDs will be generated automatically starting from ${employeeIdConfig?.nextSequencePreview}`}{" "}
              ]
            </div>
          </div>
          {!employeeIdConfig?.configured && (
            <div className="mb-2 text-[12px] text-amber-800">
              To configure Click "Add Employee" Button to configure the ID generation
            </div>
          )}
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
            <input
              type="file"
              id="file-upload"
              className="hidden"
              accept=".csv,.xlsx"
              onChange={(e) => {
                setUploadFile(e.target.files?.[0] || null);
                setUploadResult(null);
              }}
            />
            <label htmlFor="file-upload" className="cursor-pointer">
              <CloudUploadOutlined className="text-6xl text-gray-400 mb-2" />
              <Typography variant="body1" className="text-gray-600">
                {uploadFile ? uploadFile.name : "Click to select a file"}
              </Typography>
              <Typography variant="caption" className="text-gray-400">
                Accepted formats: CSV, XLSX &nbsp;·&nbsp; Max size: 10 MB
              </Typography>
              <Typography variant="body1">
                Required Fields:{" "}
                <span className="text-red-500 font-bold">
                  First Name - Last Name - Email{" "}
                  {!employeeIdConfig?.configured || excelHasEmployeeIdColumn
                    ? "- EmployeeID"
                    : ""}
                </span>
              </Typography>
            </label>
          </div>

          {uploadProgress > 0 && uploadProgress < 100 && (
            <Box className="mt-4">
              <LinearProgress variant="determinate" value={uploadProgress} />
              <Typography variant="caption" className="text-gray-500 mt-1">
                Uploading: {uploadProgress}%
              </Typography>
            </Box>
          )}

          {uploadResult && (
            <div className="mt-4 space-y-4">
              <div
                className={`border rounded-lg p-4 ${uploadResult?.failureCount && uploadResult?.failureCount > 0
                  ? "border-orange-200 bg-orange-50/40"
                  : "border-green-200 bg-green-50"
                  }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="font-semibold text-gray-800 text-base">Upload Result</div>
                    <div className="text-xs text-gray-500">{uploadResult.fileName}</div>
                  </div>

                  <Chip
                    label={uploadResult.status || "COMPLETED"}
                    color={
                      uploadResult?.failureCount && uploadResult?.failureCount > 0
                        ? "warning"
                        : "success"
                    }
                    size="small"
                  />
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <div className="bg-white rounded-lg border p-3">
                    <div className="text-xs text-gray-500">Total Records</div>
                    <div className="font-bold text-lg">{uploadResult.totalRecords ?? 0}</div>
                  </div>

                  <div className="bg-white rounded-lg border p-3">
                    <div className="text-xs text-gray-500">Imported:</div>
                    <div className="font-bold text-lg text-green-600">
                      {uploadResult.successCount ?? 0}
                    </div>
                  </div>

                  <div className="bg-white rounded-lg border p-3">
                    <div className="text-xs text-gray-500">Failed</div>
                    <div className="font-bold text-lg text-red-600">
                      {uploadResult.failureCount ?? 0}
                    </div>
                  </div>

                  <div className="bg-white rounded-lg border p-3">
                    <div className="text-xs text-gray-500">Welcome Emails Sent</div>
                    <div className="font-bold text-lg text-blue-600">
                      {uploadResult.welcomeEmailsSent ?? 0}
                    </div>
                  </div>

                  <div className="bg-white rounded-lg border p-3">
                    <div className="text-xs text-gray-500">Welcome Emails Failed</div>
                    <div className="font-bold text-lg text-orange-600">
                      {uploadResult.welcomeEmailsFailed ?? 0}
                    </div>
                  </div>

                  <div className="bg-white rounded-lg border p-3">
                    <div className="text-xs text-gray-500">Completed At</div>
                    <div className="font-medium text-xs">
                      {uploadResult.completedAt
                        ? new Date(uploadResult.completedAt).toLocaleString()
                        : "-"}
                    </div>
                  </div>
                </div>

                {uploadResult.jobId && (
                  <div className="mt-3 text-xs text-gray-500 border-t pt-2">
                    Job ID: <span className="font-mono">{uploadResult.jobId}</span>
                  </div>
                )}
              </div>

              {uploadResult.generatedEmployeeIds &&
                uploadResult.generatedEmployeeIds?.length > 0 && (
                  <div className="border border-green-200 rounded-lg p-4 bg-green-50">
                    <div className="flex items-center gap-2 mb-3">
                      <CheckCircleOutlined fontSize="small" color="success" />
                      <div className="font-semibold text-green-700">Generated Employee IDs</div>
                    </div>

                    <div className="flex flex-wrap gap-2 max-h-40 overflow-auto">
                      {uploadResult.generatedEmployeeIds.map((id: string, index: number) => (
                        <Chip
                          key={`${id}-${index}`}
                          label={id}
                          color="success"
                          variant="outlined"
                          size="small"
                        />
                      ))}
                    </div>
                  </div>
                )}

              {uploadResult.welcomeEmailFailures &&
                uploadResult.welcomeEmailFailures?.length > 0 && (
                  <div className="border border-orange-200 rounded-lg p-4 bg-orange-50">
                    <div className="font-semibold text-orange-700 mb-3">
                      Welcome Email Failures
                    </div>

                    <div className="max-h-40 overflow-auto space-y-2">
                      {uploadResult.welcomeEmailFailures.map(
                        (failure: string, index: number) => (
                          <div
                            key={index}
                            className="text-sm text-orange-700 bg-white border rounded p-2"
                          >
                            {failure}
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                )}

              {uploadResult.errors && uploadResult.errors?.length > 0 && (
                <div className="border border-red-200 rounded-lg p-4 bg-red-50">
                  <div className="font-semibold text-red-700 mb-3">Row Errors</div>

                  <div className="max-h-72 overflow-auto space-y-3">
                    {uploadResult.errors.map((err: any, index: number) => (
                      <div key={index} className="bg-white border border-red-100 rounded-lg p-3">
                        {(err.row ?? err.rowNumber) !== undefined && (
                          <div className="font-medium text-red-700">
                            Row {err.row ?? err.rowNumber}
                          </div>
                        )}

                        {(err.branchName || err.branchCode) && (
                          <div className="text-xs text-gray-500 mt-1">
                            {err.branchName}
                            {err.branchCode && ` (${err.branchCode})`}
                          </div>
                        )}

                        {err.message && (
                          <div className="text-sm text-red-600 mt-1">{err.message}</div>
                        )}

                        {err.errors && (
                          <ul className="list-disc ml-5 mt-2 text-sm text-red-600">
                            {err.errors.map((message: string, idx: number) => (
                              <li key={idx}>{message}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
        <DialogActions className="!p-4 border-t !border-gray-300">
          <Button
            onClick={handleCloseBulkUploadDialog}
            variant="outlined"
            className="!text-gray-800 !border-gray-300"
          >
            Close
          </Button>
          <Button
            onClick={handleBulkUpload}
            variant="contained"
            disabled={!uploadFile}
            className={!uploadFile ? "!bg-gray-300" : "!bg-primary"}
          >
            Upload & Send Emails
          </Button>
        </DialogActions>
      </Dialog>

      {/* Hard Delete Conflict Error Dialog */}
      <Dialog
        open={hardDeleteErrorDialogOpen}
        onClose={() => setHardDeleteErrorDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <div className="flex items-center justify-between border-b border-gray-300 p-2">
          <div className="text-gray-800 text-[13px] ml-4 font-semibold flex items-center gap-2">
            <ErrorOutlineOutlined sx={{ color: "#dc2626" }} fontSize="small" />
            Cannot Permanently Delete Employee
          </div>
          <IconButton onClick={() => setHardDeleteErrorDialogOpen(false)}>
            <CloseOutlined className="!text-gray-800" />
          </IconButton>
        </div>

        <DialogContent>
          <Alert severity="error" className="mb-4">
            {hardDeleteErrorMessage}
          </Alert>

          <div className="text-[12px] text-gray-700 space-y-2">
            <div>
              <span className="font-medium">Employee:</span> {hardDeleteErrorEmployee?.name}
              {hardDeleteErrorEmployee?.employeeId
                ? ` (${hardDeleteErrorEmployee.employeeId})`
                : ""}
            </div>

            <div className="pt-1 text-gray-600">To proceed, you can either:</div>
            <ul className="list-disc ml-5 text-gray-600 space-y-1">
              <li>
                <strong>Deactivate</strong> the employee instead — history is preserved and they
                can be reactivated later.
              </li>
              <li>
                <strong>Clear the attendance history</strong> for this employee first, then retry
                the permanent delete.
              </li>
            </ul>
          </div>
        </DialogContent>

        <DialogActions className="!p-4 border-t !border-gray-300">
          <Button
            onClick={() => {
              setHardDeleteErrorDialogOpen(false);
              setHardDeleteErrorEmployee(null);
              setHardDeleteErrorMessage("");
            }}
            variant="outlined"
            className="!border-gray-300 !text-gray-800"
          >
            Cancel
          </Button>
          <Button
            onClick={() => {
              const emp = hardDeleteErrorEmployee;
              setHardDeleteErrorDialogOpen(false);
              setHardDeleteErrorEmployee(null);
              setHardDeleteErrorMessage("");
              if (emp) openDeactivateDialog(emp);
            }}
            variant="contained"
            sx={{ bgcolor: "#ef4444", "&:hover": { bgcolor: "#dc2626" } }}
            startIcon={<NoAccountsOutlined />}
            disabled={!hardDeleteErrorEmployee}
          >
            Deactivate Instead
          </Button>
        </DialogActions>
      </Dialog>

      {/* ---------- Personal Files Preview Dialog (NEW) ---------- */}
      <Dialog
        open={personalFilesPreviewOpen}
        onClose={closePersonalFilesPreview}
        maxWidth="lg"
        fullWidth
        sx={{ "& .MuiDialog-paper": { height: "90vh", maxWidth: "1200px" } }}
      >
        <div className="flex items-center justify-between border-b border-gray-300 p-2">
          <div className="text-gray-800 ml-4 text-[13px] font-medium">
            Personal Files Preview
          </div>
          <IconButton onClick={closePersonalFilesPreview}>
            <CloseOutlined className="!text-gray-800" />
          </IconButton>
        </div>

        <DialogContent className="!p-0 !overflow-hidden">
          {personalFilesPreviewLoading && (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <LinearProgress className="w-1/2" />
              <div className="text-[12px] text-gray-500">Generating report…</div>
            </div>
          )}

          {!personalFilesPreviewLoading && personalFilesPreviewError && (
            <div className="p-6">
              <Alert severity="error">{personalFilesPreviewError}</Alert>
            </div>
          )}

          {!personalFilesPreviewLoading &&
            !personalFilesPreviewError &&
            personalFilesPreviewUrl && (
              <iframe
                title="Personal files preview"
                src={personalFilesPreviewUrl}
                className="w-full h-full"
                style={{ border: 0 }}
              />
            )}

          {!personalFilesPreviewLoading &&
            !personalFilesPreviewError &&
            !personalFilesPreviewUrl &&
            personalFilesPreviewBlob && (
              <div className="p-6 text-[12px] text-gray-700">
                <Alert severity="info" className="mb-4">
                  Inline preview is only available for PDF and HTML. The{" "}
                  {personalFilesPreviewFormat.toUpperCase()} file is ready — you can print it
                  (opens in a new tab) or download it.
                </Alert>
                <Button
                  variant="outlined"
                  onClick={openPreviewInNewTab}
                  startIcon={<VisibilityOutlined />}
                >
                  Open in new tab
                </Button>
              </div>
            )}
        </DialogContent>

        <DialogActions className="!py-2 !px-4 border-t !border-gray-200">
          <Button
            onClick={closePersonalFilesPreview}
            variant="outlined"
            className="!text-gray-800 !border-gray-200"
          >
            Close
          </Button>
          <Button
            onClick={printPreviewedReport}
            variant="outlined"
            color="warning"
            disabled={!personalFilesPreviewUrl && !personalFilesPreviewBlob}
            startIcon={<PrintOutlined />}
          >
            Print
          </Button>
          <Button
            variant="contained"
            onClick={downloadPreviewedReport}
            className="!bg-primary"
            disabled={!personalFilesPreviewBlob}
            startIcon={<DownloadOutlined />}
          >
            Download
          </Button>
        </DialogActions>
      </Dialog>

      {topup.dialog}
    </div>
  );
}