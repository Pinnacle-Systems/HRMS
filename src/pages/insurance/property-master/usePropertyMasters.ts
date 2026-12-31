import { useEffect, useState } from "react";

import { categoryService } from "../../../services/modules/category";
import { PROPERTY_CATEGORIES, PROPERTY_TYPES, PROPERTY_USAGES } from "./propertyData";

/** The Other Categories behind the property entries of the Masters menu. */
export const PROPERTY_CATEGORY_MASTERS = {
  propertyType: { label: "Property Type", pattern: /^property[\s_-]*type$/i },
  propertyCategory: { label: "Property Category", pattern: /^property[\s_-]*categor(y|ies)$/i },
  propertyUsage: { label: "Property Usage", pattern: /^property[\s_-]*usage$/i },
};

export type PropertyCategoryMaster = keyof typeof PROPERTY_CATEGORY_MASTERS;

const FALLBACK: Record<PropertyCategoryMaster, string[]> = {
  propertyType: PROPERTY_TYPES,
  propertyCategory: PROPERTY_CATEGORIES,
  propertyUsage: PROPERTY_USAGES,
};

export const isPropertyMasterKey = (key: string): key is PropertyCategoryMaster => key in FALLBACK;

/**
 * Dropdown names from the property masters. A list that is missing, empty or cannot be read
 * leaves the standard choices in place. Property records keep the chosen name.
 */
export function usePropertyMasters(): Record<PropertyCategoryMaster, string[]> {
  const [options, setOptions] = useState(FALLBACK);

  useEffect(() => {
    let cancelled = false;
    categoryService
      .getActiveCategoryItem()
      .then((response: any) => {
        const categories: any[] = response?.data?.content ?? response?.data;
        if (cancelled || !Array.isArray(categories)) return;
        const next = { ...FALLBACK };
        (Object.keys(PROPERTY_CATEGORY_MASTERS) as PropertyCategoryMaster[]).forEach((key) => {
          const { pattern } = PROPERTY_CATEGORY_MASTERS[key];
          const match = categories.find((c) =>
            [c.categoryKey, c.categoryName].some((v) => pattern.test(String(v ?? "").trim())),
          );
          const names: string[] = ((match?.items ?? []) as any[])
            .filter((item) => item?.active !== false)
            .map((item) => String(item?.name ?? "").trim())
            .filter(Boolean);
          if (names.length) next[key] = [...new Set(names)];
        });
        setOptions(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return options;
}
