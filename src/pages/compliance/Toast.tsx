import React, { createContext, useCallback, useContext, useState } from "react";
type T = { id: number; msg: string; kind: "success" | "error" | "info" };
const Ctx = createContext<{ notify: (m: string, k?: T["kind"]) => void } | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const notify = useCallback((msg: string, kind: T["kind"] = "info") => {
    const id = Date.now() + Math.random();
    setItems((p) => [...p, { id, msg, kind }]);
    setTimeout(() => setItems((p) => p.filter((t) => t.id !== id)), 3500);
  }, []);
  return (
    <Ctx.Provider value={{ notify }}>
      {children}
      <div className="fixed bottom-4 right-4 space-y-2 z-50">
        {items.map((t) => (
          <div key={t.id} className={`px-4 py-2 rounded shadow text-sm text-white ${t.kind === "error" ? "bg-rose-600" : t.kind === "success" ? "bg-emerald-600" : "bg-slate-700"}`}>{t.msg}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
export function useToast() {
  const c = useContext(Ctx); if (!c) throw new Error("useToast outside ToastProvider"); return c;
}