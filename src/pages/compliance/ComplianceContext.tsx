/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useMemo, useState } from "react";
import type {
  EstablishmentType,
  StateCode,
} from "../../services/api/compliance.types";
import { currentPeriod, type Period } from "./logic";

interface Ctx extends Period {
  state: StateCode;
  setState: (s: StateCode) => void;
  establishmentType: EstablishmentType;
  setEstablishmentType: (t: EstablishmentType) => void;
  setPeriod: (p: Period) => void;
  /** May edit and approve; otherwise the screen is read-only. */
  canManage: boolean;
}

const ComplianceCtx = createContext<Ctx | null>(null);

export function ComplianceProvider({
  canManage,
  children,
}: {
  canManage: boolean;
  children: React.ReactNode;
}) {
  const [state, setState] = useState<StateCode>("TN");
  const [establishmentType, setEstablishmentType] =
    useState<EstablishmentType>("FACTORY");
  const [{ year, month }, setPeriod] = useState<Period>(() => currentPeriod());

  const value = useMemo<Ctx>(
    () => ({
      state,
      setState,
      establishmentType,
      setEstablishmentType,
      year,
      month,
      setPeriod,
      canManage,
    }),
    [state, establishmentType, year, month, canManage],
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
