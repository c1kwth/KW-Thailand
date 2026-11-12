"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { auth, googleSignInEnabled, signIn, signOut } from "@/auth";
import { credentialsSchema } from "@/lib/auth/credentials";

export async function signInWithCredentials(formData: FormData) {
  const credentials = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (
    !credentials.success ||
    Buffer.byteLength(credentials.data.password, "utf8") > 72
  ) {
    redirect("/login?error=credentials");
  }

  try {
    await signIn("credentials", {
      email: credentials.data.email,
      password: credentials.data.password,
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect("/login?error=credentials");
    }
    throw error;
  }
}

export async function signInWithGoogle() {
  if (!googleSignInEnabled) redirect("/login?error=google-unavailable");

  try {
    await signIn("google", { redirectTo: "/dashboard" });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect("/login?error=google");
    }
    throw error;
  }
}

export async function signOutOfWorkspace() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  await signOut({ redirectTo: "/login" });
}
