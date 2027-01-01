import { useState } from "react";
import {
  Autocomplete, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, TextField,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";

import { useUI } from "../../../context/Snackbar";
import { SectionTitle } from "../InsuranceShared";
import { fieldGridSx, VERTICAL_GAP } from "../fieldGridSx";
import {
  ADDITIONAL_SECTION, BASIC_SECTION, DECIMAL_INPUT, PURCHASE_SECTION, TECHNICAL_SECTION,
  emptyMachineForm, nextMachineId, recordToForm, validateMachine,
  type MachineField, type MachineFieldKey, type MachineFormErrors, type MachineFormValues,
  type MachineRecord, type MachineSection,
} from "./machineData";
import MachineAttachments from "./MachineAttachments";
import { apiErrorMessage } from "../vehicle-master/vehicleApi";
import { createMachine, updateMachine } from "./machineApi";
import { isMasterKey, useMachineMasters } from "./useMachineMasters";

interface Props {
  open: boolean;
  /** Edit mode when provided. */
  record?: MachineRecord;
  /** Every machine in the list, for the duplicate checks. */
  machines: MachineRecord[];
  onClose: () => void;
  onSaved: () => void;
}

/** Three fields per row inside each half on desktop, so six across the form. */
const sectionGridSx = {
  ...fieldGridSx,
  gridTemplateColumns: {
    xs: "minmax(0, 1fr)",
    sm: "repeat(2, minmax(0, 1fr))",
    lg: "repeat(3, minmax(0, 1fr))",
  },
  columnGap: "10px",
  rowGap: VERTICAL_GAP,
  // Remarks starts at the height of the other fields and grows as lines are typed. The padding is
  // fixed here so that it cannot be applied to both the box and the text inside it.
  "& .MuiInputBase-multiline": { minHeight: 38, padding: "0 !important" },
  "& .MuiInputBase-multiline textarea:not([aria-hidden])": { paddingTop: "9px !important", paddingBottom: "9px !important" },
};

/** Remarks takes the space of two fields; on phones there is only one column. */
const TWO_FIELDS = { gridColumn: { sm: "span 2" } };

/** Mount with a fresh `key` for each opening so the form starts clean. */
export default function MachineFormDialog({ open, record, machines, onClose, onSaved }: Props) {
  const { showSnackbar } = useUI();
  const masters = useMachineMasters();
  const initialForm = () => (record ? recordToForm(record) : emptyMachineForm());
  const [form, setForm] = useState<MachineFormValues>(initialForm);
  const [errors, setErrors] = useState<MachineFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [previewId] = useState(() => record?.machineId ?? nextMachineId(machines));

  const setField = (key: MachineFieldKey, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSave = async () => {
    if (saving) return;
    const found = validateMachine(form, machines, record?.machineId);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      showSnackbar("Please correct the highlighted fields", "error");
      return;
    }
    setSaving(true);
    try {
      if (record) await updateMachine(record, form);
      else await createMachine(form);
      showSnackbar(`Machine ${record ? "updated" : "added"} successfully`, "success");
      onSaved();
    } catch (err) {
      showSnackbar(`Could not save machine: ${apiErrorMessage(err)}`, "error");
    } finally {
      setSaving(false);
    }
  };

  const renderField = (field: MachineField) => {
    const { key, label, type, required } = field;
    const common = { required, label, error: Boolean(errors[key]), helperText: errors[key] };

    if (type === "select") {
      const options = isMasterKey(key) ? masters[key] : (field.options ?? []);
      return (
        <Autocomplete
          key={key}
          // A saved value that its master no longer lists stays visible.
          options={form[key] && !options.includes(form[key]) ? [...options, form[key]] : options}
          value={form[key] || null}
          disableClearable={key === "activeStatus"}
          onChange={(_, v) => setField(key, v ?? "")}
          renderInput={(params) => <TextField {...params} {...common} />}
        />
      );
    }
    if (type === "date") {
      const after =
        key === "warrantyExpiryDate" ? form.purchaseDate
          : key === "nextMaintenanceDate" ? form.lastMaintenanceDate
            : "";
      return (
        <DatePicker
          key={key}
          label={label}
          format="DD-MM-YYYY"
          value={form[key] ? dayjs(form[key]) : null}
          minDate={after && dayjs(after).isValid() ? dayjs(after) : undefined}
          onChange={(v) =>
            setField(key, !v ? "" : dayjs(v).isValid() ? dayjs(v).format("YYYY-MM-DD") : "invalid")
          }
          slotProps={{
            textField: { fullWidth: true, error: Boolean(errors[key]), helperText: errors[key] },
            field: { clearable: true },
          }}
        />
      );
    }
    return (
      <TextField
        key={key}
        {...common}
        value={form[key]}
        multiline={type === "multiline"}
        maxRows={type === "multiline" ? 3 : undefined}
        sx={type === "multiline" ? TWO_FIELDS : undefined}
        onChange={(e) => {
          if (type === "number" && !DECIMAL_INPUT.test(e.target.value)) return;
          setField(
            key,
            key === "manufactureYear" ? e.target.value.replace(/\D/g, "").slice(0, 4) : e.target.value,
          );
        }}
        slotProps={{ htmlInput: { inputMode: type === "number" ? "decimal" : undefined } }}
      />
    );
  };

  const renderSection = (section: MachineSection, lead?: React.ReactNode) => (
    <div>
      <SectionTitle>{section.title}</SectionTitle>
      <Box sx={sectionGridSx} className="mt-2.5">
        {lead}
        {section.fields.map(renderField)}
      </Box>
    </div>
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      scroll="paper"
      sx={{
        "& .MuiDialog-paper": {
          m: { xs: 1, sm: "16px 0" },
          width: { xs: "calc(100% - 16px)", sm: "95vw", lg: "94vw" },
          maxWidth: "none",
          height: { xs: "calc(100% - 16px)", sm: "83vh" },
          maxHeight: "calc(100% - 16px)",
        },
      }}
    >
      <DialogTitle className="!py-2 !px-3 !border-b border-gray-200">
        <Box className="flex items-center justify-between">
          <span className="text-[12px] text-gray-800">{record ? "Edit Machine" : "Add Machine"}</span>
          <IconButton size="small" aria-label="close" onClick={onClose}>
            <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent className="!px-3 !py-3">
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
          {/* Two equal halves. Sections are in reading order for phones; from md they are placed by column. */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 items-start" style={{ rowGap: VERTICAL_GAP }}>
            <div className="min-w-0 md:col-start-1 md:row-start-1">
              {renderSection(
                BASIC_SECTION,
                <>
                  <MachineAttachments
                    value={form.attachments}
                    onChange={(attachments) => setForm((prev) => ({ ...prev, attachments }))}
                  />
                  <TextField label="Machine ID (Auto Generated)" value={previewId} disabled />
                </>,
              )}
            </div>
            <div className="min-w-0 md:col-start-1 md:row-start-2">{renderSection(PURCHASE_SECTION)}</div>
            <div className="min-w-0 md:col-start-2 md:row-start-1">{renderSection(TECHNICAL_SECTION)}</div>
            <div className="min-w-0 md:col-start-2 md:row-start-2">
              {renderSection(ADDITIONAL_SECTION)}
            </div>
          </div>
        </LocalizationProvider>
      </DialogContent>

      <DialogActions className="!border-t !border-gray-200 !px-3 !flex-wrap !gap-1">
        <Button
          size="small"
          variant="outlined"
          startIcon={<RestartAltIcon fontSize="small" />}
          className="!text-gray-800 !border-gray-200 !mr-auto"
          onClick={() => {
            setForm(initialForm());
            setErrors({});
          }}
        >
          {record ? "Reset Changes" : "Clear Form"}
        </Button>
        <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200" onClick={onClose}>
          Cancel
        </Button>
        <Button size="small" variant="contained" className="!bg-primary" onClick={() => void handleSave()} disabled={saving}>
          {saving ? "Saving..." : record ? "Update Machine" : "Save Machine"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
