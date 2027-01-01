import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { IconButton } from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";

import { useAuth } from "../../auth/authContext";
import { useUI } from "../../context/Snackbar";
import { masterService } from "../../services/modules/masters";
import {
  CONFIG_ROWS_KEY, readConfigurations, toConfigurationRequest, type StoredConfiguration,
} from "./coverageConfiguration";
import type { Field } from "./CoverageFieldCells";
import { cellClass, lineClass } from "./coverageConfigStyles";
import CoverageGroupRows, { type Block } from "./CoverageGroupRows";
import { useCoverageOptions } from "./useCoverageOptions";

/** The dropdowns come from the two coverage masters. Each group is saved as one configuration. */
const field = (id: number, label = "", key = "", inputType = ""): Field => ({ id, label, key, inputType });
const block = (id: number): Block => ({ id, coverage: "", categoryId: "", categoryName: "", fields: [field(id)] });

/** Timestamp-based, so it stays unique across saves and reloads. */
const newFieldId = (used: number[]) => Math.max(Date.now(), ...used.map((id) => id + 1));

/** What stops these rows being saved, or "" when they can be. */
function findProblem(blocks: Block[]) {
  const keys = new Set<string>();
  for (const b of blocks) {
    for (const f of b.fields) {
      if (!b.coverage || !b.categoryId || !f.label.trim() || !f.key.trim() || !f.inputType) {
        return "Fill in every column of each row, or delete the row";
      }
      const key = `${b.coverage}\n${f.key.trim().toLowerCase()}`;
      if (keys.has(key)) return `Field Key "${f.key.trim()}" is used twice under ${b.coverage}`;
      keys.add(key);
    }
  }
  return "";
}

/** One group per Coverage and Category pair; groups still missing either are left as they are. */
function groupBlocks(blocks: Block[]) {
  const groups = new Map<string, Block>();
  blocks.forEach((b, index) => {
    const pair = b.coverage && b.categoryId ? `${b.coverage.toLowerCase()}\n${b.categoryId}` : `${index}`;
    const group = groups.get(pair);
    if (group) group.fields.push(...b.fields);
    else groups.set(pair, { ...b, fields: [...b.fields] });
  });
  return [...groups.values()].map((b, index) => ({ ...b, id: index + 1 }));
}

const ensureSuccess = (response: any) => {
  if (response?.success === false) throw new Error(response.message || "The server rejected the request");
  return response;
};

/** Every saved configuration, reading all pages should the server page them. */
async function fetchConfigurations() {
  const read = async (page?: number) => {
    const response: any = ensureSuccess(
      await masterService.getCoverageConfigurations(page === undefined ? undefined : { page }),
    );
    return response?.data ?? response;
  };
  const first = await read();
  const pages = [first];
  for (let page = 1; page < (first?.totalPages ?? 1); page++) pages.push(await read(page));
  return readConfigurations(pages.length > 1 ? pages.flatMap((p) => p.content ?? []) : first);
}

const COLUMNS = [
  ["S.No", "5.3%"],
  ["Coverage", "11.3%"],
  ["Coverage Category", "22.1%"],
  ["Field Label (e.g Vehicle Unit)", "21.3%"],
  ["Field Key (e.g vehicle_unit)", "21.2%"],
  ["Input Type", "12.5%"],
  ["Action", "6.3%"],
];

