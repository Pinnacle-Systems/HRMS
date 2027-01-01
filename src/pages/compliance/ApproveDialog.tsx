import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { TextField } from "@mui/material";

import type { ApprovalPayload } from "../../services/api/compliance.types";
import { useToast } from "./Toast";
import { DateField, FormDialog, errorText } from "./UI";

/** Every approval asks for the date it takes effect; nothing is approved silently. */
export default function ApproveDialog({
  title,
  summary,
  approve,
  onClose,
}: {
  title: string;
  summary: React.ReactNode;
  approve: (payload: ApprovalPayload) => Promise<unknown>;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [note, setNote] = useState("");

  const mutation = useMutation({
    mutationFn: () => approve({ effectiveFrom, note: note.trim() || undefined }),
    onSuccess: () => {
      notify("Approved", "success");
      qc.invalidateQueries({ queryKey: ["compliance"] });
      onClose();
    },
    onError: (e) => notify(errorText(e), "error"),
  });

  return (
    <FormDialog
      title={title}
      onClose={onClose}
      onSubmit={() => mutation.mutate()}
      submitLabel="Approve"
      submitColor="success"
      disabled={!effectiveFrom || mutation.isPending}
    >
      <div className="text-[12px] text-gray-700">{summary}</div>
      <DateField label="Effective from" value={effectiveFrom} onChange={setEffectiveFrom} required />
      <TextField label="Note" fullWidth value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}
