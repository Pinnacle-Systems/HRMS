import { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import RestartAltIcon from "@mui/icons-material/RestartAlt";

import { useUI } from "../../context/Snackbar";
import { insuranceService } from "../../services/modules/insurance";
import {
  EMPTY_INSURANCE_FORM,
  expiryDate,
  recordToForm,
  validateInsuranceForm,
  type InsuranceFormErrors,
  type InsuranceFormValues,
} from "./insuranceData";
import { loadConfiguredFields } from "./coverageConfiguration";
import CoverageRecordFields from "./CoverageRecordFields";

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
  // showSnackbar is a new function after every toast; depending on it would reset the form.
  const notify = useRef(showSnackbar);
  useEffect(() => {
    notify.current = showSnackbar;
  });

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
      let closed = false;
      void insuranceService.previewDocId().then((docId) => {
        if (!closed) setForm((prev) => ({ ...prev, docId }));
      });
      return () => {
        closed = true;
      };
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
        notify.current(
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
  }, [open, recordId]);

  const change = (patch: Partial<InsuranceFormValues>, clearedError: string) => {
    // Expire Date follows these three; a saved one is kept until one of them is changed.
    const recalculate = ["startDate", "renewalFrequency", "renewalValue"].includes(clearedError);
    setForm((prev) => {
      const next = { ...prev, ...patch };
      if (recalculate) {
        next.endDate = expiryDate(next.startDate, next.renewalFrequency, next.renewalValue);
      }
      return next;
    });
    setErrors((prev) => ({
      ...prev,
      [clearedError]: undefined,
      ...(recalculate && { endDate: undefined }),
    }));
  };

  const handleClear = () => {
    // The Document ID is not the user's to clear.
    setForm((prev) => ({ ...EMPTY_INSURANCE_FORM, docId: prev.docId }));
    setErrors({});
  };

  const handleSave = async () => {
    if (saving || loading || notFound) return;

    // The configured fields, then any saved value whose field has since left the configuration.
    const configured = loadConfiguredFields(form.item, form.coverageCategoryId);
    const values = {
      ...form,
      fields: [
        ...configured.map((c) => ({ ...c, value: form.fields.find((f) => f.key === c.key)?.value ?? "" })),
        ...form.fields.filter((f) => !configured.some((c) => c.key === f.key)),
      ],
    };
    const found = validateInsuranceForm(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      showSnackbar("Please fill in the highlighted fields", "warning");
      return;
    }

    setSaving(true);
    try {
      if (isEdit && recordId) {
        await insuranceService.update(recordId, values);
        showSnackbar("Insurance record updated successfully", "success");
      } else {
        const { docId } = await insuranceService.create(values);
        showSnackbar(`Insurance record ${docId ?? ""} saved successfully`, "success");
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

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      scroll="paper"
      sx={{
        "& .MuiDialog-paper": {
          m: { xs: 1, sm: 2 },
          width: "calc(100% - 16px)",
          maxWidth: { lg: 1060 },
          maxHeight: "calc(100% - 16px)",
        },
      }}
    >
      <DialogTitle className="!py-2 !px-3 !border-b border-gray-200">
        <Box className="flex items-center justify-between">
          <span className="text-[12px] text-gray-800">
            {isEdit ? "Edit Document" : "Add Document"}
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
          <CoverageRecordFields form={form} errors={errors} onChange={change} recordId={recordId} />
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
