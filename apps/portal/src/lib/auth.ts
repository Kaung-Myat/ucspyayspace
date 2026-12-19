import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import { getEnv } from "./env";
import { upsertUser, getUserByEmail } from "./db";
import type { UserRole } from "@/types/next-auth";

async function buildAuthConfig(): Promise<NextAuthConfig> {
  const env = await getEnv();

  const googleId = env.AUTH_GOOGLE_ID ?? env.GOOGLE_CLIENT_ID ?? "";
  const googleSecret = env.AUTH_GOOGLE_SECRET ?? env.GOOGLE_CLIENT_SECRET ?? "";
  const githubId = env.AUTH_GITHUB_ID ?? env.GITHUB_CLIENT_ID ?? "";
  const githubSecret = env.AUTH_GITHUB_SECRET ?? env.GITHUB_CLIENT_SECRET ?? "";

  const providers: NextAuthConfig["providers"] = [
    Google({
      clientId: googleId,
      clientSecret: googleSecret,
      allowDangerousEmailAccountLinking: true,
    }),
  ];

  // GitHub OAuth is optional account linking — only register if configured
  if (githubId && githubSecret) {
    providers.push(
      GitHub({
        clientId: githubId,
        clientSecret: githubSecret,
        allowDangerousEmailAccountLinking: true,
      }),
    );
  }

  return {
    secret: env.AUTH_SECRET ?? process.env.AUTH_SECRET,
    trustHost: true,
    session: { strategy: "jwt" },
    pages: {
      signIn: "/signin",
      error: "/signin",
    },
    providers,
    callbacks: {
      async signIn({ user, account, profile }) {
        if (!user.email) return false;
        const githubUsername =
          account?.provider === "github" &&
          profile &&
          typeof (profile as Record<string, unknown>).login === "string"
            ? ((profile as Record<string, unknown>).login as string)
            : null;

        try {
          const synced = await upsertUser({
            email: user.email,
            name: user.name,
            avatarUrl: user.image,
            githubUsername,
          });
          user.id = synced.id;
          user.role = synced.role;
          user.githubUsername = synced.github_username;
          user.avatarUrl = synced.avatar_url;
        } catch (err) {
          console.error("[auth] failed to sync user to D1:", err);
          return false;
        }
        return true;
      },

      async jwt({ token, user, account, profile }) {
        if (user?.email) {
          token.email = user.email;
          token.uid = user.id;
          token.role = (user.role as UserRole) ?? "student";
          token.githubUsername = user.githubUsername ?? null;
          token.avatarUrl = user.avatarUrl ?? user.image ?? null;
        }

        if (
          account?.provider === "github" &&
          profile &&
          typeof (profile as Record<string, unknown>).login === "string"
        ) {
          token.githubUsername = (profile as Record<string, unknown>).login as string;
        }

        // Refresh role/id from D1 if missing on token
        if ((!token.uid || !token.role) && token.email) {
          try {
            const dbUser = await getUserByEmail(token.email);
            if (dbUser) {
              token.uid = dbUser.id;
              token.role = dbUser.role;
              token.githubUsername = dbUser.github_username;
              token.avatarUrl = dbUser.avatar_url;
            }
          } catch (err) {
            console.error("[auth] failed to hydrate JWT from D1:", err);
          }
        }

        return token;
      },

      async session({ session, token }) {
        if (session.user) {
          session.user.id = token.uid ?? "";
          session.user.role = token.role ?? "student";
          session.user.githubUsername = token.githubUsername ?? null;
          session.user.avatarUrl = token.avatarUrl ?? session.user.image ?? null;
        }
        return session;
      },
    },
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth(() => buildAuthConfig());