export default function CoveragePageConfigPage() {
  const { showSnackbar } = useUI();
  const { session } = useAuth();
  const navigate = useNavigate();
  const [groups, setBlocks] = useState<Block[] | null>(null);
  const [stored, setStored] = useState<StoredConfiguration[] | null>(null);
  const [fetchError, setFetchError] = useState("");
  const [saving, setSaving] = useState(false);
  const {
    loading, error: loadError, retry, coverageNames, categoriesFor, categoryName: nameOfCategory, coverageName,
  } = useCoverageOptions();
  const unavailable = loading || Boolean(loadError);

  const reload = useCallback(
    () =>
      fetchConfigurations().then(
        (records) => {
          setFetchError("");
          setStored(records);
          setBlocks(null);
        },
        (err: unknown) => setFetchError((err as Error)?.message || "Could not load the configuration"),
      ),
    [],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  // The records name their coverage by id, so the groups are built once the masters are in.
  if (groups === null && stored && !unavailable) {
    const built: Block[] = stored
      .filter((r) => r.fields.length > 0)
      .map((r, index) => {
        const name =
          coverageName(r.coverageId) ??
          coverageNames.find((c) => categoriesFor(c).some((category) => category.id === r.categoryId)) ??
          "";
        return {
          id: index + 1,
          coverage: coverageNames.find((c) => c.toLowerCase() === name.toLowerCase()) ?? name,
          coverageId: r.coverageId,
          categoryId: r.categoryId,
          categoryName: nameOfCategory(r.categoryId) ?? r.categoryName,
          fields: r.fields,
        };
      });
    setBlocks(built);
    try {
      localStorage.setItem(CONFIG_ROWS_KEY, JSON.stringify(built));
    } catch {
      // Without the copy only the document form's extra fields are missing.
    }
  }
  const blocks = groups ?? [];
  const ready = groups !== null && !fetchError;

  const edit = (change: (prev: Block[]) => Block[]) => setBlocks((prev) => change(prev ?? []));

  const nextFieldId = (all: Block[]) => newFieldId(all.flatMap((b) => b.fields.map((f) => f.id)));

  const addGroup = () =>
    edit((prev) => {
      const id = Math.max(0, ...prev.map((b) => b.id)) + 1;
      return [...prev, { ...block(id), fields: [field(nextFieldId(prev))] }];
    });

  const addField = (blockId: number) =>
    edit((prev) => {
      const added = field(nextFieldId(prev));
      return prev.map((b) => (b.id === blockId ? { ...b, fields: [...b.fields, added] } : b));
    });

  const removeField = (blockId: number, fieldId: number) =>
    edit((prev) =>
      prev
        .map((b) => (b.id === blockId ? { ...b, fields: b.fields.filter((f) => f.id !== fieldId) } : b))
        .filter((b) => b.fields.length > 0),
    );

  const updateField = (blockId: number, fieldId: number, patch: Partial<Field>) =>
    edit((prev) =>
      prev.map((b) =>
        b.id === blockId
          ? { ...b, fields: b.fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f)) }
          : b,
      ),
    );

  // Categories belong to a coverage, so a new coverage clears the category.
  const setCoverage = (blockId: number, coverage: string) =>
    edit((prev) =>
      prev.map((b) => (b.id === blockId ? { ...b, coverage, categoryId: "", categoryName: "" } : b)),
    );

  const setCategory = (blockId: number, categoryId: string) => {
    const categoryName = nameOfCategory(categoryId) ?? "";
    edit((prev) => prev.map((b) => (b.id === blockId ? { ...b, categoryId, categoryName } : b)));
  };

  /** A category can be used by one group only. A group's own choice is never disabled. */
  const isTaken = (current: Block, categoryId: string) =>
    categoryId !== current.categoryId &&
    blocks.some((b) => b.id !== current.id && b.categoryId === categoryId);

  const handleSave = async () => {
    if (saving || unavailable || !ready || !stored) return;
    // A row nobody has touched is left out rather than reported.
    const filled = blocks.filter(
      (b) => b.coverage || b.fields.some((f) => f.label || f.key || f.inputType),
    );
    const problem = findProblem(filled);
    if (problem) return showSnackbar(problem, "error");

    // Saved configurations whose every field has been deleted here.
    const removed = stored.filter(
      (r) => r.fields.length > 0 && !filled.some((b) => b.categoryId === r.categoryId),
    );
    if (filled.length === 0 && removed.length === 0) return showSnackbar("Add a field before saving", "error");
    // The coverage id is the one the chosen category is listed under.
    const coverageIds = new Map<string, string>();
    for (const b of filled) {
      const coverageId =
        categoriesFor(b.coverage).find((c) => c.id === b.categoryId)?.coverageId ??
        // A saved group whose category has left the list keeps its coverage.
        stored.find((r) => r.categoryId === b.categoryId)?.coverageId;
      if (!coverageId) {
        const name = nameOfCategory(b.categoryId) ?? b.categoryName;
        return showSnackbar(
          `"${name}" is not an available category of ${b.coverage}. Choose another or delete its rows.`,
          "error",
        );
      }
      coverageIds.set(b.categoryId, coverageId);
    }

    // Rows saved by the earlier version have small ids; give them lasting ones.
    const used = filled.flatMap((b) => b.fields.map((f) => f.id));
    // Two groups with the same pair are saved, and shown, as one.
    const rows = groupBlocks(filled).map((b) => ({
      ...b,
      fields: b.fields.map((f) => {
        if (f.id >= 1e12) return f;
        const id = newFieldId(used);
        used.push(id);
        return { ...f, id };
      }),
    }));

    setBlocks(rows);
    setSaving(true);
    // There is no delete API, so a removed group is saved with no fields.
    const changes = [
      ...rows.map((b) => ({ ...b, categoryName: nameOfCategory(b.categoryId) ?? b.categoryName })),
      ...removed.map((r) => ({ ...r, fields: [] })),
    ];
    try {
      // One request per coverage category, as each record holds a single one.
      for (const change of changes) {
        const known = stored.find((r) => r.categoryId === change.categoryId);
        const request = toConfigurationRequest(
          { ...change, recordId: known?.recordId, createdAt: known?.createdAt, createdBy: known?.createdBy },
          coverageIds.get(change.categoryId) ?? known!.coverageId,
          session?.user.userId,
        );
        ensureSuccess(
          request.id
            ? await masterService.updateCoverageConfiguration(request.id, request)
            : await masterService.saveCoverageConfiguration(request),
        );
      }
      showSnackbar("Configuration saved successfully!", "success");
      await reload();
    } catch (err) {
      showSnackbar((err as Error).message || "Could not save the configuration", "error");
      // Some groups may have been saved; their ids are needed before saving again.
      await fetchConfigurations().then(setStored, () => {});
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-1.5" style={{ fontFamily: "Inter, Roboto, Arial, sans-serif" }}>
      {/* Same placement as the Vehicle Master header; the negative margin cancels this page's padding.
          Right padding keeps the button clear of the floating menu button. */}
      <div className="-mx-1.5 -mt-1.5 mb-[18px] flex items-center justify-between gap-2 pr-10 md:pr-[68px]">
        <div className="flex items-center gap-2 min-w-0">
          <IconButton
            size="small"
            aria-label="Back to Insurance"
            onClick={() => navigate("/insurance")}
            className="!p-0.5 !text-gray-700 shrink-0"
          >
            <ChevronLeftIcon sx={{ fontSize: 20 }} />
          </IconButton>
          <div>
            <h1 className="text-[13px] leading-6 font-bold text-[var(--text-primary)]">Document Page Config</h1>
            <p className="text-[11.5px] text-gray-500">Define custom fields for each coverage.</p>
          </div>
        </div>
        <button
          type="button"
          className={
            "shrink-0 whitespace-nowrap h-8 px-[19px] rounded bg-primary text-[11px] font-medium text-white " +
            // The resting and hover shadows of MUI's contained button, as on "Add Vehicle".
            "shadow-[0_3px_1px_-2px_rgba(0,0,0,0.2),0_2px_2px_0_rgba(0,0,0,0.14),0_1px_5px_0_rgba(0,0,0,0.12)] " +
            "hover:shadow-[0_2px_4px_-1px_rgba(0,0,0,0.2),0_4px_5px_0_rgba(0,0,0,0.14),0_1px_10px_0_rgba(0,0,0,0.12)] " +
            "transition-shadow disabled:opacity-60"
          }
          onClick={handleSave}
          disabled={saving || unavailable || !ready}
        >
          {saving ? "Saving..." : "Save Configuration"}
        </button>
      </div>

      <div className={`overflow-hidden rounded-md border bg-[var(--bg-primary)] shadow-sm ${lineClass}`}>
        <div className="flex h-[50px] items-center justify-between gap-2 px-4">
          <h2 className="text-[12.5px] font-bold text-[var(--text-primary)]">Form Custom Fields</h2>
          <button
            type="button"
            className="h-[26px] px-3 rounded bg-green-700 text-[11px] font-medium text-white hover:bg-green-800"
            onClick={addGroup}
            disabled={!ready}
          >
            + Add Coverage Group
          </button>
        </div>

        {loadError && (
          <div role="alert" className="flex flex-wrap items-center gap-2 px-4 pb-2 text-[12px] text-red-600">
            Could not load the coverage masters: {loadError}
            <button
              type="button"
              className="underline"
              onClick={retry}
            >
              Retry
            </button>
          </div>
        )}

        {fetchError && (
          <div role="alert" className="flex flex-wrap items-center gap-2 px-4 pb-2 text-[12px] text-red-600">
            Could not load the configuration: {fetchError}
            <button type="button" className="underline" onClick={() => void reload()}>
              Retry
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] table-fixed border-separate border-spacing-0 text-left">
            <thead>
              <tr className="bg-[#f1f5f9] [.dark_&]:bg-[var(--head)]">
                {COLUMNS.map(([title, width]) => (
                  <th
                    key={title}
                    style={{ width }}
                    className="h-9 px-3 text-[13.5px] font-bold text-[var(--text-primary)] whitespace-nowrap"
                  >
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {blocks.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length} className={`${cellClass} py-6 text-center text-[12px] text-gray-500`}>
                    {ready
                      ? "No fields yet. Use “+ Add Coverage Group” to add one."
                      : fetchError || loadError
                        ? "The configuration could not be loaded."
                        : "Loading..."}
                  </td>
                </tr>
              )}
              {blocks.map((current, index) => (
                <CoverageGroupRows
                  key={current.id}
                  // Shows the master's present name, should the category have been renamed.
                  group={{ ...current, categoryName: nameOfCategory(current.categoryId) ?? current.categoryName }}
                  number={index + 1}
                  coverageNames={coverageNames}
                  categories={categoriesFor(current.coverage)}
                  loading={loading}
                  unavailable={unavailable}
                  isTaken={(categoryId) => isTaken(current, categoryId)}
                  onCoverageChange={(coverage) => setCoverage(current.id, coverage)}
                  onCategoryChange={(categoryId) => setCategory(current.id, categoryId)}
                  onAddField={() => addField(current.id)}
                  onFieldChange={(fieldId, patch) => updateField(current.id, fieldId, patch)}
                  onFieldDelete={(fieldId) => removeField(current.id, fieldId)}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
