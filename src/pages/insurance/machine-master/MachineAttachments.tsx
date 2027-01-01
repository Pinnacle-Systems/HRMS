import { useRef, useState } from "react";
import { Box, Dialog, DialogContent, DialogTitle, IconButton, Tooltip } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";

import { useUI } from "../../../context/Snackbar";
import { apiService } from "../../../services/api/api.config";
import { AttachmentPreview } from "../AttachmentField";
import { readAttachment } from "../attachmentStore";
import { newInsuranceKey, type InsuranceAttachment } from "../insuranceData";
  
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
const ALL_EXTENSIONS = Object.keys(TYPES);

const extensionOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";
const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
/** The browser can show these itself; Word documents can only be downloaded. */
/** A file listed by the server comes without a type, so it is read from the name. */
const typeOf = (a: InsuranceAttachment) => a.type || (TYPES[extensionOf(a.name)] ?? "");
const canPreview = (a: InsuranceAttachment) => typeOf(a) === "application/pdf" || typeOf(a).startsWith("image/");

interface Props {
  value: InsuranceAttachment[];
  /** Left out where the files are read-only. */
  onChange?: (value: InsuranceAttachment[]) => void;
  /** Also rejects a file whose MIME type does not belong to its extension. */
  checkMimeType?: boolean;
  /** The file types that may be picked, where fewer than all are allowed. */
  extensions?: string[];
}

