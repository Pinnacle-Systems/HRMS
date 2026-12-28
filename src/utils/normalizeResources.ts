import type {
  AccessModuleGroup,
  AccessResource,
} from "../services/modules/access";

/**
 * Handles both response shapes:
 *  A — grouped modules (with roleId):
 *      [{ module, resources: [{ code, name, type, actions }] }]
 *  B — flat (no roleId or Swagger example):
 *      [{ id, name }]
 */
export function normalizeTree(data: any): AccessModuleGroup[] {
  if (!Array.isArray(data)) return [];

  if (data.length && "module" in data[0] && "resources" in data[0]) {
    return (data as AccessModuleGroup[]).map((g) => ({
      module: g.module,
      resources: (g.resources ?? []).map((r) => ({
        code: r.code,
        name: r.name,
        type: (r.type ?? "TRANSACTION") as AccessResource["type"],
        actions: r.actions ?? [],
      })),
    }));
  }

  if (data.length && ("id" in data[0] || "code" in data[0])) {
    return [
      {
        module: "Resources",
        resources: data.map(
          (x: any): AccessResource => ({
            code: x.id ?? x.code ?? "",
            name: x.name ?? x.id ?? "",
            type: "TRANSACTION",
            actions: [],
          })
        ),
      },
    ];
  }

  return [];
}

/** Collect all unique resource codes from a normalized tree */
export function allResourceCodes(tree: AccessModuleGroup[]): string[] {
  const set = new Set<string>();
  tree.forEach((g) => g.resources.forEach((r) => set.add(r.code)));
  return [...set];
}