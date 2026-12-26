import { useCallback, useEffect, useRef, useState } from "react";
import { categoryService } from "../../../services/modules/category";

/** An item of an "Other Category" master (Settings > Employee > Other Category). */
export interface MasterOption {
  id: string;
  name: string;
}

interface MasterCategory {
  categoryName?: string;
  categoryKey?: string;
  items?: (MasterOption & { active?: boolean })[];
}

/** Vehicle form fields whose options come from an existing master. */
export const MASTER_FIELDS = {
  vehicleType: { idKey: "vehicleTypeId", label: "Vehicle Type", pattern: /^vehicle[\s_-]*type$/i },
  vehicleCategory: {
    idKey: "vehicleCategoryId",
    label: "Vehicle Category",
    pattern: /^vehicle[\s_-]*category$/i,
  },
  fuelType: { idKey: "fuelTypeId", label: "Fuel Type", pattern: /^fuel[\s_-]*type$/i },
  ownerType: { idKey: "ownerTypeId", label: "Owner Type", pattern: /^owner[\s_-]*type$/i },
  insuranceType: {
    idKey: "insuranceTypeId",
    label: "Insurance Type",
    pattern: /^insurance[\s_-]*type$/i,
  },
  ownershipType: {
    idKey: "ownershipTypeId",
    label: "Vehicle Ownership Type",
    pattern: /^vehicle[\s_-]*ownership[\s_-]*type$/i,
  },
} as const;

export type MasterFieldKey = keyof typeof MASTER_FIELDS;
export const MASTER_FIELD_KEYS = Object.keys(MASTER_FIELDS) as MasterFieldKey[];
export const isMasterField = (key: string): key is MasterFieldKey => key in MASTER_FIELDS;

export const matchesMaster = (key: MasterFieldKey, value = "") =>
  MASTER_FIELDS[key].pattern.test(value.trim());

type MasterOptions = Record<MasterFieldKey, MasterOption[]>;

const buildOptions = (itemsFor: (key: MasterFieldKey) => MasterOption[]) =>
  Object.fromEntries(MASTER_FIELD_KEYS.map((key) => [key, itemsFor(key)])) as MasterOptions;

async function fetchMasterOptions(): Promise<MasterOptions> {
  const response: any = await categoryService.getActiveCategoryItem();
  const categories: MasterCategory[] = response?.data?.content || response?.data || [];
  return buildOptions((key) =>
    (
      categories.find((c) => matchesMaster(key, c.categoryKey) || matchesMaster(key, c.categoryName))
        ?.items ?? []
    )
      .filter((item) => item.active !== false)
      .map(({ id, name }) => ({ id, name })),
  );
}

/** Active master options; call `reload` to pick up changes made in the masters. */
export function useVehicleMasters() {
  const [state, setState] = useState<{ options: MasterOptions; loading: boolean; failed: boolean }>({
    options: buildOptions(() => []),
    loading: true,
    failed: false,
  });
  const latest = useRef(0);

  const reload = useCallback(() => {
    const request = ++latest.current;
    fetchMasterOptions()
      .then((options) => {
        if (request === latest.current) setState({ options, loading: false, failed: false });
      })
      .catch(() => {
        if (request === latest.current) setState((prev) => ({ ...prev, loading: false, failed: true }));
      });
  }, []);

  useEffect(reload, [reload]);

  return { ...state, reload };
}
