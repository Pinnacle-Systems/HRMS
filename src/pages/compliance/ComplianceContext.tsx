import React, { createContext, useContext, useMemo, useState } from "react";
import type {
  EstablishmentType,
  Role,
  StateCode,
} from "../../services/api/compliance.types";

interface Ctx {
  state: StateCode;
  setState: (s: StateCode) => void;
  establishmentType: EstablishmentType;
  setEstablishmentType: (t: EstablishmentType) => void;
  branchId?: string;
  setBranchId: (id?: string) => void;
  departmentId?: string;
  setDepartmentId: (id?: string) => void;
  year: number;
  setYear: (y: number) => void;
  month: number;
  setMonth: (m: number) => void;
  role: Role;
}

const ComplianceCtx = createContext<Ctx | null>(null);

export function ComplianceProvider({
  role,
  children,
}: {
  role: Role;
  children: React.ReactNode;
}) {
  const now = new Date();
  const [state, setState] = useState<StateCode>("TN");
  const [establishmentType, setEstablishmentType] =
    useState<EstablishmentType>("FACTORY");
  const [branchId, setBranchId] = useState<string | undefined>();
  const [departmentId, setDepartmentId] = useState<string | undefined>();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() - 1);

  const value = useMemo<Ctx>(
    () => ({
      state,
      setState,
      establishmentType,
      setEstablishmentType,
      branchId,
      setBranchId,
      departmentId,
      setDepartmentId,
      year,
      setYear,
      month,
      setMonth,
      role,
    }),
    [state, establishmentType, branchId, departmentId, year, month, role],
  );

  return (
    <ComplianceCtx.Provider value={value}>{children}</ComplianceCtx.Provider>
  );
}

export function useComplianceCtx() {
  const c = useContext(ComplianceCtx);
  if (!c) throw new Error("useComplianceCtx outside ComplianceProvider");
  return c;
}