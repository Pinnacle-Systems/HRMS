import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

import { InfoRow, SectionTitle } from "../InsuranceShared";
import MachineAttachments from "../machine-master/MachineAttachments";
import { loadVehicleDocuments } from "./vehicleAttachments";
import { vehicleImageSrc } from "./vehicleApi";
import { ALL_SECTIONS, formatDate, type VehicleRecord } from "./vehicleData";

interface Props {
  record: VehicleRecord | null;
  onClose: () => void;
  onEdit: (record: VehicleRecord) => void;
}

export default function VehicleViewDialog({ record, onClose, onEdit }: Props) {
  return (
    <Dialog open={Boolean(record)} onClose={onClose} maxWidth="md" fullWidth scroll="paper">
      <DialogTitle className="!py-2 !px-3 !border-b border-gray-200">
        <Box className="flex items-center justify-between">
          <span className="text-[12px] text-gray-800">Vehicle Details — {record?.vehicleId}</span>
          <IconButton size="small" aria-label="close" onClick={onClose}>
            <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent className="!px-3 !py-4">
        {record && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 items-start">
            {record.vehicleImageUrl && (
              <img
                src={vehicleImageSrc(record.vehicleImageUrl)}
                alt="Vehicle"
                className="sm:col-span-2 h-32 w-48 rounded border border-gray-200 object-cover"
              />
            )}
            {ALL_SECTIONS.map((section) => (
              <div key={section.title}>
                <SectionTitle>{section.title}</SectionTitle>
                <div className="mt-2 flex flex-col gap-1.5">
                  {section.fields.map((f) => (
                    <InfoRow
                      key={f.key}
                      label={f.label}
                      value={f.type === "date" ? formatDate(record[f.key]) : record[f.key] || "—"}
                    />
                  ))}
                </div>
              </div>
            ))}
            <div>
              <SectionTitle>Supporting Documents</SectionTitle>
              <div className="mt-2">
                <MachineAttachments value={loadVehicleDocuments(record.id).attachments} />
              </div>
            </div>
          </div>
        )}
      </DialogContent>
      <DialogActions className="!border-t !border-gray-200 !px-3">
        <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200" onClick={onClose}>
          Close
        </Button>
        <Button size="small" variant="contained" className="!bg-primary" onClick={() => record && onEdit(record)}>
          Edit
        </Button>
      </DialogActions>
    </Dialog>
  );
}
