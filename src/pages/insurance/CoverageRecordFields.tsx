import { useEffect, useState } from "react";
import { Autocomplete, Box, Button, Checkbox, FormControlLabel, TextField } from "@mui/material";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";

import { loadConfiguredFields, type ConfiguredField } from "./coverageConfiguration";
import { fieldGridSx } from "./fieldGridSx";
import { INSURANCE_STATUSES, type InsuranceFormErrors, type InsuranceFormValues } from "./insuranceData";
import { useCoverageOptions } from "./useCoverageOptions";
import { listVehicles } from "./vehicle-master/vehicleApi";
import { loadVehicles, type VehicleRecord } from "./vehicle-master/vehicleData";

/** Vehicle Master records, or why they could not be read. */
function readVehicles() {
  try {
    return { rows: loadVehicles(), error: "" };
  } catch (err) {
    return { rows: [], error: (err as Error).message };
  }
}

interface Props {
  form: InsuranceFormValues;
  errors: InsuranceFormErrors;
  onChange: (patch: Partial<InsuranceFormValues>, clearedError: string) => void;
}

/**
 * Coverage, Coverage Category, Vehicle, the fields configured for the first two, and Status.
 * Mounted with the popup, so the masters are read afresh on every opening.
 */
export default function CoverageRecordFields({ form, errors, onChange }: Props) {
  const { loading, error, retry, coverageNames, categoriesFor, categoryName } = useCoverageOptions();

  // A saved choice that has left the master stays visible.
  const coverageOptions =
    form.item && !coverageNames.includes(form.item) ? [...coverageNames, form.item] : coverageNames;
  const categories = categoriesFor(form.item).map(({ id, name }) => ({ id, name }));
  const selected = form.coverageCategoryId
    ? (categories.find((c) => c.id === form.coverageCategoryId) ?? {
        id: form.coverageCategoryId,
        name: categoryName(form.coverageCategoryId) ?? form.coverageCategory,
      })
    : null;
  const categoryOptions =
    selected && !categories.some((c) => c.id === selected.id) ? [...categories, selected] : categories;
  const [vehicles] = useState(readVehicles);
  const [serverVehicles, setServerVehicles] = useState<VehicleRecord[]>([]);
  useEffect(() => {
    // If the server list cannot be read, the vehicles kept in this browser are still offered.
    listVehicles().then(setServerVehicles, () => {});
  }, []);
  const vehicleOptions = [...serverVehicles, ...vehicles.rows]
    // Inactive vehicles cannot be newly picked, but a saved one stays visible.
    .filter((v) => v.status === "Active" || v.id === form.vehicleMasterId)
    .map((v) => ({ id: v.id, number: v.vehicleNumber }));
  const vehicle = form.vehicleMasterId
    ? (vehicleOptions.find((v) => v.id === form.vehicleMasterId) ?? {
        id: form.vehicleMasterId,
        number: form.vehicleNumber,
      })
    : null;

  const configured = loadConfiguredFields(form.item, form.coverageCategoryId);

  const valueOf = (key: string) => form.fields.find((f) => f.key === key)?.value ?? "";
  const setValue = ({ key, label, type }: ConfiguredField, value: string) =>
    onChange({ fields: [...form.fields.filter((f) => f.key !== key), { key, label, type, value }] }, key);

  const renderField = (field: ConfiguredField) => {
    const { key, label, type } = field;
    const value = valueOf(key);
    const shared = { error: Boolean(errors[key]), helperText: errors[key] };

    if (type === "date") {
      return (
        <DatePicker
          key={key}
          label={label}
          format="DD-MM-YYYY"
          value={value ? dayjs(value) : null}
          onChange={(v) =>
            setValue(field, !v ? "" : dayjs(v).isValid() ? dayjs(v).format("YYYY-MM-DD") : "invalid")
          }
          slotProps={{ textField: { fullWidth: true, ...shared }, field: { clearable: true } }}
        />
      );
    }
    if (type === "checkbox") {
      return (
        <FormControlLabel
          key={key}
          label={<span className="text-[12px]">{label}</span>}
          control={
            <Checkbox
              size="small"
              checked={value === "Yes"}
              onChange={(e) => setValue(field, e.target.checked ? "Yes" : "No")}
            />
          }
        />
      );
    }
    if (type === "file") {
      // There is nowhere to upload to, so only the chosen file's name is kept.
      return (
        <Button key={key} component="label" variant="outlined" className="!justify-start !normal-case">
          <span className="truncate">{value ? `${label}: ${value}` : `Choose file for ${label}`}</span>
          <input hidden type="file" onChange={(e) => setValue(field, e.target.files?.[0]?.name ?? value)} />
        </Button>
      );
    }
    return (
      <TextField
        key={key}
        fullWidth
        label={label}
        type={type === "number" || type === "email" ? type : "text"}
        value={value}
        onChange={(e) => setValue(field, e.target.value)}
        {...shared}
        // Coverage Page Config has nowhere to enter choices, so a "select" field is typed in.
        helperText={errors[key] ?? (type === "select" ? "No choices configured; type the value" : undefined)}
      />
    );
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
      {error && (
        <div role="alert" className="mb-2 text-[12px] text-red-600">
          Could not load Coverage Master: {error}{" "}
          <Button size="small" className="!text-[11px]" onClick={retry}>
            Retry
          </Button>
        </div>
      )}
      <Box sx={fieldGridSx}>
        <Autocomplete
          loading={loading}
          options={coverageOptions}
          value={form.item || null}
          noOptionsText="No coverages found"
          onChange={(_, v) =>
            onChange({ item: v ?? "", coverageCategoryId: "", coverageCategory: "", fields: [] }, "item")
          }
          renderInput={(params) => (
            <TextField
              {...params}
              required
              label="Coverage"
              placeholder="Select coverage"
              error={Boolean(errors.item)}
              helperText={errors.item}
            />
          )}
        />
        <Autocomplete
          disabled={!form.item}
          loading={loading}
          options={categoryOptions}
          value={selected}
          getOptionKey={(o) => o.id}
          getOptionLabel={(o) => o.name}
          isOptionEqualToValue={(o, v) => o.id === v.id}
          noOptionsText="No categories for this coverage"
          onChange={(_, v) =>
            onChange(
              { coverageCategoryId: v?.id ?? "", coverageCategory: v?.name ?? "", fields: [] },
              "coverageCategoryId",
            )
          }
          renderInput={(params) => (
            <TextField
              {...params}
              required
              label="Coverage Category"
              placeholder={form.item ? "Select category" : "Select coverage first"}
              error={Boolean(errors.coverageCategoryId)}
              helperText={errors.coverageCategoryId}
            />
          )}
        />

        <Autocomplete
          options={
            vehicle && !vehicleOptions.some((v) => v.id === vehicle.id)
              ? [...vehicleOptions, vehicle]
              : vehicleOptions
          }
          value={vehicle}
          getOptionKey={(v) => v.id}
          getOptionLabel={(v) => v.number}
          isOptionEqualToValue={(v, selectedVehicle) => v.id === selectedVehicle.id}
          noOptionsText="No active vehicles in Vehicle Master"
          onChange={(_, v) =>
            onChange({ vehicleMasterId: v?.id ?? "", vehicleNumber: v?.number ?? "" }, "vehicleMasterId")
          }
          renderInput={(params) => (
            <TextField
              {...params}
              required
              label="Vehicle"
              placeholder="Select vehicle number"
              error={Boolean(errors.vehicleMasterId || vehicles.error)}
              helperText={
                vehicles.error ? `Could not load Vehicle Master: ${vehicles.error}` : errors.vehicleMasterId
              }
            />
          )}
        />

        {configured.map(renderField)}

        <Autocomplete
          disableClearable
          options={INSURANCE_STATUSES}
          value={form.status}
          onChange={(_, v) => onChange({ status: v }, "status")}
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
      {form.coverageCategoryId && configured.length === 0 && (
        <div className="mt-3 text-[12px] text-gray-500">
          No fields are configured for this selection. Add them in Coverage Page Config.
        </div>
      )}
    </LocalizationProvider>
  );
}
