import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import {
  Alert, Autocomplete, Box, Button, Dialog, DialogActions, DialogContent,
  DialogTitle, IconButton, InputAdornment, Paper, TextField, Tooltip,
} from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import DownloadIcon from "@mui/icons-material/Download";
import PrintOutlinedIcon from "@mui/icons-material/PrintOutlined";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CameraAltOutlinedIcon from "@mui/icons-material/CameraAltOutlined";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import PersonSearchOutlinedIcon from "@mui/icons-material/PersonSearchOutlined";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";

import { useUI } from "../../context/Snackbar";
import { openSecurePage } from "../../utils/httpsHandoff";
import EmployeeAsyncCombobox from "../../components/employees/EmployeeAsyncCombobox";
import type { EmployeeSummaryResponse } from "../../services/modules/employees";
import { QrImage, printVisitorPass, useQrDataUrl } from "./VisitorQr";
import {
  ALLOWED_IMAGE_TYPES, EMPTY_FORM, ID_PROOF_TYPES, MAX_IMAGE_BYTES, MOBILE_RE,
  compressImageFile, compressImageSource,
  copyText, downloadDataUrl, formatIstDate, formatIstDateTime, formatIstTime, generateVisitorId,
  loadVisitors, newRecordKey, recordToForm, saveVisitors, validateVisitorForm,
  type VisitorFormErrors, type VisitorFormValues, type VisitorRecord,
} from "./visitorData";
import { visitorService, type MobileLookup } from "../../services/modules/visitors";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Called whenever the stored visitors changed so the list can reload. */
  onSaved: () => void;
  /** Called when the user finishes the flow with "Complete Visitor Registration". */
  onCompleted: () => void;
  /** "Go to Visitors Inside" in the already-checked-in warning. Defaults to just closing. */
  onViewInside?: () => void;
  /** Reopen this unfinished check-in on the pass step (after switching to https). */
  resumeRecordId?: string;
}

type Step = "form" | "pass";
type YesNo = "Yes" | "No";
const YES_NO: YesNo[] = ["Yes", "No"];

/** Form fields the mobile lookup fills in from the visitor's previous visit. */
type PrefillKey = "name" | "company" | "idProofType" | "idNumber";
const PREFILL_KEYS: PrefillKey[] = ["name", "company", "idProofType", "idNumber"];

/** "22 Dec 2026, 03:48 pm" — IST, lowercase meridiem like the access pass. */
const visitTime = (iso: string) =>
  formatIstDateTime(iso).replace(/\b(AM|PM)\b/, (m) => m.toLowerCase());

/**
 * The host chosen in "Person to Meet", taken from the HRMS employee master.
 * `code` is the employee's business ID (e.g. EMP001) and is what the visitors API receives.
 */
interface HostEmployee {
  key: string;
  code: string;
  name: string;
  department: string;
}

const toHostEmployee = (e: EmployeeSummaryResponse): HostEmployee => ({
  key: e.id || e.employeeId || "",
  code: e.employeeId || e.employeeCode || e.code || e.id || "",
  name: e.name || e.fullName || e.employeeName || "",
  department: e.department || "",
});

/**
 * Field sizing for this modal only (applied to the two form grids).
 * The shared theme gives text inputs `padding: 10px` and zero root padding,
 * but MUI's Autocomplete adds its own root padding on top, which made
 * dropdowns taller than text inputs. Here every single-line field gets the
 * same fixed height with vertically centred text, and the same horizontal
 * padding; dropdowns reserve room on the right for the arrow / clear icon.
 * Helper text renders below the box, so validation never resizes the box.
 */
const FIELD_HEIGHT = 38;
const SINGLE_LINE_ROOT = ".MuiOutlinedInput-root:not(.MuiInputBase-multiline)";

const fieldGridSx: SxProps<Theme> = {
  // Shared 2-column grid (1 column on small screens), same gaps everywhere.
  display: "grid",
  gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
  columnGap: "12px",
  rowGap: "16px",
  alignItems: "start",

  "& .MuiTextField-root, & .MuiAutocomplete-root": { width: "100%", minWidth: 0 },

  // Floating (shrunk) labels sit on the top border instead of floating above
  // it, so they can't overlap the field in the row above.
  "& .MuiInputLabel-root.MuiInputLabel-shrink": { top: 0 },

  [`& ${SINGLE_LINE_ROOT}`]: {
    height: FIELD_HEIGHT,
    minHeight: FIELD_HEIGHT,
    boxSizing: "border-box",
    alignItems: "center",
    padding: "0 !important",
  },
  [`& ${SINGLE_LINE_ROOT} .MuiInputBase-input`]: {
    height: "100%",
    boxSizing: "border-box",
    padding: "0 10px !important",
    textOverflow: "ellipsis",
  },
  // Dropdowns: keep the text clear of the arrow (and clear "x") icons.
  "& .MuiAutocomplete-hasPopupIcon .MuiAutocomplete-input": {
    paddingRight: "36px !important",
  },
  "& .MuiAutocomplete-hasPopupIcon.MuiAutocomplete-hasClearIcon .MuiAutocomplete-input": {
    paddingRight: "60px !important",
  },
  "& .MuiAutocomplete-endAdornment": { top: "50%", transform: "translateY(-50%)" },

  // Validation text sits under the box and never changes its height.
  "& .MuiFormHelperText-root": { margin: "2px 0 0", lineHeight: 1.2 },
};

