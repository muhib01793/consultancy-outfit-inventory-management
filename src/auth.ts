import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import bcrypt from "bcryptjs";
import { verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/database/prisma";
import { credentialsSchema } from "@/modules/auth/schemas";

const dummyPasswordHash = await bcrypt.hash("invalid-login-placeholder", 12);

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET,
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (rawCredentials) => {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
          select: {
            id: true,
            name: true,
            email: true,
            passwordHash: true,
            isActive: true,
            lockedUntil: true,
          },
        });

        const hash = user?.passwordHash ?? dummyPasswordHash;
        const passwordMatches = await verifyPassword(parsed.data.password, hash);
        const now = new Date();

        if (
          !user ||
          !passwordMatches ||
          !user.isActive ||
          (user.lockedUntil !== null && user.lockedUntil > now)
        ) {
          if (user && user.isActive && (user.lockedUntil === null || user.lockedUntil <= now)) {
            await prisma.$transaction(async (transaction) => {
              await transaction.$queryRaw`
                SELECT pg_advisory_xact_lock(hashtext(${user.id})::bigint) IS NULL AS acquired
              `;
              const latest = await transaction.user.findUnique({
                where: { id: user.id },
                select: { failedLoginCount: true, lockedUntil: true },
              });
              if (!latest || (latest.lockedUntil && latest.lockedUntil > now)) return;

              const failedLoginCount = latest.failedLoginCount + 1;
              await transaction.user.update({
                where: { id: user.id },
                data:
                  failedLoginCount >= 5
                    ? {
                        failedLoginCount: 0,
                        lockedUntil: new Date(now.getTime() + 15 * 60 * 1000),
                      }
                    : { failedLoginCount },
              });
            });
          }

          return null;
        }

        await prisma.user.update({
          where: { id: user.id },
          data: { failedLoginCount: 0, lockedUntil: null },
        });

        return { id: user.id, name: user.name, email: user.email };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        const account = await prisma.user.findUnique({
          where: { id: user.id },
          select: { sessionVersion: true },
        });
        token.sessionVersion = account?.sessionVersion;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        const user = await prisma.user.findFirst({
          where: { id: token.sub, isActive: true },
          select: { id: true, name: true, email: true, sessionVersion: true },
        });
        session.user.id =
          user && token.sessionVersion === user.sessionVersion ? user.id : "";
        session.user.name = user?.name ?? null;
        session.user.email = user?.email ?? "";
      }
      return session;
    },
    authorized({ auth: session, request }) {
      const path = request.nextUrl.pathname;
      if (path === "/login" || path.startsWith("/api/auth/")) return true;
      return Boolean(session?.user?.id);
    },
  },
});
