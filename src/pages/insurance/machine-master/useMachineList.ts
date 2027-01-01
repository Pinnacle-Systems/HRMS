import { useEffect, useState } from "react";

import { apiErrorMessage } from "../vehicle-master/vehicleApi";
import { listMachines } from "./machineApi";
import type { MachineRecord } from "./machineData";

/** The machines Machine Master lists, read from the server each time `enabled` turns on. */
export function useMachineList(enabled: boolean) {
  const [state, setState] = useState<{ rows: MachineRecord[]; loading: boolean; error: string }>({
    rows: [],
    loading: false,
    error: "",
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true, error: "" }));
    listMachines().then(
      (rows) => {
        if (!cancelled) setState({ rows, loading: false, error: "" });
      },
      (err) => {
        if (!cancelled) setState({ rows: [], loading: false, error: apiErrorMessage(err) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [enabled, attempt]);

  return { ...state, retry: () => setAttempt((n) => n + 1) };
}
