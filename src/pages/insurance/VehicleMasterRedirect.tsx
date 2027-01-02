import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button } from "@mui/material";
import { categoryService } from "../../services/modules/category";
import { useAccess } from "../../hooks/useAccess";
import { MACHINE_CATEGORY_MASTERS, type MachineCategoryMaster } from "./machine-master/useMachineMasters";
import { PROPERTY_CATEGORY_MASTERS, type PropertyCategoryMaster } from "./property-master/usePropertyMasters";
import { MASTER_FIELDS, matchesMaster, type MasterFieldKey } from "./vehicle-master/vehicleMasters";

interface Category {
  id: string;
  categoryName: string;
  categoryKey?: string;
}

export default function VehicleMasterRedirect({ master }: { master: MasterFieldKey }) {
  return <CategoryMasterRedirect label={MASTER_FIELDS[master].label} matches={(name) => matchesMaster(master, name)} />;
}

const ITEM_MASTERS = {
  ...MACHINE_CATEGORY_MASTERS,
  ...PROPERTY_CATEGORY_MASTERS,
  coverage: { label: "Coverage", pattern: /^coverage$/i },
};

/** The machine, property and coverage masters. */
export function ItemMasterRedirect({ master }: { master: keyof typeof ITEM_MASTERS }) {
  const { can } = useAccess();
  const { label, pattern } = ITEM_MASTERS[master];
  return (
    <CategoryMasterRedirect
      // Remounts when the menu switches straight from one master to another.
      key={master}
      label={label}
      matches={(name = "") => pattern.test(name.trim())}
      canCreate={can("employee-categories", "NEW")}
    />
  );
}

/**
 * Vehicle and machine masters are kept as "Other Categories". Their IDs differ per company,
 * so look the category up by name and open its item list.
 */
function CategoryMasterRedirect({
  label,
  matches,
  canCreate = false,
}: {
  label: string;
  matches: (name?: string) => boolean;
  canCreate?: boolean;
}) {
  const navigate = useNavigate();
  const [message, setMessage] = useState(`Opening ${label} master...`);

  const [missing, setMissing] = useState(false);
  const [creating, setCreating] = useState(false);
  // Bumped after creating the category, to look it up again and open it.
  const [attempt, setAttempt] = useState(0);

  const create = async () => {
    setCreating(true);
    try {
      await categoryService.createCategory({ categoryName: label, enabled: true });
      setMissing(false);
      setAttempt((n) => n + 1);
    } catch {
      setMessage(`Could not create the "${label}" category. Please try again.`);
    } finally {
      setCreating(false);
    }
  };

  useEffect(() => {
    let active = true;
    categoryService
      .getCategories()
      .then((response: any) => {
        if (!active) return;
        const list: Category[] = response?.data?.content || response?.data || [];
        const category = list.find((c) => matches(c.categoryKey) || matches(c.categoryName));
        if (!category) {
          setMessage(`No "${label}" category found. Add it under Settings > Employee > Other Category.`);
          setMissing(true);
          return;
        }
        const slug = category.categoryName.toLowerCase().trim().replace(/\s+/g, "-");
        navigate(`/settings/employee/category-items/${category.id}/${slug}`, {
          replace: true,
          state: { category },
        });
      })
      .catch(() => {
        if (active) setMessage(`Could not load the ${label} master. Please try again.`);
      });
    return () => {
      active = false;
    };
  }, [navigate, label, attempt]);

  return (
    <Box className="py-10 text-center text-[12px] text-gray-500">
      <div>{message}</div>
      {missing && canCreate && (
        <Button variant="contained" size="small" sx={{ mt: 2 }} disabled={creating} onClick={create}>
          Create {label} category
        </Button>
      )}
    </Box>
  );
}
