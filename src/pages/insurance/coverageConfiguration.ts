import dayjs from "dayjs";

/**
 * Mock of the `coverage_configuration` table, held in this browser until the backend has one.
 * One record per coverage, with that coverage's fields in `fieldSchema`.
 */
const TABLE_KEY = "hrms-mock-coverage_configuration";
/** The rows of the Coverage Page Config screen, which also record each row's category. */
export const CONFIG_ROWS_KEY = "hrms-coverage-page-config-v1";

export interface ConfiguredField {
  key: string;
  label: string;
  /** "text", "number", "date", "email", "select" (dropdown), "file" or "checkbox". */
  type: string;
}

interface ConfigRow {
  coverage: string;
  categoryId: string;
  fields: { label: string; key: string; inputType: string }[];
}

/** The saved fields for one coverage and category, in the order they were configured. */
export function loadConfiguredFields(coverage: string, categoryId: string): ConfiguredField[] {
  if (!coverage || !categoryId) return [];
  try {
    const rows = JSON.parse(localStorage.getItem(CONFIG_ROWS_KEY) ?? "[]") as ConfigRow[];
    return rows
      .filter((r) => r.categoryId === categoryId && r.coverage.toLowerCase() === coverage.toLowerCase())
      .flatMap((r) => r.fields)
      .map((f) => ({ key: f.key.trim(), label: f.label.trim(), type: f.inputType.toLowerCase() }))
      .filter((f) => f.key);
  } catch {
    return [];
  }
}

export interface FieldSchema {
  id: number;
  /** The Field Key. */
  name: string;
  type: string;
  label: string;
  /** Dropdown choices; empty because the screen has nowhere to enter them yet. */
  options: string;
}

export interface CoverageConfiguration {
  id: number;
  /** Coverage name. */
  name: string;
  fieldSchema: FieldSchema[];
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
}

export interface ConfiguredBlock {
  coverage: string;
  fields: { id: number; label: string; key: string; inputType: string }[];
}

function readTable(): CoverageConfiguration[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(TABLE_KEY) ?? "[]");
    return Array.isArray(saved) ? (saved as CoverageConfiguration[]) : [];
  } catch {
    return [];
  }
}

/** Updates the record of each coverage, adds new ones and drops coverages no longer configured. */
export function saveCoverageConfigurations(
  blocks: ConfiguredBlock[],
  userId: string | null,
): CoverageConfiguration[] {
  const schemas = new Map<string, FieldSchema[]>();
  blocks.forEach(({ coverage, fields }) => {
    const schema = schemas.get(coverage) ?? [];
    fields.forEach((f) =>
      schema.push({
        id: f.id,
        name: f.key.trim(),
        type: f.inputType.toLowerCase(),
        label: f.label.trim(),
        options: "",
      }),
    );
    schemas.set(coverage, schema);
  });

  const existing = readTable();
  let lastId = Math.max(0, ...existing.map((r) => r.id));
  const now = dayjs().format("YYYY-MM-DDTHH:mm:ss");

  const records = [...schemas].map(([name, fieldSchema]) => {
    const record = existing.find((r) => r.name === name);
    if (!record) {
      return {
        id: ++lastId, name, fieldSchema,
        created_at: now, updated_at: now, created_by: userId, updated_by: userId,
      };
    }
    if (JSON.stringify(record.fieldSchema) === JSON.stringify(fieldSchema)) return record;
    return { ...record, fieldSchema, updated_at: now, updated_by: userId };
  });

  localStorage.setItem(TABLE_KEY, JSON.stringify(records));
  return records;
}
