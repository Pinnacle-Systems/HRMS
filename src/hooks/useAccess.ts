import { useMemo } from "react";
import { useAuth } from "../auth/authContext";
import {
  getResourceActions,
  hasMenuAccess,
  hasResourceAction,
} from "../auth/authMapper";
import type { UserAccess } from "../auth/authTypes";

/**
 * Read the user's access from the session and expose `can(code, action)`.
 * Any screen can call:
 *   const { can, actions, isAdmin } = useAccess();
 *   {can("employees", "NEW") && <Button>New Employee</Button>}
 */
export function useAccess() {
  const { session } = useAuth();
  const access: UserAccess | undefined =
    (session as any)?.access ?? (session as any)?.user?.access;

  // A session without `access` (stored before it was saved) keeps every button;
  // the backend still enforces the rights.
  const can = (code: string, action: string) =>
    !access || hasResourceAction(access, code, action);

  const canView = (code: string) => can(code, "VIEW");

  const canSeeMenu = (code: string) => hasMenuAccess(access, code);

  const actionsFor = (code: string) => getResourceActions(access, code);

  const isAdmin = access?.admin === true;

  // stable identity for menus / permission gating
  const accessSet = useMemo(() => {
    const s = new Set<string>();
    (access?.menu || []).forEach((m) =>
      (m.items || []).forEach((it) => s.add(it.code))
    );
    return s;
  }, [access]);

  return { access, can, canView, canSeeMenu, actionsFor, isAdmin, accessSet };
}