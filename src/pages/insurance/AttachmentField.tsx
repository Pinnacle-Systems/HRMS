import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Dialog, DialogContent, DialogTitle, IconButton, Paper, Tooltip } from "@mui/material";
import CameraAltOutlinedIcon from "@mui/icons-material/CameraAltOutlined";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";

import { openSecurePage, RESUME_COVERAGE_KEY } from "../../utils/httpsHandoff";
import { readAttachment } from "./attachmentStore";
import { newInsuranceKey, type InsuranceAttachment } from "./insuranceData";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};
const ACCEPT = Object.keys(TYPES)
  .map((extension) => `.${extension}`)
  .join(",");

const CAMERA_ERRORS: Record<string, string> = {
  NotAllowedError:
    "Camera permission denied. Click the icon left of the address bar, set Camera to Allow, then try again. You can also upload a file.",
  NotFoundError: "No camera was found on this device. Upload a file instead.",
  NotReadableError: "The camera is already in use by another app. Close it and try again.",
};

/** An address for showing the file: a new one is still in the form, a saved one is in storage. */
function useAttachmentUrl(attachment: InsuranceAttachment | null) {
  const [loaded, setLoaded] = useState({ id: "", url: "", error: "" });

  useEffect(() => {
    if (!attachment) return;
    const { id, type, file } = attachment;
    let url = "";
    let cancelled = false;
    Promise.resolve(file ?? readAttachment(id)).then(
      (blob) => {
        if (cancelled) return;
        if (!blob) return setLoaded({ id, url: "", error: "This file is not available in this browser." });
        url = URL.createObjectURL(new Blob([blob], { type }));
        setLoaded({ id, url, error: "" });
      },
      () => !cancelled && setLoaded({ id, url: "", error: "Could not open the file." }),
    );
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [attachment]);

  // What was loaded for a replaced file is not shown for its successor.
  return attachment && loaded.id === attachment.id ? loaded : { url: "", error: "" };
}

/** The document in a popup over whatever opened it. Mounted only while shown. */
export function AttachmentPreview({
  attachment,
  onClose,
}: {
  attachment: InsuranceAttachment;
  onClose: () => void;
}) {
  const { url, error } = useAttachmentUrl(attachment);

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle className="!py-2 !px-3 !border-b border-gray-200">
        <Box className="flex items-center justify-between gap-2">
          <span className="text-[12px] text-gray-800 truncate">{attachment.name}</span>
          <span className="flex items-center gap-2 shrink-0">
            {url && (
              <a href={url} download={attachment.name} className="text-[11px] text-blue-600">
                Download
              </a>
            )}
            <IconButton size="small" aria-label="close preview" onClick={onClose}>
              <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
            </IconButton>
          </span>
        </Box>
      </DialogTitle>
      <DialogContent className="!p-2 bg-gray-100">
        <div className="flex h-[70vh] items-center justify-center text-[12px] text-gray-600">
          {error ||
            (!url ? (
              "Loading..."
            ) : attachment.type === "application/pdf" ? (
              <iframe src={url} title={attachment.name} className="h-full w-full border-0 bg-white" />
            ) : (
              <img src={url} alt={attachment.name} className="max-h-full max-w-full object-contain" />
            ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface Props {
  value: InsuranceAttachment | null;
  onChange: (value: InsuranceAttachment | null) => void;
  /** The record being edited, so its popup can be reopened on the https page. */
  recordId?: string;
}

/**
 * Takes a photo with the camera or uploads a file, laid out like the Visitor Photograph card of
 * the New Visitor popup.
 */
export default function AttachmentField({ value, onChange, recordId }: Props) {
  const [error, setError] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const [streaming, setStreaming] = useState(false);
  // Documents are usually photographed with the rear camera.
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // Bumped on every start/stop, so a stream that arrives late is released instead of shown.
  const requestRef = useRef(0);
  const { url } = useAttachmentUrl(value);
  const isImage = Boolean(value?.type.startsWith("image/"));

  const cameraSupported = window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia);
  // Same host, port, path and query as the current page, over https.
  const httpsUrl = window.location.href.replace(/^http:/, "https:");

  const stopCamera = useCallback(() => {
    requestRef.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setStreaming(false);
  }, []);

  // Always release the camera when the popup closes.
  useEffect(() => stopCamera, [stopCamera]);

  const startCamera = async (facing = facingMode) => {
    stopCamera();
    setError("");
    const request = requestRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1600 } },
        audio: false,
      });
      if (request !== requestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      setStreaming(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play()?.catch(() => undefined);
      }
    } catch (err) {
      if (request !== requestRef.current) return;
      stopCamera();
      const name = (err as { name?: string })?.name ?? "";
      setError(
        CAMERA_ERRORS[name] ??
          `Could not start the camera${name ? ` (${name})` : ""}. Try again or upload a file.`,
      );
    }
  };

  const switchCamera = () => {
    const next = facingMode === "user" ? "environment" : "user";
    setFacingMode(next);
    void startCamera(next);
  };

  const pick = (file: File) => {
    const type = TYPES[file.name.split(".").pop()?.toLowerCase() ?? ""];
    if (!type) return setError("Only PDF, JPG, JPEG and PNG files are allowed");
    if (file.size === 0) return setError("The file is empty");
    if (file.size > MAX_BYTES) return setError("The file must be 5 MB or smaller");
    setError("");
    stopCamera();
    onChange({ id: newInsuranceKey(), name: file.name, type, size: file.size, file });
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return setError("Could not capture the photo");
    context.drawImage(video, 0, 0);
    const request = requestRef.current;
    canvas.toBlob(
      (blob) => {
        // The camera may have been stopped while the photo was being encoded.
        if (request !== requestRef.current) return;
        if (!blob) return setError("Could not capture the photo");
        pick(new File([blob], `capture-${Date.now()}.jpg`, { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.9,
    );
  };

  const remove = () => {
    setError("");
    onChange(null);
  };

  return (
    <Paper variant="outlined" className="!rounded-md p-2 flex min-w-0 flex-col gap-1.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[12px] font-bold text-gray-800">Attachment</div>
          <div className="text-[11px] text-gray-500">Capture or upload the coverage document.</div>
        </div>
        <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase bg-gray-100 text-gray-600">
          Optional
        </span>
      </div>

      <div
        className="relative w-full rounded-md border border-gray-200 bg-gray-50 overflow-hidden flex items-center justify-center"
        style={streaming ? { aspectRatio: "4 / 3" } : undefined}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
          style={{ display: streaming ? "block" : "none" }}
        />
        {!streaming && value && isImage && url && (
          <img src={url} alt="Attachment preview" className="h-28 w-full object-contain" />
        )}
        {!streaming && value && !isImage && (
          <div className="flex w-full min-w-0 items-center justify-center gap-1 px-2 py-2 text-gray-500 text-[11px]">
            <DescriptionOutlinedIcon fontSize="small" className="shrink-0" />
            <span className="min-w-0 break-all">{value.name}</span>
          </div>
        )}
        {!streaming && !value && (
          <div className="flex items-center gap-1 py-2 text-gray-400 text-[11px]">
            <CameraAltOutlinedIcon />
            Camera not started
          </div>
        )}
      </div>

      {!streaming && value && isImage && (
        <div className="truncate text-center text-[10px] text-gray-500" title={value.name}>
          {value.name}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-1">
        {streaming ? (
          <>
            <Button size="small" variant="contained" className="!bg-primary !text-[11px]" onClick={capture}>
              Capture
            </Button>
            <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200 !text-[11px]" onClick={switchCamera}>
              Switch Camera
            </Button>
            <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200 !text-[11px]" onClick={stopCamera}>
              Stop Camera
            </Button>
          </>
        ) : (
          <>
            <Button
              size="small"
              variant="contained"
              startIcon={<CameraAltOutlinedIcon fontSize="small" />}
              className="!bg-primary !text-[11px]"
              onClick={() => void startCamera()}
              disabled={!cameraSupported}
            >
              {value && isImage ? "Retake" : "Start Camera"}
            </Button>
            {value && (
              <>
                <Tooltip title="View">
                  <IconButton size="small" aria-label="View attachment" onClick={() => setPreviewing(true)}>
                    <VisibilityOutlinedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Remove attachment">
                  <IconButton size="small" aria-label="Remove attachment" onClick={remove}>
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </>
            )}
          </>
        )}
      </div>

      {!cameraSupported && (
        <Alert severity="info" className="!text-[10px] !leading-tight !px-2 !py-0">
          {window.isSecureContext ? (
            "This browser does not support camera access. Use “Upload Image” below."
          ) : (
            <>
              The browser blocks camera access because this page is not on a secure connection (http://).{" "}
              <a
                href={httpsUrl}
                className="font-semibold underline"
                onClick={(e) => {
                  if (!import.meta.env.DEV) return; // the handoff exists only in the dev server
                  e.preventDefault();
                  void openSecurePage(httpsUrl, undefined, { [RESUME_COVERAGE_KEY]: recordId ?? "new" });
                }}
              >
                Open the secure (https) address
              </a>{" "}
              to use the live camera, or use “Upload Image” below.
            </>
          )}
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border border-dashed border-gray-300 rounded-md px-2 py-1">
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-gray-800">
            Upload Image <span className="text-gray-400">(Optional)</span>
          </div>
          <div className="text-[10px] text-gray-500">JPG, JPEG, PNG or PDF, up to 5 MB.</div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT}
          aria-label="Attachment"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            // Cleared so that choosing the same file again is noticed.
            e.target.value = "";
            if (file) pick(file);
          }}
        />
        <Button
          size="small"
          variant="outlined"
          startIcon={<FileUploadOutlinedIcon fontSize="small" />}
          className="!text-gray-800 !border-gray-200 !text-[11px] !whitespace-nowrap"
          onClick={() => fileRef.current?.click()}
        >
          Choose Image
        </Button>
      </div>

      {error && (
        <div role="alert" className="text-[11px] text-red-600">
          {error}
        </div>
      )}
      {previewing && value && <AttachmentPreview attachment={value} onClose={() => setPreviewing(false)} />}
    </Paper>
  );
}
