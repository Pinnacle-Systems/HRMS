import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

import { InfoRow, SectionTitle } from "../InsuranceShared";
import MachineAttachments from "../machine-master/MachineAttachments";
import { ALL_SECTIONS, appliesTo, displayValue, type PropertyRecord } from "./propertyData";

interface Props {
  record: PropertyRecord | null;
  onClose: () => void;
  onEdit: (record: PropertyRecord) => void;
}

export default function PropertyViewDialog({ record, onClose, onEdit }: Props) {
  return (
    <Dialog open={Boolean(record)} onClose={onClose} maxWidth="md" fullWidth scroll="paper">
      <DialogTitle className="!py-2 !px-3 !border-b border-gray-200">
        <Box className="flex items-center justify-between">
          <span className="text-[12px] text-gray-800">Property Details — {record?.propertyId}</span>
          <IconButton size="small" aria-label="close" onClick={onClose}>
            <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent className="!px-3 !py-4">
        {record && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 items-start">
            {ALL_SECTIONS.map((section) => (
              <div key={section.title} className="min-w-0">
                <SectionTitle>{section.title}</SectionTitle>
                <div className="mt-2 flex flex-col gap-1.5">
                  {section.fields
                    .filter((f) => appliesTo(f, record.ownershipType))
                    .map((f) => (
                      <InfoRow key={f.key} label={f.label} value={displayValue(record, f)} />
                    ))}
                </div>
              </div>
            ))}
            <div className="min-w-0 sm:col-span-2">
              <SectionTitle>Supporting Documents</SectionTitle>
              <div className="mt-2">
                <MachineAttachments value={record.attachments} />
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
