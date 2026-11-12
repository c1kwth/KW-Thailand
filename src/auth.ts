import "server-only";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import NextAuth from "next-auth";
import { authorizeCredentials } from "@/lib/auth/credentials";
import { prisma } from "@/lib/prisma";

export const googleSignInEnabled = Boolean(
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
);

const providers = [
  Credentials({
    name: "Email and password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    authorize: authorizeCredentials,
  }),
  ...(googleSignInEnabled
    ? [
        Google({
          clientId: process.env.AUTH_GOOGLE_ID!,
          clientSecret: process.env.AUTH_GOOGLE_SECRET!,
          allowDangerousEmailAccountLinking: false,
        }),
      ]
    : []),
];

const prismaAdapter = PrismaAdapter(prisma);

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: {
    ...prismaAdapter,
    async createUser() {
      throw new Error("Self-service account creation is disabled.");
    },
  },
  providers,
  secret: process.env.AUTH_SECRET,
  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60,
    updateAge: 60 * 60,
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!user.id || !account) return false;

      const approvedUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { email: true, status: true },
      });

      if (
        !approvedUser ||
        approvedUser.status !== "ACTIVE" ||
        approvedUser.email.toLowerCase() !== user.email?.trim().toLowerCase()
      ) {
        return false;
      }

      if (account.provider === "credentials") return true;
      if (account.provider !== "google") return false;

      const googleProfile = profile as { email_verified?: unknown } | undefined;
      if (googleProfile?.email_verified !== true) return false;

      const linkedAccount = await prisma.account.findUnique({
        where: {
          provider_providerAccountId: {
            provider: account.provider,
            providerAccountId: account.providerAccountId,
          },
        },
        select: { userId: true },
      });

      return linkedAccount?.userId === user.id;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
});
