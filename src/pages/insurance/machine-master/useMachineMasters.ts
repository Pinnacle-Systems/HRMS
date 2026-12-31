import { useEffect, useState } from "react";

import { branchService } from "../../../services/modules/branch";
import { categoryService } from "../../../services/modules/category";
import { departmentService } from "../../../services/modules/department";
import { CAPACITY_UNITS, MACHINE_CATEGORIES, MACHINE_TYPES, type MachineFieldKey } from "./machineData";

/** The Other Categories behind the machine entries of the Masters menu. */
export const MACHINE_CATEGORY_MASTERS = {
  machineGroup: { label: "Machine Group", pattern: /^machine[\s_-]*group$/i },
  manufacturer: { label: "Manufacturer", pattern: /^manufacturer$/i },
  supplier: { label: "Supplier", pattern: /^(supplier|vendor|supplier[\s_/-]*vendor)$/i },
  machineCategory: { label: "Machine Categories", pattern: /^machine[\s_-]*categor(y|ies)$/i },
  machineType: { label: "Machine Type", pattern: /^machine[\s_-]*type$/i },
  capacityUnit: { label: "Capacity Unit", pattern: /^capacity[\s_-]*units?$/i },
};

export type MachineCategoryMaster = keyof typeof MACHINE_CATEGORY_MASTERS;

/** Used when there is no master for a field, or it cannot be read. */
const FALLBACK = {
  machineCategory: MACHINE_CATEGORIES,
  machineType: MACHINE_TYPES,
  capacityUnit: CAPACITY_UNITS,
  machineGroup: ["CNC Machines", "Compressors", "Power Equipment", "Packing Lines", "Presses", "Boilers"],
  department: ["Production", "Maintenance", "Electrical", "Packing", "Fabrication"],
  location: ["Unit 1", "Unit 2", "Unit 3"],
  manufacturer: [
    "Ace Micromatic", "Atlas Copco", "Bosch Packaging", "Godrej", "Kirloskar", "Thermax",
  ],
  supplier: [
    "Ace Designers Limited", "Atlas Copco India", "Godrej & Boyce", "Kirloskar Oil Engines",
    "Syntegon Technology India", "Thermax Limited",
  ],
} satisfies Partial<Record<MachineFieldKey, string[]>>;

type MasterKey = keyof typeof FALLBACK;

export const isMasterKey = (key: string): key is MasterKey => key in FALLBACK;

const rows = (response: any): any[] => {
  const list = response?.data?.content ?? response?.data;
  return Array.isArray(list) ? list : [];
};

const names = (list: any[], key: string): string[] => [
  ...new Set(
    list
      .filter((item) => item?.active !== false)
      .map((item) => String(item?.[key] ?? "").trim())
      .filter(Boolean),
  ),
];

/**
 * Dropdown names for the master-backed fields. The existing Department, Branch and Other
 * Category masters are only read; machine records keep the chosen name.
 */
export function useMachineMasters(): Record<MasterKey, string[]> {
  const [options, setOptions] = useState<Record<MasterKey, string[]>>(FALLBACK);

  useEffect(() => {
    let cancelled = false;
    const use = (found: Partial<Record<MasterKey, string[]>>) => {
      if (cancelled) return;
      setOptions((prev) => {
        const next = { ...prev };
        (Object.keys(found) as MasterKey[]).forEach((key) => {
          if (found[key]?.length) next[key] = found[key];
        });
        return next;
      });
    };
    // A master that cannot be read leaves its static list in place.
    const keepFallback = () => {};

    departmentService
      .getActiveDepartments()
      .then((response) => use({ department: names(rows(response), "departmentName") }))
      .catch(keepFallback);
    branchService
      .getDropdownBranches()
      .then((response) => use({ location: names(rows(response), "branchName") }))
      .catch(keepFallback);
    categoryService
      .getActiveCategoryItem()
      .then((response) => {
        const categories = rows(response);
        const found: Partial<Record<MasterKey, string[]>> = {};
        (Object.keys(MACHINE_CATEGORY_MASTERS) as MachineCategoryMaster[]).forEach((key) => {
          const { pattern } = MACHINE_CATEGORY_MASTERS[key];
          const match = categories.find((c) =>
            [c.categoryKey, c.categoryName].some((v) => pattern.test(String(v ?? "").trim())),
          );
          found[key] = names(match?.items ?? [], "name");
        });
        use(found);
      })
      .catch(keepFallback);

    return () => {
      cancelled = true;
    };
  }, []);

  return options;
}
