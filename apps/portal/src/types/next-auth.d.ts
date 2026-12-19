import type { DefaultSession } from "next-auth";
import type { DefaultJWT } from "next-auth/jwt";

export type UserRole = "student" | "admin";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      githubUsername?: string | null;
      avatarUrl?: string | null;
    } & DefaultSession["user"];
  }

  interface User {
    role?: UserRole;
    githubUsername?: string | null;
    avatarUrl?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    uid?: string;
    role?: UserRole;
    githubUsername?: string | null;
    avatarUrl?: string | null;
  }
}
