import { useState, useEffect, useRef } from "react";
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Dialog,
  DialogContent,
  DialogActions,
  TextField,
  Switch,
  FormControlLabel,
  Chip,
  Tooltip,
  Typography,
  Checkbox,
} from "@mui/material";
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  CloseOutlined,
  ArrowBack as ArrowBackIcon,
  Category as CategoryIcon,
} from "@mui/icons-material";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import { categoryService } from "../../../services/modules/category";
import { masterService } from "../../../services/modules/masters";
import { MACHINE_CATEGORY_MASTERS } from "../../insurance/machine-master/useMachineMasters";
import { MASTER_FIELDS } from "../../insurance/vehicle-master/vehicleMasters";
import { useUI } from "../../../context/Snackbar";
import { GlobalPagination } from "../../../components/GlobalPagination";
import { getRowColor, handleEnterAsTab } from "../../const";
import { useAccess } from "../../../hooks/useAccess";

interface CategoryItem {
  id: string;
  name: string;
  code: string;
  active: boolean;
}

interface Category {
  id: string;
  categoryName: string;
  categoryKey?: string;
  enabled: boolean;
}

/** The masters listed from `GET /insurance/masters/{master}`, by their name in that address. */
const INSURANCE_MASTERS = [
  { pattern: MASTER_FIELDS.fuelType.pattern, master: "fuel-type" },
  { pattern: MASTER_FIELDS.ownerType.pattern, master: "owner-type" },
  { pattern: MASTER_FIELDS.vehicleCategory.pattern, master: "vehicle-category" },
  { pattern: MACHINE_CATEGORY_MASTERS.machineGroup.pattern, master: "machine-group" },
  { pattern: MACHINE_CATEGORY_MASTERS.manufacturer.pattern, master: "manufacturer" },
  { pattern: MACHINE_CATEGORY_MASTERS.supplier.pattern, master: "supplier" },
  { pattern: MACHINE_CATEGORY_MASTERS.machineCategory.pattern, master: "machine-category" },
  { pattern: MACHINE_CATEGORY_MASTERS.machineType.pattern, master: "machine-type" },
  { pattern: MACHINE_CATEGORY_MASTERS.capacityUnit.pattern, master: "capacity-unit" },
];

/**
 * One page of an insurance master's list. The server may page it itself; when it returns the
 * whole list, searching and paging are done here.
 */
async function loadInsuranceMaster(master: string, label: string, page: number, size: number, search: string) {
  const response: any = await masterService.getInsuranceMaster(master, {
    page,
    size,
    ...(search ? { search } : {}),
  });
  if (response?.success === false) throw new Error(response.message || `Failed to load ${label}`);
  const data = response?.data ?? response;
  const paged = Array.isArray(data?.content);
  const rows = paged ? data.content : data;
  if (!Array.isArray(rows)) throw new Error(`Unexpected response while loading ${label}`);
  const items: CategoryItem[] = rows.map((row: any) => ({
    id: String(row.id ?? ""),
    code: row.code ?? "",
    name: row.name ?? "",
    active: row.active ?? row.isActive ?? String(row.status ?? "").toLowerCase() === "active",
  }));
  if (paged) return { items, total: data.totalElements ?? data.total ?? items.length };

  const q = search.trim().toLowerCase();
  const found = q ? items.filter((i) => `${i.code} ${i.name}`.toLowerCase().includes(q)) : items;
  // A page emptied by a delete or a search falls back to the last one that has rows.
  const start = Math.min(page, Math.max(0, Math.ceil(found.length / size) - 1)) * size;
  return { items: found.slice(start, start + size), total: found.length };
}

const MAX_BULK_DELETE_ITEMS = 200;

