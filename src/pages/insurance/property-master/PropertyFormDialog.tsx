import { useEffect, useState } from "react";
import {
  Autocomplete, Box, Button, CircularProgress, createFilterOptions, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, TextField,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";

import { useUI } from "../../../context/Snackbar";
import { SectionTitle } from "../InsuranceShared";
import { fieldGridSx, VERTICAL_GAP } from "../fieldGridSx";
import MachineAttachments from "../machine-master/MachineAttachments";
import {
  useAllCities, useAllStates, useCities, useCountries, type PlaceOption,
} from "../vehicle-master/useCities";
import {
  AREA_SECTION, BASIC_SECTION, INPUT_PATTERNS, LOCATION_SECTION, OWNERSHIP_SECTION,
  appliesTo, emptyPropertyForm, generatePropertyId, recordToForm, saveProperty,
  validateProperty,
  type PropertyField, type PropertyFieldKey, type PropertyFormErrors, type PropertyFormValues,
  type PropertyRecord, type PropertySection,
} from "./propertyData";
import { isPropertyMasterKey, usePropertyMasters } from "./usePropertyMasters";

interface Props {
  open: boolean;
  /** Edit mode when provided. */
  record?: PropertyRecord;
  /** Every property in the list, for the next ID. */
  properties: PropertyRecord[];
  onClose: () => void;
  onSaved: () => void;
}

/** Three fields per row inside each half on desktop, as in Machine Master. */
const sectionGridSx = {
  ...fieldGridSx,
  gridTemplateColumns: {
    xs: "minmax(0, 1fr)",
    sm: "repeat(2, minmax(0, 1fr))",
    lg: "repeat(3, minmax(0, 1fr))",
  },
  columnGap: "10px",
  rowGap: VERTICAL_GAP,
  "& .MuiInputBase-multiline": { minHeight: 38, padding: "0 !important" },
  "& .MuiInputBase-multiline textarea:not([aria-hidden])": { paddingTop: "9px !important", paddingBottom: "9px !important" },
};

/** Longer text takes the space of two fields; on phones there is only one column. */
const TWO_FIELDS = { gridColumn: { sm: "span 2" } };
const WIDE_KEYS: PropertyFieldKey[] = ["description", "jointDetails", "addressLine1"];

/** The city list can be long, so only the first matches are drawn; typing narrows it. */
const filterPlaces = createFilterOptions<PlaceOption>({ limit: 200 });

/** A saved record may hold only the name, so the id is then looked up by name. */
const idOf = (options: PlaceOption[], id: string, name: string) =>
  id || (options.find((o) => o.name === name)?.id ?? "");

/** Mount with a fresh `key` for each opening so the form starts clean. */
export default function PropertyFormDialog({ open, record, properties, onClose, onSaved }: Props) {
  const { showSnackbar, showConfirmDialog } = useUI();
  const initialForm = () => (record ? recordToForm(record) : emptyPropertyForm());
  const [form, setForm] = useState<PropertyFormValues>(initialForm);
  const [errors, setErrors] = useState<PropertyFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [previewId] = useState(() => record?.propertyId ?? generatePropertyId(properties));

  const masters = usePropertyMasters();
  const countries = useCountries();
  const countryId = idOf(countries.options, form.countryId, form.country);
  const allStates = useAllStates(Boolean(countryId));
  const states = { ...allStates, options: allStates.options.filter((s) => s.countryId === countryId) };
  const stateId = idOf(states.options, form.stateId, form.state);
  const allCities = useAllCities(Boolean(stateId));
  // Should the city master not say which state a city is in, ask for the state's cities instead.
  const unlinked = allCities.options.length > 0 && !allCities.options.some((c) => c.stateId);
  const byState = useCities(unlinked ? stateId : "");
  const cities = unlinked
    ? byState
    : { ...allCities, options: allCities.options.filter((c) => c.stateId === stateId) };
  // Each list is read once its parent is known.
  const { load: loadCountries } = countries;
  const { load: loadStates } = allStates;
  const { load: loadCities } = allCities;
  const { load: loadByState } = byState;
  useEffect(() => loadCountries(), [loadCountries]);
  useEffect(() => loadStates(), [loadStates]);
  useEffect(() => loadCities(), [loadCities]);
  useEffect(() => loadByState(), [loadByState]);
  const places = {
    country: { list: countries, plural: "countries", disabled: false },
    state: { list: states, plural: "states", disabled: !countryId },
    city: { list: cities, plural: "cities", disabled: !stateId },
  };

  const setField = (key: PropertyFieldKey, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSave = async () => {
    if (saving) return;
    const values = { ...form, countryId, stateId, cityId: idOf(cities.options, form.cityId, form.city) };
    const found = validateProperty(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      showSnackbar("Please correct the highlighted fields", "error");
      return;
    }
    setSaving(true);
    try {
      await saveProperty(values, record);
      showSnackbar(`Property ${record ? "updated" : "added"} successfully`, "success");
      onSaved();
    } catch (err) {
      showSnackbar(`Could not save property: ${(err as Error).message}`, "error");
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setForm(initialForm());
    setErrors({});
  };

  /** Asks first only when something would be lost. */
  const handleClear = () => {
    const start = initialForm();
    // Compared as text, so that the attachment lists are compared by content.
    const changed = (Object.keys(start) as (keyof PropertyFormValues)[]).some(
      (key) => JSON.stringify(start[key]) !== JSON.stringify(form[key]),
    );
    if (!changed) return reset();
    showConfirmDialog({
      title: record ? "Reset Changes" : "Clear Form",
      message: record ? "Discard the changes made to this property?" : "Clear everything entered in this form?",
      confirmText: record ? "Reset" : "Clear",
      variant: "warning",
      onConfirm: reset,
    });
  };

  /** A dropdown of countries, states or cities that stores the id beside the name. */
  const renderPlace = (
    key: "country" | "state" | "city",
    common: { required?: boolean; label: string; error: boolean; helperText?: string },
  ) => {
    const { list, plural, disabled } = places[key];
    const idKey = `${key}Id` as const;
    const match = list.options.find((o) => (form[idKey] ? o.id === form[idKey] : o.name === form[key]));
    // A saved choice stays visible before the list loads, or if it is no longer in it.
    const selected = match ?? (form[key] ? { id: form[idKey], name: form[key] } : null);
    return (
      <Autocomplete
        key={key}
        options={list.options}
        value={selected}
        disabled={disabled}
        onOpen={key === "city" && !unlinked ? allCities.load : key === "state" ? allStates.load : list.load}
        loading={list.loading}
        loadingText={`Loading ${plural}...`}
        noOptionsText={list.error ? `Could not load ${plural}` : `No ${plural} found`}
        filterOptions={filterPlaces}
        getOptionKey={(o) => o.id || o.name}
        getOptionLabel={(o) => o.name}
        isOptionEqualToValue={(o, v) => (v.id ? o.id === v.id : o.name === v.name)}
        onChange={(_, v) => {
          setField(key, v?.name ?? "");
          setForm((prev) => ({
            ...prev,
            [idKey]: v?.id ?? "",
            // A new parent makes the choices below it invalid.
            ...(key === "country" ? { state: "", stateId: "" } : {}),
            ...(key !== "city" ? { city: "", cityId: "" } : {}),
          }));
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            {...common}
            error={common.error || Boolean(list.error)}
            helperText={
              common.helperText ??
              (list.error ? `Could not load ${plural}: ${list.error}. Open again to retry.` : undefined)
            }
            slotProps={{
              ...params.slotProps,
              input: {
                ...params.slotProps.input,
                endAdornment: (
                  <>
                    {list.loading && <CircularProgress size={14} />}
                    {params.slotProps.input.endAdornment}
                  </>
                ),
              },
            }}
          />
        )}
      />
    );
  };

  const renderField = (f: PropertyField) => {
    const { key, label, type, required } = f;
    const common = { required, label, error: Boolean(errors[key]), helperText: errors[key] };
    const sx = WIDE_KEYS.includes(key) ? TWO_FIELDS : undefined;

    if (type === "place") return renderPlace(key as keyof typeof places, common);
    if (type === "select") {
      const options = isPropertyMasterKey(key) ? masters[key] : (f.options ?? []);
      return (
        <Autocomplete
          key={key}
          // A saved value that the list no longer holds stays visible.
          options={form[key] && !options.includes(form[key]) ? [...options, form[key]] : options}
          value={form[key] || null}
          onChange={(_, v) => setField(key, v ?? "")}
          renderInput={(params) => <TextField {...params} {...common} />}
        />
      );
    }
    if (type === "date") {
      const after = key === "leaseEndDate" ? form.leaseStartDate : "";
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
    const pattern = INPUT_PATTERNS[type];
    return (
      <TextField
        key={key}
        {...common}
        value={form[key]}
        multiline={type === "multiline"}
        maxRows={type === "multiline" ? 3 : undefined}
        sx={sx}
        onChange={(e) => {
          if (pattern && !pattern.test(e.target.value)) return;
          setField(key, key === "constructionYear" ? e.target.value.slice(0, 4) : e.target.value);
        }}
        slotProps={{ htmlInput: { inputMode: pattern ? "decimal" : undefined } }}
      />
    );
  };

  const renderSection = (section: PropertySection, lead?: React.ReactNode) => (
    <div>
      <SectionTitle>{section.title}</SectionTitle>
      <Box sx={sectionGridSx} className="mt-2.5">
        {lead}
        {section.fields.filter((f) => appliesTo(f, form.ownershipType)).map(renderField)}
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
          <span className="text-[12px] text-gray-800">{record ? "Edit Property" : "Add Property"}</span>
          <IconButton size="small" aria-label="close" onClick={onClose}>
            <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent className="!px-3 !py-3">
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
          {/* Two equal halves from md; stacked in section order on phones. */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 items-start" style={{ rowGap: VERTICAL_GAP }}>
            <div className="min-w-0 flex flex-col" style={{ gap: VERTICAL_GAP }} data-testid="property-left">
              {renderSection(
                BASIC_SECTION,
                <>
                  <MachineAttachments
                    value={form.attachments}
                    onChange={(attachments) => setForm((prev) => ({ ...prev, attachments }))}
                  />
                  <TextField label="Property ID (Auto Generated)" value={previewId} disabled />
                </>,
              )}
              {renderSection(LOCATION_SECTION)}
            </div>
            <div className="min-w-0 flex flex-col" style={{ gap: VERTICAL_GAP }} data-testid="property-right">
              {renderSection(OWNERSHIP_SECTION)}
              {renderSection(AREA_SECTION)}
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
          onClick={handleClear}
        >
          {record ? "Reset Changes" : "Clear Form"}
        </Button>
        <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200" onClick={onClose}>
          Cancel
        </Button>
        <Button size="small" variant="contained" className="!bg-primary" onClick={() => void handleSave()} disabled={saving}>
          {saving ? "Saving..." : record ? "Update Property" : "Save Property"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
