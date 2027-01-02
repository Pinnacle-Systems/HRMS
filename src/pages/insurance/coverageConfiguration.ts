import dayjs from "dayjs";

/**
 * A copy of the configuration last read from the server, which the document form reads.
 * The Coverage Page Config screen itself always reads the server.
 */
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
  categoryId: string;
  categoryName: string;
  label: string;
  /** The Field Key. */
  name: string;
  type: string;
  /** Dropdown choices; empty because the screen has nowhere to enter them yet. */
  options: string;
}

/** Body of `POST /coverage-configuration`: one coverage category and its fields. */
export interface CoverageConfigurationRequest {
  /** 0 for a configuration the server has not given an id. */
  id: number;
  /** The server rejects a request without one. Nothing on screen asks for it. */
  name: string;
  coverageId: string;
  coverageCategoryId: string;
  fieldSchema: FieldSchema[];
  created_at: string;
  updated_at: string;
  created_by?: string;
  updated_by?: string;
}

export interface ConfiguredBlock {
  categoryId: string;
  categoryName: string;
  fields: { id: number; label: string; key: string; inputType: string }[];
  /** What the server holds this group as, once saved. */
  recordId?: number;
  createdAt?: string;
  createdBy?: string;
}

export function toConfigurationRequest(
  block: ConfiguredBlock,
  coverageId: string,
  userId: string | undefined,
): CoverageConfigurationRequest {
  const now = dayjs().format("YYYY-MM-DDTHH:mm:ss");
  return {
    id: block.recordId ?? 0,
    // The category's name, cut to the column's length.
    name: block.categoryName.slice(0, 150),
    coverageId,
    coverageCategoryId: block.categoryId,
    fieldSchema: block.fields.map((f) => ({
      id: f.id,
      categoryId: block.categoryId,
      categoryName: block.categoryName,
      label: f.label.trim(),
      name: f.key.trim(),
      type: f.inputType.toLowerCase(),
      options: "",
    })),
    created_at: block.createdAt ?? now,
    updated_at: now,
    created_by: block.createdBy ?? userId,
    updated_by: userId,
  };
}

/** One coverage category's configuration as the server holds it. */
export interface StoredConfiguration {
  recordId: number;
  coverageId: string;
  categoryId: string;
  categoryName: string;
  createdAt?: string;
  createdBy?: string;
  fields: { id: number; label: string; key: string; inputType: string }[];
}

const unexpected = () => new Error("Unexpected coverage configuration response from the server");

/** "number" as stored is "Number" on the screen. */
const toInputType = (type = "") => type.charAt(0).toUpperCase() + type.slice(1).toLowerCase();

/**
 * Reads the list response. Each category keeps its newest record only; one whose fields were all
 * deleted is still returned, with none, so that it can be filled again.
 */
export function readConfigurations(data: any): StoredConfiguration[] {
  const list = Array.isArray(data) ? data : (data?.content ?? (data?.fieldSchema ? [data] : undefined));
  if (!Array.isArray(list)) throw unexpected();

  const byCategory = new Map<string, StoredConfiguration>();
  [...list]
    .sort((a, b) => Number(a.id) - Number(b.id))
    .forEach((record) => {
      let schema = record.fieldSchema ?? record.field_schema;
      // The column is text, so the schema may arrive as JSON text.
      if (typeof schema === "string") schema = JSON.parse(schema || "[]");
      if (!Array.isArray(schema)) throw unexpected();

      const own: string | undefined = record.coverageCategoryId ?? record.coverage_category_id ?? record.coverage_category;
      const ids = new Set<string>(schema.map((f: any) => f.categoryId ?? own));
      if (ids.size === 0 && own) ids.add(own);

      let recordId = Number(record.id) || 0;
      ids.forEach((categoryId) => {
        if (!categoryId) throw unexpected();
        const fields = schema.filter((f: any) => (f.categoryId ?? own) === categoryId);
        byCategory.set(categoryId, {
          recordId,
          coverageId: record.coverageId ?? record.coverage_id ?? "",
          categoryId,
          categoryName: fields[0]?.categoryName ?? record.name ?? "",
          createdAt: record.created_at ?? record.createdAt ?? undefined,
          createdBy: record.created_by ?? record.createdBy ?? undefined,
          fields: fields.map((f: any, index: number) => ({
            id: Number(f.id) || recordId * 1000 + index + 1,
            label: f.label ?? "",
            key: f.name ?? "",
            inputType: toInputType(f.type),
          })),
        });
        // A record listing several categories is kept by the first; the others are saved anew.
        recordId = 0;
      });
    });
  return [...byCategory.values()];
}
