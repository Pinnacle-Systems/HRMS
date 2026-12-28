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
  formatInsurancePeriod,
  formatIstDateTime,
  getInitials,
  type InsuranceRecord,
} from "./insuranceData";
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
              <InfoRow label="Coverage" value={<ItemLabel item={r.item} />} />
              <InfoRow label="Coverage Category" value={r.coverageCategory || "—"} />
              <InfoRow label="Vehicle" value={vehicleLabel(r)} />
              {r.fields?.map((f) => <InfoRow key={f.key} label={f.label} value={fieldText(f)} />)}
              {/* Details from the earlier form, on records that have them. */}
              {r.proposerName && <InfoRow label="Proposer" value={r.proposerName} />}
              {r.policyNo && <InfoRow label="Policy No" value={r.policyNo} />}
              {(r.startDate || r.endDate) && (
                <InfoRow label="Period Of Insurance" value={formatInsurancePeriod(r.startDate, r.endDate)} />
              )}
              {r.claimNo && <InfoRow label="Claim No" value={r.claimNo} />}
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
    </Dialog>
  );
}
