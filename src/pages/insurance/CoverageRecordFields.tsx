import { useEffect, useState } from "react";
import { Autocomplete, Box, Button, Checkbox, FormControlLabel, TextField } from "@mui/material";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import type { SxProps, Theme } from "@mui/material/styles";

import AttachmentField from "./AttachmentField";
import { loadConfiguredFields, type ConfiguredField } from "./coverageConfiguration";
import { fieldGridSx, MULTILINE_SX } from "./fieldGridSx";
import { AMOUNT_INPUT, coverageSubject, NO_SUBJECT, INSURANCE_STATUSES, RENEWAL_FREQUENCIES, type InsuranceFormErrors, type InsuranceFormValues } from "./insuranceData";
import { useMachineList } from "./machine-master/useMachineList";
import { getProperties } from "./property-master/propertyData";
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

/** Property Master records, or why they could not be read. */
function readProperties() {
  try {
    return { rows: getProperties(), error: "" };
  } catch (err) {
    return { rows: [], error: (err as Error).message };
  }
}

/** The Vehicle Master field styling, in one column on phones, two on tablets and three from 900px. */
const coverageGridSx = {
  ...(fieldGridSx as object),
  gridTemplateColumns: {
    xs: "minmax(0, 1fr)",
    sm: "repeat(2, minmax(0, 1fr))",
    md: "repeat(3, minmax(0, 1fr))",
  },
  columnGap: "10px",
  rowGap: "12px",
  "& .MuiInputBase-multiline": MULTILINE_SX,
};

/**
 * Remarks takes whatever is left of its row, so there is no hole however many configured fields
 * come before it. The position is read by CSS: two columns from "sm", three from "md".
 */
const fillRowSx: SxProps<Theme> = (theme) => ({
  [theme.breakpoints.between("sm", "md")]: {
    "&:nth-child(odd)": { gridColumn: "span 2" },
  },
  [theme.breakpoints.up("md")]: {
    "&:nth-child(3n+1)": { gridColumn: "span 3" },
    "&:nth-child(3n+2)": { gridColumn: "span 2" },
  },
});

interface Props {
  form: InsuranceFormValues;
  errors: InsuranceFormErrors;
  onChange: (patch: Partial<InsuranceFormValues>, clearedError: string) => void;
  recordId?: string;
}

/**
 * Coverage, Coverage Category, the Vehicle, Machine or Property that the coverage is for, the policy
 * details, the coverage period and reminder, the fields configured for the coverage and category, and Status.
 * Mounted with the popup, so the masters are read afresh on every opening.
 */
