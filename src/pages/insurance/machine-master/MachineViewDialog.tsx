import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

import { InfoRow, SectionTitle } from "../InsuranceShared";
import { ALL_SECTIONS, displayValue, type MachineRecord } from "./machineData";
import MachineAttachments from "./MachineAttachments";

interface Props {
  record: MachineRecord | null;
  onClose: () => void;
  onEdit: (record: MachineRecord) => void;
}

export default function MachineViewDialog({ record, onClose, onEdit }: Props) {
  return (
    <Dialog open={Boolean(record)} onClose={onClose} maxWidth="md" fullWidth scroll="paper">
      <DialogTitle className="!py-2 !px-3 !border-b border-gray-200">
        <Box className="flex items-center justify-between">
          <span className="text-[12px] text-gray-800">Machine Details — {record?.machineId}</span>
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
                  {section.fields.map((f) => (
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
