"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { ItBootstrap } from "../domain";
import { errorMessage, itRequest, ItRequestError } from "./it-api";
import { ItForbidden } from "./it-forbidden";

type PreviewContext = { bootstrap: ItBootstrap; canManage: boolean; revision: number; notice: string; setNotice: (value: string) => void; refresh: () => Promise<void>; refreshing: boolean; refreshError: string };
const ItPreviewContext = createContext<PreviewContext | null>(null);

export function ItPreviewProvider({ children, initial }: { children: ReactNode; initial: ItBootstrap }) {
  const pathname = usePathname();
  const [bootstrap, setBootstrap] = useState(initial);
  const [permissionPath, setPermissionPath] = useState(pathname);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [denied, setDenied] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    let active = true;
    const request = ++generation.current;
    itRequest<ItBootstrap>("/api/it/bootstrap").then((data) => {
      if (active && request === generation.current) { setBootstrap(data); setPermissionPath(pathname); setRefreshError(""); setRefreshing(false); }
    }, (error) => {
      if (!active || request !== generation.current) return;
      setRefreshing(false);
      setRefreshError(errorMessage(error));
      if (error instanceof ItRequestError && [401, 403].includes(error.status)) setDenied(true);
    });
    return () => { active = false; };
  }, [pathname]);
  async function refresh() {
    const request = ++generation.current;
    setRefreshing(true); setRefreshError("");
    try { const next = await itRequest<ItBootstrap>("/api/it/bootstrap"); if (request === generation.current) { setBootstrap(next); setPermissionPath(pathname); } }
    catch (error) { if (request === generation.current) { setRefreshError(errorMessage(error)); if (error instanceof ItRequestError && [401, 403].includes(error.status)) setDenied(true); } }
    finally { if (request === generation.current) { setRevision((value) => value + 1); setRefreshing(false); } }
  }
  if (denied) return <ItForbidden />;
  return <ItPreviewContext.Provider value={{ bootstrap, canManage: bootstrap.level === "MANAGE" && permissionPath === pathname, revision, notice, setNotice, refresh, refreshing, refreshError }}>{children}</ItPreviewContext.Provider>;
}

export function useItPreview() {
  const context = useContext(ItPreviewContext);
  if (!context) throw new Error("IT components require ItPreviewProvider");
  return context;
}
