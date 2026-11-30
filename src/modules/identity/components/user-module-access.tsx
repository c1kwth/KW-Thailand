"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { UserListItem } from "../users";

type Level = "NONE" | "READ" | "MANAGE";
type PendingGrant = { level: Level; key: string };
type GrantAccount = { id: string; level: Level };
type LoadState = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; level: Level };
const levels = [{ value: "NONE", label: "ไม่มีสิทธิ์" }, { value: "READ", label: "อ่านอย่างเดียว" }, { value: "MANAGE", label: "จัดการและส่งออก" }] as const;
// Keep the original command/key when account details are closed before a response is confirmed.
const pendingGrants = new Map<string, PendingGrant>();

class GrantRequestError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

async function grantRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store", credentials: "same-origin" });
  const result = await response.json();
  if (!response.ok || !result.success) throw new GrantRequestError(result.error?.message ?? "ไม่สามารถอ่านหรือบันทึกสิทธิ์ได้", response.status);
  return result.data as T;
}

export function UserModuleAccess({ user }: { user: UserListItem }) {
  if (user.role === "SUPER_ADMIN") return <section className="space-y-2 border-t pt-4"><h3 className="text-sm font-medium">สิทธิ์เข้าโมดูล</h3><p className="text-sm text-muted-foreground">SUPER_ADMIN มีสิทธิ์จัดการ IT ตามบทบาท ไม่กำหนด grant เพิ่มเติม</p></section>;
  return <UserItAccess key={user.id} userId={user.id} />;
}

function UserItAccess({ userId }: { userId: string }) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [retry, setRetry] = useState(0);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true;
    grantRequest<{ items: GrantAccount[] }>(`/api/it/grants?userId=${encodeURIComponent(userId)}`).then((result) => {
      if (!active) return;
      const account = result.items.find((item) => item.id === userId);
      setState(account ? { kind: "ready", level: account.level } : { kind: "error", message: "ไม่พบบัญชีที่สามารถกำหนดสิทธิ์ได้" });
    }, () => { if (active) setState({ kind: "error", message: "โหลดสิทธิ์ไม่สำเร็จ กรุณาลองใหม่ หรือตรวจสอบสิทธิ์ผู้ดูแล" }); });
    return () => { active = false; };
  }, [userId, retry]);
  return <section aria-label="สิทธิ์เข้าโมดูล" className="space-y-3 border-t pt-4">
    <h3 className="text-sm font-medium">สิทธิ์เข้าโมดูล</h3>
    <p className="text-xs text-muted-foreground">กำหนดเฉพาะการเข้า IT ไม่เปลี่ยนบทบาทบัญชี มีผลกับคำขอถัดไป</p>
    {state.kind === "loading" && <p role="status" className="text-sm">กำลังโหลดสิทธิ์…</p>}
    {state.kind === "error" && <div role="alert" className="space-y-2 text-sm text-destructive"><p>{state.message}</p><Button variant="outline" onClick={() => { setState({ kind: "loading" }); setRetry((value) => value + 1); }}>ลองใหม่</Button></div>}
    {state.kind === "ready" && <GrantEditor key={`${userId}-${state.level}`} userId={userId} current={state.level} onSaved={(level) => { setState({ kind: "ready", level }); setNotice("บันทึกสิทธิ์ IT แล้ว"); }} />}
    {notice && <p role="status" className="text-sm text-success">{notice}</p>}
  </section>;
}

function GrantEditor({ userId, current, onSaved }: { userId: string; current: Level; onSaved: (level: Level) => void }) {
  const original = useRef(pendingGrants.get(userId));
  const [level, setLevel] = useState<Level>(() => pendingGrants.get(userId)?.level ?? current);
  const [uncertain, setUncertain] = useState(() => pendingGrants.has(userId));
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [error, setError] = useState("");
  async function save() {
    if (running.current) return;
    const command = original.current ?? { level, key: crypto.randomUUID() };
    original.current = command; pendingGrants.set(userId, command);
    running.current = true; setBusy(true); setError("");
    try {
      await grantRequest("/api/it/commands", { method: "POST", headers: { "content-type": "application/json", "idempotency-key": command.key }, body: JSON.stringify({ type: "grant.set", userId, level: command.level }) });
      if (pendingGrants.get(userId)?.key === command.key) pendingGrants.delete(userId);
      original.current = undefined; setUncertain(false); onSaved(command.level);
    } catch (cause) {
      const definite = cause instanceof GrantRequestError && cause.status >= 400 && cause.status < 500;
      if (definite) { if (pendingGrants.get(userId)?.key === command.key) pendingGrants.delete(userId); original.current = undefined; }
      setUncertain(!definite);
      setError(definite ? cause.message : "ยังยืนยันผลไม่ได้ กรุณากดยืนยันอีกครั้งเพื่อส่งคำขอเดิม ไม่เปลี่ยนข้อมูลระหว่างรอ");
    } finally { running.current = false; setBusy(false); }
  }
  const id = `user-it-level-${userId}`;
  return <div className="space-y-3">
    <fieldset disabled={busy || uncertain} className="space-y-2"><Label htmlFor={id}>สิทธิ์ IT</Label>
      <Select value={level} items={levels} onValueChange={(next, details) => { if (next === null || details.reason === "none") { details.cancel(); return; } setLevel(next as Level); }}>
        <SelectTrigger id={id} className="w-full"><SelectValue>{levels.find((item) => item.value === level)?.label}</SelectValue></SelectTrigger>
        <SelectContent>{levels.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
      </Select>
    </fieldset>
    <p className="text-xs text-muted-foreground">การเลือกไม่มีสิทธิ์จะระงับการเข้า IT ของบัญชีนี้</p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {uncertain && <p role="status" className="text-sm text-warning">ข้อมูลถูกล็อกไว้ กดยืนยันเพื่อส่งคำขอเดิมอีกครั้ง</p>}
    <Button disabled={busy || (!uncertain && level === current)} onClick={() => void save()}>{busy ? "กำลังบันทึก…" : "ยืนยันและบันทึกสิทธิ์"}</Button>
  </div>;
}
