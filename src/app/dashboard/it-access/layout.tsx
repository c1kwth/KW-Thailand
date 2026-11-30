import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { requireActiveUser } from "@/lib/auth/current-user";
import { ItNavigation } from "@/modules/it-access/components/it-navigation";
import { ItPreviewProvider } from "@/modules/it-access/components/it-preview-provider";
import { ItHeader } from "@/modules/it-access/components/it-header";
import { itService } from "@/modules/it-access/server/runtime";
import { ModuleAccessError } from "@/modules/identity/module-access";
import { ItForbidden } from "@/modules/it-access/components/it-forbidden";

// A denied layout omits its child page, so instant-navigation validation cannot inspect that segment.
export const instant = false;

export default function ItLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div aria-busy="true" className="p-6 text-muted-foreground">กำลังเปิด IT Workspace…</div>}><ProtectedItLayout>{children}</ProtectedItLayout></Suspense>;
}

async function ProtectedItLayout({ children }: { children: ReactNode }) {
  await connection();
  const user = await requireActiveUser();
  let initial;
  try { await itService.access(user.id); initial = await itService.bootstrap(user.id); }
  catch (error) { if (error instanceof ModuleAccessError) return <ItForbidden />; throw error; }
  return <div className="it-workspace"><ItPreviewProvider initial={initial}><WorkspaceShell user={user} activeSection="it-access" workspaceLabel="IT Workspace" navigation={<ItNavigation />} headerContent={<ItHeader />}>{children}</WorkspaceShell></ItPreviewProvider></div>;
}
