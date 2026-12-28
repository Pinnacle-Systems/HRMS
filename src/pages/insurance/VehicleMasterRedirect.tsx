import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box } from "@mui/material";
import { categoryService } from "../../services/modules/category";
import { MASTER_FIELDS, matchesMaster, type MasterFieldKey } from "./vehicle-master/vehicleMasters";

interface Category {
  id: string;
  categoryName: string;
  categoryKey?: string;
}

/**
 * Vehicle masters are kept as "Other Categories". Their IDs differ per company,
 * so look the category up by name and open its item list.
 */
export default function VehicleMasterRedirect({ master }: { master: MasterFieldKey }) {
  const navigate = useNavigate();
  const { label } = MASTER_FIELDS[master];
  const [message, setMessage] = useState(`Opening ${label} master...`);

  useEffect(() => {
    let active = true;
    categoryService
      .getCategories()
      .then((response: any) => {
        if (!active) return;
        const list: Category[] = response?.data?.content || response?.data || [];
        const category = list.find(
          (c) => matchesMaster(master, c.categoryKey) || matchesMaster(master, c.categoryName),
        );
        if (!category) {
          setMessage(`No "${label}" category found. Add it under Settings > Employee > Other Category.`);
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
  }, [navigate, master, label]);

  return <Box className="py-10 text-center text-[12px] text-gray-500">{message}</Box>;
}
