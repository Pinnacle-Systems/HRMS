
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { CircularProgress } from "@mui/material";

import {
  escapeHtml,
  formatIstDate,
  formatIstTime,
  type VisitorRecord,
} from "./visitorData";

/** Generates a QR code data URL in the browser (no network involved). */
export function useQrDataUrl(text: string, width = 320) {
  const [url, setUrl] = useState<string>("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setUrl("");
    setFailed(false);
    if (!text) return;
    QRCode.toDataURL(text, { width, margin: 2, errorCorrectionLevel: "M" })
      .then((u) => !cancelled && setUrl(u))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [text, width]);

  return { url, failed };
}

export function QrImage({
  value,
  size,
  alt,
}: {
  value: string;
  size: number;
  alt?: string;
}) {
  const { url, failed } = useQrDataUrl(value, Math.max(size * 2, 240));
  return (
    <div
      className="flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      {url ? (
        <img
          src={url}
          alt={alt ?? `QR code for ${value}`}
          width={size}
          height={size}
          style={{ width: size, height: size }}
        />
      ) : failed ? (
        <span className="text-[10px] text-red-600 text-center">QR unavailable</span>
      ) : (
        <CircularProgress size={16} />
      )}
    </div>
  );
}

/**
 * Prints the visitor pass through a hidden iframe (no popup, no network).
 * All dynamic values are HTML-escaped.
 */
export function printVisitorPass(record: VisitorRecord, qrDataUrl: string) {
  const rows: Array<[string, string]> = [
    ["Visitor Name", record.name],
    ["Mobile Number", record.mobile],
    ["Company Name", record.company || "—"],
    ["Person to Meet", record.employeeName],
    ["Department", record.department || "—"],
    ["Purpose", record.purpose],
    ["Vehicle", record.hasVehicle ? record.vehicleNumber : "No"],
    ["Extra Members", record.hasExtraMembers ? record.extraMembers : "0"],
    ["Badge No", record.badgeNo || "—"],
    ["Visit Date", formatIstDate(record.checkedInAt)],
    ["Check-In Time", formatIstTime(record.checkedInAt)],
    ["Visitor ID", record.visitorId],
  ];

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8" />
<title>Visitor Pass ${escapeHtml(record.visitorId)}</title>
<style>
  *{box-sizing:border-box} body{font-family:Arial,Helvetica,sans-serif;margin:0;padding:24px;color:#111}
  .pass{width:340px;margin:0 auto;border:1.5px solid #222;border-radius:10px;padding:16px}
  h1{font-size:16px;margin:0 0 2px;text-align:center} .sub{font-size:11px;color:#555;text-align:center;margin-bottom:10px}
  .photo{display:block;margin:0 auto 8px;width:90px;height:90px;object-fit:cover;border-radius:8px;border:1px solid #ccc}
  .qr{display:block;margin:6px auto;width:150px;height:150px}
  .vid{text-align:center;font-weight:bold;font-size:13px;margin-bottom:10px}
  table{width:100%;border-collapse:collapse;font-size:11px} td{padding:3px 0;border-top:1px solid #eee;vertical-align:top}
  td:first-child{color:#555;width:42%} td:last-child{text-align:right;font-weight:600}
  @media print{body{padding:0}}
</style></head><body>
<div class="pass">
  <h1>VISITOR PASS</h1><div class="sub">Please display this pass while inside the premises</div>
  ${record.photo ? `<img class="photo" src="${record.photo}" alt="" />` : ""}
  <img class="qr" src="${qrDataUrl}" alt="QR" />
  <div class="vid">${escapeHtml(record.visitorId)}</div>
  <table>${rows
    .map(
      ([k, v]) =>
        `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`,
    )
    .join("")}</table>
</div></body></html>`;

  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText =
    "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);

  const doc = frame.contentWindow?.document;
  if (!doc || !frame.contentWindow) {
    frame.remove();
    return false;
  }
  doc.open();
  doc.write(html);
  doc.close();

  // Give images (QR / photo are data URLs) a tick to decode.
  setTimeout(() => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } finally {
      setTimeout(() => frame.remove(), 1000);
    }
  }, 250);
  return true;
}
