import { useState, type FormEvent } from "react";
import { useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { Button, TextField } from "@mui/material";
import { useUI } from "../../context/Snackbar";
import {
  subscriptionBillingService,
  type BillingProfile,
} from "../../services/modules/subscriptionBilling";
import { errorMessage, readProfile, validateProfile } from "./billingLogic";
import { Loaded, Panel } from "./parts";

const FIELDS: {
  key: keyof BillingProfile;
  label: string;
  hint?: string;
  wide?: boolean;
  type?: string;
}[] = [
  { key: "legalName", label: "Legal name", wide: true },
  { key: "gstin", label: "GSTIN", hint: "Leave empty if not GST registered" },
  { key: "stateCode", label: "State code", hint: "As on your GST registration" },
  { key: "billingEmail", label: "Billing email", type: "email" },
  { key: "mobile", label: "Mobile" },
  { key: "address", label: "Billing address", wide: true },
];

function ProfileForm({ saved }: { saved: BillingProfile }) {
  const queryClient = useQueryClient();
  const { showSnackbar } = useUI();
  const [profile, setProfile] = useState(saved);
  const [errors, setErrors] = useState<Partial<Record<keyof BillingProfile, string>>>({});
  const [saving, setSaving] = useState(false);
  const changed = FIELDS.some(({ key }) => profile[key] !== saved[key]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateProfile(profile);
    setErrors(found);
    if (Object.keys(found).length) return;

    const next = { ...profile, gstin: profile.gstin.trim().toUpperCase() };
    setSaving(true);
    try {
      await subscriptionBillingService.saveBillingProfile(next);
      setProfile(next);
      queryClient.setQueryData(["billing", "profile"], next);
      showSnackbar("Billing details saved.", "success");
    } catch (error) {
      showSnackbar(errorMessage(error, "Unable to save billing details."), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form noValidate onSubmit={(event) => void save(event)}>
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map(({ key, label, hint, wide, type }) => (
          <TextField
            key={key}
            type={type}
            label={label}
            required={key === "legalName"}
            multiline={key === "address"}
            minRows={key === "address" ? 2 : undefined}
            value={profile[key]}
            error={Boolean(errors[key])}
            helperText={errors[key] ?? hint}
            className={wide ? "sm:col-span-2" : undefined}
            onChange={(event) => setProfile({ ...profile, [key]: event.target.value })}
          />
        ))}
      </div>
      <Button
        type="submit"
        variant="contained"
        className="!mt-3 !bg-primary"
        disabled={saving || !changed}
      >
        {saving ? "Saving…" : "Save details"}
      </Button>
    </form>
  );
}

export default function BillingDetailsSection({ query }: { query: UseQueryResult<unknown> }) {
  // 404 means nothing has been saved yet, so show an empty form.
  const missing = (query.error as { status?: number } | null)?.status === 404;
  const saved = readProfile(query.data);

  return (
    <Panel title="Billing details" subtitle="Printed on your invoices and tax documents.">
      {missing ? (
        <ProfileForm saved={saved} />
      ) : (
        <Loaded query={query}>
          <ProfileForm saved={saved} />
        </Loaded>
      )}
    </Panel>
  );
}
