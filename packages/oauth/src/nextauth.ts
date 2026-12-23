import type { UCSPyayScope, UCSPyayUser } from "./index.js";

export interface UCSPyayNextAuthOptions {
  clientId: string;
  clientSecret: string;
  issuer?: string;
  scopes?: UCSPyayScope[];
}

/**
 * One-line OIDC provider preset for NextAuth v5 / Auth.js.
 */
export function UCSPyaySpaceProvider(options: UCSPyayNextAuthOptions) {
  const issuer = (options.issuer ?? "https://ucspyay.space").replace(/\/+$/, "");
  const scope = (options.scopes ?? ["openid", "profile", "email"]).join(" ");

  return {
    id: "ucspyayspace",
    name: "UCSPyaySpace",
    type: "oidc" as const,
    issuer,
    clientId: options.clientId,
    clientSecret: options.clientSecret,
    authorization: {
      params: { scope },
    },
    profile(profile: UCSPyayUser) {
      return {
        id: profile.sub,
        name: profile.name ?? profile.preferred_username ?? profile.email ?? "Student",
        email: profile.email ?? profile.student_email ?? null,
        image: profile.picture ?? null,
      };
    },
  };
}