export default function CategoryItems() {
  const { can } = useAccess();
  const navigate = useNavigate();
  const location = useLocation();
  const { categoryId } = useParams<{ categoryId: string; categoryName: string }>();
  const { showSnackbar, showSpinner, hideSpinner, showConfirmDialog } = useUI();
  const routeCategory = (location.state as { category?: Category } | null)
    ?.category;
  const uiActions = useRef({ showSnackbar, showSpinner, hideSpinner });
  useEffect(() => {
    uiActions.current = { showSnackbar, showSpinner, hideSpinner };
  });
  const [category, setCategory] = useState<Category | null>(
    () => routeCategory ?? null,
  );
  const [items, setItems] = useState<CategoryItem[]>([]);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(20);
  const [searchTerm, setSearchTerm] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CategoryItem | null>(null);
  const [formData, setFormData] = useState<Partial<CategoryItem>>({
    name: "",
    code: "",
    active: true,
  });

  const getItems = async () => {
    if (!category?.id) return;
    showSpinner();
    try {
      const listed = INSURANCE_MASTERS.find(({ pattern }) =>
        [category.categoryKey, category.categoryName].some((v) => pattern.test((v ?? "").trim())),
      );
      if (listed) {
        try {
          const list = await loadInsuranceMaster(listed.master, category.categoryName, page, limit, searchTerm);
          setItems(list.items);
          setTotal(list.total);
        } catch (error: any) {
          // Rows from an earlier load would pass for the current list.
          setItems([]);
          setTotal(0);
          showSnackbar(error?.response?.data?.message || error.message || `Failed to load ${category.categoryName}`, "error");
        }
        return;
      }
      const params: any = {
        page: page,
        size: limit,
      };
      if (searchTerm) {
        params.search = searchTerm;
      }
      const response: any = await categoryService.getCategoryItems(
        category.id,
        params,
      );
      await categoryService.getActiveCategoryItem();
      if (response.success) {
        setItems(response.data?.content || response.data || []);
        setTotal(response.data?.totalElements || response.data?.total || 0);
      }
    } catch (error: any) {
      showSnackbar(error.message, "error");
    } finally {
      hideSpinner();
    }
  };

  useEffect(() => {
    if (!categoryId) {
      navigate("/settings/employee/category-settings");
      return;
    }

    if (routeCategory?.id === categoryId) {
      setCategory(routeCategory);
      return;
    }

    let active = true;
    setCategory(null);
    uiActions.current.showSpinner();
    categoryService
      .getCategoryById(categoryId)
      .then((response: any) => {
        const loadedCategory =
          response?.data?.data ?? response?.data ?? response;
        if (!loadedCategory?.id || !loadedCategory?.categoryName) {
          throw new Error("Category was not found");
        }
        if (active) setCategory(loadedCategory);
      })
      .catch((error: any) => {
        if (!active) return;
        uiActions.current.showSnackbar(
          error.message || "Failed to load category",
          "error",
        );
        navigate("/settings/employee/category-settings");
      })
      .finally(() => {
        if (active) uiActions.current.hideSpinner();
      });

    return () => {
      active = false;
      uiActions.current.hideSpinner();
    };
  }, [categoryId, routeCategory, navigate]);

  useEffect(() => {
    setSelectedItemIds([]);
  }, [category?.id]);

  useEffect(() => {
    if (category) {
      getItems();
    }
  }, [category, page, limit, searchTerm]);

  const handleOpenDialog = (item?: CategoryItem) => {
    if (item) {
      setEditingItem(item);
      setFormData(item);
    } else {
      setEditingItem(null);
      setFormData({
        name: "",
        code: "",
        active: true,
      });
    }
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!category) return;
    if (!formData.name || !formData.code) {
      showSnackbar("Please fill all required fields", "error");
      return;
    }
    showSpinner();
    try {
      if (editingItem) {
        const updatedValues = {
          code: formData.code,
          name: formData.name,
          active: formData.active,
        };
        await categoryService.updateCategoryItem(
          editingItem.id,
          category.id,
          updatedValues,
        );
        showSnackbar("Item updated successfully!", "success");
      } else {
        await categoryService.createCategoryItem(category.id, formData);
        showSnackbar("Item added successfully!", "success");
      }
      await getItems();
      setDialogOpen(false);
    } catch (error: any) {
      showSnackbar(error.message || "Failed to save item", "error");
    } finally {
      hideSpinner();
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!category) return;
    showConfirmDialog({
      title: "Delete Item",
      message: `Are you sure you want to delete "${name}"?`,
      confirmText: "Delete",
      cancelText: "Cancel",
      onConfirm: async () => {
        showSpinner();
        try {
          await categoryService.deleteCategoryItem(id, category.id);
          setSelectedItemIds((selectedIds) =>
            selectedIds.filter((selectedId) => selectedId !== id),
          );
          showSnackbar("Item deleted successfully!", "success");
          await getItems();
        } catch (error: any) {
          showSnackbar(error.message || "Failed to delete item", "error");
        } finally {
          hideSpinner();
        }
      },
    });
  };

  const handleSelectItem = (id: string, checked: boolean) => {
    if (!checked) {
      setSelectedItemIds((selectedIds) =>
        selectedIds.filter((selectedId) => selectedId !== id),
      );
      return;
    }
    if (selectedItemIds.includes(id)) return;
    if (selectedItemIds.length >= MAX_BULK_DELETE_ITEMS) {
      showSnackbar(
        `You can select up to ${MAX_BULK_DELETE_ITEMS} items at a time.`,
        "warning",
      );
      return;
    }
    setSelectedItemIds([...selectedItemIds, id]);
  };

  const handleSelectPage = (checked: boolean) => {
    const pageIds = items.map((item) => item.id);
    if (!checked) {
      setSelectedItemIds((selectedIds) =>
        selectedIds.filter((id) => !pageIds.includes(id)),
      );
      return;
    }

    const newIds = pageIds.filter((id) => !selectedItemIds.includes(id));
    if (selectedItemIds.length + newIds.length > MAX_BULK_DELETE_ITEMS) {
      showSnackbar(
        `You can select up to ${MAX_BULK_DELETE_ITEMS} items at a time.`,
        "warning",
      );
      return;
    }
    setSelectedItemIds([...selectedItemIds, ...newIds]);
  };

  const handleBulkDelete = () => {
    if (!category || selectedItemIds.length === 0) return;

    showConfirmDialog({
      title: "Delete Items",
      message: `Are you sure you want to delete ${selectedItemIds.length} selected items? Items in use or not found will be reported and the others will still be deleted.`,
      confirmText: "Delete",
      cancelText: "Cancel",
      onConfirm: async () => {
        showSpinner();
        try {
          const response = await categoryService.bulkDeleteCategoryItems(
            category.id,
            selectedItemIds,
          );
          const { deleted, failed, results } = response.data;
          const deletedIds = results
            .filter((result) => result.deleted)
            .map((result) => result.id);
          setSelectedItemIds((ids) =>
            ids.filter((id) => !deletedIds.includes(id)),
          );

          if (failed > 0) {
            const failureDetails = results
              .filter((result) => !result.deleted)
              .slice(0, 3)
              .map((result) => result.message)
              .filter(Boolean);
            const remainingFailures = failed - failureDetails.length;
            const details = failureDetails.length
              ? ` ${failureDetails.join("; ")}${remainingFailures > 0 ? `; and ${remainingFailures} more.` : ""}`
              : "";
            showSnackbar(
              `Deleted ${deleted} item(s); ${failed} failed.${details}`,
              "warning",
            );
          } else {
            showSnackbar(`Deleted ${deleted} item(s) successfully.`, "success");
          }
          await getItems();
        } catch (error: any) {
          showSnackbar(error.message || "Failed to delete selected items", "error");
        } finally {
          hideSpinner();
        }
      },
    });
  };

  const handleToggleStatus = async (item: CategoryItem) => {
    if (!category) return;
    showSpinner();
    try {
      await categoryService.toggleCategoryItemStatus(item.id, category.id);
      showSnackbar(
        `Item ${!item.active ? "activated" : "deactivated"} successfully!`,
        "success",
      );
      await getItems();
    } catch (error: any) {
      showSnackbar(error.message, "error");
    } finally {
      hideSpinner();
    }
  };

  const commonsx = {
    "& .MuiDialog-paper": {
      width: "500px",
      maxWidth: "500px",
    },
  };

  if (!category) {
    return <Typography className="p-4 text-gray-500">Loading category...</Typography>;
  }

  return (
    <>
      {/* Header with Back Button */}
      <div className="flex justify-between items-center mt-3 mb-4">
        <div className="flex items-center gap-3">
          <IconButton
            onClick={() => navigate("/settings/employee/category-settings")}
            className="!bg-gray-100"
          >
            <ArrowBackIcon className="!text-gray-800" />
          </IconButton>
          <div>
            <Typography
              variant="h5"
              className="font-semibold text-gray-800 flex items-center gap-2"
            >
              <CategoryIcon className="text-primary" />
              {category.categoryName} (
              {category.enabled ? (
                <span className="text-green-500">Active</span>
              ) : (
                <span className="text-red-500">In Active</span>
              )}
              )
            </Typography>
          </div>
        </div>
        {category.categoryName !== "Employee Group" &&
          <div className="flex items-center gap-2">
            {can("employee-categories", "DELETE") && (
              <Button
                variant="outlined"
                color="error"
                onClick={handleBulkDelete}
                disabled={selectedItemIds.length === 0}
              >
                Delete Selected ({selectedItemIds.length})
              </Button>
            )}
            {can("employee-categories", "NEW") && (
              <Button
                variant="contained"
                onClick={() => handleOpenDialog()}
                className="!bg-primary"
                disabled={!category.enabled}
              >
                Add Items
              </Button>
            )}
          </div>
        }
      </div>

      {/* Search Bar */}
      <TextField
        fullWidth
        variant="outlined"
        placeholder={`Search by name or code...`}
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="!mb-4"
      />

      {/* Items Table */}
      <TableContainer
        className="h-[calc(100vh-295px)] overflow-auto">
        <Table stickyHeader className="border border-gray-200 bg-white-50 rounded-sm w-max">
          <TableHead className="bg-gray-100">
            <TableRow>
              {category.categoryName !== "Employee Group" && (
                <TableCell padding="checkbox">
                  <Checkbox
                    className="text-gray-800 !p-0"
                    checked={
                      items.length > 0 &&
                      items.every((item) => selectedItemIds.includes(item.id))
                    }
                    indeterminate={
                      items.some((item) => selectedItemIds.includes(item.id)) &&
                      !items.every((item) => selectedItemIds.includes(item.id))
                    }
                    onChange={(event) => handleSelectPage(event.target.checked)}
                    slotProps={{
                      input: { "aria-label": "Select all items on this page" },
                    }}
                  />
                </TableCell>
              )}
              <TableCell className="!font-semibold text-gray-800">
                Code
              </TableCell>
              <TableCell className="!font-semibold text-gray-800">
                Name
              </TableCell>
              <TableCell className="!font-semibold text-gray-800">
                Status
              </TableCell>
              {category.categoryName !== "Employee Group" &&
                <TableCell className="!font-semibold text-gray-800 text-center">
                  Actions
                </TableCell>
              }
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item, index) => (
              <TableRow key={item.id} hover sx={getRowColor(index)}>
                {category.categoryName !== "Employee Group" && (
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={selectedItemIds.includes(item.id)}
                      className="text-gray-800 !p-0 !mr-2"
                      disabled={
                        !selectedItemIds.includes(item.id) &&
                        selectedItemIds.length >= MAX_BULK_DELETE_ITEMS
                      }
                      onChange={(event) =>
                        handleSelectItem(item.id, event.target.checked)
                      }
                      slotProps={{
                        input: { "aria-label": `Select ${item.name}` },
                      }}
                    />{page * limit + index + 1}
                  </TableCell>
                )}
                <TableCell> {item.code}</TableCell>
                <TableCell className="font-medium text-gray-800">
                  {item.name}
                </TableCell>
                <TableCell>
                  <Chip
                    label={item.active ? "Active" : "Inactive"}
                    color={item.active ? "success" : "error"}
                    size="small"
                    onClick={
                      category.categoryName !== "Employee Group"
                        ? () => handleToggleStatus(item)
                        : undefined
                    }
                    className="cursor-pointer"
                  />
                </TableCell>
                {category.categoryName !== "Employee Group" &&
                  <TableCell className="text-center">
                    {can("employee-categories", "EDIT") && (
                      <Tooltip title="Edit">
                        <IconButton
                          size="small" className="!mr-2"
                          onClick={() => handleOpenDialog(item)}
                        >
                          <EditIcon
                            className="!w-4"
                            sx={{ color: "#0087ff" }}
                          />
                        </IconButton>
                      </Tooltip>
                    )}
                    {can("employee-categories", "DELETE") && (
                      <Tooltip title="Delete">
                        <IconButton
                          size="small"
                          onClick={() => handleDelete(item.id, item.name)}
                        >
                          <DeleteIcon className="!w-4" sx={{ color: "#ef4444" }} />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                }
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {items.length === 0 && (
          <div className="text-center py-8 text-gray-500 border border-gray-200 rounded-sm">
            No {category.categoryName.toLowerCase()} items found
          </div>
        )}
      </TableContainer>

      {/* Pagination */}
      {total > 0 && (
        <GlobalPagination
          total={total}
          page={page + 1}
          limit={limit}
          onPageChange={(newPage) => setPage(newPage - 1)}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(0);
          }}
          pageSizeOptions={[10, 20, 50, 100]}
          showTotal={true}
        />
      )}

      {/* Add/Edit Item Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="md"
        sx={commonsx}
      >
        <div className="flex items-center justify-between p-2 border-b border-gray-300">
          <div className="text-gray-800 ml-4">
            {editingItem
              ? `Edit ${category.categoryName}`
              : `Add New ${category.categoryName}`}
          </div>
          <IconButton onClick={() => setDialogOpen(false)}>
            <CloseOutlined className="!text-gray-800" />
          </IconButton>
        </div>
        <DialogContent>
          <div className="grid gap-5" onKeyDown={handleEnterAsTab}>
            <div>
              <TextField
                fullWidth
                label="Name"
                name="name"
                value={formData.name || ""}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                required
              />
            </div>
            <div>
              <TextField
                fullWidth
                label="Code"
                name="code"
                value={formData.code || ""}
                onChange={(e) =>
                  setFormData({ ...formData, code: e.target.value })
                }
                required
              />
            </div>
            <div>
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.active || false}
                    onChange={(e) =>
                      setFormData({ ...formData, active: e.target.checked })
                    }
                    color="primary"
                  />
                }
                label="Active"
                className="text-gray-800"
              />
            </div>
          </div>
        </DialogContent>
        <DialogActions className="!p-4 !border-t !border-gray-300">
          <Button
            onClick={() => setDialogOpen(false)}
            variant="outlined"
            className="!text-gray-800 !border-gray-300"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            variant="contained"
            className="!bg-primary"
          >
            {editingItem ? "Update" : "Save"} Item
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