export default function MachineAttachments({ value, onChange, checkMimeType, extensions = ALL_EXTENSIONS }: Props) {
  const accept = extensions.map((extension) => `.${extension}`).join(",");
  const allowed = extensions.map((extension) => extension.toUpperCase());
  const formats = `${allowed.join(", ")} · 5MB`;
  const { showSnackbar } = useUI();
  const inputRef = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [previewing, setPreviewing] = useState<InsuranceAttachment | null>(null);
  const [listOpen, setListOpen] = useState(false);

  const pick = (files: File[]) => {
    const rejected: string[] = [];
    const added: InsuranceAttachment[] = [];
    files.forEach((file) => {
      const extension = extensionOf(file.name);
      const type = extensions.includes(extension) ? TYPES[extension] : undefined;
      if (!type) {
        rejected.push(`${file.name}: only ${allowed.slice(0, -1).join(", ")} and ${allowed.at(-1)} files are allowed`);
      }
      // A browser that does not know the type, as for Word files on some computers, leaves it blank.
      else if (checkMimeType && file.type && file.type !== "application/octet-stream" && file.type !== type) {
        rejected.push(`${file.name}: the file's type does not match its extension`);
      }
      else if (file.size === 0) rejected.push(`${file.name}: the file is empty`);
      else if (file.size > MAX_BYTES) rejected.push(`${file.name}: the file must be 5 MB or smaller`);
      else added.push({ id: newInsuranceKey(), name: file.name, type, size: file.size, file });
    });
    setErrors(rejected);
    if (added.length) onChange?.([...value, ...added]);
  };

  /** A new file is still in the form; a saved one is on the server, or in this browser. */
  const contentOf = (a: InsuranceAttachment): Promise<Blob | undefined> =>
    a.file
      ? Promise.resolve(a.file)
      : a.url
        ? apiService.get<Blob>(a.url, { responseType: "blob" })
        : readAttachment(a.id);

  const view = async (attachment: InsuranceAttachment) => {
    if (!attachment.url) return setPreviewing(attachment);
    try {
      const blob = (await contentOf(attachment))!;
      const type = typeOf(attachment);
      setPreviewing({ ...attachment, type, file: new File([blob], attachment.name, { type }) });
    } catch {
      showSnackbar("Could not open the file.", "error");
    }
  };

  const download = async (attachment: InsuranceAttachment) => {
    try {
      const blob = await contentOf(attachment);
      if (!blob) return showSnackbar("This file is not available in this browser.", "error");
      const url = URL.createObjectURL(new Blob([blob], { type: typeOf(attachment) }));
      const link = document.createElement("a");
      link.href = url;
      link.download = attachment.name;
      link.click();
      // Released later, as some browsers read the address after the click returns.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      showSnackbar("Could not open the file.", "error");
    }
  };

  const files = (
    <>
      {value.map((a) => (
        <div key={a.id} className="flex items-center gap-2 rounded-md border border-gray-200 px-2 py-1">
          <DescriptionOutlinedIcon fontSize="small" className="shrink-0 text-gray-500" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[11px] text-gray-800" title={a.name}>{a.name}</div>
            <div className="text-[10px] uppercase text-gray-500">
              {extensionOf(a.name)}
              {a.size > 0 && ` · ${fileSize(a.size)}`}
            </div>
          </div>
          {canPreview(a) ? (
            <Tooltip title="View">
              <IconButton size="small" aria-label={`View ${a.name}`} onClick={() => void view(a)}>
                <VisibilityOutlinedIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          ) : (
            <Tooltip title="Download">
              <IconButton size="small" aria-label={`Download ${a.name}`} onClick={() => void download(a)}>
                <DownloadOutlinedIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          )}
          {onChange && (
            <Tooltip title="Remove">
              <IconButton
                size="small"
                aria-label={`Remove ${a.name}`}
                onClick={() => onChange(value.filter((x) => x.id !== a.id))}
                className="!text-red-600"
              >
                <DeleteOutlineIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          )}
        </div>
      ))}
    </>
  );
  const preview = previewing && <AttachmentPreview attachment={previewing} onClose={() => setPreviewing(null)} />;

  if (!onChange) {
    return (
      <div className="flex min-w-0 flex-col gap-1.5">
        {value.length === 0 && <div className="text-[12px] text-gray-500">No documents attached.</div>}
        {files}
        {preview}
      </div>
    );
  }

  const chosen = value.length === 1 ? value[0].name : `${value.length} files selected`;

  // One grid cell, no taller than a text field, like Upload Vehicle Image on the vehicle form.
  return (
    <div className="min-w-0">
      <div
        className={`flex h-[38px] items-center gap-0.5 rounded-md border border-dashed pl-1.5 pr-0.5 ${
          errors.length ? "border-red-500" : "border-gray-300"
        }`}
      >
        <div className="min-w-0 flex-1 leading-tight">
          {value.length === 0 ? (
            <div className="truncate text-[10px] font-medium text-gray-800">
              Supporting Documents <span className="text-gray-400">(Optional)</span>
            </div>
          ) : (
            <button
              type="button"
              className="block w-full cursor-pointer truncate text-left text-[11px] font-medium text-blue-600 underline"
              title="View or remove the selected files"
              onClick={() => setListOpen(true)}
            >
              {chosen}
            </button>
          )}
          <div className="truncate text-[8px] tracking-tight text-gray-500" title={formats}>
            {formats}
          </div>
        </div>
        <Tooltip title="Choose Files">
          <IconButton
            size="small"
            aria-label="Choose Files"
            onClick={() => inputRef.current?.click()}
            className="!p-0.5 !text-gray-700 shrink-0"
          >
            <FileUploadOutlinedIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={accept}
          aria-label="Supporting Documents"
          hidden
          onChange={(e) => {
            const picked = Array.from(e.target.files ?? []);
            // Cleared so that choosing the same file again is noticed.
            e.target.value = "";
            pick(picked);
          }}
        />
      </div>

      {errors.map((error) => (
        <div key={error} role="alert" className="mt-1 break-all text-[10px] text-red-600">
          {error}
        </div>
      ))}

      <Dialog open={listOpen && value.length > 0} onClose={() => setListOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle className="!py-2 !px-3 !border-b border-gray-200">
          <Box className="flex items-center justify-between">
            <span className="text-[12px] text-gray-800">Supporting Documents</span>
            <IconButton size="small" aria-label="close documents" onClick={() => setListOpen(false)}>
              <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent className="!px-3 !py-3">
          <div className="flex flex-col gap-1.5">{files}</div>
        </DialogContent>
      </Dialog>
      {preview}
    </div>
  );
}
