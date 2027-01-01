/** Query hooks shared by the overview and the working tabs, so both read the same cache. */
import { useQuery } from "@tanstack/react-query";
import { complianceService } from "../../services/modules/compliance";
import { departmentService } from "../../services/modules/department";
import { useComplianceCtx } from "./ComplianceContext";

export function useRules() {
  const { state, establishmentType } = useComplianceCtx();
  return useQuery({
    queryKey: ["compliance", "rules", state, establishmentType],
    queryFn: () => complianceService.getRules({ state, establishmentType }),
  });
}

/** Every kind at once; the backend `kind` filter is optional. */
export function useStateRates() {
  const { state } = useComplianceCtx();
  return useQuery({
    queryKey: ["compliance", "state-rates", state],
    queryFn: () => complianceService.getStateRates({ state }),
  });
}

export function useLayouts() {
  const { state } = useComplianceCtx();
  return useQuery({
    queryKey: ["compliance", "forms", state],
    queryFn: () => complianceService.getForms(state),
  });
}

export function useHeadroom(departmentId?: string) {
  const { state, year, month } = useComplianceCtx();
  return useQuery({
    queryKey: ["compliance", "headroom", state, year, month, departmentId ?? ""],
    queryFn: () =>
      complianceService.getOtHeadroom({
        year,
        month,
        state,
        departmentId: departmentId || undefined,
      }),
  });
}

export function usePolicyCheck() {
  const { state } = useComplianceCtx();
  return useQuery({
    queryKey: ["compliance", "ot-policy", state],
    queryFn: () => complianceService.getOtPolicyCheck({ state }),
  });
}

export function useWagePayment() {
  const { state, year, month } = useComplianceCtx();
  return useQuery({
    queryKey: ["compliance", "wage-payment", state, year, month],
    queryFn: () => complianceService.getWagePaymentStatus(year, month, state),
  });
}

export function useDepartments() {
  return useQuery({
    queryKey: ["compliance", "departments"],
    queryFn: async () => {
      const res: any = await departmentService.getActiveDepartments();
      const list = res?.data?.content ?? res?.data ?? res;
      return (Array.isArray(list) ? list : []).map((d: any) => ({
        id: String(d.id),
        name: String(d.name ?? d.departmentName ?? d.code ?? d.id),
      }));
    },
    staleTime: 5 * 60_000,
  });
}
