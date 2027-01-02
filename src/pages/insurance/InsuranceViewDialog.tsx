import { useEffect, useState } from "react";
import {
  Avatar,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";

import {
  fieldText,
  formatInsuranceDate,
  formatInsurancePeriod,
  formatIstDateTime,
  getInitials,
  type InsuranceRecord,
} from "./insuranceData";
import { AttachmentPreview } from "./AttachmentField";
import { coverageSubject, type CoverageSubject } from "./insuranceData";
import type { MachineRecord } from "./machine-master/machineData";
import { useMachineList } from "./machine-master/useMachineList";
import { getProperties } from "./property-master/propertyData";
import { loadVehicles } from "./vehicle-master/vehicleData";
import { InfoRow, ItemLabel, NAVY, StatusChip } from "./InsuranceShared";

/** The vehicle's current number, or the one saved with the record if it has since been deleted. */
function vehicleLabel(record: InsuranceRecord) {
  try {
    const current = loadVehicles().find((v) => v.id === record.vehicleMasterId);
    return current?.vehicleNumber ?? (record.vehicleNumber || "—");
  } catch {
    return record.vehicleNumber || "—";
  }
}

/** The coverage's own row; for other coverages, whatever was saved. */
const shows = (record: InsuranceRecord, kind: CoverageSubject, id?: string) => {
  const subject = coverageSubject(record.item);
  return subject ? subject === kind : Boolean(id);
};

/** The property's current name, or the one saved with the record if it has since been deleted. */
function propertyLabel(record: InsuranceRecord) {
  if (!record.propertyMasterId) return "—";
  try {
    const current = getProperties().find((p) => p.propertyId === record.propertyMasterId);
    return current?.propertyName ?? (record.propertyName || "—");
  } catch {
    return record.propertyName || "—";
  }
}

/** The machine's current number, or the one saved with the record if it has since been deleted. */
function machineLabel(record: InsuranceRecord, machines: MachineRecord[]) {
  if (!record.machineMasterId) return "—";
  const current = machines.find((m) => m.machineId === record.machineMasterId);
  return current?.machineCode ?? (record.machineNumber || "—");
}

interface Props {
  record: InsuranceRecord | null;
  onClose: () => void;
  onEdit: (record: InsuranceRecord) => void;
}

/**
 * View Insurance Details dialog — styled consistently with QrDialog / PhotoDialog
 * in the Visitor Management module.
 */
export default function InsuranceViewDialog({ record, onClose, onEdit }: Props) {
  // Keep the last record during close transition so content doesn't blank mid-fade.
  const [shown, setShown] = useState<InsuranceRecord | null>(record);
  useEffect(() => {
    if (record) setShown(record);
  }, [record]);
  const r = record ?? shown;
  const { rows: machines } = useMachineList(Boolean(record?.machineMasterId));
  const [previewing, setPreviewing] = useState(false);

  return (
    <Dialog
      open={Boolean(record)}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      slotProps={{ backdrop: { sx: { backgroundColor: "rgba(15, 23, 42, 0.55)" } } }}
    >
      <DialogTitle className="!px-4 !py-3 !border-b !border-gray-200">
        <Box className="flex items-center gap-2">
          <span
            className="flex items-center justify-center shrink-0 rounded-lg"
            style={{ width: 36, height: 36, background: NAVY }}
          >
            <ShieldOutlinedIcon sx={{ fontSize: 20, color: "#fff" }} />
          </span>
          <div className="flex-1 min-w-0">
            <div className="text-[14px] font-bold leading-tight" style={{ color: NAVY }}>
              Insurance Details
            </div>
            <div className="text-[11px] text-gray-500 truncate">
              {r?.coverageCategory || "No coverage category"}
            </div>
          </div>
          <IconButton size="small" aria-label="close" onClick={onClose}>
            <CloseIcon fontSize="small" className="text-gray-500 !w-4" />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent className="!px-4 !pt-5 !pb-3">
        {r && (
          <div className="flex flex-col items-center">
            <Avatar
              sx={{
                width: 48,
                height: 48,
                fontSize: 16,
                fontWeight: 700,
                bgcolor: "var(--color-primary-100)",
                color: "var(--color-primary)",
              }}
            >
              {getInitials(r.item)}
            </Avatar>

            <div
              className="mt-2.5 text-[14px] font-bold uppercase text-center break-words max-w-full"
              style={{ color: NAVY }}
            >
              {r.item}
            </div>
            <div className="mt-1">
              <StatusChip status={r.status} />
            </div>

            <div className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 flex flex-col gap-2">
              {r.docId && <InfoRow label="Doc ID" value={r.docId} />}
              {r.docDate && <InfoRow label="Doc Date" value={formatInsuranceDate(r.docDate)} />}
              <InfoRow label="Coverage" value={<ItemLabel item={r.item} />} />
              <InfoRow label="Coverage Category" value={r.coverageCategory || "—"} />
              {shows(r, "vehicle", r.vehicleMasterId) && <InfoRow label="Vehicle" value={vehicleLabel(r)} />}
              {shows(r, "machine", r.machineMasterId) && <InfoRow label="Machine" value={machineLabel(r, machines)} />}
              {shows(r, "property", r.propertyMasterId) && <InfoRow label="Property" value={propertyLabel(r)} />}
              {r.fields?.map((f) => <InfoRow key={f.key} label={f.label} value={fieldText(f)} />)}
              {/* Details from the earlier form, on records that have them. */}
              {r.proposerName && <InfoRow label="Proposer" value={r.proposerName} />}
              {r.insuranceCompany && <InfoRow label="Insurance Company Name" value={r.insuranceCompany} />}
              {r.policyNo && <InfoRow label="Insurance Policy Number" value={r.policyNo} />}
              {r.insuranceType && <InfoRow label="Insurance Type" value={r.insuranceType} />}
              {r.idv != null && <InfoRow label="IDV" value={r.idv} />}
              {r.premium != null && <InfoRow label="Premium Amount" value={r.premium} />}
              {r.previousInsurer && (
                <InfoRow label="Previous Insurance Company" value={r.previousInsurer} />
              )}
              {r.previousPolicyNumber && (
                <InfoRow label="Previous Policy Number" value={r.previousPolicyNumber} />
              )}
              {r.renewalFrequency && <InfoRow label="Renewal Frequency" value={r.renewalFrequency} />}
              {r.renewalValue != null && <InfoRow label="Renewal Value" value={r.renewalValue} />}
              {(r.startDate || r.endDate) && (
                <InfoRow label="Period Of Insurance" value={formatInsurancePeriod(r.startDate, r.endDate)} />
              )}
              {r.reminderStartDays != null && (
                <InfoRow label="Reminder Start Days" value={r.reminderStartDays} />
              )}
              {r.claimNo && <InfoRow label="Claim No" value={r.claimNo} />}
              {r.remarks && (
                <InfoRow label="Remarks" value={<span className="whitespace-pre-wrap">{r.remarks}</span>} />
              )}
              {r.attachment && (
                <InfoRow
                  label="Attachment"
                  value={
                    <button type="button" className="text-blue-600 underline break-all" onClick={() => setPreviewing(true)}>
                      {r.attachment.name}
                    </button>
                  }
                />
              )}
            </div>

            <div className="mt-2.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 flex flex-col gap-1.5">
              <InfoRow label="Created On" value={formatIstDateTime(r.createdAt)} />
              <InfoRow label="Last Updated" value={formatIstDateTime(r.updatedAt)} />
            </div>
          </div>
        )}
      </DialogContent>

      <DialogActions className="!px-4 !pb-4 !pt-1 !gap-2">
        <Button
          variant="outlined"
          onClick={onClose}
          className="!flex-1 !normal-case !font-semibold !text-[12px] !rounded-lg !py-1.5"
          sx={{
            color: NAVY,
            borderColor: "#cbd5e1",
            "&:hover": { borderColor: NAVY, bgcolor: "#f8fafc" },
          }}
        >
          Close
        </Button>
        <Button
          variant="contained"
          disableElevation
          startIcon={<EditOutlinedIcon fontSize="small" />}
          onClick={() => r && onEdit(r)}
          className="!flex-1 !normal-case !font-semibold !text-[12px] !rounded-lg !py-1.5 !m-0 !bg-primary"
        >
          Edit
        </Button>
      </DialogActions>
      {previewing && r?.attachment && (
        <AttachmentPreview attachment={r.attachment} onClose={() => setPreviewing(false)} />
      )}
    </Dialog>
  );
}
