import React, { createContext, useContext, useEffect, useState } from "react";

type LayoutMode = "sidebar" | "topbar";

interface LayoutModeContextValue {
  layoutMode: LayoutMode;
  setLayoutMode: (mode: LayoutMode) => void;
  toggleLayoutMode: () => void;
}

const STORAGE_KEY = "hrms-layout-mode";

const LayoutModeContext = createContext<LayoutModeContextValue>({
  layoutMode: "sidebar",
  setLayoutMode: () => {},
  toggleLayoutMode: () => {},
});

export const LayoutModeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [layoutMode, setLayoutModeState] = useState<LayoutMode>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored === "topbar" ? "topbar" : "sidebar";
    } catch {
      return "sidebar";
    }
  });

  const setLayoutMode = (mode: LayoutMode) => {
    setLayoutModeState(mode);
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      /* noop */
    }
  };

  const toggleLayoutMode = () =>
    setLayoutMode(layoutMode === "sidebar" ? "topbar" : "sidebar");

  return (
    <LayoutModeContext.Provider
      value={{ layoutMode, setLayoutMode, toggleLayoutMode }}
    >
      {children}
    </LayoutModeContext.Provider>
  );
};

export const useLayoutMode = () => useContext(LayoutModeContext);