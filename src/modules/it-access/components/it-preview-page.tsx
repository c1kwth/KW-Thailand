import { connection } from "next/server";
import { Suspense } from "react";
import { requireActiveUser } from "@/lib/auth/current-user";
import type { ItView } from "../navigation";
import { ItWorkspace } from "./it-workspace";
import { itService } from "../server/runtime";
import { ModuleAccessError } from "@/modules/identity/module-access";
import { ItForbidden } from "./it-forbidden";

export function ItPreviewPage({ view }: { view: ItView }) {
  return <Suspense fallback={<main aria-busy="true" className="p-6 text-muted-foreground">กำลังโหลดหน้า IT…</main>}><ProtectedItPage view={view} /></Suspense>;
}

async function ProtectedItPage({ view }: { view: ItView }) {
  // Layouts persist across navigation; each page retains its own active-account check.
  await connection();
  const actor = await requireActiveUser();
  try { await itService.access(actor.id, view === "create" ? "MANAGE" : "READ"); }
  catch (error) { if (error instanceof ModuleAccessError) return <ItForbidden />; throw error; }
  return <ItWorkspace view={view} />;
}