export default function CoverageRecordFields({ form, errors, onChange, recordId }: Props) {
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

  const machines = useMachineList(coverageSubject(form.item) === "machine");
  const machineOptions = machines.rows
    // Inactive machines cannot be newly picked, but a saved one stays visible.
    .filter((m) => m.activeStatus === "Active" || m.machineId === form.machineMasterId)
    .map((m) => ({ id: m.machineId, number: m.machineCode }));
  const machine = form.machineMasterId
    ? (machineOptions.find((m) => m.id === form.machineMasterId) ?? {
        id: form.machineMasterId,
        number: form.machineNumber,
      })
    : null;

  const [properties] = useState(readProperties);
  const propertyOptions = properties.rows
    // Inactive and sold properties cannot be newly picked, but a saved one stays visible.
    .filter((p) => !["Inactive", "Sold"].includes(p.propertyStatus) || p.propertyId === form.propertyMasterId)
    .map((p) => ({ id: p.propertyId, name: p.propertyName }));
  const property = form.propertyMasterId
    ? (propertyOptions.find((p) => p.id === form.propertyMasterId) ?? {
        id: form.propertyMasterId,
        name: form.propertyName,
      })
    : null;

  const subject = coverageSubject(form.item);

  const configured = loadConfiguredFields(form.item, form.coverageCategoryId);

  const valueOf = (key: string) => form.fields.find((f) => f.key === key)?.value ?? "";
  const setValue = ({ key, label, type }: ConfiguredField, value: string) =>
    onChange({ fields: [...form.fields.filter((f) => f.key !== key), { key, label, type, value }] }, key);

  const renderText = (
    key: "insuranceCompany" | "policyNo" | "previousInsurer" | "previousPolicyNumber",
    label: string,
  ) => (
    <TextField
      fullWidth
      label={label}
      value={form[key]}
      onChange={(e) => onChange({ [key]: e.target.value }, key)}
    />
  );

  const renderAmount = (key: "idv" | "premium", label: string) => (
    <TextField
      fullWidth
      label={label}
      value={form[key]}
      onChange={(e) => {
        if (AMOUNT_INPUT.test(e.target.value)) onChange({ [key]: e.target.value }, key);
      }}
      error={Boolean(errors[key])}
      helperText={errors[key]}
      slotProps={{ htmlInput: { inputMode: "decimal" } }}
    />
  );

  const renderDate = (key: "docDate" | "startDate" | "endDate", label: string, calculated = false) => (
    <DatePicker
      label={label}
      format="DD-MM-YYYY"
      value={form[key] ? dayjs(form[key]) : null}
      readOnly={calculated}
      disableOpenPicker={calculated}
      onChange={(v) =>
        onChange(
          { [key]: !v ? "" : dayjs(v).isValid() ? dayjs(v).format("YYYY-MM-DD") : "invalid" },
          key,
        )
      }
      slotProps={{
        textField: {
          fullWidth: true,
          required: true,
          error: Boolean(errors[key]) || undefined,
          helperText: errors[key],
        },
        field: { clearable: !calculated },
      }}
    />
  );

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
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
      <div className="min-w-0 flex-1">
      <Box sx={coverageGridSx}>
        <TextField
          fullWidth
          label="Doc ID"
          value={form.docId}
          disabled
        />
        {renderDate("docDate", "Doc Date")}
        <Autocomplete
          loading={loading}
          options={coverageOptions}
          value={form.item || null}
          noOptionsText="No coverages found"
          onChange={(_, v) => {
            // A selection made for another coverage must not be saved with this one.
            onChange({ ...NO_SUBJECT, item: v ?? "", coverageCategoryId: "", coverageCategory: "", fields: [] }, "item");
          }}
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

        {subject === "vehicle" && (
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
        )}

        {subject === "machine" && (
          <Autocomplete
            options={
              machine && !machineOptions.some((m) => m.id === machine.id)
                ? [...machineOptions, machine]
                : machineOptions
            }
            value={machine}
            getOptionKey={(m) => m.id}
            getOptionLabel={(m) => m.number}
            isOptionEqualToValue={(m, selectedMachine) => m.id === selectedMachine.id}
            loading={machines.loading}
            loadingText="Loading machines..."
            noOptionsText={machines.error ? "Machines could not be loaded" : "No active machines in Machine Master"}
            onChange={(_, m) =>
              onChange({ machineMasterId: m?.id ?? "", machineNumber: m?.number ?? "" }, "machineMasterId")
            }
            renderInput={(params) => (
              <TextField
                {...params}
                label="Machine"
                placeholder="Select machine number"
                error={Boolean(machines.error)}
                helperText={
                  machines.error && (
                    <>
                      Could not load Machine Master: {machines.error}{" "}
                      <button type="button" className="underline" onClick={machines.retry}>Retry</button>
                    </>
                  )
                }
              />
            )}
          />
        )}

        {subject === "property" && (
          <Autocomplete
            options={
              property && !propertyOptions.some((p) => p.id === property.id)
                ? [...propertyOptions, property]
                : propertyOptions
            }
            value={property}
            getOptionKey={(p) => p.id}
            getOptionLabel={(p) => p.name}
            isOptionEqualToValue={(p, selectedProperty) => p.id === selectedProperty.id}
            noOptionsText="No properties available"
            onChange={(_, p) =>
              onChange({ propertyMasterId: p?.id ?? "", propertyName: p?.name ?? "" }, "propertyMasterId")
            }
            renderInput={(params) => (
              <TextField
                {...params}
                required
                label="Property"
                placeholder="Select property"
                error={Boolean(errors.propertyMasterId || properties.error)}
                helperText={
                  properties.error
                    ? `Could not load Property Master: ${properties.error}`
                    : errors.propertyMasterId
                }
              />
            )}
          />
        )}

        {renderText("insuranceCompany", "Insure Company Name")}
        {renderText("policyNo", "Policy Number")}
        {renderAmount("idv", "Declared Value (IDV)")}
        <Autocomplete
          options={RENEWAL_FREQUENCIES}
          value={form.renewalFrequency || null}
          onChange={(_, v) => onChange({ renewalFrequency: v ?? "" }, "renewalFrequency")}
          renderInput={(params) => (
            <TextField
              {...params}
              required
              label="Renewal Frequency"
              error={Boolean(errors.renewalFrequency)}
              helperText={errors.renewalFrequency}
            />
          )}
        />
        <TextField
          fullWidth
          required
          label="Enter Value"
          value={form.renewalValue}
          onChange={(e) => {
            // Digits only, so signs, decimals and letters are never entered.
            if (/^\d{0,4}$/.test(e.target.value)) {
              onChange({ renewalValue: e.target.value }, "renewalValue");
            }
          }}
          error={Boolean(errors.renewalValue)}
          helperText={errors.renewalValue}
          slotProps={{ htmlInput: { inputMode: "numeric" } }}
        />

        {renderDate("startDate", "Start Date")}
        {renderDate("endDate", "Expire Date", true)}
        <TextField
          fullWidth
          label="Reminder Start Days"
          placeholder="Days before expiry"
          value={form.reminderStartDays}
          onChange={(e) => {
            // Digits only, so signs, decimals and letters are never entered.
            if (/^\d{0,4}$/.test(e.target.value)) {
              onChange({ reminderStartDays: e.target.value }, "reminderStartDays");
            }
          }}
          error={Boolean(errors.reminderStartDays)}
          helperText={errors.reminderStartDays}
          slotProps={{ htmlInput: { inputMode: "numeric" } }}
        />
        {renderAmount("premium", "Premium Amount")}
        {renderText("previousPolicyNumber", "Previous Policy Number")}
        {renderText("previousInsurer", "Previous Insurance Company")}

        {configured.map(renderField)}

        <TextField
          fullWidth
          sx={fillRowSx}
          multiline
          maxRows={2}
          label="Remarks"
          value={form.remarks}
          onChange={(e) => onChange({ remarks: e.target.value }, "remarks")}
          slotProps={{ htmlInput: { maxLength: 1000 } }}
        />
      </Box>
      {form.coverageCategoryId && configured.length === 0 && (
        <div className="mt-3 text-[12px] text-gray-500">
          No fields are configured for this selection. Add them in Coverage Page Config.
        </div>
      )}
      </div>
      <div className="min-w-0 lg:w-[240px] lg:shrink-0">
        <AttachmentField
        recordId={recordId}
        value={form.attachment}
        onChange={(attachment) => onChange({ attachment }, "attachment")}
      />
        {/* Status sits under the attachment card, styled like the other fields. */}
        <Box sx={{ ...coverageGridSx, gridTemplateColumns: "minmax(0, 1fr)" }} className="mt-3">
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
      </div>
      </div>
    </LocalizationProvider>
  );
}
