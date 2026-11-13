import { connection } from "next/server";
import { Suspense } from "react";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { requireActiveUser } from "@/lib/auth/current-user";

type ModulePlaceholderProps = {
  section: "it-access" | "agents" | "hr";
  title: string;
};

export function ModulePlaceholder(props: ModulePlaceholderProps) {
  return (
    <Suspense fallback={
      <main aria-busy="true" className="grid min-h-screen place-items-center bg-background px-5">
        <p className="text-sm text-muted-foreground">กำลังตรวจสอบบัญชี…</p>
      </main>
    }>
      <ModulePlaceholderContent {...props} />
    </Suspense>
  );
}

// These routes expose only empty shells, not module data or module permissions.
// Business features must enforce approved module grants before being added here.
async function ModulePlaceholderContent({ section, title }: ModulePlaceholderProps) {
  await connection();
  const user = await requireActiveUser();

  return (
    <WorkspaceShell user={user} activeSection={section}>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <h1 className="text-2xl sm:text-3xl">{title}</h1>
      </main>
    </WorkspaceShell>
  );
}
