"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ItCommand } from "../domain";

// Keep uncertain command keys across dialog remounts. Server receipts are scoped to the authenticated actor.
const pendingCommands = new Map<string, string>();
type PendingCreate = { body: string; key: string; command: ItCommand };
const unresolvedCreates = new Map<string, PendingCreate>();
const pendingListeners = new Set<() => void>();
let pendingRevision = 0;
function notifyPending() { pendingRevision++; for (const listener of pendingListeners) listener(); }
function releaseCreate(command: ItCommand, key: string) {
  if (unresolvedCreates.get(command.type)?.key === key) { unresolvedCreates.delete(command.type); notifyPending(); }
}
function definiteFailure(cause: unknown) { return cause instanceof ItRequestError && cause.status >= 400 && cause.status < 500; }

export function usePendingItCreates() {
  useSyncExternalStore((listener) => { pendingListeners.add(listener); return () => { pendingListeners.delete(listener); }; }, () => pendingRevision, () => 0);
  async function resolve(type: string) {
    const pending = unresolvedCreates.get(type);
    if (!pending) return null;
    try {
      const result = await itRequest<{ id: string }>("/api/it/commands", { method: "POST", headers: { "content-type": "application/json", "idempotency-key": pending.key }, body: pending.body });
      pendingCommands.delete(pending.body); releaseCreate(pending.command, pending.key);
      return result;
    } catch (cause) {
      if (definiteFailure(cause)) { pendingCommands.delete(pending.body); releaseCreate(pending.command, pending.key); }
      throw cause;
    }
  }
  return { pending: [...unresolvedCreates.values()], resolve };
}

export class ItRequestError extends Error {
  constructor(public code: string, message: string, public status = 0) { super(message); }
}

export async function itRequest<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try { response = await fetch(url, { ...init, credentials: "same-origin", cache: "no-store" }); }
  catch { throw new ItRequestError("NETWORK", init?.method === "POST" ? "การเชื่อมต่อขัดข้อง ผลการบันทึกอาจสำเร็จแล้ว ลองส่งข้อมูลเดิมอีกครั้ง" : "การเชื่อมต่อขัดข้อง กรุณาลองโหลดข้อมูลใหม่"); }
  let result;
  try { result = await response.json(); }
  catch { throw new ItRequestError("INVALID_RESPONSE", "ไม่สามารถยืนยันผลจากระบบได้ กรุณาลองใหม่", response.status >= 500 ? response.status : 0); }
  if (!response.ok || !result.success) throw new ItRequestError(result.error?.code ?? "REQUEST_FAILED", result.error?.message ?? "ไม่สามารถดำเนินการได้", response.status);
  return result.data as T;
}

export function errorMessage(error: unknown) {
  if (error instanceof ItRequestError && ["CONFLICT", "INVALID_STATE"].includes(error.code)) return `${error.message} ปิดหน้าต่างแล้วกดโหลดใหม่ก่อนทำรายการอีกครั้ง`;
  return error instanceof Error ? error.message : "ไม่สามารถดำเนินการได้ กรุณาลองใหม่";
}

export function useItQuery<T>(url: string, revision = 0) {
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>({ key: "" });
  const [retry, setRetry] = useState(0);
  const key = `${url}|${revision}|${retry}`;
  useEffect(() => {
    let active = true;
    itRequest<T>(url).then((data) => { if (active) setState({ key, data }); }, (error) => { if (active) setState({ key, error: errorMessage(error) }); });
    return () => { active = false; };
  }, [url, key]);
  return { data: state.key === key ? state.data : undefined, error: state.key === key ? state.error : undefined, loading: state.key !== key, retry: () => setRetry((value) => value + 1) };
}

export function useItCommand() {
  const running = useRef(false);
  const completed = useRef(false);
  const unresolved = useRef<ItCommand | null>(null);
  const attempt = useRef<{ body: string; key: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  async function run(command: ItCommand) {
    if (running.current || completed.current) return null;
    const priorCreate = unresolvedCreates.get(command.type);
    if (priorCreate && priorCreate.body !== JSON.stringify(command)) {
      setError("คำขอสร้างรายการก่อนหน้ายังยืนยันผลไม่ได้ กรุณากดยืนยันคำขอค้างที่ด้านบนก่อนสร้างรายการใหม่");
      return null;
    }
    if (unresolved.current && JSON.stringify(unresolved.current) !== JSON.stringify(command)) {
      setError("คำขอเดิมยังยืนยันผลไม่ได้ กรุณาใช้ข้อมูลเดิมก่อนเปลี่ยนแปลงรายการ");
      return null;
    }
    const submitted = unresolved.current ?? command;
    const body = JSON.stringify(submitted);
    const key = (attempt.current?.body === body ? attempt.current.key : null) ?? priorCreate?.key ?? pendingCommands.get(body) ?? crypto.randomUUID();
    attempt.current = { body, key };
    pendingCommands.set(body, key);
    if (submitted.type.endsWith(".create") && !priorCreate) {
      unresolvedCreates.set(submitted.type, { body, key, command: submitted }); notifyPending();
    }
    running.current = true; setBusy(true); setError("");
    try {
      const result = await itRequest<{ id: string }>("/api/it/commands", { method: "POST", headers: { "content-type": "application/json", "idempotency-key": key }, body });
      pendingCommands.delete(body);
      releaseCreate(submitted, key);
      completed.current = true;
      unresolved.current = null;
      setUncertain(false);
      return result;
    } catch (cause) {
      if (definiteFailure(cause)) { pendingCommands.delete(body); releaseCreate(submitted, key); unresolved.current = null; attempt.current = null; setUncertain(false); }
      else { unresolved.current = submitted; setUncertain(true); }
      setError(errorMessage(cause)); return null;
    } finally { running.current = false; setBusy(false); }
  }
  return { run, busy, error, uncertain };
}
