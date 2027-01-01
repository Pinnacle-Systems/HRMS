import { useEffect, useState } from "react";
import {
  Autocomplete, Box, Button, createFilterOptions, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, TextField,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";

import { useUI } from "../../../context/Snackbar";
import { SectionTitle } from "../InsuranceShared";
import { fieldGridSx, MULTILINE_SX, VERTICAL_GAP } from "../fieldGridSx";
import {
  BASIC_SECTION, NUMERIC_INPUT, OWNER_SECTION, REGISTRATION_SECTION, TECHNICAL_SECTION,
  emptyVehicleForm, loadVehicles, nextVehicleId, recordToForm, validateVehicle,
  type VehicleField, type VehicleFormErrors, type VehicleFormValues, type VehicleRecord,
  type VehicleSection,
} from "./vehicleData";
import {
  MASTER_FIELDS, MASTER_FIELD_KEYS, isMasterField, type useVehicleMasters,
} from "./vehicleMasters";
import {
  apiErrorMessage, createVehicle, getVehicle, toVehiclePayload, updateVehicle, uploadVehicleImage, withImageUrl,
} from "./vehicleApi";
import MachineAttachments from "../machine-master/MachineAttachments";
import { readAttachment } from "../attachmentStore";
import { loadVehicleDocuments, saveVehicleDocuments } from "./vehicleAttachments";
import { useCities, useCountries, useStates, type PlaceOption } from "./useCities";

interface Props {
  open: boolean;
  /** Edit mode when provided. */
  record?: VehicleRecord;
  /** Every vehicle in the list, for the duplicate-number check. */
  vehicles: VehicleRecord[];
  masters: ReturnType<typeof useVehicleMasters>;
  onClose: () => void;
  /** Given the record as added or updated. */
  onSaved: (saved: VehicleRecord) => void;
}

/** What a vehicle's supporting documents may be. */
const DOCUMENT_EXTENSIONS = ["pdf", "jpg", "jpeg", "png"];

/** Several fields per row inside each half, so the desktop form fits without scrolling. */
const sectionGridSx = {
  ...fieldGridSx,
  gridTemplateColumns: {
    xs: "minmax(0, 1fr)",
    md: "repeat(2, minmax(0, 1fr))",
    lg: "repeat(3, minmax(0, 1fr))",
  },
  columnGap: "10px",
  rowGap: VERTICAL_GAP,
  "& .MuiInputBase-multiline": MULTILINE_SX,
};

/** Shown together on one row of their own. */
const PLACE_KEYS = ["country", "city", "state", "pincode"];

/** The city list can be long, so only the first matches are drawn; typing narrows it. */
const filterPlaces = createFilterOptions<PlaceOption>({ limit: 100 });

/** Digit-only text fields and their lengths. */
const DIGITS: Partial<Record<VehicleField["key"], number>> = { mobile: 10, pincode: 6 };

/** Mount with a fresh `key` for each opening so the form starts clean. */
export default function VehicleFormDialog({ open, record, vehicles, masters, onClose, onSaved }: Props) {
  const { showSnackbar } = useUI();
  const initialForm = () => (record ? recordToForm(record) : emptyVehicleForm());
  const [form, setForm] = useState<VehicleFormValues>(initialForm);
  const [errors, setErrors] = useState<VehicleFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [documents] = useState(() => loadVehicleDocuments(record?.id));
  const [attachments, setAttachments] = useState(documents.attachments);
  const countries = useCountries();
  // Records saved while these were text boxes have only names, so the id is looked up by name.
  const idOf = (options: PlaceOption[], id: string, name: string) =>
    id || (options.find((o) => o.name === name)?.id ?? "");
  const countryId = idOf(countries.options, form.countryId, form.country);
  const states = useStates(countryId);
  const stateId = idOf(states.options, form.stateId, form.state);
  const cities = useCities(stateId);
  // Each list is read once its parent is known.
  const { load: loadCountries } = countries;
  const { load: loadStates } = states;
  const { load: loadCities } = cities;
  useEffect(() => {
    if (open) loadCountries();
  }, [open, loadCountries]);
  useEffect(() => {
    if (open) loadStates();
  }, [open, loadStates]);
  useEffect(() => {
    if (open) loadCities();
  }, [open, loadCities]);
  const [previewId] = useState(() => {
    if (record) return record.vehicleId;
    try {
      return nextVehicleId(loadVehicles());
    } catch {
      return "";
    }
  });

  const setField = (key: keyof VehicleFormValues, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSave = async () => {
    if (saving) return;
    try {
      const found = validateVehicle(form, vehicles, record?.id);
      setErrors(found);
      if (Object.keys(found).length > 0) {
        showSnackbar("Please correct the highlighted fields", "error");
        return;
      }
      // Records saved before the masters were linked have only a name.
      const values = { ...form };
      MASTER_FIELD_KEYS.forEach((key) => {
        const { idKey } = MASTER_FIELDS[key];
        values[idKey] ||= masters.options[key].find((o) => o.name === form[key])?.id ?? "";
      });
      // Records saved while City was a text box have only the name.
      values.countryId = countryId;
      values.stateId = stateId;
      values.cityId = idOf(cities.options, form.cityId, form.city);
      // The names follow the ids.
      values.country = countries.options.find((o) => o.id === values.countryId)?.name ?? form.country;
      values.state = states.options.find((o) => o.id === values.stateId)?.name ?? form.state;
      values.city = cities.options.find((o) => o.id === values.cityId)?.name ?? form.city;
      setSaving(true);
      // Ownership type has no field on this form, so an edit sends back what the record had.
      const base = record ? { ...record, ...values } : values;
      // The server holds one picture, so the first image among the documents is sent as that.
      const image = attachments.find((a) => a.type.startsWith("image/"));
      let imageId = documents.imageId;
      let imageError = "";
      let imageSent = false;

      // const uploadNewImage = async (NewvehicleId: string) => {
      //   if(image1) return undefined;
      //   return url;
      // };
      
      const uploadImage = async (vehicleId: string) => {
        if (!image) return undefined;
        const blob = image.file ?? (await readAttachment(image.id));
        if (!blob) throw new Error("The image is not available in this browser");
        const url = await uploadVehicleImage(vehicleId, new File([blob], image.name, { type: image.type }));
        imageId = image.id;
        return url;
      };
      // A new vehicle has no picture yet. An edit leaves an address it does not know out, so as not to
      // clear it, unless the picture sent from here has been removed along with every other image.
      let imageUrl = !record ? "" : record.vehicleImageUrl || undefined;
      if (record && !image && imageId) {
        imageUrl = "";
        imageId = "";
      }
      const payload = toVehiclePayload(base, imageUrl);
      let saved = record ? await updateVehicle(record, payload) : await createVehicle(payload);
      // The picture follows the save, which gives a new vehicle its ID, and is then recorded on it.
      if (image && image.id !== imageId) {
        try {
          if (!saved.vehicleId) throw new Error("The server returned no Vehicle ID");
          const url = await uploadImage(saved.vehicleId);
          saved = await updateVehicle(saved, withImageUrl(payload, url ?? ""));
          imageSent = true;
        } catch (err) {
          // Not recorded on the vehicle, so the next save sends it again.
          imageId = documents.imageId;
          imageError = apiErrorMessage(err);
        }
      }
      let documentError = "";
      try {
        // A reply without the database key leaves the number in its place, so the key is read back.
        const { id } = attachments.length && saved.id === saved.vehicleNumber && saved.vehicleId
          ? await getVehicle(saved.vehicleId)
          : saved;
        await saveVehicleDocuments(id, { attachments, imageId });
      } catch (err) {
        documentError = apiErrorMessage(err);
      }
      const done = record ? "Vehicle updated" : "Vehicle added";
      // The vehicle is stored either way, so the popup closes: saving again would add it twice.
      const problems = [
        imageError && `the image was not uploaded: ${imageError}`,
        documentError && `the documents were not saved: ${documentError}`,
      ].filter(Boolean);
      showSnackbar(
        problems.length
          ? `${done}, but ${problems.join("; ")}. The details are saved; use Edit to add the files again.`
          : `${done}${imageSent ? " and image uploaded" : ""} successfully`,
        problems.length ? "error" : "success",
      );
      onSaved(saved);
    } catch (err) {
      showSnackbar(`Could not save vehicle: ${apiErrorMessage(err)}`, "error");
    } finally {
      setSaving(false);
    }
  };

  /** A dropdown of countries, states or cities that stores the id beside the name. */
  const renderPlace = (
    key: "country" | "state" | "city",
    list: ReturnType<typeof useCountries>,
    plural: string,
    common: { required?: boolean; label: string; error: boolean; helperText?: string },
  ) => {
    const idKey = `${key}Id` as const;
    const match = list.options.find((o) => (form[idKey] ? o.id === form[idKey] : o.name === form[key]));
    // A saved choice stays visible before the list loads, or if it is no longer in it.
    const selected = match ?? (form[key] ? { id: form[idKey], name: form[key] } : null);
    return (
      <Autocomplete
        key={key}
        options={list.options}
        value={selected}
        disabled={key === "state" ? !countryId : key === "city" ? !stateId : false}
        onOpen={list.load}
        loading={list.loading}
        loadingText={`Loading ${plural}...`}
        noOptionsText={list.error ? `Could not load ${plural}` : `No ${plural} found`}
        filterOptions={filterPlaces}
        getOptionKey={(o) => o.id || o.name}
        getOptionLabel={(o) => o.name}
        isOptionEqualToValue={(o, v) => (v.id ? o.id === v.id : o.name === v.name)}
        onChange={(_, v) => {
          setField(key, v?.name ?? "");
          setField(idKey, v?.id ?? "");
          // A new parent makes the choices below it invalid.
          const children = key === "country" ? (["state", "city"] as const) : key === "state" ? (["city"] as const) : [];
          children.forEach((child) => {
            setField(child, "");
            setField(`${child}Id`, "");
          });
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            {...common}
            error={common.error || Boolean(list.error)}
            helperText={
              errors[key] ?? (list.error ? `Could not load ${plural}: ${list.error}. Open again to retry.` : undefined)
            }
          />
        )}
      />
    );
  };

  const renderField = (field: VehicleField) => {
    const { key, label, type, required } = field;
    const common = { required, label, error: Boolean(errors[key]), helperText: errors[key] };

    if (isMasterField(key)) {
      const { idKey, label: masterName } = MASTER_FIELDS[key];
      const { loading, failed } = masters;
      const options = masters.options[key];
      const match = options.find((o) => (form[idKey] ? o.id === form[idKey] : o.name === form[key]));
      const selected = match ?? (form[key] ? { id: form[idKey], name: form[key] } : null);
      const hint = failed
        ? `Could not load ${masterName} master`
        : !loading && options.length === 0
          ? `No active items in ${masterName} master`
          : undefined;
      return (
        <Autocomplete
          key={key}
          loading={loading}
          // A saved value that is no longer active stays visible, but cannot be picked again.
          options={selected && !match ? [...options, selected] : options}
          getOptionDisabled={(o) => !options.some((x) => x.id === o.id)}
          getOptionKey={(o) => o.id || o.name}
          getOptionLabel={(o) => o.name}
          isOptionEqualToValue={(o, v) => o.id === v.id && o.name === v.name}
          value={selected}
          onChange={(_, v) => {
            setField(key, v?.name ?? "");
            setField(idKey, v?.id ?? "");
          }}
          renderInput={(params) => (
            <TextField {...params} {...common} helperText={errors[key] ?? hint} />
          )}
        />
      );
    }
    if (key === "country") return renderPlace(key, countries, "countries", common);
    if (key === "state") return renderPlace(key, states, "states", common);
    if (key === "city") return renderPlace(key, cities, "cities", common);
    if (type === "select") {
      return (
        <Autocomplete
          key={key}
          options={field.options ?? []}
          value={form[key] || null}
          disableClearable={key === "status"}
          onChange={(_, v) => setField(key, v ?? "")}
          renderInput={(params) => <TextField {...params} {...common} />}
        />
      );
    }
    if (type === "date") {
      return (
        <DatePicker
          key={key}
          label={label}
          format="DD-MM-YYYY"
          value={form[key] ? dayjs(form[key]) : null}
          minDate={key === "policyExpiryDate" && form.policyStartDate ? dayjs(form.policyStartDate) : undefined}
          onChange={(v) =>
            setField(key, !v ? "" : dayjs(v).isValid() ? dayjs(v).format("YYYY-MM-DD") : "invalid")
          }
          slotProps={{
            textField: {
              required,
              fullWidth: true,
              error: Boolean(errors[key]),
              helperText: errors[key],
            },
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
        maxRows={type === "multiline" ? 2 : undefined}
        sx={type === "multiline" ? { gridColumn: { md: "span 2" } } : undefined}
        // Digits are cleaned here, not with maxLength, which would cut a pasted "98765 43210" short.
        onChange={(e) => {
          if (NUMERIC_INPUT[key]?.test(e.target.value) === false) return;
          setField(key, DIGITS[key] ? e.target.value.replace(/\D/g, "").slice(0, DIGITS[key]) : e.target.value);
        }}
        slotProps={{
          htmlInput: {
            inputMode: DIGITS[key] ? "numeric" : type === "number" ? "decimal" : undefined,
          },
        }}
      />
    );
  };

  const renderSection = (section: VehicleSection, lead?: React.ReactNode) => (
    <div>
      <SectionTitle>{section.title}</SectionTitle>
      <Box sx={sectionGridSx} className="mt-2.5">
        {lead}
        {section.fields.filter((f) => !PLACE_KEYS.includes(f.key)).map(renderField)}
        {section.fields.some((f) => PLACE_KEYS.includes(f.key)) && (
          <Box
            sx={{
              ...sectionGridSx,
              gridColumn: "1 / -1",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" },
            }}
          >
            {section.fields.filter((f) => PLACE_KEYS.includes(f.key)).map(renderField)}
          </Box>
        )}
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
          <span className="text-[12px] text-gray-800">{record ? "Edit Vehicle" : "Add Vehicle"}</span>
          <IconButton size="small" aria-label="close" onClick={onClose}>
            <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent className="!px-3 !py-3">
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
          {/* The lower two sections share a grid row, so their headings and dividers stay level. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 items-start" style={{ rowGap: VERTICAL_GAP }}>
            <div className="min-w-0 sm:col-start-1 sm:row-start-1">
              {renderSection(
                BASIC_SECTION,
                <>
                  <MachineAttachments
                    value={attachments}
                    onChange={setAttachments}
                    extensions={DOCUMENT_EXTENSIONS}
                    checkMimeType
                  />
                  <TextField label="Vehicle ID (Auto Generated)" value={previewId} disabled />
                </>,
              )}
            </div>
            <div className="min-w-0 sm:col-start-1 sm:row-start-2">{renderSection(OWNER_SECTION)}</div>
            <div className="min-w-0 sm:col-start-2 sm:row-start-1">{renderSection(REGISTRATION_SECTION)}</div>
            <div className="min-w-0 sm:col-start-2 sm:row-start-2">{renderSection(TECHNICAL_SECTION)}</div>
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
            setAttachments(documents.attachments);
          }}
        >
          {record ? "Reset Changes" : "Clear Form"}
        </Button>
        <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200" onClick={onClose}>
          Cancel
        </Button>
        <Button size="small" variant="contained" className="!bg-primary" onClick={() => void handleSave()} disabled={saving}>
          {saving ? "Saving..." : record ? "Update Vehicle" : "Save Vehicle"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
