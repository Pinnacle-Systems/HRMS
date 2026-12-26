import { useEffect, useState } from "react";
import {
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";

import { useUI } from "../../context/Snackbar";
import { insuranceService } from "../../services/modules/insurance";
import {
  EMPTY_INSURANCE_FORM,
  INSURANCE_ITEMS,
  INSURANCE_STATUSES,
  formatInsurancePeriod,
  recordToForm,
  validateInsuranceForm,
  type InsuranceFormErrors,
  type InsuranceFormValues,
  type InsuranceItem,
  type InsuranceStatus,
} from "./insuranceData";
import { SectionTitle } from "./InsuranceShared";
import { fieldGridSx } from "./fieldGridSx";

interface Props {
  open: boolean;
  /** When provided, opens in Edit mode and loads the existing record. */
  recordId?: string;
  onClose: () => void;
  /** Called after a record is successfully created or updated. */
  onSaved: () => void;
}

/**
 * Add / Edit Insurance modal — uses the exact Dialog structure, sizing,
 * header, grid, section headings, and footer buttons of NewVisitorDialog.
 */
export default function InsuranceFormDialog({ open, recordId, onClose, onSaved }: Props) {
  const isEdit = Boolean(recordId);
  const { showSnackbar } = useUI();

  const [form, setForm] = useState<InsuranceFormValues>(EMPTY_INSURANCE_FORM);
  const [errors, setErrors] = useState<InsuranceFormErrors>({});
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);

  // Reset every time the popup opens (or switches between add/edit records).
  useEffect(() => {
    if (!open) return;

    setErrors({});
    setSaving(false);

    if (!recordId) {
      setForm(EMPTY_INSURANCE_FORM);
      setLoading(false);
      setNotFound(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    void (async () => {
      try {
        const existing = await insuranceService.getById(recordId);
        if (cancelled) return;
        if (!existing) {
          setNotFound(true);
          return;
        }
        setForm(recordToForm(existing));
        setNotFound(false);
      } catch (err) {
        if (cancelled) return;
        const e = err as { response?: { data?: { message?: string } }; message?: string };
        showSnackbar(
          e.response?.data?.message || e.message || "Could not load insurance record.",
          "error",
        );
        setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, recordId, showSnackbar]);

  const setField = <K extends keyof InsuranceFormValues>(
    key: K,
    value: InsuranceFormValues[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  };

  const handleClear = () => {
    setForm(EMPTY_INSURANCE_FORM);
    setErrors({});
  };

  const handleSave = async () => {
    if (saving || loading || notFound) return;

    const found = validateInsuranceForm(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      showSnackbar("Please fill in the highlighted fields", "warning");
      return;
    }

    setSaving(true);
    try {
      if (isEdit && recordId) {
        await insuranceService.update(recordId, form);
        showSnackbar("Insurance record updated successfully", "success");
      } else {
        await insuranceService.create(form);
        showSnackbar("Insurance record saved successfully", "success");
      }
      onSaved();
    } catch (err) {
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      showSnackbar(
        e.response?.data?.message || e.message || "Could not save insurance record.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  const periodPreview =
    form.startDate || form.endDate
      ? formatInsurancePeriod(form.startDate, form.endDate)
      : "";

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
          <span className="text-[12px] text-gray-800">
            {isEdit ? "Edit Coverage" : "Add Coverage"}
          </span>
          <IconButton size="small" aria-label="close" onClick={onClose}>
            <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent className="!px-3 !py-4">
        {loading ? (
          <div className="py-10 text-center">
            <Typography className="!text-[12px] !text-gray-500">
              Loading insurance record...
            </Typography>
          </div>
        ) : notFound ? (
          <div className="py-10 text-center">
            <Typography className="!text-[12px] !text-gray-600">
              Insurance record not found.
            </Typography>
          </div>
        ) : (
          <>
            <SectionTitle>Proposer & Policy Details</SectionTitle>
            <Box sx={fieldGridSx} className="mb-5 mt-3">

               <Autocomplete<InsuranceItem>
                options={INSURANCE_ITEMS}
                value={form.item || null}
                onChange={(_, v) => setField("item", v ?? "")}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    required
                    label="Item"
                    placeholder="Select item"
                    error={Boolean(errors.item)}
                    helperText={errors.item}
                  />
                )}
              />

              <TextField
                required
                fullWidth
                label="Proposer's (Owner's) Full Name"
                placeholder="Enter full name of proposer / owner"
                value={form.proposerName}
                onChange={(e) => setField("proposerName", e.target.value)}
                error={Boolean(errors.proposerName)}
                helperText={errors.proposerName}
              />             

              <TextField
                fullWidth
                label="Policy No"
                placeholder="Enter policy number"
                value={form.policyNo}
                onChange={(e) => setField("policyNo", e.target.value)}
              />

              <TextField
                fullWidth
                label="Claim No"
                placeholder="Enter claim number (optional)"
                value={form.claimNo}
                onChange={(e) => setField("claimNo", e.target.value)}
              />
              
            </Box>

            <SectionTitle
              right={
                periodPreview ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 border border-slate-200 px-2 py-0.5 text-[10px] font-medium normal-case tracking-normal text-slate-700">
                    <CalendarTodayOutlinedIcon sx={{ fontSize: 11 }} />
                    {periodPreview}
                  </span>
                ) : undefined
              }
            >
              Period Of Insurance & Status
            </SectionTitle>

            <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
              <Box sx={fieldGridSx} className="mt-3">
                <DatePicker
                  label="Start Date"
                  format="DD-MM-YYYY"
                  value={form.startDate ? dayjs(form.startDate) : null}
                  onChange={(value) => {
                    const formatted =
                      value && dayjs(value).isValid()
                        ? dayjs(value).format("YYYY-MM-DD")
                        : "";
                    setField("startDate", formatted);
                  }}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      error: Boolean(errors.startDate),
                      helperText: errors.startDate,
                    },
                    field: { clearable: true },
                  }}
                />

                <DatePicker
                  label="End Date"
                  format="DD-MM-YYYY"
                  value={form.endDate ? dayjs(form.endDate) : null}
                  minDate={form.startDate ? dayjs(form.startDate) : undefined}
                  onChange={(value) => {
                    const formatted =
                      value && dayjs(value).isValid()
                        ? dayjs(value).format("YYYY-MM-DD")
                        : "";
                    setField("endDate", formatted);
                  }}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      error: Boolean(errors.endDate),
                      helperText: errors.endDate,
                    },
                    field: { clearable: true },
                  }}
                />

                <Autocomplete<InsuranceStatus, false, true>
                  disableClearable
                  options={INSURANCE_STATUSES}
                  value={form.status}
                  onChange={(_, v) => setField("status", v)}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      required
                      label="Status"
                      error={Boolean(errors.status)}
                      helperText={errors.status}
                    />
                  )}
                />
              </Box>
            </LocalizationProvider>
          </>
        )}
      </DialogContent>

      <DialogActions className="!border-t !border-gray-200 !px-3 !flex-wrap !gap-1">
        <Button
          size="small"
          variant="outlined"
          startIcon={<RestartAltIcon fontSize="small" />}
          className="!text-gray-800 !border-gray-200 !mr-auto"
          onClick={handleClear}
          disabled={loading || notFound}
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
          onClick={() => void handleSave()}
          disabled={saving || loading || notFound}
        >
          {saving ? "Saving..." : isEdit ? "Update Insurance" : "Save"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