export default function NewVisitorDialog({
  open, onClose, onSaved, onCompleted, onViewInside, resumeRecordId,
}: Props) {
  const { showSnackbar } = useUI();

  const [step, setStep] = useState<Step>("form");
  const [form, setForm] = useState<VisitorFormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<VisitorFormErrors>({});
  const [record, setRecord] = useState<VisitorRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [employee, setEmployee] = useState<HostEmployee | null>(null);
  const [employeeRaw, setEmployeeRaw] = useState<EmployeeSummaryResponse | null>(null);
  // Result of the mobile lookup. `mobile` is the number it was run for, so editing the
  // number afterwards hides the banners instead of showing another person's history.
  const [lookup, setLookup] = useState<{ mobile: string; data: MobileLookup } | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [checkingActive, setCheckingActive] = useState(false);
  const lookupSeq = useRef(0);
  // Last number a lookup was started for (auto or button) — stops the auto-lookup repeating it.
  const lookedUpRef = useRef("");
  // Values Lookup filled in, so they can be cleared again if the number is changed.
  const populatedRef = useRef<Partial<Record<PrefillKey, string>>>({});

  // Reset every time the popup opens.
  useEffect(() => {
    if (!open) return;
    lookupSeq.current += 1;
    lookedUpRef.current = "";
    populatedRef.current = {};
    setLookup(null);
    setLookingUp(false);
    setCheckingActive(false);
    setStep("form");
    setForm(EMPTY_FORM);
    setErrors({});
    setRecord(null);
    setSubmitting(false);
    setEmployee(null);
    setEmployeeRaw(null);

    const resumed = resumeRecordId ? loadVisitors().find((v) => v.id === resumeRecordId) : undefined;
    if (!resumed) return;
    const { employeeId: code, employeeName: name, department } = resumed;
    lookedUpRef.current = resumed.mobile;
    setRecord(resumed);
    setForm(recordToForm(resumed));
    setStep("pass");
    setEmployee({ key: code, code, name, department });
    setEmployeeRaw({ id: code, employeeId: code, name, department } as EmployeeSummaryResponse);
  }, [open, resumeRecordId]);

  const setField = <K extends keyof VisitorFormValues>(key: K, value: VisitorFormValues[K]) => {
    if (key === "mobile") {
      lookupSeq.current += 1; // drop any lookup still in flight for the old number
      lookedUpRef.current = "";
      setLookup(null);
      setLookingUp(false);
      // Details that Lookup filled in belong to the old number: clear them unless edited since.
      const populated = populatedRef.current;
      populatedRef.current = {};
      setForm((p) => {
        const next = { ...p, mobile: value as string };
        for (const k of PREFILL_KEYS) if (populated[k] && p[k] === populated[k]) next[k] = "";
        return next;
      });
      setErrors((p) => (p.mobile ? { ...p, mobile: undefined } : p));
      return;
    }
    setForm((p) => ({ ...p, [key]: value }));
    setErrors((p) => (p[key] ? { ...p, [key]: undefined } : p));
  };

  // ─── Lookup ────────────────────────────────────────────────────────────────
  const errorText = (err: unknown, fallback: string) => {
    const e = err as { response?: { data?: { message?: string } }; message?: string };
    return e.response?.data?.message || e.message || fallback;
  };

  /**
   * `auto` = started by typing the 10th digit. It stays quiet for a new number and only fills
   * empty fields; the Lookup button also overwrites what is typed.
   */
  const runLookup = async (auto: boolean) => {
    const mobile = form.mobile.trim();
    if (!MOBILE_RE.test(mobile)) {
      if (!auto) setErrors((p) => ({ ...p, mobile: "Enter a valid 10-digit mobile number" }));
      return;
    }
    if (lookingUp && auto) return;
    lookedUpRef.current = mobile;
    const seq = ++lookupSeq.current;
    setLookingUp(true);
    setLookup(null);
    try {
      const data = await visitorService.lookupByMobile(mobile);
      if (seq !== lookupSeq.current) return; // number edited / popup reopened meanwhile
      setLookup({ mobile, data });
      if (!data.last) {
        if (!auto) showSnackbar("New visitor — no previous visit found for this number", "info");
        return;
      }
      const known = data.last;
      const fill: Partial<Record<PrefillKey, string>> = {};
      for (const k of PREFILL_KEYS) if (known[k]) fill[k] = known[k];
      populatedRef.current = {};
      setForm((p) => {
        const next = { ...p };
        for (const k of PREFILL_KEYS) {
          const v = fill[k];
          if (v && (!auto || !p[k])) {
            next[k] = v;
            populatedRef.current[k] = v;
          }
        }
        return next;
      });
      setErrors((p) => {
        const next = { ...p };
        for (const k of PREFILL_KEYS) if (fill[k]) next[k] = undefined;
        return next;
      });
    } catch (err) {
      if (seq !== lookupSeq.current) return;
      showSnackbar(errorText(err, "Could not look up this number. Please try again."), "error");
    } finally {
      if (seq === lookupSeq.current) setLookingUp(false);
    }
  };

  // Check for a returning visitor as soon as a full 10-digit number is entered.
  const runLookupRef = useRef(runLookup);
  useEffect(() => {
    runLookupRef.current = runLookup;
  });
  useEffect(() => {
    const mobile = form.mobile.trim();
    if (!open || !MOBILE_RE.test(mobile) || lookedUpRef.current === mobile) return;
    const t = setTimeout(() => {
      if (lookedUpRef.current !== mobile) void runLookupRef.current(true);
    }, 400);
    return () => clearTimeout(t);
  }, [open, form.mobile]);

  const shownLookup = lookup && lookup.mobile === form.mobile.trim() ? lookup.data : null;
  const lastVisit = shownLookup?.last;
  const activeVisit = shownLookup?.active;
  const returningCount = shownLookup?.visits.length ?? 0;

  // ─── Check in (create, or update the same record) ─────────────────────────
  const handleCheckIn = async () => {
    const found = validateVisitorForm(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      showSnackbar("Please fill in the highlighted fields", "warning");
      return;
    }
    const emp = employee;
    if (!emp || !emp.code) return;
    if (checkingActive) return;

    // A visitor can have only one active visit. Re-check against the backend right now, so
    // this also holds when Lookup was never clicked or the data changed since it was.
    const mobileNow = form.mobile.trim();
    setCheckingActive(true);
    let active: VisitorRecord | undefined;
    try {
      const data = await visitorService.lookupByMobile(mobileNow);
      active = data.active;
      setLookup({ mobile: mobileNow, data });
    } catch (err) {
      showSnackbar(errorText(err, "Could not verify this visitor's active visits. Please try again."), "error");
      return;
    } finally {
      setCheckingActive(false);
    }
    if (active) {
      showSnackbar(
        `${active.name || "This visitor"} is already checked in (${active.visitorId}). Check out the active visit first.`,
        "warning",
      );
      return;
    }

    const all = loadVisitors();
    const fields = {
      mobile: form.mobile.trim(),
      name: form.name.trim(),
      company: form.company.trim(),
      idProofType: form.idProofType,
      idNumber: form.idNumber.trim(),
      employeeId: emp.code,
      employeeName: emp.name,
      department: emp.department,
      purpose: form.purpose.trim(),
      hasVehicle: form.hasVehicle === "Yes",
      vehicleNumber: form.hasVehicle === "Yes" ? form.vehicleNumber.trim().toUpperCase() : "",
      hasExtraMembers: form.hasExtraMembers === "Yes",
      extraMembers: form.hasExtraMembers === "Yes" ? String(Number(form.extraMembers)) : "",
      badgeNo: form.badgeNo.trim(),
      remarks: form.remarks.trim(),
    };

    // Same popup session → update the same record, never create a duplicate.
    const existingIdx = record ? all.findIndex((r) => r.id === record.id) : -1;
    let next: VisitorRecord[];
    let target: VisitorRecord;
    if (existingIdx >= 0) {
      target = { ...all[existingIdx], ...fields };
      next = all.map((r, i) => (i === existingIdx ? target : r));
    } else {
      target = {
        id: newRecordKey(),
        visitorId: generateVisitorId(all),
        ...fields,
        photo: record?.photo,
        checkedInAt: new Date().toISOString(),
        staffStatus: "Pending",
        gateStatus: "Pending",
      };
      next = [target, ...all];
    }

    const result = saveVisitors(next);
    if (!result.ok) {
      showSnackbar(
        "Could not save the visitor — browser storage is unavailable or full.",
        "error",
      );
      return;
    }
    if (result.photosDropped > 0) {
      showSnackbar("Storage was full — older visitor photos were removed.", "warning");
    }
    setRecord(result.saved.find((r) => r.id === target.id) ?? target);
    setStep("pass");
    onSaved();
  };

  const handleClear = () => {
    setForm(EMPTY_FORM);
    setErrors({});
  };

  // ─── Photo persistence ─────────────────────────────────────────────────────
  const handlePhotoChange = useCallback(
    (photo: string | undefined) => {
      if (!record) return;
      const all = loadVisitors();
      if (!all.some((r) => r.id === record.id)) return;
      const next = all.map((r) => (r.id === record.id ? { ...r, photo } : r));
      const result = saveVisitors(next);
      if (!result.ok) {
        showSnackbar("Storage is full — the photo could not be saved.", "error");
        return;
      }
      const saved = result.saved.find((r) => r.id === record.id);
      if (saved) setRecord(saved);
      if (photo && saved && !saved.photo) {
        showSnackbar("Storage is full — the photo could not be saved.", "warning");
      } else if (result.photosDropped > 0) {
        showSnackbar("Storage was full — older visitor photos were removed.", "warning");
      }
      onSaved();
    },
    [record, onSaved, showSnackbar],
  );

  // ─── Pass actions ──────────────────────────────────────────────────────────
  const { url: qrUrl } = useQrDataUrl(record?.visitorId ?? "", 480);

  const handleDownloadQr = () => {
    if (!record || !qrUrl) return showSnackbar("QR code is still generating", "info");
    downloadDataUrl(qrUrl, `${record.visitorId}-QR.png`);
  };
  const handlePrint = () => {
    if (!record || !qrUrl) return showSnackbar("QR code is still generating", "info");
    if (!printVisitorPass(record, qrUrl)) showSnackbar("Unable to open the print view", "error");
  };
  const handleCopy = async () => {
    if (!record) return;
    const ok = await copyText(record.visitorId);
    showSnackbar(ok ? "Visitor ID copied" : "Could not copy — copy it manually", ok ? "success" : "warning");
  };
  const handleComplete = async () => {
    if (!record || submitting) return;
    setSubmitting(true);
    try {
      await visitorService.create(record);
    } catch (err) {
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      showSnackbar(
        e.response?.data?.message || e.message || "Could not save the visitor. Please try again.",
        "error",
      );
      setSubmitting(false);
      return;
    }
    setSubmitting(false);
    showSnackbar("Visitor registration completed", "success");
    onCompleted();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      scroll="paper"
      sx={{
        "& .MuiDialog-paper": {
          m: { xs: 1, sm: 2 },
          width: "calc(100% - 16px)",
          maxHeight: "calc(100% - 16px)",
        },
      }}
    >
      <DialogTitle className="!py-2 !px-3 !border-b border-gray-200">
        <Box className="flex items-center justify-between">
          <span className="text-[12px] text-gray-800">New Visitor Check-In</span>
          <IconButton size="small" aria-label="close" onClick={onClose}>
            <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
          </IconButton>
        </Box>
      </DialogTitle>

      {step === "form" ? (
        <>
          <DialogContent className="!px-3 !py-4">
            <SectionTitle
              right={
                lastVisit ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-medium normal-case tracking-normal text-indigo-700">
                    <AutoAwesomeOutlinedIcon sx={{ fontSize: 12 }} />
                    Returning Visitor ({returningCount} previous visit{returningCount === 1 ? "" : "s"})
                  </span>
                ) : undefined
              }
            >
              Visitor Details & Lookup
            </SectionTitle>

            {lastVisit && (
              <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-1 rounded-md border border-sky-200 bg-sky-50 px-3 py-2">
                <div className="flex items-start gap-2 min-w-0">
                  <PersonSearchOutlinedIcon sx={{ fontSize: 16 }} className="!mt-0.5 text-sky-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-sky-900">
                      Previous details populated — you may update name or company if changed
                    </div>
                    <div className="text-[11px] text-sky-800">
                      Last visit on {visitTime(lastVisit.checkedInAt)} • Met{" "}
                      <b>{lastVisit.employeeName || "N/A"}</b>
                      {lastVisit.employeeName && lastVisit.department ? ` (${lastVisit.department})` : ""}
                    </div>
                  </div>
                </div>
                <div className="text-[10px] font-medium text-sky-800 whitespace-nowrap">
                  Last ref: {lastVisit.visitorId || "N/A"}
                </div>
              </div>
            )}

            {activeVisit && (
              <div
                role="alert"
                className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <WarningAmberRoundedIcon sx={{ fontSize: 18 }} className="!mt-0.5 text-amber-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-amber-900">
                      Visitor Already Checked In ({activeVisit.visitorId || "N/A"})
                    </div>
                    <div className="text-[11px] text-amber-800">
                      Checked in at {visitTime(activeVisit.checkedInAt)} to meet{" "}
                      {activeVisit.employeeName || "N/A"}. Check out the active visit before
                      registering a new one.
                    </div>
                  </div>
                </div>
                <Button
                  size="small"
                  variant="outlined"
                  endIcon={<ArrowForwardIcon sx={{ fontSize: 14 }} />}
                  onClick={onViewInside ?? onClose}
                  className="!text-[11px] !whitespace-nowrap !bg-white !text-amber-900 !border-amber-400"
                >
                  Go to Visitors Inside
                </Button>
              </div>
            )}

            <Box sx={fieldGridSx} className="mb-5 mt-3">
              <TextField
                required
                fullWidth
                label="Mobile Number"
                placeholder="e.g., 9820112233"
                value={form.mobile}
                slotProps={{
                  htmlInput: { inputMode: "numeric", maxLength: 10 },
                  input: {
                    // Lookup lives inside the field, so the field keeps full width.
                    endAdornment: (
                      <InputAdornment position="end" sx={{ ml: 0, mr: 0.5 }}>
                        <Button
                          variant="outlined"
                          size="small"
                          startIcon={<SearchIcon fontSize="small" />}
                          onClick={() => void runLookup(false)}
                          disabled={lookingUp}
                          className="!text-gray-800 !border-gray-200 !text-[11px] !h-[26px] !min-w-0 !px-1.5 !whitespace-nowrap"
                        >
                          {lookingUp ? "Looking up…" : "Lookup"}
                        </Button>
                      </InputAdornment>
                    ),
                  },
                }}
                onChange={(e) => setField("mobile", e.target.value.replace(/\D/g, "").slice(0, 10))}
                error={Boolean(errors.mobile)}
                helperText={errors.mobile}
              />
              <TextField
                required
                fullWidth
                label="Visitor Name"
                placeholder="Full name of visitor"
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                error={Boolean(errors.name)}
                helperText={errors.name}
              />
              <TextField
                fullWidth
                label="Company Name"
                placeholder="Organization or firm (optional)"
                value={form.company}
                onChange={(e) => setField("company", e.target.value)}
              />
              <Autocomplete
                options={ID_PROOF_TYPES}
                value={form.idProofType || null}
                onChange={(_, v) => setField("idProofType", v ?? "")}
                renderInput={(p) => (
                  <TextField
                    {...p}
                    required
                    label="ID Proof Type"
                    placeholder="Select"
                    error={Boolean(errors.idProofType)}
                    helperText={errors.idProofType}
                  />
                )}
              />
              <TextField
                required
                fullWidth
                label="ID Number"
                placeholder="Enter ID number"
                value={form.idNumber}
                onChange={(e) => setField("idNumber", e.target.value)}
                error={Boolean(errors.idNumber)}
                helperText={errors.idNumber}
              />
            </Box>

            <SectionTitle>Visit Details</SectionTitle>
            {/*
              One shared 2-column grid. Order: Person, Department, Purpose, Badge,
              Vehicle?, [Vehicle No], Extra Members?, [Extra count], Remarks.
              Conditional fields are not rendered when "No", so nothing leaves a gap.
            */}
            <Box sx={fieldGridSx} className="mt-3">
              <EmployeeAsyncCombobox
                value={employee?.key || null}
                selectedEmployee={employeeRaw}
                label="Person to Meet"
                placeholder="Select employee"
                required
                error={Boolean(errors.employeeId)}
                helperText={errors.employeeId}
                onChange={(_key, picked) => {
                  const host = picked ? toHostEmployee(picked) : null;
                  setEmployee(host);
                  setEmployeeRaw(picked ?? null);
                  setField("employeeId", host?.code ?? "");
                }}
              />
              <TextField
                fullWidth
                label="Department"
                value={employee?.department ?? ""}
                placeholder="Auto-filled from the selected employee"
                slotProps={{ input: { readOnly: true }, inputLabel: { shrink: true } }}
                sx={{ "& .MuiInputBase-root": { backgroundColor: "var(--bg-secondary)" } }}
              />
              <TextField
                required
                fullWidth
                label="Purpose of Visit"
                placeholder="e.g., Vendor Meeting, Maintenance, Delivery"
                value={form.purpose}
                onChange={(e) => setField("purpose", e.target.value)}
                error={Boolean(errors.purpose)}
                helperText={errors.purpose}
              />
              <TextField
                fullWidth
                label="Visitor ID / Badge No"
                placeholder="Optional"
                value={form.badgeNo}
                onChange={(e) => setField("badgeNo", e.target.value)}
              />

              <Autocomplete
                disableClearable
                options={YES_NO}
                value={form.hasVehicle}
                onChange={(_, v) => setField("hasVehicle", v)}
                renderInput={(p) => <TextField {...p} required label="Vehicle Coming?" />}
              />
              {form.hasVehicle === "Yes" ? (
                <TextField
                  required
                  fullWidth
                  label="Vehicle Number"
                  placeholder="Enter vehicle number"
                  value={form.vehicleNumber}
                  onChange={(e) => setField("vehicleNumber", e.target.value)}
                  error={Boolean(errors.vehicleNumber)}
                  helperText={errors.vehicleNumber}
                />
              ) : null}

              <Autocomplete
                disableClearable
                options={YES_NO}
                value={form.hasExtraMembers}
                onChange={(_, v) => setField("hasExtraMembers", v)}
                renderInput={(p) => <TextField {...p} required label="Extra Members?" />}
              />
              {form.hasExtraMembers === "Yes" ? (
                <TextField
                  required
                  fullWidth
                  label="Number of Extra Members"
                  placeholder="Enter number"
                  value={form.extraMembers}
                  slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 2 } }}
                  onChange={(e) => setField("extraMembers", e.target.value.replace(/\D/g, "").slice(0, 2))}
                  error={Boolean(errors.extraMembers)}
                  helperText={errors.extraMembers}
                />
              ) : null}

              <TextField
                fullWidth
                multiline
                minRows={2}
                label="Remarks"
                placeholder="Gate notes, carried equipment, escort details (optional)"
                value={form.remarks}
                onChange={(e) => setField("remarks", e.target.value)}
                sx={{ gridColumn: "1 / -1" }}
              />
            </Box>
          </DialogContent>

          <DialogActions className="!border-t !border-gray-200 !px-3 !flex-wrap !gap-1">
            <Button
              size="small"
              variant="outlined"
              startIcon={<RestartAltIcon fontSize="small" />}
              className="!text-gray-800 !border-gray-200 !mr-auto"
              onClick={handleClear}
            >
              Clear Form
            </Button>
            <Button
              size="small"
              variant="outlined"
              className="!text-gray-800 !border-gray-200"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              size="small"
              variant="contained"
              className="!bg-primary"
              onClick={() => void handleCheckIn()}
              disabled={Boolean(activeVisit) || checkingActive}
            >
              {checkingActive ? "Checking…" : "Check In Visitor"}
            </Button>
          </DialogActions>
        </>
      ) : (
        record && (
          <>
            <DialogContent className="!px-3 !py-4">
              <PassStep
                record={record}
                qrUrl={qrUrl}
                onDownloadQr={handleDownloadQr}
                onPrint={handlePrint}
                onCopy={handleCopy}
                onPhotoChange={handlePhotoChange}
                autoStartCamera={record.id === resumeRecordId}
              />
            </DialogContent>
            <DialogActions className="!border-t !border-gray-200 !px-3 !flex-wrap !gap-1">
              <Button
                size="small"
                variant="outlined"
                startIcon={<ArrowBackIcon fontSize="small" />}
                className="!text-gray-800 !border-gray-200 !mr-auto"
                onClick={() => {
                  setForm(recordToForm(record));
                  setErrors({});
                  setStep("form");
                }}
              >
                Back
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<PrintOutlinedIcon fontSize="small" />}
                className="!text-gray-800 !border-gray-200"
                onClick={handlePrint}
              >
                Print Visitor Pass
              </Button>
              <Button
                size="small"
                variant="contained"
                startIcon={<CheckCircleOutlineIcon fontSize="small" />}
                className="!bg-primary"
                disabled={submitting}
                onClick={handleComplete}
              >
                Complete Visitor Registration
              </Button>
            </DialogActions>
          </>
        )
      )}
    </Dialog>
  );
}

