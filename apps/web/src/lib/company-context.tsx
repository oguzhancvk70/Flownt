"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";
import { useAuth } from "./auth-context";
import type { Company, CompanyRole } from "./types";

const CURRENT_COMPANY_KEY = "muhasebe.currentCompanyId";

interface CompanyContextValue {
  companies: Company[];
  currentCompany: Company | null;
  currentRole: CompanyRole | null;
  isLoading: boolean;
  setCurrentCompanyId: (id: string) => void;
  refresh: () => Promise<void>;
}

const CompanyContext = createContext<CompanyContextValue | null>(null);

export function CompanyProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [currentCompanyId, setCurrentCompanyIdState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    // Auth hasn't resolved yet — stay in a loading state rather than
    // momentarily reporting "no companies" for a still-unknown user
    // (which would bounce a logged-in user to the create-company screen
    // on every full page reload).
    if (authLoading) return;

    if (!user) {
      setCompanies([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const list = await api.get<Company[]>("/companies");
      setCompanies(list);
      const stored = window.localStorage.getItem(CURRENT_COMPANY_KEY);
      const stillExists = list.find((c) => c.id === stored);
      if (stillExists) {
        setCurrentCompanyIdState(stored);
      } else if (list.length > 0) {
        setCurrentCompanyIdState(list[0]!.id);
        window.localStorage.setItem(CURRENT_COMPANY_KEY, list[0]!.id);
      } else {
        setCurrentCompanyIdState(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, [user, authLoading]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const setCurrentCompanyId = useCallback((id: string) => {
    setCurrentCompanyIdState(id);
    window.localStorage.setItem(CURRENT_COMPANY_KEY, id);
  }, []);

  const currentCompany = companies.find((c) => c.id === currentCompanyId) ?? null;
  const currentRole = currentCompany?.memberships?.[0]?.role ?? null;

  const value = useMemo(
    () => ({ companies, currentCompany, currentRole, isLoading, setCurrentCompanyId, refresh }),
    [companies, currentCompany, currentRole, isLoading, setCurrentCompanyId, refresh],
  );

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

export function useCompany() {
  const ctx = useContext(CompanyContext);
  if (!ctx) throw new Error("useCompany must be used within CompanyProvider");
  return ctx;
}
