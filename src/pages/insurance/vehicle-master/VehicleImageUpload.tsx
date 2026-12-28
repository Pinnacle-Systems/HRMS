import { useEffect, useRef, useState } from "react";
import { Box, IconButton, Tooltip } from "@mui/material";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";

import { vehicleImageSrc } from "./vehicleApi";

const ACCEPTED_TYPES = ["image/png", "image/jpeg"];
const MAX_BYTES = 5 * 1024 * 1024;
const FORMATS = "PNG, JPG, JPEG (Max 5MB)";

/** Why a file cannot be used, or "" if it can. */
function fileProblem(file: File): string {
  if (!ACCEPTED_TYPES.includes(file.type) || !/\.(png|jpe?g)$/i.test(file.name)) {
    return "Only PNG, JPG and JPEG images can be uploaded.";
  }
  if (file.size > MAX_BYTES) return "The image is larger than 5MB. Please choose a smaller one.";
  return "";
}

interface Props {
  /** A newly picked file, not yet uploaded. */
  file: File | null;
  /** The image the vehicle already has, if any. */
  savedUrl: string;
  onSelect: (file: File) => void;
  onRemove: () => void;
}

export default function VehicleImageUpload({ file, savedUrl, onSelect, onRemove }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState("");
  const [preview, setPreview] = useState("");

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const src = file ? preview : vehicleImageSrc(savedUrl);
  const browse = () => inputRef.current?.click();

  const title = file ? file.name : "Upload Vehicle Image";

  // One grid cell, no taller than a text field, so the fields beside it keep their size.
  return (
    <Box sx={{ minWidth: 0 }}>
      <div
        className={`flex h-[38px] items-center gap-1 rounded-md border border-dashed pl-1 pr-0.5 ${
          problem ? "border-red-500" : "border-gray-300"
        }`}
      >
        {src ? (
          <img src={src} alt="Vehicle" className="h-7 w-7 shrink-0 rounded border border-gray-200 object-cover" />
        ) : (
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-gray-100 text-gray-500">
            <AddPhotoAlternateOutlinedIcon sx={{ fontSize: 16 }} />
          </div>
        )}
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-[11px] font-medium text-gray-800" title={title}>
            {title}
          </div>
          <div className="text-[9px] tracking-tight text-gray-500" title={FORMATS}>
            {FORMATS}
          </div>
        </div>
        <div className="flex shrink-0 items-center">
          <Tooltip title={src ? "Change Image" : "Choose Image"}>
            <IconButton size="small" aria-label={src ? "Change Image" : "Choose Image"} onClick={browse} className="!p-0.5 !text-gray-700">
              {src ? <EditOutlinedIcon sx={{ fontSize: 16 }} /> : <FileUploadOutlinedIcon sx={{ fontSize: 18 }} />}
            </IconButton>
          </Tooltip>
          {src && (
            <Tooltip title="Remove">
              <IconButton
                size="small"
                aria-label="Remove"
                className="!p-0.5 !text-red-600"
                onClick={() => {
                  setProblem("");
                  onRemove();
                }}
              >
                <DeleteOutlineOutlinedIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".png,.jpg,.jpeg,image/png,image/jpeg"
          aria-label="Upload Vehicle Image"
          className="hidden"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            // Cleared so that picking the same file again is still noticed.
            e.target.value = "";
            if (!picked) return;
            const found = fileProblem(picked);
            setProblem(found);
            if (!found) onSelect(picked);
          }}
        />
      </div>
      {problem && (
        <div role="alert" className="mt-1 text-[10px] text-red-600">
          {problem}
        </div>
      )}
    </Box>
  );
}