function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-gray-800 uppercase tracking-wide border-b border-gray-200 pb-1">
      <span>{children}</span>
      {right}
    </div>
  );
}

// ─── Pass step ────────────────────────────────────────────────────────────────

function PassStep({
  record, qrUrl, onDownloadQr, onPrint, onCopy, onPhotoChange, autoStartCamera,
}: {
  autoStartCamera: boolean;
  record: VisitorRecord;
  qrUrl: string;
  onDownloadQr: () => void;
  onPrint: () => void;
  onCopy: () => void;
  onPhotoChange: (photo: string | undefined) => void;
}) {
  const details: Array<[string, string]> = [
    ["Visitor Name", record.name],
    ["Mobile Number", record.mobile],
    ["Company Name", record.company || "—"],
    ["Person to Meet", record.employeeName],
    ["Department", record.department || "—"],
    ["Visit Date", formatIstDate(record.checkedInAt)],
    ["Check-In Time", formatIstTime(record.checkedInAt)],
    ["Visitor ID", record.visitorId],
  ];

  return (
    <div className="flex flex-col gap-3">
      <Alert
        severity="success"
        icon={<CheckCircleOutlineIcon fontSize="small" />}
        className="!text-[11px] !py-0.5"
      >
        <b>
          Check-In Recorded — {record.name} ({record.visitorId})
        </b>
        <div>Add a photograph if needed, then print the access pass and complete the registration.</div>
      </Alert>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Paper variant="outlined" className="!rounded-md p-2.5 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[12px] font-bold text-gray-800">Visitor Access Pass</div>
              <div className="text-[11px] text-gray-500">Generated QR code</div>
            </div>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase bg-green-100 text-green-800">
              <span className="w-1.5 h-1.5 rounded-full bg-green-800" />
              Checked In
            </span>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row gap-3 items-center">
            <div className="flex flex-col items-center shrink-0">
              <div className="border border-gray-200 rounded-md bg-white p-1">
                <QrImage value={record.visitorId} size={128} />
              </div>
              <div className="text-[10px] text-gray-500 mt-1">Scan to read Visitor ID</div>
              <div className="text-[11px] font-semibold text-gray-800">{record.visitorId}</div>
            </div>
            <table className="w-full text-[11px] border border-gray-200 rounded-md">
              <tbody>
                {details.map(([k, v], i) => (
                  <tr key={k} className={i % 2 ? "bg-gray-50" : ""}>
                    <td className="px-2 py-1 text-gray-500 whitespace-nowrap">{k}</td>
                    <td className="px-2 py-1 text-right font-medium text-gray-800 break-all">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap gap-1">
            <Button
              size="small"
              variant="outlined"
              startIcon={<DownloadIcon fontSize="small" />}
              onClick={onDownloadQr}
              disabled={!qrUrl}
              className="!text-gray-800 !border-gray-200 !text-[11px]"
            >
              Download QR
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<PrintOutlinedIcon fontSize="small" />}
              onClick={onPrint}
              disabled={!qrUrl}
              className="!text-gray-800 !border-gray-200 !text-[11px]"
            >
              Print Pass
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<ContentCopyIcon fontSize="small" />}
              onClick={onCopy}
              className="!text-gray-800 !border-gray-200 !text-[11px]"
            >
              Copy ID
            </Button>
          </div>
        </Paper>

        <PhotoCard
          recordId={record.id}
          photo={record.photo}
          onChange={onPhotoChange}
          autoStart={autoStartCamera}
        />
      </div>
    </div>
  );
}

// ─── Photo (camera or upload) ─────────────────────────────────────────────────

const CAMERA_ERRORS: Record<string, string> = {
  NotAllowedError: "Camera permission denied. Allow camera access in the browser, or upload an image.",
  NotFoundError: "No camera was found on this device. Upload an image instead.",
  NotReadableError: "The camera is already in use by another app. Close it and try again.",
};

function PhotoCard({
  recordId, photo, onChange, autoStart,
}: {
  recordId: string;
  autoStart: boolean;
  photo?: string;
  onChange: (photo: string | undefined) => void;
}) {
  const { showSnackbar } = useUI();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [streaming, setStreaming] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  // Bumped on every start/stop, so a stream that arrives late is released instead of shown.
  const requestRef = useRef(0);

  const cameraSupported =
    typeof window !== "undefined" &&
    window.isSecureContext &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  // Same host, port, path and query as the current page, over https.
  const httpsUrl = window.location.href.replace(/^http:/, "https:");

  const stopCamera = useCallback(() => {
    requestRef.current += 1;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setStreaming(false);
  }, []);

  // Always release the camera when leaving this step / closing the popup.
  useEffect(() => stopCamera, [stopCamera]);

  const startCamera = async (facing = facingMode) => {
    stopCamera(); // never more than one stream at a time
    const request = requestRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing },
        audio: false,
      });
      if (request !== requestRef.current) {
        stream.getTracks().forEach((t) => t.stop()); // closed or restarted meanwhile
        return;
      }
      streamRef.current = stream;
      setStreaming(true);
      // The <video> is always mounted, so the ref is available immediately.
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch (err) {
      if (request !== requestRef.current) return;
      stopCamera();
      const name = (err as { name?: string })?.name ?? "";
      showSnackbar(CAMERA_ERRORS[name] ?? "Could not start the camera. Try again or upload an image.", "error");
    }
  };

  // Arriving from the "secure (https) address" link: show the preview straight away.
  useEffect(() => {
    if (autoStart && cameraSupported && !photo) void startCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the card appears
  }, []);

  const switchCamera = () => {
    const next = facingMode === "user" ? "environment" : "user";
    setFacingMode(next);
    void startCamera(next);
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    try {
      onChange(compressImageSource(video, video.videoWidth, video.videoHeight));
      stopCamera();
    } catch {
      showSnackbar("Could not capture the photo", "error");
    }
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      showSnackbar("Only JPG, PNG or WEBP images are allowed", "warning");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      showSnackbar("Image must be 5 MB or smaller", "warning");
      return;
    }
    try {
      stopCamera();
      onChange(await compressImageFile(file));
    } catch {
      showSnackbar("Could not read that image", "error");
    }
  };

  return (
    <Paper variant="outlined" className="!rounded-md p-2.5 flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[12px] font-bold text-gray-800">Visitor Photograph</div>
          <div className="text-[11px] text-gray-500">Capture visitor photo for security verification.</div>
        </div>
        <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase bg-gray-100 text-gray-600">
          Optional
        </span>
      </div>

      <div
        className="relative w-full rounded-md border border-gray-200 bg-gray-50 overflow-hidden flex items-center justify-center"
        style={{ aspectRatio: "4 / 3" }}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
          style={{ display: streaming ? "block" : "none" }}
        />
        {!streaming && photo && (
          <img src={photo} alt="Visitor" className="absolute inset-0 w-full h-full object-cover" />
        )}
        {!streaming && !photo && (
          <div className="flex flex-col items-center text-gray-400 text-[11px]">
            <CameraAltOutlinedIcon />
            Camera not started
          </div>
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-1">
        {streaming ? (
          <>
            <Button size="small" variant="contained" className="!bg-primary !text-[11px]" onClick={capture}>
              Capture
            </Button>
            <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200 !text-[11px]" onClick={switchCamera}>
              Switch Camera
            </Button>
            <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200 !text-[11px]" onClick={stopCamera}>
              Stop Camera
            </Button>
          </>
        ) : (
          <>
            <Button
              size="small"
              variant="contained"
              startIcon={<CameraAltOutlinedIcon fontSize="small" />}
              className="!bg-primary !text-[11px]"
              onClick={() => void startCamera()}
              disabled={!cameraSupported}
            >
              {photo ? "Retake" : "Start Camera"}
            </Button>
            {photo && (
              <Tooltip title="Remove photo">
                <IconButton size="small" aria-label="remove photo" onClick={() => onChange(undefined)}>
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </>
        )}
      </div>

      {!cameraSupported && window.isSecureContext && (
        <Alert severity="info" className="!text-[10px] !py-0">
          This browser does not support camera access. Use “Upload Image” below.
        </Alert>
      )}

      {!cameraSupported && !window.isSecureContext && (
        <Alert severity="info" className="!text-[10px] !py-0">
          The browser blocks camera access because this page is not on a secure
          connection (http://).{" "}
          <a
            href={httpsUrl}
            className="font-semibold underline"
            onClick={(e) => {
              if (!import.meta.env.DEV) return; // the handoff exists only in the dev server
              e.preventDefault();
              void openSecurePage(httpsUrl, recordId);
            }}
          >
            Open the secure (https) address
          </a>{" "}
          to use the live camera, or use “Upload Image” below — on a phone it can
          open the camera directly.
        </Alert>
      )}

      <div className="flex items-center justify-between gap-2 border border-dashed border-gray-300 rounded-md px-2 py-1.5">
        <div>
          <div className="text-[11px] font-medium text-gray-800">
            Upload Image <span className="text-gray-400">(Optional)</span>
          </div>
          <div className="text-[10px] text-gray-500">JPG, JPEG, PNG or WEBP, up to 5 MB.</div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={handleFile}
        />
        <Button
          size="small"
          variant="outlined"
          startIcon={<FileUploadOutlinedIcon fontSize="small" />}
          className="!text-gray-800 !border-gray-200 !text-[11px] !whitespace-nowrap"
          onClick={() => fileRef.current?.click()}
        >
          Choose Image
        </Button>
      </div>
    </Paper>
  );
}
