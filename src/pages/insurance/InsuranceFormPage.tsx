import { useParams } from "react-router-dom";
import InsuranceListPage from "./InsuranceListPage";

/**
 * Route wrapper for `/insurance/add` and `/insurance/edit/:id`.
 * Renders the Insurance List page dimmed behind the centered InsuranceFormDialog
 * so both direct URL navigation and clicking "Add Insurance" share the exact same modal UI.
 */
export default function InsuranceFormPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <InsuranceListPage
      initialMode={id ? "edit" : "add"}
      initialRecordId={id}
    />
  );
}
