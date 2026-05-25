import {
  createContext,
  useContext,
  useState,
  useCallback,
  type ReactNode,
} from "react";

interface DashboardModalContextValue {
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  openDashboard: () => void;
  closeDashboard: () => void;
}

const DashboardModalContext = createContext<DashboardModalContextValue | null>(
  null
);

export function DashboardModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);

  const openDashboard = useCallback(() => setIsOpen(true), []);
  const closeDashboard = useCallback(() => setIsOpen(false), []);
  const setOpen = useCallback((open: boolean) => setIsOpen(open), []);

  return (
    <DashboardModalContext.Provider
      value={{ isOpen, setOpen, openDashboard, closeDashboard }}
    >
      {children}
    </DashboardModalContext.Provider>
  );
}

export function useDashboardModal() {
  const context = useContext(DashboardModalContext);
  if (!context) {
    throw new Error(
      "useDashboardModal must be used within a DashboardModalProvider"
    );
  }
  return context;
}
